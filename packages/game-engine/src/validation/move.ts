import type { EngineErrorCode } from "../actions/types";
import {
  doesCardMatchColor,
  doesCardMatchRank,
  doesCardMatchSuit,
  getSuitColor,
  isAceCard,
  isBombCard,
  isJokerCard,
  isQuestionCard,
  isStandardCard
} from "../cards/helpers";
import type { Card } from "../cards/types";
import type { InternalGameState, PlayerState } from "../state/types";
import {
  type ValidatedSequence,
  canStackBombRank,
  classifySequence
} from "./sequence";

export type BombRedirectKind = "KICKBACK" | "SELF_JUMP";

export type WinBlockedReason = "CARDLESS_PLAYER" | "UNPLAYED_PLAYER";

export interface ValidatedMove {
  readonly sequence: ValidatedSequence;
  readonly playedCards: readonly Card[];
  readonly remainingHand: readonly Card[];
  readonly isBombBlock: boolean;
  readonly bombRedirect: BombRedirectKind | null;
  readonly isRequestCounter: boolean;
  readonly isJokerRequestDefense: boolean;
  readonly wouldWin: boolean;
  /** Non-null when an otherwise valid Kadi finish is blocked into going cardless. */
  readonly winBlockedReason: WinBlockedReason | null;
}

export type MoveValidationResult =
  | { readonly ok: true; readonly move: ValidatedMove }
  | { readonly ok: false; readonly code: EngineErrorCode; readonly message: string };

export function getTopDiscard(state: InternalGameState): Card {
  const top = state.discardPile[state.discardPile.length - 1];
  if (top === undefined) {
    throw new Error("Engine invariant violated: discardPile cannot be empty.");
  }
  return top;
}

export function getCurrentPlayer(state: InternalGameState): PlayerState {
  const player = state.players[state.currentPlayerIndex];
  if (player === undefined) {
    throw new Error(
      `Engine invariant violated: invalid currentPlayerIndex ${state.currentPlayerIndex}.`
    );
  }
  return player;
}

export function isFinishingSequence(sequence: ValidatedSequence): boolean {
  return sequence.kind === "PLAIN_SET" || sequence.kind === "QUESTION_ANSWERED";
}

export function isBlockedByOtherCardlessPlayer(
  state: InternalGameState,
  actingPlayerId: string
): boolean {
  if (!state.rules.cardlessBlocksWin) {
    return false;
  }
  return state.players.some(
    (player) => player.id !== actingPlayerId && player.isCardless
  );
}

/**
 * Returns true if any other player at the table has not yet played or drawn
 * at least once in this round (e.g. skipped by Jump or bypassed by Kickback).
 */
export function isBlockedByUnplayedPlayer(
  state: InternalGameState,
  actingPlayerId: string
): boolean {
  if (!state.rules.requireAllPlayersPlayedToWin) {
    return false;
  }
  return state.players.some(
    (player) => player.id !== actingPlayerId && !player.hasTakenTurn
  );
}

/**
 * Resolves whether a table-level win gate currently prevents `actingPlayerId`
 * from winning the round (allowing them to play out and go cardless, or draw).
 */
export function getWinBlockReason(
  state: InternalGameState,
  actingPlayerId: string
): WinBlockedReason | null {
  if (isBlockedByOtherCardlessPlayer(state, actingPlayerId)) {
    return "CARDLESS_PLAYER";
  }
  if (isBlockedByUnplayedPlayer(state, actingPlayerId)) {
    return "UNPLAYED_PLAYER";
  }
  return null;
}

/**
 * Checks whether a K or J card matches the top bomb when redirecting under SAME_RANK rules.
 * Under CROSS_STACK ("Bomb ni Bomb"), any K or J can redirect without matching suit.
 */
function canRedirectBombWithActionCard(
  firstCard: Card,
  state: InternalGameState
): boolean {
  if (state.rules.bombStacking === "CROSS_STACK") {
    return true;
  }

  const topDiscard = getTopDiscard(state);
  if (isJokerCard(topDiscard)) {
    return isStandardCard(firstCard) && getSuitColor(firstCard.suit) === topDiscard.jokerColor;
  }

  return doesCardMatchSuit(firstCard, state.activeSuit);
}

/**
 * Checks whether `card` can legally open a play during `PLAYING` against the
 * current table (`activeCardRequest`, `openColor`, `activeSuit`, and `topDiscard`).
 */
