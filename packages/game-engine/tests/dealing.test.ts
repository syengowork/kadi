import { describe, expect, it } from "vitest";
import {
  createGame,
  createStandardDeck,
  isPlainCard
} from "../src";
import { assertCoreInvariants } from "./test-helpers";

describe("Opening Deal Algorithm & Starting Player Policies", () => {
  it("guarantees a valid Plain opening card even in 6-player x 4-card worst-case deck orderings", () => {
    const allCards = createStandardDeck();
    const all24Plains = allCards.filter(isPlainCard);
    const all30NonPlains = allCards.filter((c) => !isPlainCard(c));
    // Extreme fixture: all 24 Plain cards sit at the very front of the deck
    const adversarialDeck = [...all24Plains, ...all30NonPlains];

    const players = Array.from({ length: 6 }, (_, i) => ({
      id: `p${i + 1}`,
      nickname: `Player ${i + 1}`
    }));

    const state = createGame({
      players,
      shuffledDeck: adversarialDeck,
      startingPlayerPolicy: "FIXED",
      startingPlayerIndex: 0,
      rules: { initialHandSize: 4 }
    });

    assertCoreInvariants(state);
    expect(state.deckCycle).toBe(1);
    expect(state.discardPile).toHaveLength(1);
    expect(isPlainCard(state.discardPile[0]!)).toBe(true);
    expect(state.players.every((p) => p.hand.length === 4)).toBe(true);
  });

  it("supports RANDOM, ROTATE, and FIXED starting player policies", () => {
    const players = [
      { id: "p1", nickname: "Amina" },
      { id: "p2", nickname: "Brian" },
      { id: "p3", nickname: "Chidi" },
      { id: "p4", nickname: "Dora" }
    ];

    // FIXED
    const fixed = createGame({
      players,
      seed: 100,
      startingPlayerPolicy: "FIXED",
      startingPlayerIndex: 2
    });
    expect(fixed.currentPlayerIndex).toBe(2);

    // ROTATE
    const r1 = createGame({
      players,
      seed: 101,
      startingPlayerPolicy: "ROTATE",
      previousStartingPlayerIndex: 0
    });
    const r2 = createGame({
      players,
      seed: 102,
      startingPlayerPolicy: "ROTATE",
      previousStartingPlayerIndex: 3
    });
    expect(r1.currentPlayerIndex).toBe(1);
    expect(r2.currentPlayerIndex).toBe(0);

    // RANDOM hits every seat across multiple independent games
    const hitSeats = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      const g = createGame({ players, startingPlayerPolicy: "RANDOM" });
      hitSeats.add(g.currentPlayerIndex);
      assertCoreInvariants(g);
    }
    expect(hitSeats.size).toBe(4);
  });

  it("produces fresh unpredictable hands when seed is omitted", () => {
    const players = [
      { id: "p1", nickname: "You" },
      { id: "p2", nickname: "Amina" },
      { id: "p3", nickname: "Brian" }
    ];

    const g1 = createGame({ players });
    const g2 = createGame({ players });

    const deckSig1 = [
      ...g1.players.flatMap((p) => p.hand),
      ...g1.discardPile,
      ...g1.drawPile
    ]
      .map((c) => c.id)
      .join(",");
    const deckSig2 = [
      ...g2.players.flatMap((p) => p.hand),
      ...g2.discardPile,
      ...g2.drawPile
    ]
      .map((c) => c.id)
      .join(",");

    expect(deckSig1).not.toEqual(deckSig2);
  });
});