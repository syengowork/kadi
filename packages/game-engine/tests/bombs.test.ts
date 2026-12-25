import { describe, expect, it } from "vitest";
import { applyAction } from "../src";
import { buildState, expectAccepted, expectRejected } from "./test-helpers";

describe("Kadi Bombs, Stacking, Accumulation, Jokers & Ace Defense", () => {
  it("stacks same-rank 2s cumulatively (2 + 2 + 2 = 6)", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["2_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["2_SPADES", "2_CLUBS", "9_DIAMONDS"] },
        { id: "p3", hand: ["6_CLUBS", "7_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"],
      rules: { bombStacking: "SAME_RANK", bombAccumulation: "CUMULATIVE" }
    });

    const step1 = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["2_HEARTS"]
      })
    );

    expect(step1.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(step1.state.pendingBomb).toEqual({
      drawCount: 2,
      lastRank: "2",
      sourcePlayerId: "p1"
    });

    const step2 = expectAccepted(
      applyAction(step1.state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["2_SPADES", "2_CLUBS"]
      })
    );

    expect(step2.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(step2.state.pendingBomb).toEqual({
      drawCount: 6,
      lastRank: "2",
      sourcePlayerId: "p2"
    });
    expect(step2.state.activeSuit).toBe("CLUBS");
    expect(step2.state.currentPlayerIndex).toBe(2);
  });

  it("rejects cross-stacking 3 on 2 when bombStacking is SAME_RANK", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["2_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["3_HEARTS", "9_HEARTS"] }
      ],
      discardPile: ["5_HEARTS"],
      rules: { bombStacking: "SAME_RANK", bombAccumulation: "CUMULATIVE" }
    });

    const step1 = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["2_HEARTS"]
      })
    );

    expectRejected(
      applyAction(step1.state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["3_HEARTS"]
      }),
      "MUST_RESPOND_TO_BOMB"
    );

    // Non-bomb, non-Ace card is also rejected
    expectRejected(
      applyAction(step1.state, {
        type: "PLAY_CARDS",
        actionId: "a3",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["9_HEARTS"]
      }),
      "MUST_RESPOND_TO_BOMB"
    );
  });

  it("separates CROSS_STACK accumulation: CUMULATIVE (+2 -> +5 -> +11) vs PASS_FIXED (+2 -> +3 -> +6)", () => {
    const runChain = (bombAccumulation: "CUMULATIVE" | "PASS_FIXED") => {
      const state = buildState({
        players: [
          { id: "p1", hand: ["2_HEARTS", "4_CLUBS"] },
          { id: "p2", hand: ["3_SPADES", "5_CLUBS"] },
          { id: "p3", hand: ["3_DIAMONDS", "3_CLUBS", "6_CLUBS"] }
        ],
        discardPile: ["7_HEARTS"],
        rules: { bombStacking: "CROSS_STACK", bombAccumulation }
      });

      const s1 = expectAccepted(
        applyAction(state, {
          type: "PLAY_CARDS",
          actionId: "a1",
          expectedRevision: 0,
          playerId: "p1",
          cardIds: ["2_HEARTS"]
        })
      );
      const s2 = expectAccepted(
        applyAction(s1.state, {
          type: "PLAY_CARDS",
          actionId: "a2",
          expectedRevision: 1,
          playerId: "p2",
          cardIds: ["3_SPADES"]
        })
      );
      const s3 = expectAccepted(
        applyAction(s2.state, {
          type: "PLAY_CARDS",
          actionId: "a3",
          expectedRevision: 2,
          playerId: "p3",
          cardIds: ["3_DIAMONDS", "3_CLUBS"]
        })
      );

      return [
        s1.state.pendingBomb?.drawCount,
        s2.state.pendingBomb?.drawCount,
        s3.state.pendingBomb?.drawCount
      ];
    };

    expect(runChain("CUMULATIVE")).toEqual([2, 5, 11]);
    expect(runChain("PASS_FIXED")).toEqual([2, 3, 6]);
  });

  it("enforces unified Joker rank/color matching, Joker-on-Joker stacking, and preserves activeSuit", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["JOKER_RED", "JOKER_BLACK", "4_CLUBS"] },
        { id: "p2", hand: ["9_DIAMONDS"] }
      ],
      discardPile: ["7_DIAMONDS"], // RED suit
      rules: { bombStacking: "SAME_RANK", bombAccumulation: "CUMULATIVE" }
    });

    // Black Joker cannot open on Diamonds (RED)
    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "bad-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_BLACK"]
      }),
      "TABLE_MISMATCH"
    );

    // Red Joker opens on Diamonds AND chains with Black Joker by unified JOKER rank
    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "good-jokers",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_RED", "JOKER_BLACK"]
      })
    );

    expect(res.state.activeSuit).toBe("DIAMONDS"); // preserved!
    expect(res.state.pendingBomb).toEqual({
      drawCount: 10,
      lastRank: "JOKER",
      sourcePlayerId: "p1"
    });
  });

  it("allows Black Joker to stack on Red Joker across turns under SAME_RANK", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["JOKER_RED", "4_CLUBS"] },
        { id: "p2", hand: ["JOKER_BLACK", "5_CLUBS"] },
        { id: "p3", hand: ["6_HEARTS"] }
      ],
      discardPile: ["7_HEARTS"],
      rules: { bombStacking: "SAME_RANK", bombAccumulation: "CUMULATIVE" }
    });

    const s1 = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_RED"]
      })
    );
    expect(s1.state.activeSuit).toBe("HEARTS");

    const s2 = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["JOKER_BLACK"]
      })
    );
    expect(s2.state.activeSuit).toBe("HEARTS");
    expect(s2.state.pendingBomb?.drawCount).toBe(10);
    expect(s2.state.currentPlayerIndex).toBe(2);
  });

  it("blocks a Joker (+5) bomb with any Ace, enters CHOOSING_SUIT, and advances turn after selection", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["JOKER_RED", "4_CLUBS"] },
        { id: "p2", hand: ["A_CLUBS", "5_CLUBS"] },
        { id: "p3", hand: ["6_SPADES"] }
      ],
      discardPile: ["7_HEARTS"]
    });

    const bomb = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_RED"]
      })
    );

    const block = expectAccepted(
      applyAction(bomb.state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["A_CLUBS"]
      })
    );

    expect(block.state.pendingBomb).toBeNull();
    expect(block.state.phase).toBe("CHOOSING_SUIT");
    expect(block.state.pendingSuitChoice).toEqual({
      playerId: "p2",
      reason: "BOMB_BLOCK",
      allowRankRequest: false,
      afterSelection: "ADVANCE_TURN"
    });
    expect(block.events).toContainEqual({ type: "BOMB_BLOCKED", playerId: "p2" });

    const choose = expectAccepted(
      applyAction(block.state, {
        type: "CHOOSE_SUIT",
        actionId: "a3",
        expectedRevision: 2,
        playerId: "p2",
        suit: "SPADES"
      })
    );

    expect(choose.state.phase).toBe("PLAYING");
    expect(choose.state.activeSuit).toBe("SPADES");
    expect(choose.state.currentPlayerIndex).toBe(2); // advances to p3
    expect(choose.events).toContainEqual({
      type: "SUIT_CHANGED",
      playerId: "p2",
      suit: "SPADES",
      reason: "BOMB_BLOCK"
    });
  });

  it("draws the full pending bomb count, clears pendingBomb, and resets Kadi declaration", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["3_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["9_HEARTS"], hasDeclaredKadi: true }
      ],
      discardPile: ["7_HEARTS"]
    });

    const bomb = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["3_HEARTS"]
      })
    );

    const draw = expectAccepted(
      applyAction(bomb.state, {
        type: "DRAW_CARD",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2"
      })
    );

    expect(draw.state.phase).toBe("PLAYING");
    expect(draw.state.pendingBomb).toBeNull();
    expect(draw.state.players[1]?.hand).toHaveLength(4); // 1 + 3
    expect(draw.state.players[1]?.hasDeclaredKadi).toBe(false);
    expect(draw.state.currentPlayerIndex).toBe(0);
    expect(draw.events).toContainEqual({
      type: "CARDS_DRAWN",
      playerId: "p2",
      count: 3,
      reason: "BOMB"
    });
    expect(draw.events).toContainEqual({
      type: "KADI_RESET",
      playerId: "p2"
    });
  });
});