export function canCardMatchTable(card: Card, state: InternalGameState): boolean {
  // 1. Active Double Request lock ("Card Lock"): requires exact suit + rank
  //    (Ace & pure Joker counters are handled directly inside validatePlayMove)
  if (state.activeCardRequest !== null) {
    return (
      isStandardCard(card) &&
      card.suit === state.activeCardRequest.suit &&
      card.rank === state.activeCardRequest.rank
    );
  }

  // 2. Aces are always wild in normal play
  if (isAceCard(card)) {
    return true;
  }

  const topDiscard = getTopDiscard(state);

  // 3. Nairobi Street ("Bomb ni Bomb"): when a Joker is on top of the discard pile,
  //    any bomb card (2, 3, or Joker of any suit/color) can be played on it.
  if (
    state.rules.allowAnyBombOnTopJoker &&
    isJokerCard(topDiscard) &&
    isBombCard(card)
  ) {
    return true;
  }

  // 4. Open Joker color (after a 2-Joker defense nullifies a Double Request)
  if (state.openColor !== null) {
    return doesCardMatchColor(card, state.openColor);
  }

  // 5. Free Mixed Question mode: any Q or 8 can open on an unanswered Q or 8
  if (
    state.rules.questionChainMode === "FREE_MIXED" &&
    isQuestionCard(topDiscard) &&
    isQuestionCard(card)
  ) {
    return true;
  }

  // 6. Standard suit/color or rank match
  return (
    doesCardMatchSuit(card, state.activeSuit) ||
    doesCardMatchRank(card, topDiscard)
  );
}

/**
 * Full move validation against the live `InternalGameState`.
 */
export function validatePlayMove(
  state: InternalGameState,
  player: PlayerState,
  cardIds: readonly string[]
): MoveValidationResult {
  if (state.phase === "ROUND_OVER") {
    return {
      ok: false,
      code: "ROUND_ALREADY_OVER",
      message: "The round has already ended."
    };
  }

  if (state.phase !== "PLAYING" && state.phase !== "AWAITING_BOMB_RESPONSE") {
    return {
      ok: false,
      code: "INVALID_PHASE",
      message: `Cannot play cards during phase ${state.phase}.`
    };
  }

  const currentPlayer = getCurrentPlayer(state);
  if (currentPlayer.id !== player.id) {
    return {
      ok: false,
      code: "NOT_YOUR_TURN",
      message: "It is not your turn."
    };
  }

  if (player.isCardless) {
    return {
      ok: false,
      code: "CARDLESS_MUST_DRAW",
      message: "Cardless players must draw a card on their turn."
    };
  }

  if (cardIds.length === 0) {
    return {
      ok: false,
      code: "EMPTY_PLAY",
      message: "Select at least one card to play."
    };
  }

  const handById = new Map<string, Card>(player.hand.map((card) => [card.id, card]));
  const playedIdSet = new Set<string>();
  const playedCards: Card[] = [];

  for (const cardId of cardIds) {
    if (playedIdSet.has(cardId)) {
      return {
        ok: false,
        code: "DUPLICATE_CARD_IN_PLAY",
        message: `Card "${cardId}" was submitted more than once in the same play.`
      };
    }

    const card = handById.get(cardId);
    if (card === undefined) {
      return {
        ok: false,
        code: "CARD_NOT_IN_HAND",
        message: `Card "${cardId}" is not in player's hand.`
      };
    }

    playedIdSet.add(cardId);
    playedCards.push(card);
  }

  const classified = classifySequence(playedCards, state.rules);
  if (!classified.ok) {
    return {
      ok: false,
      code: "INVALID_SEQUENCE",
      message: classified.message
    };
  }

  const { sequence } = classified;
  const firstCard = playedCards[0] as Card;
  let isBombBlock = false;
  let bombRedirect: BombRedirectKind | null = null;
  let isRequestCounter = false;
  let isJokerRequestDefense = false;

  if (state.phase === "AWAITING_BOMB_RESPONSE") {
    if (state.pendingBomb === null) {
      throw new Error(
        "Engine invariant violated: AWAITING_BOMB_RESPONSE without pendingBomb."
      );
    }

    if (sequence.kind === "ACE") {
      isBombBlock = true;
    } else if (sequence.kind === "BOMB") {
      const canStackOnTopJoker =
        state.rules.allowAnyBombOnTopJoker &&
        state.pendingBomb.lastRank === "JOKER" &&
        isBombCard(firstCard);

      if (
        !isBombCard(firstCard) ||
        (!canStackOnTopJoker &&
          !canStackBombRank(state.pendingBomb.lastRank, firstCard.rank, state.rules))
      ) {
        return {
          ok: false,
          code: "MUST_RESPOND_TO_BOMB",
          message: `You must stack a compatible bomb (${state.pendingBomb.lastRank}), block with an Ace, or draw ${state.pendingBomb.drawCount}.`
        };
      }
    } else if (sequence.kind === "KICKBACK" && state.rules.allowBombKickback) {
      if (!canRedirectBombWithActionCard(firstCard, state)) {
        return {
          ok: false,
          code: "MUST_RESPOND_TO_BOMB",
          message:
            "Under Same-Rank bomb rules, a Kickback (K) must match the active bomb's suit/color."
        };
      }
      bombRedirect = "KICKBACK";
    } else if (sequence.kind === "JUMP" && state.rules.allowBombJump) {
      if (!canRedirectBombWithActionCard(firstCard, state)) {
        return {
          ok: false,
          code: "MUST_RESPOND_TO_BOMB",
          message:
            "Under Same-Rank bomb rules, a Self-Jump (J) must match the active bomb's suit/color."
        };
      }
      bombRedirect = "SELF_JUMP";
    } else {
      return {
        ok: false,
        code: "MUST_RESPOND_TO_BOMB",
        message: `An active bomb (+${state.pendingBomb.drawCount}) must be stacked, deflected, blocked with an Ace, or drawn.`
      };
    }
  } else if (state.activeCardRequest !== null) {
    // Active Double Request ("Card Lock") defense & fulfillment rules
    if (sequence.kind === "ACE") {
      isRequestCounter = true;
    } else if (
      state.rules.jokerDefendsAceRequest &&
      sequence.kind === "BOMB" &&
      sequence.allJokers
    ) {
      isRequestCounter = true;
      isJokerRequestDefense = true;
    } else if (!canCardMatchTable(firstCard, state)) {
      return {
        ok: false,
        code: "TABLE_MISMATCH",
        message: `Active card lock requires ${state.activeCardRequest.rank} of ${state.activeCardRequest.suit}, or an Ace/Joker counter.`
      };
    }
  } else {
    if (!canCardMatchTable(firstCard, state)) {
      const topIsJokerWithOpenBombs =
        state.rules.allowAnyBombOnTopJoker && isJokerCard(getTopDiscard(state));

      return {
        ok: false,
        code: "TABLE_MISMATCH",
        message:
          state.openColor !== null
            ? topIsJokerWithOpenBombs
              ? `Table is open to ${state.openColor} cards, any Bomb (2, 3, Joker), or an Ace.`
              : `Table is open to ${state.openColor} cards or an Ace.`
            : topIsJokerWithOpenBombs
              ? "Top card is a Joker — match the active suit, play any Bomb (2, 3, Joker), or play an Ace."
              : "The first card does not match the active suit or top discard rank."
      };
    }
  }

  const remainingHand = player.hand.filter((card) => !playedIdSet.has(card.id));
  const obeysWinStackRule =
    state.rules.winCondition === "STACK_ALLOWED" || playedCards.length === 1;
  const qualifiesForFinish =
    remainingHand.length === 0 &&
    player.hasDeclaredKadi &&
    isFinishingSequence(sequence) &&
    obeysWinStackRule;
  const winBlockedReason = qualifiesForFinish
    ? getWinBlockReason(state, player.id)
    : null;
  const wouldWin = qualifiesForFinish && winBlockedReason === null;

  return {
    ok: true,
    move: {
      sequence,
      playedCards,
      remainingHand,
      isBombBlock,
      bombRedirect,
      isRequestCounter,
      isJokerRequestDefense,
      wouldWin,
      winBlockedReason
    }
  };
}

