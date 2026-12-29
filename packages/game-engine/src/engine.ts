import { type StartingPlayerPolicy, dealOpeningRound } from "./actions/deal";
import { drawCardsFromPile } from "./actions/draw";
import {
  findProcessedAction,
  recordProcessedAction
} from "./actions/idempotency";
import type {
  ChooseSuitAction,
  DeclareKadiAction,
  DrawCardAction,
  EngineErrorCode,
  GameAction,
  PlayCardsAction
} from "./actions/types";
import {
  computeHandFingerprint,
  getRepresentativeSuitForColor,
  isJokerCard,
  isRequestableRank
} from "./cards/helpers";
import type { Card, JokerColor } from "./cards/types";
import type { DomainEvent } from "./events/types";
import type { RandomSource } from "./randomness/random-source";
import {
  createWebCryptoRandomSource,
  generateCryptoSeedWords
} from "./randomness/secure-random";
import {
  type PrngState,
  createPrngState,
  createPrngStateFromHexWords,
  createSeededRandomSource
} from "./randomness/seeded-random";
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  type RulesConfig,
  resolveRulesConfig
} from "./rules/config";
import { canArrangeAsWinningSequence } from "./rules/winning-hand";
import { canPlayerDeclareKadiNow } from "./state/projector";
import type {
  ActiveCardRequest,
  EngineErrorResult,
  EngineResult,
  InternalGameState,
  KadiDeclarationWindow,
  PendingBomb,
  PlayerState,
  TurnDirection
} from "./state/types";
import { getCurrentPlayer, validatePlayMove } from "./validation/move";

export interface CreateGamePlayerInput {
  readonly id: string;
  readonly nickname: string;
}

export interface CreateGameOptions {
  readonly players: readonly CreateGamePlayerInput[];
  /**
   * Optional explicit seed for deterministic tests and bug replays (`xoshiro256**`).
   * Omit in live games so Web Crypto / injected CSPRNG produces unbiased shuffles.
   */
  readonly seed?: number | string;
  /** Optional injectable `RandomSource` (e.g. Web Crypto or Node `crypto.randomInt`). */
  readonly random?: RandomSource;
  /** Starting seat selection policy: `"RANDOM"` (default), `"ROTATE"`, or `"FIXED"`. */
  readonly startingPlayerPolicy?: StartingPlayerPolicy;
  readonly startingPlayerIndex?: number;
  readonly previousStartingPlayerIndex?: number;
  /** Optional explicit 54-card deck order for deterministic test fixtures and replays. */
  readonly shuffledDeck?: readonly Card[];
  readonly rules?: Partial<RulesConfig>;
}

