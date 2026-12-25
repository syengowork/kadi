import type { RandomSource } from "./random-source";

/**
 * Pure, unbiased Fisher-Yates shuffle.
 * Produces a uniform permutation across all `n!` orderings whenever `random.int()`
 * is independently uniform, and never mutates the input array.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  random: RandomSource
): T[] {
  const result = items.slice();

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = random.int(i + 1);
    const temp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = temp;
  }

  return result;
}