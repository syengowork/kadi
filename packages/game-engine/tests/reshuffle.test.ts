import { describe, expect, it } from "vitest";
import { applyAction, createWebCryptoRandomSource } from "../src";
import { buildState, expectAccepted } from "./test-helpers";

describe("Exact Last-Card Reshuffle & Deck Cycle Recycling", () => {
  it("does NOT reshuffle while drawPile still has cards (e.g. 5 -> 4)", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_SPADES"] },
        { id: "p2", hand: ["4_CLUBS"] }
      ],
      discardPile: ["4_HEARTS", "5_HEARTS", "6_HEARTS", "7_HEARTS"],
      drawPile: ["10_CLUBS", "10_DIAMONDS", "10_HEARTS", "10_SPADES", "9_CLUBS"],
      overflowPlayerIndex: 1
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "d1",
        expectedRevision: 0,
        playerId: "p1"
      })
    );

    expect(res.state.drawPile).toHaveLength(4);
    expect(res.state.discardPile).toHaveLength(4);
    expect(res.state.deckCycle).toBe(1);
    expect(res.events.some((e) => e.type === "DECK_RESHUFFLED")).toBe(false);
    expect(res.events.some((e) => e.type === "LAST_DRAW_CARD_TAKEN")).toBe(false);
  });

  it("immediately recycles played cards beneath topDiscard when the very last draw card is taken", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_SPADES"] },
        { id: "p2", hand: ["4_CLUBS"] }
      ],
      discardPile: [
        "4_HEARTS",
        "5_HEARTS",
        "6_HEARTS",
        "7_HEARTS",
        "9_HEARTS",
        "10_HEARTS"
      ],
      drawPile: ["7_CLUBS"], // 1 final card left
      overflowPlayerIndex: 1
    });

    const res = expectAccepted(
      applyAction(
        state,
        {
          type: "DRAW_CARD",
          actionId: "last-card",
          expectedRevision: 0,
          playerId: "p1"
        },
        { random: createWebCryptoRandomSource() }
      )
    );

    // P1 received the final card (7_CLUBS)
    expect(res.state.players[0]?.hand.map((c) => c.id)).toContain("7_CLUBS");
    // Top discard (10_HEARTS) remains untouched; all 5 played cards beneath it are now in drawPile
    expect(res.state.discardPile.map((c) => c.id)).toEqual(["10_HEARTS"]);
    expect(res.state.drawPile).toHaveLength(5);
    expect(res.state.drawPile.map((c) => c.id)).not.toContain("10_HEARTS");
    expect(res.state.deckCycle).toBe(2);
    expect(res.events).toContainEqual({
      type: "LAST_DRAW_CARD_TAKEN",
      playerId: "p1"
    });
    expect(res.events).toContainEqual({
      type: "DECK_RESHUFFLED",
      deckCycle: 2,
      cardsRecycled: 5
    });
  });

  it("draws remaining cards, recycles mid-bomb, and completes a 5-card bomb draw atomically", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_SPADES"] },
        { id: "p2", hand: ["4_CLUBS"] }
      ],
      discardPile: [
        "4_HEARTS",
        "5_HEARTS",
        "6_HEARTS",
        "7_HEARTS",
        "9_HEARTS",
        "10_HEARTS",
        "JOKER_RED"
      ], // 6 recyclable + top JOKER_RED
      drawPile: ["5_CLUBS", "6_CLUBS"], // 2 cards before exhaustion
      overflowPlayerIndex: 1,
      phase: "AWAITING_BOMB_RESPONSE",
      pendingBomb: { drawCount: 5, lastRank: "JOKER", sourcePlayerId: "p2" },
      activeSuit: "HEARTS"
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "bomb-mid-reshuffle",
        expectedRevision: 0,
        playerId: "p1"
      })
    );

    expect(res.state.players[0]?.hand).toHaveLength(6); // 1 initial + 5 drawn
    expect(res.state.discardPile.map((c) => c.id)).toEqual(["JOKER_RED"]);
    expect(res.state.drawPile).toHaveLength(3); // 6 recycled - 3 remaining bomb draws
    expect(res.state.deckCycle).toBe(2);
    expect(res.events).toContainEqual({
      type: "LAST_DRAW_CARD_TAKEN",
      playerId: "p1"
    });
    expect(res.events).toContainEqual({
      type: "DECK_RESHUFFLED",
      deckCycle: 2,
      cardsRecycled: 6
    });
  });

  it("emits DRAW_PILE_EXHAUSTED when discardPile has only topDiscard, then recycles after a play", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_SPADES"] },
        { id: "p2", hand: ["6_HEARTS", "4_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"], // only top card -> nothing recyclable
      drawPile: ["7_CLUBS"],
      overflowPlayerIndex: 1
    });

    // Step 1: p1 draws the last card -> drawPile hits 0, discard has only 1 card -> no reshuffle
    const s1 = expectAccepted(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "d1",
        expectedRevision: 0,
        playerId: "p1"
      })
    );
    expect(s1.state.drawPile).toHaveLength(0);
    expect(s1.state.deckCycle).toBe(1);
    expect(s1.events).toContainEqual({ type: "LAST_DRAW_CARD_TAKEN", playerId: "p1" });
    expect(s1.events).toContainEqual({ type: "DRAW_PILE_EXHAUSTED" });

    // Step 2: p2 plays 6_HEARTS -> discardPile now has [5_HEARTS, 6_HEARTS]
    const s2 = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "p2-play",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["6_HEARTS"]
      })
    );
    expect(s2.state.discardPile.map((c) => c.id)).toEqual(["5_HEARTS", "6_HEARTS"]);

    // Step 3: p1 draws -> fallback recycles 5_HEARTS (cycle 2) and draws it!
    const s3 = expectAccepted(
      applyAction(s2.state, {
        type: "DRAW_CARD",
        actionId: "p1-draw-after-play",
        expectedRevision: 2,
        playerId: "p1"
      })
    );
    expect(s3.state.deckCycle).toBe(2);
    expect(s3.state.discardPile.map((c) => c.id)).toEqual(["6_HEARTS"]);
    expect(s3.state.players[0]?.hand.map((c) => c.id)).toContain("5_HEARTS");
    expect(s3.events).toContainEqual({
      type: "DECK_RESHUFFLED",
      deckCycle: 2,
      cardsRecycled: 1
    });
  });

  it("increments deckCycle across repeated exhaustions while always keeping topDiscard intact", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_HEARTS", "7_HEARTS"] },
        { id: "p2", hand: ["10_HEARTS", "6_HEARTS"] }
      ],
      discardPile: ["4_HEARTS", "5_HEARTS"],
      drawPile: ["4_CLUBS"],
      overflowPlayerIndex: 1
    });

    // Cycle 1 -> 2 when p1 takes 4_CLUBS (recycles 4_HEARTS)
    const s1 = expectAccepted(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "c1",
        expectedRevision: 0,
        playerId: "p1"
      })
    );
    expect(s1.state.deckCycle).toBe(2);
    expect(s1.state.drawPile.map((c) => c.id)).toEqual(["4_HEARTS"]);

    // p2 plays 10_HEARTS -> discardPile becomes [5_HEARTS, 10_HEARTS]
    const s2 = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "c2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["10_HEARTS"]
      })
    );

    // Cycle 2 -> 3 when p1 takes 4_HEARTS (recycles 5_HEARTS, leaves 10_HEARTS on top)
    const s3 = expectAccepted(
      applyAction(s2.state, {
        type: "DRAW_CARD",
        actionId: "c3",
        expectedRevision: 2,
        playerId: "p1"
      })
    );
    expect(s3.state.deckCycle).toBe(3);
    expect(s3.state.discardPile.map((c) => c.id)).toEqual(["10_HEARTS"]);
    expect(s3.state.drawPile.map((c) => c.id)).toEqual(["5_HEARTS"]);
  });
});