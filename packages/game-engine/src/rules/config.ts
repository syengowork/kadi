export type BombStackingRule = "SAME_RANK" | "CROSS_STACK";
export type BombAccumulationRule = "CUMULATIVE" | "PASS_FIXED" | "TOP_CARD_ONLY";
export type QuestionChainMode = "SAME_RANK_ONLY" | "SAME_SUIT_MIXED" | "FREE_MIXED";
export type WinConditionRule = "STACK_ALLOWED" | "SINGLE_CARD_ONLY";
export type BombAceBlockBehavior =
  | "ALWAYS_CHOOSE_SUIT"
  | "POWER_REQUIRED_FOR_REQUEST";

export type GameModePresetId =
  | "CLASSIC_LOUNGE"
  | "NAIROBI_STREET"
  | "TOP_CARD_BLITZ"
  | "SUDDEN_SINGLE";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const MIN_INITIAL_HAND_SIZE = 3;
export const MAX_INITIAL_HAND_SIZE = 6;

export const ENGINE_VERSION = "0.2.0";
export const RULESET_VERSION = "2026.12-nairobi-v1";

export interface RulesConfig {
  readonly initialHandSize: number;
  readonly bombStacking: BombStackingRule;
  readonly bombAccumulation: BombAccumulationRule;
  /** Legacy boolean kept in sync with `questionChainMode`. */
  readonly allowMixedQuestions: boolean;
  readonly questionChainMode: QuestionChainMode;
  readonly cardlessBlocksWin: boolean;
  readonly winCondition: WinConditionRule;
  /** Card Abilities */
  readonly aceOfSpadesSpecial: boolean;
  readonly allowMultiAceCombos: boolean;
  readonly jokerDefendsAceRequest: boolean;
  readonly allowBombKickback: boolean;
  readonly allowBombJump: boolean;
  readonly bombAceBlockBehavior: BombAceBlockBehavior;
}

/**
 * Classic Lounge rules (default baseline preserving all MVP invariants).
 */
export const CLASSIC_LOUNGE_RULES: RulesConfig = {
  initialHandSize: 4,
  bombStacking: "SAME_RANK",
  bombAccumulation: "CUMULATIVE",
  allowMixedQuestions: true,
  questionChainMode: "SAME_SUIT_MIXED",
  cardlessBlocksWin: false,
  winCondition: "STACK_ALLOWED",
  aceOfSpadesSpecial: false,
  allowMultiAceCombos: false,
  jokerDefendsAceRequest: false,
  allowBombKickback: false,
  allowBombJump: false,
  bombAceBlockBehavior: "ALWAYS_CHOOSE_SUIT"
};

/**
 * Full Kenyan "Nairobi Street" Kadi rules:
 * - Bomb ni Bomb (cross-rank & mixed-turn bomb stacks)
 * - Free Mixed Q/8 chains + open Q/8 on unanswered Q/8
 * - Special A♠ (= 2x normal A) & multi-Ace Double Requests (Suit + Rank)
 * - Pure Joker request defense (1 Joker strips rank; 2 Jokers open Joker color)
 * - K Kickback & J Self-Jump bomb redirects
 * - 1 normal A cancels bomb cleanly; A♠ / 2x A cancels bomb + single Suit request
 */
export const NAIROBI_STREET_RULES: RulesConfig = {
  initialHandSize: 4,
  bombStacking: "CROSS_STACK",
  bombAccumulation: "CUMULATIVE",
  allowMixedQuestions: true,
  questionChainMode: "FREE_MIXED",
  cardlessBlocksWin: false,
  winCondition: "STACK_ALLOWED",
  aceOfSpadesSpecial: true,
  allowMultiAceCombos: true,
  jokerDefendsAceRequest: true,
  allowBombKickback: true,
  allowBombJump: true,
  bombAceBlockBehavior: "POWER_REQUIRED_FOR_REQUEST"
};

/**
 * Top Card Blitz: Bomb ni Bomb stacking where only the last bomb card's penalty counts.
 */
export const TOP_CARD_BLITZ_RULES: RulesConfig = {
  ...NAIROBI_STREET_RULES,
  bombAccumulation: "TOP_CARD_ONLY"
};

/**
 * Sudden Single: Nairobi Street abilities where players can only win with 1 single card.
 */
export const SUDDEN_SINGLE_RULES: RulesConfig = {
  ...NAIROBI_STREET_RULES,
  winCondition: "SINGLE_CARD_ONLY"
};

export interface GameModePreset {
  readonly id: GameModePresetId;
  readonly name: string;
  readonly tagline: string;
  readonly rules: RulesConfig;
}

export const GAME_MODE_PRESETS: Readonly<Record<GameModePresetId, GameModePreset>> = {
  NAIROBI_STREET: {
    id: "NAIROBI_STREET",
    name: "Nairobi Street",
    tagline: "Bomb ni Bomb, Special A♠ double requests, Free Q/8, J/K redirects & Joker counters.",
    rules: NAIROBI_STREET_RULES
  },
  CLASSIC_LOUNGE: {
    id: "CLASSIC_LOUNGE",
    name: "Classic Lounge",
    tagline: "Same-rank bombs, standard single Aces, and suit-chained Questions.",
    rules: CLASSIC_LOUNGE_RULES
  },
  TOP_CARD_BLITZ: {
    id: "TOP_CARD_BLITZ",
    name: "Top Card Blitz",
    tagline: "Bomb ni Bomb chaos where only the last bomb card on the stack determines the draw.",
    rules: TOP_CARD_BLITZ_RULES
  },
  SUDDEN_SINGLE: {
    id: "SUDDEN_SINGLE",
    name: "Sudden Single",
    tagline: "No stack finishes — you must be down to one winning card to declare Kadi and win.",
    rules: SUDDEN_SINGLE_RULES
  }
};

export const DEFAULT_RULES: RulesConfig = CLASSIC_LOUNGE_RULES;

export function resolveRulesConfig(overrides?: Partial<RulesConfig>): RulesConfig {
  const merged: RulesConfig = {
    ...DEFAULT_RULES,
    ...overrides
  };

  // Synchronize legacy `allowMixedQuestions` with `questionChainMode`
  let questionChainMode: QuestionChainMode = merged.questionChainMode;
  let allowMixedQuestions: boolean = merged.allowMixedQuestions;

  if (overrides?.questionChainMode !== undefined) {
    questionChainMode = overrides.questionChainMode;
    allowMixedQuestions = questionChainMode !== "SAME_RANK_ONLY";
  } else if (overrides?.allowMixedQuestions !== undefined) {
    allowMixedQuestions = overrides.allowMixedQuestions;
    questionChainMode = allowMixedQuestions ? "SAME_SUIT_MIXED" : "SAME_RANK_ONLY";
  }

  const config: RulesConfig = {
    ...merged,
    allowMixedQuestions,
    questionChainMode
  };

  if (
    !Number.isInteger(config.initialHandSize) ||
    config.initialHandSize < MIN_INITIAL_HAND_SIZE ||
    config.initialHandSize > MAX_INITIAL_HAND_SIZE
  ) {
    throw new RangeError(
      `initialHandSize must be an integer between ${MIN_INITIAL_HAND_SIZE} and ${MAX_INITIAL_HAND_SIZE}, received ${config.initialHandSize}`
    );
  }

  return config;
}