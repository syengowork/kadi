import { describe, expect, it } from "vitest";
import {
  DEFAULT_RULES,
  applyAction,
  assertCardById,
  canArrangeAsWinningSequence,
  findWinningArrangement,
  validateWinningMove
} from "../src";
import { buildState, expectAccepted, expectRejected } from "./test-helpers";

const cards = (ids: readonly string[]) => ids.map(assertCardById);

describe("Niko Kadi Arrangement, Declaration Window & Winning Rules", () => {
  it("identifies valid and invalid winning-hand arrangements accurately", () => {
    // Valid arrangements
    expect(canArrangeAsWinningSequence(cards(["9_DIAMONDS"]), DEFAULT_RULES)).toBe(true);
    expect(
      canArrangeAsWinningSequence(cards(["7_HEARTS", "7_SPADES", "7_DIAMONDS"]), DEFAULT_RULES)
    ).toBe(true);
    expect(
      canArrangeAsWinningSequence(cards(["4_DIAMONDS", "Q_CLUBS", "4_CLUBS"]), DEFAULT_RULES)
    ).toBe(true);
    expect(
      canArrangeAsWinningSequence(
        cards(["5_CLUBS", "8_HEARTS", "Q_HEARTS", "5_HEARTS"]),
        DEFAULT_RULES
      )
    ).toBe(true);

    // Ordering returned by findWinningArrangement puts matching suit Plain right after final Question
    const arranged = findWinningArrangement(
      cards(["4_DIAMONDS", "Q_CLUBS", "4_CLUBS"]),
      DEFAULT_RULES
    );
    expect(arranged?.map((c) => c.id)).toEqual(["Q_CLUBS", "4_CLUBS", "4_DIAMONDS"]);

    // Invalid arrangements (including Jack, Kickback, Bomb, Ace, unanswered Q, mismatched plains)
    expect(canArrangeAsWinningSequence([], DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["J_SPADES"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["J_HEARTS", "5_HEARTS"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["K_HEARTS"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["2_DIAMONDS"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["A_SPADES"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["JOKER_RED"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["Q_HEARTS"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["Q_HEARTS", "5_CLUBS"]), DEFAULT_RULES)).toBe(false);
    expect(canArrangeAsWinningSequence(cards(["7_HEARTS", "9_HEARTS"]), DEFAULT_RULES)).toBe(false);

    // Mixed question toggle respected
    expect(
      canArrangeAsWinningSequence(cards(["Q_HEARTS", "8_HEARTS", "5_HEARTS"]), {
        allowMixedQuestions: false
      })
    ).toBe(false);
  });

  it("supports atomic Play & Niko Kadi followed by winning on the next turn", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "Q_CLUBS", "4_CLUBS", "4_DIAMONDS"] },
        { id: "p2", hand: ["9_HEARTS", "10_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    const p1Play = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS"],
        declareKadi: true
      })
    );

    expect(p1Play.state.players[0]?.hasDeclaredKadi).toBe(true);
    expect(p1Play.events).toContainEqual({ type: "KADI_DECLARED", playerId: "p1" });

    // p2 plays 10_CLUBS after drawing or matching; here p2 plays 9_HEARTS -> let's have p2 draw
    const p2Draw = expectAccepted(
      applyAction(p1Play.state, {
        type: "DRAW_CARD",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2"
      })
    );

    // Table is still HEARTS; p1's hand is [Q_CLUBS, 4_CLUBS, 4_DIAMONDS] -> cannot open on HEARTS!
    expectRejected(
      applyAction(p2Draw.state, {
        type: "PLAY_CARDS",
        actionId: "a3-bad-suit",
        expectedRevision: 2,
        playerId: "p1",
        cardIds: ["Q_CLUBS", "4_CLUBS", "4_DIAMONDS"]
      }),
      "TABLE_MISMATCH"
    );

    // Now test when table matches CLUBS
    const matchingTable = buildState({
      players: [
        { id: "p1", hand: ["Q_CLUBS", "4_CLUBS", "4_DIAMONDS"], hasDeclaredKadi: true },
        { id: "p2", hand: ["9_HEARTS"] }
      ],
      discardPile: ["10_CLUBS"]
    });

    expect(
      validateWinningMove(
        matchingTable,
        matchingTable.players[0]!,
        ["Q_CLUBS", "4_CLUBS", "4_DIAMONDS"]
      ).ok
    ).toBe(true);

    const win = expectAccepted(
      applyAction(matchingTable, {
        type: "PLAY_CARDS",
        actionId: "win-1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["Q_CLUBS", "4_CLUBS", "4_DIAMONDS"]
      })
    );

    expect(win.state.phase).toBe("ROUND_OVER");
    expect(win.state.winnerId).toBe("p1");
    expect(win.state.endReason).toBe("WIN");
    expect(win.events).toContainEqual({ type: "ROUND_WON", winnerId: "p1" });
  });

  it("opens non-blocking Kadi declaration window and expires it when the next gameplay action occurs", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "9_SPADES"] },
        { id: "p2", hand: ["6_HEARTS", "10_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    const p1Play = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS"]
      })
    );

    // Window is open for p1
    expect(p1Play.state.kadiWindow?.playerId).toBe("p1");

    // Branch A: p1 declares before p2 acts -> succeeds
    const declared = expectAccepted(
      applyAction(p1Play.state, {
        type: "DECLARE_KADI",
        actionId: "kadi-1",
        expectedRevision: 1,
        playerId: "p1"
      })
    );
    expect(declared.state.players[0]?.hasDeclaredKadi).toBe(true);
    expect(declared.state.kadiWindow).toBeNull();

    // Branch B: p2 acts first -> window expires and p1's late declaration is rejected
    const p2Play = expectAccepted(
      applyAction(p1Play.state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["6_HEARTS"]
      })
    );

    expectRejected(
      applyAction(p2Play.state, {
        type: "DECLARE_KADI",
        actionId: "kadi-late",
        expectedRevision: 2,
        playerId: "p1"
      }),
      "KADI_WINDOW_CLOSED"
    );
  });

  it("rejects false Kadi declaration when remaining hand contains a Jack or unanswered Question", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "J_SPADES"] },
        { id: "p2", hand: ["6_HEARTS"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS"],
        declareKadi: true
      }),
      "INVALID_KADI_HAND"
    );

    const normalPlay = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS"]
      })
    );

    // Window did not open because remaining hand is [J_SPADES]
    expect(normalPlay.state.kadiWindow).toBeNull();
    expectRejected(
      applyAction(normalPlay.state, {
        type: "DECLARE_KADI",
        actionId: "a3",
        expectedRevision: 1,
        playerId: "p1"
      }),
      "KADI_WINDOW_CLOSED"
    );
  });

  it("handles Kadi declaration window after a 2-player Jack extra turn", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["J_HEARTS", "9_HEARTS"] },
        { id: "p2", hand: ["6_CLUBS", "10_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"]
    });

    const playJack = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["J_HEARTS"]
      })
    );

    // Still p1's turn, and Kadi window is open for [9_HEARTS]
    expect(playJack.state.currentPlayerIndex).toBe(0);
    expect(playJack.state.kadiWindow?.playerId).toBe("p1");

    // Path 1: p1 forgets to declare Kadi and drops 9_HEARTS -> becomes cardless, no win
    const forgotWin = expectAccepted(
      applyAction(playJack.state, {
        type: "PLAY_CARDS",
        actionId: "a2-forgot",
        expectedRevision: 1,
        playerId: "p1",
        cardIds: ["9_HEARTS"]
      })
    );
    expect(forgotWin.state.phase).toBe("PLAYING");
    expect(forgotWin.state.players[0]?.isCardless).toBe(true);
    expect(forgotWin.state.kadiWindow).toBeNull();

    // Path 2: p1 calls DECLARE_KADI before playing 9_HEARTS -> wins cleanly
    const declare = expectAccepted(
      applyAction(playJack.state, {
        type: "DECLARE_KADI",
        actionId: "a2-kadi",
        expectedRevision: 1,
        playerId: "p1"
      })
    );
    const win = expectAccepted(
      applyAction(declare.state, {
        type: "PLAY_CARDS",
        actionId: "a3-win",
        expectedRevision: 2,
        playerId: "p1",
        cardIds: ["9_HEARTS"]
      })
    );
    expect(win.state.phase).toBe("ROUND_OVER");
    expect(win.state.winnerId).toBe("p1");
  });

  it("blocks winning when cardlessBlocksWin is enabled and another player is cardless", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["5_HEARTS"], hasDeclaredKadi: true },
        { id: "p2", hand: [], isCardless: true }
      ],
      discardPile: ["9_HEARTS"],
      rules: { cardlessBlocksWin: true }
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["5_HEARTS"]
      })
    );

    expect(res.state.phase).toBe("PLAYING");
    expect(res.state.winnerId).toBeNull();
    expect(res.state.players[0]?.isCardless).toBe(true);
    expect(res.state.players[0]?.hasDeclaredKadi).toBe(false);
    expect(res.events).toContainEqual({
      type: "PLAYER_BECAME_CARDLESS",
      playerId: "p1"
    });
  });

  it("rejects atomic declareKadi on an unanswered Question", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["Q_HEARTS", "9_SPADES"] },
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
        cardIds: ["Q_HEARTS"],
        declareKadi: true
      }),
      "INVALID_KADI_HAND"
    );
  });
});