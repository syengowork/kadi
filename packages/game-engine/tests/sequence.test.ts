import { describe, expect, it } from "vitest";
import { applyAction, classifySequence, DEFAULT_RULES } from "../src";
import { buildState, expectAccepted, expectRejected } from "./test-helpers";

describe("Kadi Sequences, Special Cards & Table Matching", () => {
  it("plays a multi-card plain set and updates activeSuit to the last card", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "7_SPADES", "7_DIAMONDS", "4_CLUBS"] },
        { id: "p2", hand: ["9_DIAMONDS", "10_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS", "7_SPADES", "7_DIAMONDS"]
      })
    );

    expect(res.state.activeSuit).toBe("DIAMONDS");
    expect(res.state.currentPlayerIndex).toBe(1);
    expect(res.state.players[0]?.hand.map((c) => c.id)).toEqual(["4_CLUBS"]);
    expect(res.events).toContainEqual(
      expect.objectContaining({ type: "CARDS_PLAYED", playerId: "p1" })
    );
  });

  it("plays a mixed Question + multi-Plain answer chain (Q♥ -> 8♥ -> 5♥ -> 5♣)", () => {
    const state = buildState({
      players: [
        {
          id: "p1",
          hand: ["Q_HEARTS", "8_HEARTS", "5_HEARTS", "5_CLUBS", "9_SPADES"]
        },
        { id: "p2", hand: ["6_CLUBS", "7_SPADES"] }
      ],
      discardPile: ["4_HEARTS"]
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "8_HEARTS", "5_HEARTS", "5_CLUBS"]
      })
    );

    expect(res.state.activeSuit).toBe("CLUBS");
    expect(res.state.currentPlayerIndex).toBe(1);
    expect(res.state.players[0]?.hand.map((c) => c.id)).toEqual(["9_SPADES"]);
  });

  it("rejects broken mixed Question chain (Q♥ -> 8♣ -> 5♣) even when allowMixedQuestions is true", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["Q_HEARTS", "8_CLUBS", "5_CLUBS", "9_SPADES"] },
        { id: "p2", hand: ["6_CLUBS"] }
      ],
      discardPile: ["4_HEARTS"],
      rules: { allowMixedQuestions: true }
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "8_CLUBS", "5_CLUBS"]
      }),
      "INVALID_SEQUENCE"
    );
  });

  it("respects allowMixedQuestions: false while still allowing same-rank Question chains", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["Q_HEARTS", "8_HEARTS", "Q_CLUBS", "5_HEARTS", "5_CLUBS"] },
        { id: "p2", hand: ["6_CLUBS"] }
      ],
      discardPile: ["4_HEARTS"],
      rules: { allowMixedQuestions: false }
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "8_HEARTS", "5_HEARTS"]
      }),
      "INVALID_SEQUENCE"
    );

    const validSameRank = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "Q_CLUBS", "5_CLUBS"]
      })
    );

    expect(validSameRank.state.activeSuit).toBe("CLUBS");
  });

  it("rejects answering a Question with a non-plain card or wrong-suit plain card", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["Q_HEARTS", "J_HEARTS", "2_HEARTS", "5_CLUBS"] },
        { id: "p2", hand: ["6_CLUBS"] }
      ],
      discardPile: ["4_HEARTS"]
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "J_HEARTS"]
      }),
      "INVALID_SEQUENCE"
    );

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "2_HEARTS"]
      }),
      "INVALID_SEQUENCE"
    );

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a3",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS", "5_CLUBS"]
      }),
      "INVALID_SEQUENCE"
    );
  });

  it("resolves an unanswered Question by keeping it on top discard and drawing 1 penalty card", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["Q_DIAMONDS", "4_CLUBS"] },
        { id: "p2", hand: ["6_DIAMONDS"] }
      ],
      discardPile: ["9_DIAMONDS"]
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_DIAMONDS"]
      })
    );

    expect(res.state.activeSuit).toBe("DIAMONDS");
    expect(res.state.discardPile[res.state.discardPile.length - 1]?.id).toBe(
      "Q_DIAMONDS"
    );
    expect(res.state.players[0]?.hand).toHaveLength(2); // 1 left + 1 penalty draw
    expect(res.state.currentPlayerIndex).toBe(1);
    expect(res.events).toContainEqual({
      type: "CARDS_DRAWN",
      playerId: "p1",
      count: 1,
      reason: "UNANSWERED_QUESTION"
    });
  });

  it("skips 2 seats when two Jacks are played in a 4-player game", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["J_HEARTS", "J_SPADES", "4_CLUBS"] },
        { id: "p2", hand: ["5_CLUBS"] },
        { id: "p3", hand: ["6_CLUBS"] },
        { id: "p4", hand: ["7_SPADES"] }
      ],
      discardPile: ["9_HEARTS"]
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["J_HEARTS", "J_SPADES"]
      })
    );

    expect(res.state.currentPlayerIndex).toBe(3); // p2 and p3 skipped -> p4 plays
    expect(res.state.activeSuit).toBe("SPADES");
    expect(res.events).toContainEqual({
      type: "PLAYERS_SKIPPED",
      actorPlayerId: "p1",
      skippedPlayerIds: ["p2", "p3"]
    });
  });

  it("handles 2-player single Kickback (extra turn) vs double Kickback (opponent turn)", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["K_HEARTS", "K_CLUBS", "4_SPADES"] },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["7_HEARTS"]
    });

    const singleK = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["K_HEARTS"]
      })
    );

    expect(singleK.state.direction).toBe(-1);
    expect(singleK.state.currentPlayerIndex).toBe(0); // stays on p1

    const doubleK = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["K_HEARTS", "K_CLUBS"]
      })
    );

    expect(doubleK.state.direction).toBe(1);
    expect(doubleK.state.currentPlayerIndex).toBe(1); // passes to p2
  });

  it("reverses direction and advances to previous seat on Kickback in 3-player game", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["K_HEARTS", "4_SPADES"] },
        { id: "p2", hand: ["5_CLUBS"] },
        { id: "p3", hand: ["6_HEARTS"] }
      ],
      discardPile: ["7_HEARTS"]
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["K_HEARTS"]
      })
    );

    expect(res.state.direction).toBe(-1);
    expect(res.state.currentPlayerIndex).toBe(2); // wraps backward to p3
  });

  it("enters CHOOSING_SUIT on normal Ace and advances turn after CHOOSE_SUIT", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["A_SPADES", "4_CLUBS"] },
        { id: "p2", hand: ["5_DIAMONDS"] }
      ],
      discardPile: ["7_HEARTS"]
    });

    const playAce = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_SPADES"]
      })
    );

    expect(playAce.state.phase).toBe("CHOOSING_SUIT");
    expect(playAce.state.pendingSuitChoice).toEqual({
      playerId: "p1",
      reason: "NORMAL_ACE",
      allowRankRequest: false,
      afterSelection: "ADVANCE_TURN"
    });
    expect(playAce.state.currentPlayerIndex).toBe(0);

    // Opponent cannot choose suit
    expectRejected(
      applyAction(playAce.state, {
        type: "CHOOSE_SUIT",
        actionId: "a2-wrong",
        expectedRevision: 1,
        playerId: "p2",
        suit: "CLUBS"
      }),
      "NOT_YOUR_TURN"
    );

    const chooseSuit = expectAccepted(
      applyAction(playAce.state, {
        type: "CHOOSE_SUIT",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p1",
        suit: "DIAMONDS"
      })
    );

    expect(chooseSuit.state.phase).toBe("PLAYING");
    expect(chooseSuit.state.activeSuit).toBe("DIAMONDS");
    expect(chooseSuit.state.pendingSuitChoice).toBeNull();
    expect(chooseSuit.state.currentPlayerIndex).toBe(1); // advances to p2
  });

  it("rejects Double Ace plays in MVP rules", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["A_HEARTS", "A_SPADES", "4_CLUBS"] },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["7_HEARTS"]
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_HEARTS", "A_SPADES"]
      }),
      "INVALID_SEQUENCE"
    );
  });

  it("rejects table mismatch, duplicate cards in submission, unowned cards, and empty plays", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_CLUBS", "7_HEARTS"] },
        { id: "p2", hand: ["5_SPADES"] }
      ],
      discardPile: ["4_HEARTS"]
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["9_CLUBS"]
      }),
      "TABLE_MISMATCH"
    );

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS", "7_HEARTS"]
      }),
      "DUPLICATE_CARD_IN_PLAY"
    );

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a3",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["5_SPADES"]
      }),
      "CARD_NOT_IN_HAND"
    );

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a4",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: []
      }),
      "EMPTY_PLAY"
    );

    expect(classifySequence([], DEFAULT_RULES).ok).toBe(false);
  });
});