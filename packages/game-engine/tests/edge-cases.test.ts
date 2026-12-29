import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  isPlainCard,
  projectPrivateView,
  projectPublicView,
  updatePlayerConnection
} from "../src";
import {
  assertCoreInvariants,
  buildState,
  expectAccepted,
  expectRejected
} from "./test-helpers";

describe("Kadi Edge Cases: Reshuffles, Cardless Lifecycle, Stalls, Idempotency & Security", () => {
  it("initializes deterministically with the same seed and always opens on a Plain card", () => {
    const g1 = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "p2", nickname: "Brian" },
        { id: "p3", nickname: "Chidi" }
      ],
      seed: "nairobi-2026"
    });
    const g2 = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "p2", nickname: "Brian" },
        { id: "p3", nickname: "Chidi" }
      ],
      seed: "nairobi-2026"
    });

    assertCoreInvariants(g1);
    expect(g1).toEqual(g2);
    expect(g1.players.every((p) => p.hand.length === 4)).toBe(true);
    const opening = g1.discardPile[0];
    expect(opening).toBeDefined();
    expect(isPlainCard(opening!)).toBe(true);
  });

  it("reshuffles discard pile mid-bomb and resolves partial draws cleanly when exhausted", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_HEARTS"] },
        { id: "p2", hand: ["4_CLUBS"] } // absorbs overflow cards
      ],
      discardPile: ["4_HEARTS", "JOKER_RED"], // 1 reshufflable card + top discard
      drawPile: ["5_CLUBS", "6_CLUBS"], // only 2 cards in drawPile
      overflowPlayerIndex: 1,
      phase: "AWAITING_BOMB_RESPONSE",
      pendingBomb: { drawCount: 5, lastRank: "JOKER", sourcePlayerId: "p2" },
      activeSuit: "HEARTS"
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "bomb-partial",
        expectedRevision: 0,
        playerId: "p1"
      })
    );

    // Drew 2 from drawPile + reshuffled 1 from discardPile = 3 total (requested 5)
    expect(res.state.phase).toBe("PLAYING");
    expect(res.state.pendingBomb).toBeNull();
    expect(res.state.players[0]?.hand).toHaveLength(4); // 1 + 3
    expect(res.state.drawPile).toHaveLength(0);
    expect(res.state.discardPile.map((c) => c.id)).toEqual(["JOKER_RED"]);
    expect(res.events).toContainEqual({
      type: "DECK_RESHUFFLED",
      deckCycle: 2,
      cardsRecycled: 1
    });
    expect(res.events).toContainEqual({
      type: "CARDS_DRAWN",
      playerId: "p1",
      count: 3,
      reason: "BOMB"
    });
  });

  it("handles zero-card partial bomb draw without crashing", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["9_HEARTS"] },
        { id: "p2", hand: ["4_CLUBS"] }
      ],
      discardPile: ["2_HEARTS"], // 0 reshufflable discards
      drawPile: [],
      overflowPlayerIndex: 1,
      phase: "AWAITING_BOMB_RESPONSE",
      pendingBomb: { drawCount: 2, lastRank: "2", sourcePlayerId: "p2" },
      activeSuit: "HEARTS"
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "bomb-zero",
        expectedRevision: 0,
        playerId: "p1"
      })
    );

    expect(res.state.phase).toBe("PLAYING");
    expect(res.state.pendingBomb).toBeNull();
    expect(res.state.players[0]?.hand).toHaveLength(1);
    expect(res.events).toContainEqual({
      type: "CARDS_DRAWN",
      playerId: "p1",
      count: 0,
      reason: "BOMB"
    });
  });

  it("enforces cardless must-draw, clears cardless on draw, and handles empty-deck cardless pass + stall", () => {
    // 1. Cardless player cannot play, and clears cardless when deck has cards
    const normalDeckState = buildState({
      players: [
        { id: "p1", hand: [], isCardless: true },
        { id: "p2", hand: ["5_HEARTS"] }
      ],
      discardPile: ["4_HEARTS"]
    });

    expectRejected(
      applyAction(normalDeckState, {
        type: "PLAY_CARDS",
        actionId: "cardless-play",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: []
      }),
      "CARDLESS_MUST_DRAW"
    );

    const cleared = expectAccepted(
      applyAction(normalDeckState, {
        type: "DRAW_CARD",
        actionId: "cardless-draw",
        expectedRevision: 0,
        playerId: "p1"
      })
    );

    expect(cleared.state.players[0]?.isCardless).toBe(false);
    expect(cleared.state.players[0]?.hand).toHaveLength(1);
    expect(cleared.events).toContainEqual({
      type: "PLAYER_CLEARED_CARDLESS",
      playerId: "p1"
    });

    // 2. Empty-deck cardless draw remains cardless, passes turn, and stalls after a full loop
    const emptyDeckState = buildState({
      players: [
        { id: "p1", hand: [], isCardless: true },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["4_HEARTS"],
      drawPile: [],
      overflowPlayerIndex: 1
    });

    const p1Pass = expectAccepted(
      applyAction(emptyDeckState, {
        type: "DRAW_CARD",
        actionId: "p1-pass",
        expectedRevision: 0,
        playerId: "p1"
      })
    );

    expect(p1Pass.state.players[0]?.isCardless).toBe(true);
    expect(p1Pass.state.players[0]?.hand).toHaveLength(0);
    expect(p1Pass.state.currentPlayerIndex).toBe(1);
    expect(p1Pass.events).toContainEqual({
      type: "PLAYER_PASSED_CARDLESS",
      playerId: "p1"
    });

    // p2 also cannot draw -> consecutiveForcedPasses hits playerCount (2) -> ROUND_STALLED
    const p2Pass = expectAccepted(
      applyAction(p1Pass.state, {
        type: "DRAW_CARD",
        actionId: "p2-pass",
        expectedRevision: 1,
        playerId: "p2"
      })
    );

    expect(p2Pass.state.phase).toBe("ROUND_OVER");
    expect(p2Pass.state.endReason).toBe("STALLED");
    expect(p2Pass.state.winnerId).toBeNull();
    expect(p2Pass.events).toContainEqual({
      type: "ROUND_STALLED",
      reason: "EXHAUSTED_DECK_NO_PROGRESS"
    });
  });

  it("handles unanswered Question gracefully when zero penalty cards are available", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["Q_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["6_HEARTS"],
      drawPile: [],
      overflowPlayerIndex: 1
    });

    // Playing Q_HEARTS makes discardPile [6_HEARTS, Q_HEARTS], so 6_HEARTS CAN be reshuffled.
    // Verify reshuffle triggers and p1 receives 6_HEARTS!
    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "q-reshuffle",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_HEARTS"]
      })
    );

    expect(res.state.players[0]?.hand.map((c) => c.id)).toEqual([
      "4_CLUBS",
      "6_HEARTS"
    ]);
    expect(res.events).toContainEqual({
      type: "DECK_RESHUFFLED",
      deckCycle: 2,
      cardsRecycled: 1
    });
  });

  it("returns cached idempotent acknowledgement on duplicate action retry and rejects concurrent stale revisions", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["6_HEARTS", "9_SPADES"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    const first = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "move-uuid-1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS"]
      })
    );

    expect(first.idempotentReplay).toBe(false);
    expect(first.committedRevision).toBe(1);

    // Network drops before client sees ack; client retries identical action against revision 1 state
    const retry = expectAccepted(
      applyAction(first.state, {
        type: "PLAY_CARDS",
        actionId: "move-uuid-1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS"]
      })
    );

    expect(retry.idempotentReplay).toBe(true);
    expect(retry.committedRevision).toBe(1);
    expect(retry.state.revision).toBe(1);
    expect(retry.events).toEqual(first.events);

    // Concurrent client submits a different action against stale revision 0 -> rejected cleanly
    expectRejected(
      applyAction(first.state, {
        type: "DRAW_CARD",
        actionId: "p2-stale",
        expectedRevision: 0,
        playerId: "p2"
      }),
      "STALE_REVISION"
    );
  });

  it("rejects spoofed/unknown playerId, empty actionId, and keeps connection toggles non-revision-bumping", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["6_HEARTS"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    expectRejected(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "spoof-1",
        expectedRevision: 0,
        playerId: "attacker-id"
      }),
      "UNKNOWN_PLAYER"
    );

    expectRejected(
      applyAction(state, {
        type: "DRAW_CARD",
        actionId: "   ",
        expectedRevision: 0,
        playerId: "p1"
      }),
      "INVALID_ACTION_ID"
    );

    const disconnected = updatePlayerConnection(state, "p2", false);
    expect(disconnected.revision).toBe(state.revision);
    expect(disconnected.players[1]?.isConnected).toBe(false);
  });

  it("projects sanitized public views without leaking hidden hands or deck order", () => {
    const state = buildState({
      players: [
        { id: "p1", nickname: "Amina", hand: ["7_HEARTS", "4_CLUBS"] },
        { id: "p2", nickname: "Brian", hand: ["6_HEARTS", "A_SPADES"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    const pub = projectPublicView(state);
    expect("drawPile" in pub).toBe(false);
    expect("discardPile" in pub).toBe(false);
    expect(pub.players[0]).toEqual({
      id: "p1",
      nickname: "Amina",
      cardCount: 2,
      isConnected: true,
      isCardless: false,
      hasDeclaredKadi: false,
      hasTakenTurn: true
    });

    const privP1 = projectPrivateView(state, "p1");
    expect(privP1.hand.map((c) => c.id)).toEqual(["7_HEARTS", "4_CLUBS"]);
    expect(privP1.canDeclareKadiNow).toBe(false);
  });
});