/**
 * Validates whether `cardIds` is BOTH a legal play against the current table
 * AND an immediate round-winning finish.
 */
export function validateWinningMove(
  state: InternalGameState,
  player: PlayerState,
  cardIds: readonly string[]
): MoveValidationResult {
  const result = validatePlayMove(state, player, cardIds);
  if (!result.ok) {
    return result;
  }

  if (!result.move.wouldWin) {
    if (result.move.remainingHand.length > 0) {
      return {
        ok: false,
        code: "INVALID_SEQUENCE",
        message: "A winning move must play all remaining cards in your hand."
      };
    }
    if (
      state.rules.winCondition === "SINGLE_CARD_ONLY" &&
      result.move.playedCards.length > 1
    ) {
      return {
        ok: false,
        code: "INVALID_SEQUENCE",
        message: "Under Single-Card Win rules, you cannot win with a multi-card stack."
      };
    }
    if (!isFinishingSequence(result.move.sequence)) {
      return {
        ok: false,
        code: "INVALID_SEQUENCE",
        message: "You can only win by finishing on a plain card."
      };
    }
    if (!player.hasDeclaredKadi) {
      return {
        ok: false,
        code: "INVALID_KADI_HAND",
        message: "You must declare Niko Kadi before your winning turn."
      };
    }
    if (result.move.winBlockedReason === "UNPLAYED_PLAYER") {
      return {
        ok: false,
        code: "INVALID_SEQUENCE",
        message:
          "Cannot win until every player has played or drawn at least once — you may play out and go cardless, or draw."
      };
    }
    return {
      ok: false,
      code: "INVALID_SEQUENCE",
      message:
        "Cannot win while another player is cardless — you may play out and go cardless, or draw."
    };
  }

  return result;
}