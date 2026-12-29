import { expect } from "vitest";
import {
  type ActiveCardRequest,
  type Card,
  type EngineErrorCode,
  type EngineErrorResult,
  type EngineResult,
  type EngineSuccessResult,
  type GamePhase,
  type InternalGameState,
  type JokerColor,
  type KadiDeclarationWindow,
  type PendingBomb,
  type PendingSuitChoice,
  type PlayerState,
  type RulesConfig,
  type Suit,
  type TurnDirection,
  STANDARD_DECK_SIZE,
  assertCardById,
  createPrngState,
  createStandardDeck,
  isValidCompleteDeck,
  resolveRulesConfig
} from "../src";

export interface FixturePlayerInput {
  readonly id: string;
  readonly nickname?: string;
  readonly hand: readonly string[];
  readonly isConnected?: boolean;
  readonly isCardless?: boolean;
  readonly hasDeclaredKadi?: boolean;
  /** Defaults to `true` in synthetic mid-game fixtures; pass `false` to test unplayed seats. */
  readonly hasTakenTurn?: boolean;
}

export interface BuildStateOptions {
  readonly players: readonly FixturePlayerInput[];
  readonly discardPile: readonly string[];
  readonly drawPile?: readonly string[];
  readonly deckCycle?: number;
  readonly overflowPlayerIndex?: number;
  readonly activeSuit?: Suit;
  readonly activeCardRequest?: ActiveCardRequest | null;
  readonly openColor?: JokerColor | null;
  readonly currentPlayerIndex?: number;
  readonly direction?: TurnDirection;
  readonly phase?: GamePhase;
  readonly pendingBomb?: PendingBomb | null;
  readonly pendingSuitChoice?: PendingSuitChoice | null;
  readonly kadiWindow?: KadiDeclarationWindow | null;
  readonly rules?: Partial<RulesConfig>;
  readonly seed?: number | string;
  readonly revision?: number;
}

export function buildState(options: BuildStateOptions): InternalGameState {
  const usedIds = new Set<string>();
  const claim = (id: string): Card => {
    if (usedIds.has(id)) {
      throw new Error(`Fixture error: card "${id}" assigned more than once.`);
    }
    usedIds.add(id);
    return assertCardById(id);
  };

  const discardCards = options.discardPile.map(claim);
  if (discardCards.length === 0) {
    throw new Error("Fixture error: discardPile must contain at least one card.");
  }

  const playerHands: Card[][] = options.players.map((player) =>
    player.hand.map(claim)
  );

  const explicitDrawCards = options.drawPile?.map(claim);
  const unusedCards = createStandardDeck().filter((card) => !usedIds.has(card.id));

  let drawPile: Card[];
  if (explicitDrawCards !== undefined) {
    drawPile = explicitDrawCards;
    if (unusedCards.length > 0) {
      const targetIndex =
        options.overflowPlayerIndex ?? options.players.length - 1;
      const targetHand = playerHands[targetIndex];
      if (targetHand === undefined) {
        throw new Error(`Invalid overflowPlayerIndex: ${targetIndex}`);
      }
      targetHand.push(...unusedCards);
    }
  } else {
    drawPile = unusedCards;
  }

  const players: PlayerState[] = options.players.map((input, index) => {
    const hand = playerHands[index] ?? [];
    return {
      id: input.id,
      nickname: input.nickname ?? input.id,
      hand,
      isConnected: input.isConnected ?? true,
      isCardless: input.isCardless ?? hand.length === 0,
      hasDeclaredKadi: input.hasDeclaredKadi ?? false,
      hasTakenTurn: input.hasTakenTurn ?? true
    };
  });

  const topDiscard = discardCards[discardCards.length - 1] as Card;
  const inferredSuit: Suit =
    options.activeSuit ??
    (topDiscard.suit !== null ? topDiscard.suit : "HEARTS");

  const state: InternalGameState = {
    revision: options.revision ?? 0,
    prng: createPrngState(options.seed ?? 42),
    processedActions: [],
    phase: options.phase ?? "PLAYING",
    rules: resolveRulesConfig(options.rules),
    drawPile,
    discardPile: discardCards,
    deckCycle: options.deckCycle ?? 1,
    players,
    currentPlayerIndex: options.currentPlayerIndex ?? 0,
    direction: options.direction ?? 1,
    activeSuit: inferredSuit,
    activeCardRequest: options.activeCardRequest ?? null,
    openColor: options.openColor ?? null,
    pendingBomb: options.pendingBomb ?? null,
    pendingSuitChoice: options.pendingSuitChoice ?? null,
    kadiWindow: options.kadiWindow ?? null,
    consecutiveForcedPasses: 0,
    winnerId: null,
    endReason: null
  };

  assertCoreInvariants(state);
  return state;
}

