import { describe, expect, it } from "vitest";
import {
  STANDARD_DECK_SIZE,
  createSeededRandomSource,
  createStandardDeck,
  createWebCryptoRandomSource,
  fisherYatesShuffle,
  isValidCompleteDeck
} from "../src";

describe("Cryptographic & Seeded Unbiased Shuffling", () => {
  it("preserves all 54 unique canonical cards without mutating input", () => {
    const original = createStandardDeck();
    const snapshot = original.map((c) => c.id);

    const shuffled = fisherYatesShuffle(original, createWebCryptoRandomSource());

    expect(original.map((c) => c.id)).toEqual(snapshot);
    expect(shuffled).toHaveLength(STANDARD_DECK_SIZE);
    expect(isValidCompleteDeck(shuffled)).toBe(true);
  });

  it("produces distinct live shuffles with Web Crypto CSPRNG", () => {
    const deck = createStandardDeck();
    const cryptoRandom = createWebCryptoRandomSource();
    const seen = new Set<string>();

    for (let i = 0; i < 20; i += 1) {
      const order = fisherYatesShuffle(deck, cryptoRandom)
        .map((c) => c.id)
        .join(",");
      seen.add(order);
    }

    expect(seen.size).toBe(20);
  });

  it("is strictly reproducible under xoshiro256** seeded RandomSource and diverges on adjacent seeds", () => {
    const deck = createStandardDeck();
    const a1 = fisherYatesShuffle(deck, createSeededRandomSource("seed-alpha")).map(
      (c) => c.id
    );
    const a2 = fisherYatesShuffle(deck, createSeededRandomSource("seed-alpha")).map(
      (c) => c.id
    );
    const b1 = fisherYatesShuffle(deck, createSeededRandomSource(0)).map((c) => c.id);
    const b2 = fisherYatesShuffle(deck, createSeededRandomSource(1)).map((c) => c.id);

    expect(a1).toEqual(a2);
    expect(b1).not.toEqual(b2);
  });

  it("distributes positions uniformly with negligible bias (chi-square sanity check)", () => {
    const rng = createSeededRandomSource("uniformity-check-2026");
    const items = [0, 1, 2, 3, 4, 5];
    const trials = 12_000;
    const expected = trials / items.length;
    const counts = Array.from({ length: items.length }, () => 0);

    for (let t = 0; t < trials; t += 1) {
      const shuffled = fisherYatesShuffle(items, rng);
      const first = shuffled[0]!;
      counts[first] = (counts[first] ?? 0) + 1;
    }

    let chiSquare = 0;
    for (const c of counts) {
      chiSquare += ((c - expected) * (c - expected)) / expected;
    }

    // 5 degrees of freedom: p=0.001 critical value is 20.515; unbiased shuffles sit well under 18
    expect(chiSquare).toBeLessThan(18);
  });
});