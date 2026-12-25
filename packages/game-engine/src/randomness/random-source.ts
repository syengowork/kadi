export const UINT32_RANGE = 0x100000000; // 2^32

/**
 * Runtime-agnostic random integer provider injected into `@kadi/game-engine`.
 * - Live browser / server games supply a cryptographically secure implementation.
 * - Unit tests, property tests, and bug replays supply a deterministic `xoshiro256**` implementation.
 */
export interface RandomSource {
  /** Returns a uniformly distributed integer in `[0, maxExclusive - 1]`. */
  int(maxExclusive: number): number;
}

export function assertValidMaxExclusive(maxExclusive: number): void {
  if (
    !Number.isInteger(maxExclusive) ||
    maxExclusive <= 0 ||
    maxExclusive > UINT32_RANGE
  ) {
    throw new RangeError(
      `maxExclusive must be an integer in [1, ${UINT32_RANGE}], received ${maxExclusive}.`
    );
  }
}