export function collectAllCards(state: InternalGameState): Card[] {
  return [
    ...state.drawPile,
    ...state.discardPile,
    ...state.players.flatMap((player) => player.hand)
  ];
}

export function assert54CardConservation(state: InternalGameState): void {
  const allCards = collectAllCards(state);
  expect(allCards).toHaveLength(STANDARD_DECK_SIZE);
  expect(isValidCompleteDeck(allCards)).toBe(true);
}

export function assertCoreInvariants(state: InternalGameState): void {
  assert54CardConservation(state);
  expect(state.discardPile.length).toBeGreaterThanOrEqual(1);
  expect(state.deckCycle).toBeGreaterThanOrEqual(1);
  expect(state.currentPlayerIndex).toBeGreaterThanOrEqual(0);
  expect(state.currentPlayerIndex).toBeLessThan(state.players.length);

  // activeCardRequest and openColor are mutually exclusive
  expect(state.activeCardRequest !== null && state.openColor !== null).toBe(false);

  if (state.phase !== "ROUND_OVER") {
    for (const player of state.players) {
      expect(player.isCardless).toBe(player.hand.length === 0);
    }
    expect(state.winnerId).toBeNull();
    expect(state.endReason).toBeNull();
  } else {
    expect(state.endReason).not.toBeNull();
    expect(state.activeCardRequest).toBeNull();
    expect(state.openColor).toBeNull();
    if (state.endReason === "WIN") {
      expect(state.winnerId).not.toBeNull();
      if (state.rules.cardlessBlocksWin) {
        const otherCardless = state.players.some(
          (p) => p.id !== state.winnerId && p.isCardless
        );
        expect(otherCardless).toBe(false);
      }
      if (state.rules.requireAllPlayersPlayedToWin) {
        expect(state.players.every((p) => p.hasTakenTurn)).toBe(true);
      }
    } else {
      expect(state.winnerId).toBeNull();
    }
  }

  if (state.phase === "AWAITING_BOMB_RESPONSE") {
    expect(state.pendingBomb).not.toBeNull();
    expect(state.pendingSuitChoice).toBeNull();
    expect(state.activeCardRequest).toBeNull();
    expect(state.openColor).toBeNull();
  } else if (state.phase === "CHOOSING_SUIT") {
    expect(state.pendingSuitChoice).not.toBeNull();
    expect(state.pendingBomb).toBeNull();
    expect(state.activeCardRequest).toBeNull();
    expect(state.openColor).toBeNull();
  } else if (state.phase === "PLAYING") {
    expect(state.pendingBomb).toBeNull();
    expect(state.pendingSuitChoice).toBeNull();
  }
}

export function expectAccepted(result: EngineResult): EngineSuccessResult {
  if (!result.ok) {
    throw new Error(
      `Expected action to be accepted, but got ${result.code}: ${result.message}`
    );
  }
  assertCoreInvariants(result.state);
  return result;
}

export function expectRejected(
  result: EngineResult,
  expectedCode?: EngineErrorCode
): EngineErrorResult {
  if (result.ok) {
    throw new Error(
      `Expected action to be rejected${expectedCode ? ` with ${expectedCode}` : ""}, but it was accepted.`
    );
  }
  if (expectedCode !== undefined) {
    expect(result.code).toBe(expectedCode);
  }
  return result;
}