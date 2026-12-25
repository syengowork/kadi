import {
  type RandomSource,
  UINT32_RANGE,
  assertValidMaxExclusive
} from "./random-source";

interface WebCryptoLike {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
}

function getGlobalCrypto(): WebCryptoLike {
  const cryptoObj = (globalThis as { crypto?: WebCryptoLike }).crypto;
  if (cryptoObj === undefined || typeof cryptoObj.getRandomValues !== "function") {
    throw new Error(
      "Cryptographically secure random source unavailable: globalThis.crypto.getRandomValues is missing."
    );
  }
  return cryptoObj;
}

/**
 * Generates an unbiased cryptographically strong integer in `[0, maxExclusive - 1]`
 * via Web Crypto `getRandomValues()` + rejection sampling (zero modulo bias).
 */
export function secureRandomInt(
  maxExclusive: number,
  cryptoProvider: WebCryptoLike = getGlobalCrypto()
): number {
  assertValidMaxExclusive(maxExclusive);
  if (maxExclusive === 1) {
    return 0;
  }

  const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);

  while (true) {
    cryptoProvider.getRandomValues(buffer);
    const sample = buffer[0] as number;
    if (sample < limit) {
      return sample % maxExclusive;
    }
  }
}

/**
 * Creates a cryptographically strong `RandomSource` backed by Web Crypto.
 * Used for live local games, rematches, and mid-game reshuffles.
 */
export function createWebCryptoRandomSource(
  cryptoProvider?: WebCryptoLike
): RandomSource {
  return {
    int(maxExclusive: number): number {
      return secureRandomInt(maxExclusive, cryptoProvider);
    }
  };
}

/**
 * Generates 4 non-zero 64-bit hex words from Web Crypto for initializing fallback PRNG state.
 */
export function generateCryptoSeedWords(
  cryptoProvider: WebCryptoLike = getGlobalCrypto()
): readonly [string, string, string, string] {
  const buf = new Uint32Array(8);
  cryptoProvider.getRandomValues(buf);

  const words: string[] = [];
  let allZero = true;

  for (let i = 0; i < 4; i += 1) {
    const hi = buf[i * 2] as number;
    const lo = buf[i * 2 + 1] as number;
    if (hi !== 0 || lo !== 0) {
      allZero = false;
    }
    words.push(
      hi.toString(16).padStart(8, "0") + lo.toString(16).padStart(8, "0")
    );
  }

  if (allZero) {
    words[0] = "9e3779b97f4a7c15";
  }

  return [words[0]!, words[1]!, words[2]!, words[3]!];
}