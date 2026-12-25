import { createStandardDeck, isValidCompleteDeck } from "../cards/deck";
import { isPlainCard } from "../cards/helpers";
import type { Card, PlainRank, StandardCard } from "../cards/types";
import { fisherYatesShuffle } from "../randomness/fisher-yates";
import type { RandomSource } from "../randomness/random-source";

export type StartingPlayerPolicy = "RANDOM" | "ROTATE" | "FIXED";

export interface DealOpeningOptions {
  readonly playerCount: number;
  readonly initialHandSize: number;
  readonly random: RandomSource;
  readonly startingPlayerPolicy: StartingPlayerPolicy;
  /** Used for `FIXED` policy (defaults to `0`). */
  readonly startingPlayerIndex?: number;
  /** Used for `ROTATE` policy to advance `(previous + 1) % playerCount`. */
  readonly previousStartingPlayerIndex?: number;
  /** Optional explicit 54-card deck order for deterministic replays and test fixtures. */
  readonly shuffledDeck?: readonly Card[];
}

export interface OpeningDealResult {
  readonly hands: readonly (readonly Card[])[];
  readonly openingDiscard: StandardCard & { readonly rank: PlainRank };
  readonly drawPile: readonly Card[];
  readonly startingPlayerIndex: number;
}

function resolveStartingPlayerIndex(options: DealOpeningOptions): number {
  const { playerCount, random, startingPlayerPolicy } = options;

  switch (startingPlayerPolicy) {
    case "FIXED": {
      const idx = options.startingPlayerIndex ?? 0;
      if (!Number.isInteger(idx) || idx < 0 || idx >= playerCount) {
        throw new RangeError(
          `startingPlayerIndex must be in [0, ${playerCount - 1}], received ${idx}.`
        );
      }
      return idx;
    }
    case "ROTATE": {
      const prev = options.previousStartingPlayerIndex ?? -1;
      return (((prev + 1) % playerCount) + playerCount) % playerCount;
    }
    case "RANDOM":
      return random.int(playerCount);
  }
}

/**
 * Kadi opening deal algorithm:
 * 1. Generate all 54 unique canonical cards.
 * 2. Reserve 1 opening Plain card uniformly at random from the 24 Plain cards
 *    (guarantees a valid opening discard even with 6 players x 4 cards = 24 dealt).
 * 3. Shuffle the remaining 53 cards using unbiased Fisher-Yates.
 * 4. Choose the opening seat via `startingPlayerPolicy` (`RANDOM` / `ROTATE` / `FIXED`).
 * 5. Deal `initialHandSize` cards round-robin beginning at `startingPlayerIndex`.
 * 6. Place the reserved Plain card on the discard pile and the remainder in `drawPile`.
 */
export function dealOpeningRound(options: DealOpeningOptions): OpeningDealResult {
  const { playerCount, initialHandSize, random, shuffledDeck } = options;
  const startingPlayerIndex = resolveStartingPlayerIndex(options);

  if (shuffledDeck !== undefined) {
    if (!isValidCompleteDeck(shuffledDeck)) {
      throw new Error(
        "Provided shuffledDeck must contain all 54 unique canonical Kadi cards."
      );
    }

    const totalDealt = playerCount * initialHandSize;
    const afterDeal = shuffledDeck.slice(totalDealt);
    let openingIndexInFull = -1;

    // Prefer first plain card after the dealt cards; if all 24 plains landed in the
    // first `totalDealt` slots (6P x 4C extreme fixture), reserve the last plain card.
    const postDealPlainIdx = afterDeal.findIndex(isPlainCard);
    if (postDealPlainIdx !== -1) {
      openingIndexInFull = totalDealt + postDealPlainIdx;
    } else {
      for (let i = shuffledDeck.length - 1; i >= 0; i -= 1) {
        if (isPlainCard(shuffledDeck[i]!)) {
          openingIndexInFull = i;
          break;
        }
      }
    }

    if (openingIndexInFull === -1) {
      throw new Error("Cannot initialize round: no plain card available.");
    }

    const openingDiscard = shuffledDeck[openingIndexInFull] as StandardCard & {
      readonly rank: PlainRank;
    };
    const deckWithoutOpening = shuffledDeck.filter((_, idx) => idx !== openingIndexInFull);

    const hands: Card[][] = Array.from({ length: playerCount }, () => []);
    let cursor = 0;
    for (let round = 0; round < initialHandSize; round += 1) {
      for (let offset = 0; offset < playerCount; offset += 1) {
        const seat = (startingPlayerIndex + offset) % playerCount;
        hands[seat]!.push(deckWithoutOpening[cursor]!);
        cursor += 1;
      }
    }

    return {
      hands,
      openingDiscard,
      drawPile: deckWithoutOpening.slice(cursor),
      startingPlayerIndex
    };
  }

  // Standard unbiased opening deal
  const fullDeck = createStandardDeck();
  const plainCards = fullDeck.filter(isPlainCard);
  const openingDiscard = plainCards[random.int(plainCards.length)]!;

  const remaining53 = fullDeck.filter((card) => card.id !== openingDiscard.id);
  const shuffled53 = fisherYatesShuffle(remaining53, random);

  const hands: Card[][] = Array.from({ length: playerCount }, () => []);
  let cursor = 0;

  for (let round = 0; round < initialHandSize; round += 1) {
    for (let offset = 0; offset < playerCount; offset += 1) {
      const seat = (startingPlayerIndex + offset) % playerCount;
      const card = shuffled53[cursor];
      if (card === undefined) {
        throw new Error("Unexpected deck exhaustion during initial deal.");
      }
      hands[seat]!.push(card);
      cursor += 1;
    }
  }

  return {
    hands,
    openingDiscard,
    drawPile: shuffled53.slice(cursor),
    startingPlayerIndex
  };
}