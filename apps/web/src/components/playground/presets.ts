import {
  type Card,
  type GamePhase,
  type InternalGameState,
  type PendingBomb,
  type PlayerState,
  type RulesConfig,
  type Suit,
  assertCardById,
  createGame,
  createPrngState,
  createStandardDeck,
  resolveRulesConfig
} from "@kadi/game-engine";

export interface PlaygroundPreset {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly build: (rules: RulesConfig, seed: string) => InternalGameState;
}

interface CustomFixtureOptions {
  readonly players: readonly {
    readonly id: string;
    readonly nickname: string;
    readonly hand: readonly string[];
    readonly isCardless?: boolean;
    readonly hasDeclaredKadi?: boolean;
  }[];
  readonly discardPile: readonly string[];
  readonly drawPile?: readonly string[];
  readonly overflowPlayerIndex?: number;
  readonly activeSuit?: Suit;
  readonly phase?: GamePhase;
  readonly pendingBomb?: PendingBomb | null;
  readonly rules: RulesConfig;
  readonly seed: string;
}

function buildConservingState(options: CustomFixtureOptions): InternalGameState {
  const usedIds = new Set<string>();
  const claim = (id: string): Card => {
    if (usedIds.has(id)) {
      throw new Error(`Duplicate card "${id}" in playground preset.`);
    }
    usedIds.add(id);
    return assertCardById(id);
  };

  const discardCards = options.discardPile.map(claim);
  const hands: Card[][] = options.players.map((p) => p.hand.map(claim));
  const explicitDraw = options.drawPile?.map(claim);
  const unused = createStandardDeck().filter((card) => !usedIds.has(card.id));

  let drawPile: Card[];
  if (explicitDraw !== undefined) {
    drawPile = explicitDraw;
    if (unused.length > 0) {
      const overflowIdx = options.overflowPlayerIndex ?? options.players.length - 1;
      const targetHand = hands[overflowIdx];
      if (targetHand !== undefined) {
        targetHand.push(...unused);
      }
    }
  } else {
    drawPile = unused;
  }

  const players: PlayerState[] = options.players.map((p, idx) => {
    const hand = hands[idx] ?? [];
    return {
      id: p.id,
      nickname: p.nickname,
      hand,
      isConnected: true,
      isCardless: p.isCardless ?? hand.length === 0,
      hasDeclaredKadi: p.hasDeclaredKadi ?? false
    };
  });

  const topDiscard = discardCards[discardCards.length - 1];
  const activeSuit: Suit =
    options.activeSuit ??
    (topDiscard !== undefined && topDiscard.suit !== null ? topDiscard.suit : "HEARTS");

  return {
    revision: 0,
    prng: createPrngState(options.seed),
    processedActions: [],
    phase: options.phase ?? "PLAYING",
    rules: resolveRulesConfig(options.rules),
    drawPile,
    discardPile: discardCards,
    deckCycle: 1,
    players,
    currentPlayerIndex: 0,
    direction: 1,
    activeSuit,
    activeCardRequest: null,
    openColor: null,
    pendingBomb: options.pendingBomb ?? null,
    pendingSuitChoice: null,
    kadiWindow: null,
    consecutiveForcedPasses: 0,
    winnerId: null,
    endReason: null
  };
}

export function createStandardRound(
  playerCount: number,
  seed: string,
  rules: RulesConfig
): InternalGameState {
  const names = ["Amina", "Brian", "Chidi", "Dora", "Eli", "Faith"];
  const players = Array.from({ length: playerCount }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: names[idx] ?? `Player ${idx + 1}`
  }));

  return createGame({
    players,
    seed,
    rules
  });
}

export const PLAYGROUND_PRESETS: readonly PlaygroundPreset[] = [
  {
    id: "question-chain",
    label: "Question Chain",
    description: "P1 holds Q♥ -> 8♥ -> 5♥ -> 5♣ on 4♥, plus a 9♠ to leave a valid Kadi hand.",
    build: (rules, seed) =>
      buildConservingState({
        players: [
          {
            id: "p1",
            nickname: "Amina",
            hand: ["Q_HEARTS", "8_HEARTS", "5_HEARTS", "5_CLUBS", "9_SPADES"]
          },
          { id: "p2", nickname: "Brian", hand: ["6_CLUBS", "Q_CLUBS", "A_DIAMONDS", "7_SPADES"] },
          { id: "p3", nickname: "Chidi", hand: ["4_SPADES", "10_CLUBS", "J_CLUBS", "K_CLUBS"] }
        ],
        discardPile: ["4_HEARTS"],
        rules,
        seed
      })
  },
  {
    id: "bomb-joker-ace",
    label: "Bombs, Jokers & Ace",
    description: "Test Red/Black Joker stacking, 2/3 stacking, and Ace bomb blocking + suit choice.",
    build: (rules, seed) =>
      buildConservingState({
        players: [
          { id: "p1", nickname: "Amina", hand: ["JOKER_RED", "2_HEARTS", "7_HEARTS", "4_CLUBS"] },
          { id: "p2", nickname: "Brian", hand: ["JOKER_BLACK", "2_SPADES", "3_HEARTS", "A_CLUBS"] },
          { id: "p3", nickname: "Chidi", hand: ["2_CLUBS", "3_SPADES", "A_SPADES", "9_DIAMONDS"] }
        ],
        discardPile: ["5_HEARTS"],
        rules,
        seed
      })
  },
  {
    id: "two-player-kadi",
    label: "2P Jump / Kickback / Kadi",
    description: "Test 2-player J/K extra turns, Niko Kadi window expiry, and cardless penalties.",
    build: (rules, seed) =>
      buildConservingState({
        players: [
          { id: "p1", nickname: "Amina", hand: ["J_HEARTS", "K_HEARTS", "9_HEARTS"] },
          { id: "p2", nickname: "Brian", hand: ["Q_CLUBS", "4_CLUBS", "4_DIAMONDS", "6_HEARTS"] }
        ],
        discardPile: ["5_HEARTS"],
        rules,
        seed
      })
  },
  {
    id: "exhausted-deck",
    label: "Low / Exhausted Deck",
    description: "Only 1 card in drawPile and 1 reshufflable discard—test partial bomb draws & stalls.",
    build: (rules, seed) =>
      buildConservingState({
        players: [
          { id: "p1", nickname: "Amina", hand: ["9_HEARTS"] },
          { id: "p2", nickname: "Brian", hand: ["4_CLUBS"] }
        ],
        discardPile: ["4_HEARTS", "JOKER_RED"],
        drawPile: ["5_CLUBS"],
        overflowPlayerIndex: 1,
        phase: "AWAITING_BOMB_RESPONSE",
        pendingBomb: { drawCount: 5, lastRank: "JOKER", sourcePlayerId: "p2" },
        activeSuit: "HEARTS",
        rules,
        seed
      })
  }
];