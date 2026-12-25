import { type Card, type Rank, type Suit, isJokerCard } from "@kadi/game-engine";

export type HandSortMode = "DEALT" | "SUIT" | "RANK" | "PLAYABLE";

export const HAND_SORT_ORDER: readonly HandSortMode[] = [
  "DEALT",
  "SUIT",
  "RANK",
  "PLAYABLE"
];

export const HAND_SORT_LABELS: Readonly<Record<HandSortMode, string>> = {
  DEALT: "Dealt",
  SUIT: "Suit",
  RANK: "Rank",
  PLAYABLE: "Playable"
};

const SUIT_ORDER: Readonly<Record<Suit, number>> = {
  SPADES: 0,
  HEARTS: 1,
  CLUBS: 2,
  DIAMONDS: 3
};

// Tactical Kadi grouping: Plains -> Questions -> Action J/K -> Bombs -> Aces -> Jokers
const RANK_ORDER: Readonly<Record<Rank, number>> = {
  "4": 0,
  "5": 1,
  "6": 2,
  "7": 3,
  "9": 4,
  "10": 5,
  "8": 6,
  Q: 7,
  J: 8,
  K: 9,
  "2": 10,
  "3": 11,
  A: 12,
  JOKER: 13
};

function suitWeight(card: Card): number {
  if (isJokerCard(card)) {
    return card.jokerColor === "BLACK" ? 4 : 5;
  }
  return SUIT_ORDER[card.suit];
}

function rankWeight(card: Card): number {
  return RANK_ORDER[card.rank];
}

/**
 * Pure presentation-only hand sorter. Never mutates engine state or card selection order.
 */
export function sortPlayerHand(
  hand: readonly Card[],
  mode: HandSortMode,
  playableCardIds?: ReadonlySet<string>
): readonly Card[] {
  if (mode === "DEALT" || hand.length <= 1) {
    return hand;
  }

  const copy = hand.slice();

  switch (mode) {
    case "SUIT":
      copy.sort((a, b) => {
        const sDiff = suitWeight(a) - suitWeight(b);
        if (sDiff !== 0) return sDiff;
        return rankWeight(a) - rankWeight(b);
      });
      return copy;

    case "RANK":
      copy.sort((a, b) => {
        const rDiff = rankWeight(a) - rankWeight(b);
        if (rDiff !== 0) return rDiff;
        return suitWeight(a) - suitWeight(b);
      });
      return copy;

    case "PLAYABLE":
      copy.sort((a, b) => {
        const aPlayable = playableCardIds?.has(a.id) ? 0 : 1;
        const bPlayable = playableCardIds?.has(b.id) ? 0 : 1;
        if (aPlayable !== bPlayable) return aPlayable - bPlayable;
        const rDiff = rankWeight(a) - rankWeight(b);
        if (rDiff !== 0) return rDiff;
        return suitWeight(a) - suitWeight(b);
      });
      return copy;
  }
}