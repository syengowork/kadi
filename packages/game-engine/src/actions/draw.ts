import type { Card } from "../cards/types";
import type { DomainEvent } from "../events/types";
import type { RandomSource } from "../randomness/random-source";
import {
  type PrngState,
  createSeededRandomSource
} from "../randomness/seeded-random";
import { recycleDiscardPile } from "./reshuffle";

export interface DrawOperationResult {
  readonly drawn: readonly Card[];
  readonly drawPile: readonly Card[];
  readonly discardPile: readonly Card[];
  readonly deckCycle: number;
  readonly prng: PrngState;
  readonly events: readonly DomainEvent[];
}

/**
 * Pure draw engine with exact last-card exhaustion & immediate discard recycling:
 * - Never reshuffles early while cards remain in `drawPile`.
 * - Immediately after the very last card of `drawPile` is drawn:
 *     1. Emits `LAST_DRAW_CARD_TAKEN`.
 *     2. If `discardPile.length > 1`, recycles all cards beneath `topDiscard`,
 *        increments `deckCycle`, and emits `DECK_RESHUFFLED`.
 *     3. Otherwise emits `DRAW_PILE_EXHAUSTED`.
 * - Handles multi-card bomb draws crossing an exhaustion boundary atomically.
 * - Handles the fallback case where `drawPile` was previously empty (`0`) and
 *   subsequent plays added recyclable cards beneath `topDiscard`.
 */
export function drawCardsFromPile(params: {
  readonly drawPile: readonly Card[];
  readonly discardPile: readonly Card[];
  readonly deckCycle: number;
  readonly prng: PrngState;
  readonly playerId: string;
  readonly requestedCount: number;
  readonly random?: RandomSource;
}): DrawOperationResult {
  const {
    drawPile,
    discardPile,
    deckCycle,
    prng,
    playerId,
    requestedCount,
    random
  } = params;

  if (requestedCount <= 0) {
    return {
      drawn: [],
      drawPile,
      discardPile,
      deckCycle,
      prng,
      events: []
    };
  }

  const seededFallback = random === undefined ? createSeededRandomSource(prng) : null;
  const activeRandom: RandomSource = random ?? seededFallback!;

  let workingDraw = drawPile.slice();
  let workingDiscard = discardPile.slice();
  let workingDeckCycle = deckCycle;
  const drawn: Card[] = [];
  const events: DomainEvent[] = [];

  const attemptRecycle = (): boolean => {
    const recycled = recycleDiscardPile(
      workingDiscard,
      workingDeckCycle,
      activeRandom
    );
    if (!recycled.recycled) {
      return false;
    }

    workingDraw = recycled.drawPile.slice();
    workingDiscard = recycled.discardPile.slice();
    workingDeckCycle = recycled.deckCycle;
    if (recycled.event !== null) {
      events.push(recycled.event);
    }
    return true;
  };

  // Fallback: if drawPile was already empty (e.g. exhausted earlier when discard had 1 card)
  // and subsequent plays made cards recyclable, recycle before drawing.
  if (workingDraw.length === 0 && workingDiscard.length > 1) {
    attemptRecycle();
  }

  while (drawn.length < requestedCount) {
    if (workingDraw.length === 0) {
      if (!attemptRecycle()) {
        break;
      }
    }

    const nextCard = workingDraw.shift();
    if (nextCard === undefined) {
      break;
    }
    drawn.push(nextCard);

    // Exact last-card trigger: immediately check for reshuffle the moment drawPile hits 0
    if (workingDraw.length === 0) {
      events.push({ type: "LAST_DRAW_CARD_TAKEN", playerId });
      const recycled = attemptRecycle();
      if (!recycled) {
        events.push({ type: "DRAW_PILE_EXHAUSTED" });
      }
    }
  }

  return {
    drawn,
    drawPile: workingDraw,
    discardPile: workingDiscard,
    deckCycle: workingDeckCycle,
    prng: seededFallback !== null ? seededFallback.getState() : prng,
    events
  };
}