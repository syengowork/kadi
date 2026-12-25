export const SUITS = ["HEARTS", "DIAMONDS", "CLUBS", "SPADES"] as const;
export type Suit = (typeof SUITS)[number];

export const JOKER_COLORS = ["RED", "BLACK"] as const;
export type JokerColor = (typeof JOKER_COLORS)[number];

export const PLAIN_RANKS = ["4", "5", "6", "7", "9", "10"] as const;
export type PlainRank = (typeof PLAIN_RANKS)[number];

export const QUESTION_RANKS = ["Q", "8"] as const;
export type QuestionRank = (typeof QUESTION_RANKS)[number];

export const STANDARD_BOMB_RANKS = ["2", "3"] as const;
export type StandardBombRank = (typeof STANDARD_BOMB_RANKS)[number];

export const BOMB_RANKS = ["2", "3", "JOKER"] as const;
export type BombRank = (typeof BOMB_RANKS)[number];

export const ACTION_RANKS = ["J", "K", "A"] as const;
export type ActionRank = (typeof ACTION_RANKS)[number];

/** Suited ranks that may be locked in a Double Request (everything except Aces and Jokers). */
export const REQUESTABLE_RANKS = [
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K"
] as const;
export type RequestableRank = (typeof REQUESTABLE_RANKS)[number];

export const STANDARD_RANKS = [
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
  "A",
  "2",
  "3"
] as const;
export type StandardRank = (typeof STANDARD_RANKS)[number];

export const ALL_RANKS = [...STANDARD_RANKS, "JOKER"] as const;
export type Rank = (typeof ALL_RANKS)[number];

export type CardCategory = "PLAIN" | "QUESTION" | "BOMB" | "JUMP" | "KICKBACK" | "ACE";

export interface StandardCard {
  readonly id: string;
  readonly rank: StandardRank;
  readonly suit: Suit;
  readonly jokerColor?: never;
}

export interface JokerCard {
  readonly id: string;
  readonly rank: "JOKER";
  readonly suit: null;
  readonly jokerColor: JokerColor;
}

export type Card = StandardCard | JokerCard;