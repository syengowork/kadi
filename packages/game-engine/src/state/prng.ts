import { fisherYatesShuffle } from "../randomness/fisher-yates";
import {
  type PrngState,
  createPrngState,
  createSeededRandomSource,
  nextInt,
  nextUint32
} from "../randomness/seeded-random";

export type { PrngState };
export { createPrngState, nextInt, nextUint32 };

export function shuffleWithPrng<T>(
  items: readonly T[],
  prng: PrngState
): { readonly items: T[]; readonly nextState: PrngState } {
  const source = createSeededRandomSource(prng);
  const shuffled = fisherYatesShuffle(items, source);
  return {
    items: shuffled,
    nextState: source.getState()
  };
}