export interface ApplyActionOptions {
  /** Optional injectable `RandomSource` used whenever a mid-game discard reshuffle triggers. */
  readonly random?: RandomSource;
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function makeError(
  code: EngineErrorCode,
  message: string,
  idempotentReplay: boolean = false
): EngineErrorResult {
  return {
    ok: false,
    code,
    message,
    idempotentReplay
  };
}

function replacePlayer(
  players: readonly PlayerState[],
  playerIndex: number,
  updated: PlayerState
): readonly PlayerState[] {
  return players.map((player, index) => (index === playerIndex ? updated : player));
}

function maybeOpenKadiWindow(
  player: PlayerState,
  revision: number,
  rules: RulesConfig
): KadiDeclarationWindow | null {
  if (
    player.isCardless ||
    player.hasDeclaredKadi ||
    player.hand.length === 0 ||
    !canArrangeAsWinningSequence(player.hand, rules)
  ) {
    return null;
  }

  return {
    playerId: player.id,
    openedAtRevision: revision,
    handFingerprint: computeHandFingerprint(player.hand)
  };
}

/**
 * Initializes a new Kadi round:
 * - Uses injected `random` or Web Crypto CSPRNG when `seed` is omitted (live play).
 * - Uses deterministic `xoshiro256**` when `seed` is explicitly provided (tests / replays).
 * - Always reserves an opening Plain card before shuffling the remaining 53 cards.
 */
export function createGame(options: CreateGameOptions): InternalGameState {
  const {
    players: playerInputs,
    seed,
    random,
    startingPlayerPolicy = "RANDOM",
    startingPlayerIndex,
    previousStartingPlayerIndex,
    shuffledDeck,
    rules: ruleOverrides
  } = options;

  if (playerInputs.length < MIN_PLAYERS || playerInputs.length > MAX_PLAYERS) {
    throw new RangeError(
      `Kadi requires between ${MIN_PLAYERS} and ${MAX_PLAYERS} players, received ${playerInputs.length}.`
    );
  }

  const seenIds = new Set<string>();
  for (const input of playerInputs) {
    if (input.id.trim().length === 0) {
      throw new Error("Player id cannot be empty.");
    }
    if (seenIds.has(input.id)) {
      throw new Error(`Duplicate player id "${input.id}".`);
    }
    seenIds.add(input.id);
  }

  const rules = resolveRulesConfig(ruleOverrides);

  let activeRandom: RandomSource;
  let seededSource: ReturnType<typeof createSeededRandomSource> | null = null;
  let initialPrng: PrngState;

  if (random !== undefined) {
    activeRandom = random;
    initialPrng =
      seed !== undefined
        ? createPrngState(seed)
        : createPrngStateFromHexWords(generateCryptoSeedWords());
  } else if (seed !== undefined) {
    seededSource = createSeededRandomSource(seed);
    activeRandom = seededSource;
    initialPrng = seededSource.getState();
  } else {
    activeRandom = createWebCryptoRandomSource();
    initialPrng = createPrngStateFromHexWords(generateCryptoSeedWords());
  }

  const deal = dealOpeningRound({
    playerCount: playerInputs.length,
    initialHandSize: rules.initialHandSize,
    random: activeRandom,
    startingPlayerPolicy,
    startingPlayerIndex,
    previousStartingPlayerIndex,
    shuffledDeck
  });

  const finalPrng = seededSource !== null ? seededSource.getState() : initialPrng;

  const players: PlayerState[] = playerInputs.map((input, index) => ({
  id: input.id,
  nickname: input.nickname,
  hand: deal.hands[index] ?? [],
  isConnected: true,
  isCardless: false,
  hasDeclaredKadi: false,
  hasTakenTurn: false
}));

  return {
    revision: 0,
    prng: finalPrng,
    processedActions: [],
    phase: "PLAYING",
    rules,
    drawPile: deal.drawPile,
    discardPile: [deal.openingDiscard],
    deckCycle: 1,
    players,
    currentPlayerIndex: deal.startingPlayerIndex,
    direction: 1,
    activeSuit: deal.openingDiscard.suit,
    activeCardRequest: null,
    openColor: null,
    pendingBomb: null,
    pendingSuitChoice: null,
    kadiWindow: null,
    consecutiveForcedPasses: 0,
    winnerId: null,
    endReason: null
  };
}

export function updatePlayerConnection(
  state: InternalGameState,
  playerId: string,
  isConnected: boolean
): InternalGameState {
  const index = state.players.findIndex((player) => player.id === playerId);
  if (index === -1) {
    return state;
  }

  const target = state.players[index];
  if (target === undefined || target.isConnected === isConnected) {
    return state;
  }

  return {
    ...state,
    players: replacePlayer(state.players, index, {
      ...target,
      isConnected
    })
  };
}

/**
 * Pure reducer for all Kadi gameplay actions.
 * Pass `{ random }` in live games so mid-game reshuffles use fresh cryptographic randomness;
 * omit `options` in deterministic tests to advance `state.prng`.
 */
export function applyAction(
  state: InternalGameState,
  action: GameAction,
  options?: ApplyActionOptions
): EngineResult {
  if (typeof action.actionId !== "string" || action.actionId.trim().length === 0) {
    return makeError("INVALID_ACTION_ID", "actionId must be a non-empty string.");
  }

  const playerIndex = state.players.findIndex((p) => p.id === action.playerId);
  if (playerIndex === -1) {
    return makeError("UNKNOWN_PLAYER", `Player "${action.playerId}" is not in this round.`);
  }

  // 1. Idempotency check BEFORE revision check
  const existing = findProcessedAction(
    state.processedActions,
    action.playerId,
    action.actionId
  );
  if (existing !== undefined) {
    if (existing.result === "ACCEPTED") {
      return {
        ok: true,
        state,
        events: existing.events,
        committedRevision: existing.committedRevision,
        idempotentReplay: true
      };
    }
    return makeError(existing.errorCode, existing.errorMessage, true);
  }

  // 2. Optimistic concurrency check
  if (
    !Number.isInteger(action.expectedRevision) ||
    action.expectedRevision < 0 ||
    action.expectedRevision !== state.revision
  ) {
    return makeError(
      "STALE_REVISION",
      `Expected revision ${action.expectedRevision}, but current revision is ${state.revision}.`
    );
  }

  // 3. Round-over guard
  if (state.phase === "ROUND_OVER") {
    return makeError("ROUND_ALREADY_OVER", "The round has already ended.");
  }

  const player = state.players[playerIndex] as PlayerState;

  switch (action.type) {
    case "DECLARE_KADI":
      return handleDeclareKadi(state, playerIndex, player, action);
    case "PLAY_CARDS":
      return handlePlayCards(state, playerIndex, player, action, options?.random);
    case "CHOOSE_SUIT":
      return handleChooseSuit(state, playerIndex, player, action);
    case "DRAW_CARD":
      return handleDrawCard(state, playerIndex, player, action, options?.random);
  }
}

function commitAccepted(
  nextStateWithoutMeta: InternalGameState,
  action: GameAction,
  events: readonly DomainEvent[]
): EngineResult {
  const committedRevision = nextStateWithoutMeta.revision;
  const finalState: InternalGameState = {
    ...nextStateWithoutMeta,
    processedActions: recordProcessedAction(nextStateWithoutMeta.processedActions, {
      actionId: action.actionId,
      playerId: action.playerId,
      committedRevision,
      result: "ACCEPTED",
      events
    })
  };

  return {
    ok: true,
    state: finalState,
    events,
    committedRevision,
    idempotentReplay: false
  };
}

function handleDeclareKadi(
  state: InternalGameState,
  playerIndex: number,
  player: PlayerState,
  action: DeclareKadiAction
): EngineResult {
  if (state.kadiWindow === null || state.kadiWindow.playerId !== player.id) {
    return makeError(
      "KADI_WINDOW_CLOSED",
      "You can only declare Niko Kadi immediately after your turn before the next gameplay action."
    );
  }

  if (!canPlayerDeclareKadiNow(state, player.id)) {
    return makeError(
      "INVALID_KADI_HAND",
      "Your remaining hand cannot legally finish the round in a single turn."
    );
  }

  const nextRevision = state.revision + 1;
  const updatedPlayer: PlayerState = {
    ...player,
    hasDeclaredKadi: true
  };

  const events: DomainEvent[] = [{ type: "KADI_DECLARED", playerId: player.id }];

  const nextState: InternalGameState = {
    ...state,
    revision: nextRevision,
    players: replacePlayer(state.players, playerIndex, updatedPlayer),
    kadiWindow: null
  };

  return commitAccepted(nextState, action, events);
}

function handlePlayCards(
  state: InternalGameState,
  playerIndex: number,
  player: PlayerState,
  action: PlayCardsAction,
  random?: RandomSource
): EngineResult {
  const validation = validatePlayMove(state, player, action.cardIds);
  if (!validation.ok) {
    return makeError(validation.code, validation.message);
  }

  const {
    sequence,
    playedCards,
    remainingHand,
    isBombBlock,
    bombRedirect,
    isRequestCounter,
    isJokerRequestDefense,
    wouldWin
  } = validation.move;

  if (action.declareKadi === true) {
    if (sequence.kind === "QUESTION_UNANSWERED") {
      return makeError(
        "INVALID_KADI_HAND",
        "Cannot declare Niko Kadi atomically on an unanswered Question because you must draw a penalty card."
      );
    }
    if (remainingHand.length === 0) {
      return makeError(
        "INVALID_KADI_HAND",
        "Cannot declare Niko Kadi with zero cards remaining."
      );
    }
    if (!canArrangeAsWinningSequence(remainingHand, state.rules)) {
      return makeError(
        "INVALID_KADI_HAND",
        "Remaining hand after this play does not form a valid 1-turn winning sequence."
      );
    }
  }

  const nextRevision = state.revision + 1;
  const events: DomainEvent[] = [
    {
      type: "CARDS_PLAYED",
      playerId: player.id,
      cards: playedCards
    }
  ];

  let nextDrawPile = state.drawPile;
  let nextDiscardPile: readonly Card[] = [...state.discardPile, ...playedCards];
  let nextDeckCycle = state.deckCycle;
  let nextPrng = state.prng;
  let nextActiveSuit = sequence.endsOnSuit ?? state.activeSuit;
  const nextActiveCardRequest: ActiveCardRequest | null = null;
  let nextOpenColor: JokerColor | null = null;
  let nextDirection: TurnDirection = state.direction;
  let nextPendingBomb: PendingBomb | null = state.pendingBomb;
  let nextPendingSuitChoice = state.pendingSuitChoice;
  let nextPhase = state.phase;
  let nextPlayerIndex = mod(
    state.currentPlayerIndex + state.direction,
    state.players.length
  );
  let nextKadiWindow: KadiDeclarationWindow | null = null;
  let nextWinnerId: string | null = null;
  let nextEndReason: InternalGameState["endReason"] = null;

  let updatedPlayer: PlayerState = {
    ...player,
    hand: remainingHand,
    hasTakenTurn: true
  };

  const applyNonWinningZeroHand = (): void => {
    if (updatedPlayer.hand.length !== 0) {
      return;
    }
    if (updatedPlayer.hasDeclaredKadi) {
      events.push({ type: "KADI_RESET", playerId: player.id });
    }
    updatedPlayer = {
      ...updatedPlayer,
      isCardless: true,
      hasDeclaredKadi: false
    };
    events.push({ type: "PLAYER_BECAME_CARDLESS", playerId: player.id });
  };

  const reconcileExistingKadiStatus = (): void => {
    if (
      updatedPlayer.hasDeclaredKadi &&
      updatedPlayer.hand.length > 0 &&
      !canArrangeAsWinningSequence(updatedPlayer.hand, state.rules)
    ) {
      updatedPlayer = {
        ...updatedPlayer,
        hasDeclaredKadi: false
      };
      events.push({ type: "KADI_RESET", playerId: player.id });
    }
  };

  const applyPostTurnKadi = (): void => {
    if (updatedPlayer.hand.length === 0) {
      return;
    }
    reconcileExistingKadiStatus();

    if (action.declareKadi === true) {
      if (!updatedPlayer.hasDeclaredKadi) {
        updatedPlayer = {
          ...updatedPlayer,
          hasDeclaredKadi: true
        };
        events.push({ type: "KADI_DECLARED", playerId: player.id });
      }
      nextKadiWindow = null;
    } else {
      nextKadiWindow = maybeOpenKadiWindow(updatedPlayer, nextRevision, state.rules);
    }
  };

  if (isJokerRequestDefense) {
    if (playedCards.length === 1) {
      nextActiveSuit = state.activeCardRequest?.suit ?? state.activeSuit;
      nextPhase = "PLAYING";
      events.push({
        type: "REQUEST_COUNTERED",
        playerId: player.id,
        outcome: "JOKER_STRIP_RANK",
        retainedSuit: nextActiveSuit
      });
    } else {
      const lastCard = playedCards[playedCards.length - 1];
      const openColor: JokerColor =
        lastCard !== undefined && isJokerCard(lastCard) ? lastCard.jokerColor : "BLACK";
      nextOpenColor = openColor;
      nextActiveSuit = getRepresentativeSuitForColor(openColor);
      nextPhase = "PLAYING";
      events.push({
        type: "REQUEST_COUNTERED",
        playerId: player.id,
        outcome: "JOKER_OPEN_COLOR",
        openColor
      });
    }

    applyNonWinningZeroHand();
    applyPostTurnKadi();
  } else {
    switch (sequence.kind) {
      case "PLAIN_SET":
      case "QUESTION_ANSWERED": {
        if (wouldWin) {
          nextPhase = "ROUND_OVER";
          nextWinnerId = player.id;
          nextEndReason = "WIN";
          nextPlayerIndex = state.currentPlayerIndex;
          events.push({ type: "ROUND_WON", winnerId: player.id });
        } else {
          applyNonWinningZeroHand();
          applyPostTurnKadi();
        }
        break;
      }

      case "QUESTION_UNANSWERED": {
        const drawResult = drawCardsFromPile({
          drawPile: nextDrawPile,
          discardPile: nextDiscardPile,
          deckCycle: nextDeckCycle,
          prng: nextPrng,
          playerId: player.id,
          requestedCount: 1,
          random
        });
        nextDrawPile = drawResult.drawPile;
        nextDiscardPile = drawResult.discardPile;
        nextDeckCycle = drawResult.deckCycle;
        nextPrng = drawResult.prng;

        events.push(...drawResult.events);
        events.push({
          type: "CARDS_DRAWN",
          playerId: player.id,
          count: drawResult.drawn.length,
          reason: "UNANSWERED_QUESTION"
        });

        const finalHand = [...updatedPlayer.hand, ...drawResult.drawn];
        updatedPlayer = {
          ...updatedPlayer,
          hand: finalHand
        };

        if (drawResult.drawn.length > 0 && updatedPlayer.hasDeclaredKadi) {
          updatedPlayer = {
            ...updatedPlayer,
            hasDeclaredKadi: false
          };
          events.push({ type: "KADI_RESET", playerId: player.id });
        }

        applyNonWinningZeroHand();
        reconcileExistingKadiStatus();
        nextKadiWindow = maybeOpenKadiWindow(updatedPlayer, nextRevision, state.rules);
        break;
      }

      case "JUMP": {
        if (bombRedirect === "SELF_JUMP" && state.pendingBomb !== null) {
          nextPlayerIndex = mod(
            state.currentPlayerIndex + state.direction * sequence.skipCount,
            state.players.length
          );
          const targetPlayer = state.players[nextPlayerIndex];
          nextPendingBomb = {
            ...state.pendingBomb,
            sourcePlayerId: player.id
          };
          nextPhase = "AWAITING_BOMB_RESPONSE";

          events.push({
            type: "BOMB_REDIRECTED",
            playerId: player.id,
            method: "SELF_JUMP",
            drawCount: state.pendingBomb.drawCount,
            targetPlayerId: targetPlayer?.id ?? ""
          });
        } else {
          const skippedPlayerIds: string[] = [];
          for (let step = 1; step <= sequence.skipCount; step += 1) {
            const skippedIndex = mod(
              state.currentPlayerIndex + state.direction * step,
              state.players.length
            );
            const skippedPlayer = state.players[skippedIndex];
            if (skippedPlayer !== undefined) {
              skippedPlayerIds.push(skippedPlayer.id);
            }
          }

          nextPlayerIndex = mod(
            state.currentPlayerIndex + state.direction * (1 + sequence.skipCount),
            state.players.length
          );

          events.push({
            type: "PLAYERS_SKIPPED",
            actorPlayerId: player.id,
            skippedPlayerIds
          });
        }

        applyNonWinningZeroHand();
        applyPostTurnKadi();
        break;
      }

      case "KICKBACK": {
        const isOddReverse = sequence.reverseCount % 2 === 1;
        nextDirection = isOddReverse
          ? ((state.direction * -1) as TurnDirection)
          : state.direction;

        events.push({
          type: "DIRECTION_REVERSED",
          actorPlayerId: player.id,
          direction: nextDirection,
          reverseCount: sequence.reverseCount
        });

        if (bombRedirect === "KICKBACK" && state.pendingBomb !== null) {
          nextPlayerIndex = mod(
            state.currentPlayerIndex + nextDirection,
            state.players.length
          );
          const targetPlayer = state.players[nextPlayerIndex];
          nextPendingBomb = {
            ...state.pendingBomb,
            sourcePlayerId: player.id
          };
          nextPhase = "AWAITING_BOMB_RESPONSE";

          events.push({
            type: "BOMB_REDIRECTED",
            playerId: player.id,
            method: "KICKBACK",
            drawCount: state.pendingBomb.drawCount,
            targetPlayerId: targetPlayer?.id ?? ""
          });
        } else if (state.players.length === 2 && isOddReverse) {
          nextPlayerIndex = state.currentPlayerIndex;
        } else {
          nextPlayerIndex = mod(
            state.currentPlayerIndex + nextDirection,
            state.players.length
          );
        }

        applyNonWinningZeroHand();
        applyPostTurnKadi();
        break;
      }

      case "BOMB": {
        const stacked = state.pendingBomb !== null;
        let newDrawCount: number;

        if (state.rules.bombAccumulation === "TOP_CARD_ONLY") {
          newDrawCount = sequence.lastCardPenalty;
        } else if (stacked && state.pendingBomb !== null) {
          newDrawCount =
            state.rules.bombAccumulation === "CUMULATIVE"
              ? state.pendingBomb.drawCount + sequence.totalPenalty
              : sequence.totalPenalty;
        } else {
          newDrawCount = sequence.totalPenalty;
        }

        nextPendingBomb = {
          drawCount: newDrawCount,
          lastRank: sequence.lastBombRank,
          sourcePlayerId: player.id
        };
        nextPhase = "AWAITING_BOMB_RESPONSE";

        events.push({
          type: "BOMB_APPLIED",
          playerId: player.id,
          drawCount: newDrawCount,
          lastRank: sequence.lastBombRank,
          stacked
        });

        applyNonWinningZeroHand();
        applyPostTurnKadi();
        break;
      }

      case "ACE": {
        const power = sequence.acePower;

        if (isBombBlock) {
          nextPendingBomb = null;
          events.push({ type: "BOMB_BLOCKED", playerId: player.id });

          const grantsSuitChoice =
            state.rules.bombAceBlockBehavior === "ALWAYS_CHOOSE_SUIT" || power >= 2;

          if (grantsSuitChoice) {
            nextPhase = "CHOOSING_SUIT";
            nextPendingSuitChoice = {
              playerId: player.id,
              reason: "BOMB_BLOCK",
              allowRankRequest: false,
              afterSelection: "ADVANCE_TURN"
            };
            nextPlayerIndex = state.currentPlayerIndex;
          } else {
            nextPhase = "PLAYING";
            nextActiveSuit = sequence.endsOnSuit ?? state.activeSuit;
          }
        } else if (isRequestCounter) {
          if (power === 1) {
            nextActiveSuit = state.activeCardRequest?.suit ?? state.activeSuit;
            nextPhase = "PLAYING";
            events.push({
              type: "REQUEST_COUNTERED",
              playerId: player.id,
              outcome: "STRIP_RANK",
              retainedSuit: nextActiveSuit
            });
          } else {
            const allowDouble = power >= 3;
            nextPhase = "CHOOSING_SUIT";
            nextPendingSuitChoice = {
              playerId: player.id,
              reason: "REQUEST_COUNTER",
              allowRankRequest: allowDouble,
              afterSelection: "ADVANCE_TURN"
            };
            nextPlayerIndex = state.currentPlayerIndex;
            events.push({
              type: "REQUEST_COUNTERED",
              playerId: player.id,
              outcome: allowDouble ? "NEW_DOUBLE_REQUEST" : "NEW_SUIT_REQUEST"
            });
          }
        } else {
          const allowDouble =
            power >= 2 &&
            (state.rules.aceOfSpadesSpecial || state.rules.allowMultiAceCombos);

          nextPhase = "CHOOSING_SUIT";
          nextPendingSuitChoice = {
            playerId: player.id,
            reason: "NORMAL_ACE",
            allowRankRequest: allowDouble,
            afterSelection: "ADVANCE_TURN"
          };
          nextPlayerIndex = state.currentPlayerIndex;
        }

        applyNonWinningZeroHand();

        if (nextPhase === "CHOOSING_SUIT") {
          reconcileExistingKadiStatus();
          if (
            action.declareKadi === true &&
            updatedPlayer.hand.length > 0 &&
            !updatedPlayer.hasDeclaredKadi
          ) {
            updatedPlayer = {
              ...updatedPlayer,
              hasDeclaredKadi: true
            };
            events.push({ type: "KADI_DECLARED", playerId: player.id });
          }
        } else {
          applyPostTurnKadi();
        }
        break;
      }
    }
  }

  const nextState: InternalGameState = {
    ...state,
    revision: nextRevision,
    prng: nextPrng,
    phase: nextPhase,
    drawPile: nextDrawPile,
    discardPile: nextDiscardPile,
    deckCycle: nextDeckCycle,
    players: replacePlayer(state.players, playerIndex, updatedPlayer),
    currentPlayerIndex: nextPlayerIndex,
    direction: nextDirection,
    activeSuit: nextActiveSuit,
    activeCardRequest: nextActiveCardRequest,
    openColor: nextOpenColor,
    pendingBomb: nextPendingBomb,
    pendingSuitChoice: nextPendingSuitChoice,
    kadiWindow: nextKadiWindow,
    consecutiveForcedPasses: 0,
    winnerId: nextWinnerId,
    endReason: nextEndReason
  };

  return commitAccepted(nextState, action, events);
}

function handleChooseSuit(
  state: InternalGameState,
  playerIndex: number,
  player: PlayerState,
  action: ChooseSuitAction
): EngineResult {
  if (state.phase !== "CHOOSING_SUIT" || state.pendingSuitChoice === null) {
    return makeError(
      "INVALID_PHASE",
      `Cannot choose a suit during phase ${state.phase}.`
    );
  }

  if (state.pendingSuitChoice.playerId !== player.id) {
    return makeError(
      "NOT_YOUR_TURN",
      "Only the player who played the Ace may choose the suit."
    );
  }

  const requestedRank = action.rank ?? null;
  if (requestedRank !== null) {
    if (!state.pendingSuitChoice.allowRankRequest) {
      return makeError(
        "INVALID_REQUEST",
        "This Ace play only grants a Suit request (not a Rank/Double Request)."
      );
    }
    if (!isRequestableRank(requestedRank)) {
      return makeError(
        "INVALID_REQUEST",
        `Rank "${requestedRank}" cannot be requested (Aces and Jokers are excluded).`
      );
    }
  }

  const nextRevision = state.revision + 1;
  const nextActiveCardRequest: ActiveCardRequest | null =
    requestedRank !== null
      ? {
          kind: "SUIT_AND_RANK",
          suit: action.suit,
          rank: requestedRank,
          sourcePlayerId: player.id
        }
      : null;

  const events: DomainEvent[] = [
    {
      type: "SUIT_CHANGED",
      playerId: player.id,
      suit: action.suit,
      reason: state.pendingSuitChoice.reason,
      ...(requestedRank !== null ? { requestedRank } : {})
    }
  ];

  const nextPlayerIndex = mod(
    state.currentPlayerIndex + state.direction,
    state.players.length
  );

  const nextState: InternalGameState = {
    ...state,
    revision: nextRevision,
    phase: "PLAYING",
    activeSuit: action.suit,
    activeCardRequest: nextActiveCardRequest,
    openColor: null,
    pendingSuitChoice: null,
    currentPlayerIndex: nextPlayerIndex,
    kadiWindow: maybeOpenKadiWindow(player, nextRevision, state.rules),
    consecutiveForcedPasses: 0
  };

  void playerIndex;

  return commitAccepted(nextState, action, events);
}

function handleDrawCard(
  state: InternalGameState,
  playerIndex: number,
  player: PlayerState,
  action: DrawCardAction,
  random?: RandomSource
): EngineResult {
  if (state.phase !== "PLAYING" && state.phase !== "AWAITING_BOMB_RESPONSE") {
    return makeError(
      "INVALID_PHASE",
      `Cannot draw cards during phase ${state.phase}.`
    );
  }

  const currentPlayer = getCurrentPlayer(state);
  if (currentPlayer.id !== player.id) {
    return makeError("NOT_YOUR_TURN", "It is not your turn.");
  }

  const nextRevision = state.revision + 1;
  const events: DomainEvent[] = [];

  const isBombDraw = state.phase === "AWAITING_BOMB_RESPONSE";
  const requestedCount = isBombDraw ? (state.pendingBomb?.drawCount ?? 0) : 1;

  if (isBombDraw && state.pendingBomb === null) {
    throw new Error(
      "Engine invariant violated: AWAITING_BOMB_RESPONSE without pendingBomb."
    );
  }

  const drawResult = drawCardsFromPile({
    drawPile: state.drawPile,
    discardPile: state.discardPile,
    deckCycle: state.deckCycle,
    prng: state.prng,
    playerId: player.id,
    requestedCount,
    random
  });

  events.push(...drawResult.events);

  const nextHand = [...player.hand, ...drawResult.drawn];
  const receivedCards = drawResult.drawn.length > 0;
  let nextIsCardless = nextHand.length === 0;
  let nextHasDeclaredKadi = player.hasDeclaredKadi;
  let nextConsecutiveForcedPasses = state.consecutiveForcedPasses;

  if (isBombDraw) {
    events.push({
      type: "CARDS_DRAWN",
      playerId: player.id,
      count: drawResult.drawn.length,
      reason: "BOMB"
    });
    if (player.isCardless && receivedCards) {
      nextIsCardless = false;
      events.push({ type: "PLAYER_CLEARED_CARDLESS", playerId: player.id });
    }
    if (nextHasDeclaredKadi && receivedCards) {
      nextHasDeclaredKadi = false;
      events.push({ type: "KADI_RESET", playerId: player.id });
    }
    nextConsecutiveForcedPasses = 0;
  } else if (player.isCardless) {
    if (receivedCards) {
      nextIsCardless = false;
      events.push({
        type: "CARDS_DRAWN",
        playerId: player.id,
        count: drawResult.drawn.length,
        reason: "CARDLESS"
      });
      events.push({ type: "PLAYER_CLEARED_CARDLESS", playerId: player.id });
      nextConsecutiveForcedPasses = 0;
    } else {
      nextIsCardless = true;
      events.push({ type: "PLAYER_PASSED_CARDLESS", playerId: player.id });
      nextConsecutiveForcedPasses += 1;
    }
  } else {
    events.push({
      type: "CARDS_DRAWN",
      playerId: player.id,
      count: drawResult.drawn.length,
      reason: "VOLUNTARY"
    });
    if (receivedCards) {
      if (nextHasDeclaredKadi) {
        nextHasDeclaredKadi = false;
        events.push({ type: "KADI_RESET", playerId: player.id });
      }
      nextConsecutiveForcedPasses = 0;
    } else {
      nextConsecutiveForcedPasses += 1;
    }
  }

  const updatedPlayer: PlayerState = {
    ...player,
    hand: nextHand,
    isCardless: nextIsCardless,
    hasDeclaredKadi: nextHasDeclaredKadi,
    hasTakenTurn: true
  };

  const stalled = nextConsecutiveForcedPasses >= state.players.length;
  const nextPhase = stalled ? "ROUND_OVER" : "PLAYING";
  const nextEndReason = stalled ? "STALLED" : null;
  const nextPlayerIndex = stalled
    ? state.currentPlayerIndex
    : mod(state.currentPlayerIndex + state.direction, state.players.length);

  if (stalled) {
    events.push({
      type: "ROUND_STALLED",
      reason: "EXHAUSTED_DECK_NO_PROGRESS"
    });
  }

  const nextKadiWindow = stalled
    ? null
    : maybeOpenKadiWindow(updatedPlayer, nextRevision, state.rules);

  const nextState: InternalGameState = {
    ...state,
    revision: nextRevision,
    prng: drawResult.prng,
    phase: nextPhase,
    drawPile: drawResult.drawPile,
    discardPile: drawResult.discardPile,
    deckCycle: drawResult.deckCycle,
    players: replacePlayer(state.players, playerIndex, updatedPlayer),
    currentPlayerIndex: nextPlayerIndex,
    activeCardRequest: stalled ? null : state.activeCardRequest,
    openColor: stalled ? null : state.openColor,
    pendingBomb: null,
    pendingSuitChoice: null,
    kadiWindow: nextKadiWindow,
    consecutiveForcedPasses: nextConsecutiveForcedPasses,
    winnerId: null,
    endReason: nextEndReason
  };

  return commitAccepted(nextState, action, events);
}