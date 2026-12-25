import {
  type BombRank,
  type Card,
  type CardCategory,
  type JokerCard,
  type JokerColor,
  PLAIN_RANKS,
  type PlainRank,
  QUESTION_RANKS,
  type QuestionRank,
  REQUESTABLE_RANKS,
  type Rank,
  type RequestableRank,
  type StandardCard,
  type Suit
} from "./types";

const PLAIN_RANK_SET: ReadonlySet<string> = new Set(PLAIN_RANKS);
const QUESTION_RANK_SET: ReadonlySet<string> = new Set(QUESTION_RANKS);
const REQUESTABLE_RANK_SET: ReadonlySet<string> = new Set(REQUESTABLE_RANKS);

const SUIT_SYMBOLS: Readonly<Record<Suit, string>> = {
  HEARTS: "♥",
  DIAMONDS: "♦",
  CLUBS: "♣",
  SPADES: "♠"
};

export function isJokerCard(card: Card): card is JokerCard {
  return card.rank === "JOKER";
}

export function isStandardCard(card: Card): card is StandardCard {
  return card.rank !== "JOKER";
}

export function isPlainRank(rank: Rank): rank is PlainRank {
  return PLAIN_RANK_SET.has(rank);
}

export function isPlainCard(card: Card): card is StandardCard & { readonly rank: PlainRank } {
  return isStandardCard(card) && isPlainRank(card.rank);
}

export function isQuestionRank(rank: Rank): rank is QuestionRank {
  return QUESTION_RANK_SET.has(rank);
}

export function isQuestionCard(card: Card): card is StandardCard & { readonly rank: QuestionRank } {
  return isStandardCard(card) && isQuestionRank(card.rank);
}

export function isRequestableRank(rank: string): rank is RequestableRank {
  return REQUESTABLE_RANK_SET.has(rank);
}

export function isBombRank(rank: Rank): rank is BombRank {
  return rank === "2" || rank === "3" || rank === "JOKER";
}

export function isBombCard(card: Card): card is Card & { readonly rank: BombRank } {
  return isBombRank(card.rank);
}

export function isJumpCard(card: Card): card is StandardCard & { readonly rank: "J" } {
  return card.rank === "J";
}

export function isKickbackCard(card: Card): card is StandardCard & { readonly rank: "K" } {
  return card.rank === "K";
}

export function isAceCard(card: Card): card is StandardCard & { readonly rank: "A" } {
  return card.rank === "A";
}

export function isAceOfSpades(card: Card): boolean {
  return isAceCard(card) && card.suit === "SPADES";
}

/**
 * Returns the Ace Power of a single Ace card:
 * - Normal Ace (♥/♦/♣) = 1
 * - Ace of Spades (A♠) = 2 when `aceOfSpadesSpecial` is enabled, otherwise 1.
 */
export function getAceCardPower(card: Card, aceOfSpadesSpecial: boolean): number {
  if (!isAceCard(card)) {
    return 0;
  }
  return aceOfSpadesSpecial && card.suit === "SPADES" ? 2 : 1;
}

export function getAceSequencePower(
  cards: readonly Card[],
  aceOfSpadesSpecial: boolean
): number {
  let total = 0;
  for (const card of cards) {
    total += getAceCardPower(card, aceOfSpadesSpecial);
  }
  return total;
}

export function getCardCategory(card: Card): CardCategory {
  if (isPlainCard(card)) return "PLAIN";
  if (isQuestionCard(card)) return "QUESTION";
  if (isBombCard(card)) return "BOMB";
  if (isJumpCard(card)) return "JUMP";
  if (isKickbackCard(card)) return "KICKBACK";
  return "ACE";
}

export function getBombPenalty(card: Card): number {
  switch (card.rank) {
    case "2":
      return 2;
    case "3":
      return 3;
    case "JOKER":
      return 5;
    default:
      return 0;
  }
}

export function getSuitColor(suit: Suit): JokerColor {
  return suit === "HEARTS" || suit === "DIAMONDS" ? "RED" : "BLACK";
}

export function getRepresentativeSuitForColor(color: JokerColor): Suit {
  return color === "RED" ? "HEARTS" : "SPADES";
}

/**
 * Checks whether a card matches an open Joker color (RED -> ♥/♦/Red Joker, BLACK -> ♣/♠/Black Joker).
 */
export function doesCardMatchColor(card: Card, color: JokerColor): boolean {
  if (isJokerCard(card)) {
    return card.jokerColor === color;
  }
  return getSuitColor(card.suit) === color;
}

/**
 * Checks whether a card matches the table's active suit.
 * Standard cards match exact suit; Jokers match by suit color (Red -> ♥/♦, Black -> ♣/♠).
 */
export function doesCardMatchSuit(card: Card, activeSuit: Suit): boolean {
  if (isJokerCard(card)) {
    return card.jokerColor === getSuitColor(activeSuit);
  }
  return card.suit === activeSuit;
}

/**
 * Checks whether two cards share the same rank (including Red Joker and Black Joker).
 */
export function doesCardMatchRank(a: Card, b: Card): boolean {
  return a.rank === b.rank;
}

/**
 * Returns the suit of the last non-Joker card in a sequence, or null if all cards are Jokers.
 */
export function getTrailingSuit(cards: readonly Card[]): Suit | null {
  for (let i = cards.length - 1; i >= 0; i -= 1) {
    const card = cards[i];
    if (card !== undefined && isStandardCard(card)) {
      return card.suit;
    }
  }
  return null;
}

/**
 * Canonical order-independent fingerprint for a player's hand.
 * Used as a defensive invariant on KadiDeclarationWindow.
 */
export function computeHandFingerprint(hand: readonly Card[]): string {
  return hand
    .map((card) => card.id)
    .sort()
    .join("|");
}

export function formatCardShort(card: Card): string {
  if (isJokerCard(card)) {
    return card.jokerColor === "RED" ? "JOKER(R)" : "JOKER(B)";
  }
  return `${card.rank}${SUIT_SYMBOLS[card.suit]}`;
}