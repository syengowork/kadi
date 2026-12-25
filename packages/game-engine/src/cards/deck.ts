import { type PrngState, shuffleWithPrng } from "../state/prng";
import { type Card, type JokerCard, STANDARD_RANKS, SUITS, type StandardCard } from "./types";

export const STANDARD_DECK_SIZE = 54;

/**
 * Builds a fresh, unshuffled 54-card Kadi deck in canonical order:
 * 4 suits x 13 ranks + Red Joker + Black Joker.
 */
export function createStandardDeck(): Card[] {
  const deck: Card[] = [];

  for (const suit of SUITS) {
    for (const rank of STANDARD_RANKS) {
      const card: StandardCard = {
        id: `${rank}_${suit}`,
        rank,
        suit
      };
      deck.push(card);
    }
  }

  const redJoker: JokerCard = {
    id: "JOKER_RED",
    rank: "JOKER",
    suit: null,
    jokerColor: "RED"
  };

  const blackJoker: JokerCard = {
    id: "JOKER_BLACK",
    rank: "JOKER",
    suit: null,
    jokerColor: "BLACK"
  };

  deck.push(redJoker, blackJoker);
  return deck;
}

const CANONICAL_DECK: readonly Card[] = createStandardDeck();

export const STANDARD_DECK_BY_ID: ReadonlyMap<string, Card> = new Map(
  CANONICAL_DECK.map((card) => [card.id, card])
);

export function getCardById(id: string): Card | undefined {
  return STANDARD_DECK_BY_ID.get(id);
}

/**
 * Looks up a canonical card by ID (e.g., "Q_HEARTS", "JOKER_RED").
 * Useful for constructing deterministic game fixtures and unit tests.
 */
export function assertCardById(id: string): Card {
  const card = STANDARD_DECK_BY_ID.get(id);
  if (!card) {
    throw new Error(`Unknown Kadi card id: "${id}"`);
  }
  return card;
}

/**
 * Verifies the 54-card conservation invariant: exact size, no duplicates,
 * and every card matches a canonical card ID.
 */
export function isValidCompleteDeck(cards: readonly Card[]): boolean {
  if (cards.length !== STANDARD_DECK_SIZE) {
    return false;
  }

  const seen = new Set<string>();
  for (const card of cards) {
    if (!STANDARD_DECK_BY_ID.has(card.id) || seen.has(card.id)) {
      return false;
    }
    seen.add(card.id);
  }

  return seen.size === STANDARD_DECK_SIZE;
}

/**
 * Deterministically creates and shuffles a 54-card deck using the provided PrngState.
 */
export function createShuffledDeck(
  prng: PrngState
): { readonly deck: Card[]; readonly nextPrngState: PrngState } {
  const shuffled = shuffleWithPrng(createStandardDeck(), prng);
  return {
    deck: shuffled.items,
    nextPrngState: shuffled.nextState
  };
}