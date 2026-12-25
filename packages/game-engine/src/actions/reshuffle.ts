import type { Card } from "../cards/types";
import type { DomainEvent } from "../events/types";
import { fisherYatesShuffle } from "../randomness/fisher-yates";
import type { RandomSource } from "../randomness/random-source";

export interface RecycleDiscardResult {
  readonly recycled: boolean;
  readonly drawPile: readonly Card[];
  readonly discardPile: readonly Card[];
  readonly deckCycle: number;
  readonly cardsRecycled: number;
  readonly event: Extract<DomainEvent, { readonly type: "DECK_RESHUFFLED" }> | null;
}

/**
 * Extracts every played card beneath `topDiscard`, shuffles them with unbiased
 * Fisher-Yates, increments `deckCycle`, and preserves `[topDiscard]` untouched.
 */
export function recycleDiscardPile(
  discardPile: readonly Card[],
  deckCycle: number,
  random: RandomSource
): RecycleDiscardResult {
  if (discardPile.length <= 1) {
    return {
      recycled: false,
      drawPile: [],
      discardPile,
      deckCycle,
      cardsRecycled: 0,
      event: null
    };
  }

  const topDiscard = discardPile[discardPile.length - 1] as Card;
  const recyclableCards = discardPile.slice(0, discardPile.length - 1);
  const nextDrawPile = fisherYatesShuffle(recyclableCards, random);
  const nextDeckCycle = deckCycle + 1;

  return {
    recycled: true,
    drawPile: nextDrawPile,
    discardPile: [topDiscard],
    deckCycle: nextDeckCycle,
    cardsRecycled: recyclableCards.length,
    event: {
      type: "DECK_RESHUFFLED",
      deckCycle: nextDeckCycle,
      cardsRecycled: recyclableCards.length
    }
  };
}