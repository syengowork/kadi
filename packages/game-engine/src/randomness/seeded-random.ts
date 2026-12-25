import {
  type RandomSource,
  UINT32_RANGE,
  assertValidMaxExclusive
} from "./random-source";

const BIT_64 = BigInt(64);
const BIT_32 = BigInt(32);
const MASK_64 = (BigInt(1) << BIT_64) - BigInt(1);

const SM64_ADD = BigInt("0x9e3779b97f4a7c15");
const SM64_MUL1 = BigInt("0xbf58476d1ce4e5b9");
const SM64_MUL2 = BigInt("0x94d049bb133111eb");

const FNV64_OFFSET = BigInt("0xcbf29ce484222325");
const FNV64_PRIME = BigInt("0x100000001b3");

/**
 * JSON-serializable 256-bit state for deterministic `xoshiro256**` simulations and tests.
 * Stored as four 16-character unsigned 64-bit hex words (safe for `JSON.stringify`).
 */
export interface PrngState {
  readonly s: readonly [string, string, string, string];
}

function toHex64(value: bigint): string {
  return (value & MASK_64).toString(16).padStart(16, "0");
}

function fromHex64(hex: string): bigint {
  return BigInt(`0x${hex}`) & MASK_64;
}

function rotl64(x: bigint, k: bigint): bigint {
  return ((x << k) | (x >> (BIT_64 - k))) & MASK_64;
}

function splitMix64Next(state: bigint): { readonly value: bigint; readonly next: bigint } {
  const next = (state + SM64_ADD) & MASK_64;
  let z = next;
  z = ((z ^ (z >> BigInt(30))) * SM64_MUL1) & MASK_64;
  z = ((z ^ (z >> BigInt(27))) * SM64_MUL2) & MASK_64;
  return {
    value: (z ^ (z >> BigInt(31))) & MASK_64,
    next
  };
}

/**
 * 64-bit FNV-1a hash for deterministic string seeds.
 */
export function hashSeed64(input: string): bigint {
  let hash = FNV64_OFFSET;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * FNV64_PRIME) & MASK_64;
  }
  return hash;
}

/**
 * Seeds a 256-bit `xoshiro256**` state by diffusing a numeric or string seed
 * through four `SplitMix64` steps (with a non-zero state guard).
 */
export function createPrngState(seed: number | string): PrngState {
  let sm =
    typeof seed === "string"
      ? hashSeed64(seed)
      : BigInt.asUintN(64, BigInt(Math.trunc(seed)));

  const r0 = splitMix64Next(sm);
  sm = r0.next;
  const r1 = splitMix64Next(sm);
  sm = r1.next;
  const r2 = splitMix64Next(sm);
  sm = r2.next;
  const r3 = splitMix64Next(sm);

  const w0 =
    r0.value === BigInt(0) &&
    r1.value === BigInt(0) &&
    r2.value === BigInt(0) &&
    r3.value === BigInt(0)
      ? SM64_ADD
      : r0.value;

  return {
    s: [toHex64(w0), toHex64(r1.value), toHex64(r2.value), toHex64(r3.value)]
  };
}

export function createPrngStateFromHexWords(
  words: readonly [string, string, string, string]
): PrngState {
  return { s: [words[0], words[1], words[2], words[3]] };
}

/**
 * Advances `xoshiro256**` by one pure step and returns the upper 32 bits as an unsigned uint32.
 */
export function nextUint32(
  prng: PrngState
): { readonly value: number; readonly nextState: PrngState } {
  let s0 = fromHex64(prng.s[0]);
  let s1 = fromHex64(prng.s[1]);
  let s2 = fromHex64(prng.s[2]);
  let s3 = fromHex64(prng.s[3]);

  const result64 = (rotl64((s1 * BigInt(5)) & MASK_64, BigInt(7)) * BigInt(9)) & MASK_64;
  const t = (s1 << BigInt(17)) & MASK_64;

  s2 ^= s0;
  s3 ^= s1;
  s1 ^= s2;
  s0 ^= s3;
  s2 ^= t;
  s3 = rotl64(s3, BigInt(45));

  return {
    value: Number((result64 >> BIT_32) & BigInt(0xffffffff)),
    nextState: {
      s: [toHex64(s0), toHex64(s1), toHex64(s2), toHex64(s3)]
    }
  };
}

/**
 * Returns an unbiased deterministic integer in `[0, maxExclusive - 1]` using rejection sampling.
 */
export function nextInt(
  prng: PrngState,
  maxExclusive: number
): { readonly value: number; readonly nextState: PrngState } {
  assertValidMaxExclusive(maxExclusive);
  if (maxExclusive === 1) {
    return { value: 0, nextState: prng };
  }

  const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
  let current = prng;

  while (true) {
    const step = nextUint32(current);
    current = step.nextState;
    if (step.value < limit) {
      return {
        value: step.value % maxExclusive,
        nextState: current
      };
    }
  }
}

/**
 * Stateful `RandomSource` wrapper backed by `xoshiro256**` for deterministic tests & replays.
 */
export interface SeededRandomSource extends RandomSource {
  getState(): PrngState;
}

export function createSeededRandomSource(
  seedOrState: number | string | PrngState
): SeededRandomSource {
  let current: PrngState =
    typeof seedOrState === "object" ? seedOrState : createPrngState(seedOrState);

  return {
    int(maxExclusive: number): number {
      const step = nextInt(current, maxExclusive);
      current = step.nextState;
      return step.value;
    },
    getState(): PrngState {
      return current;
    }
  };
}