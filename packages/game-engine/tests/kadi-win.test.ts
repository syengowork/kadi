import { describe, expect, it } from "vitest";
import {
  DEFAULT_RULES,
  GAME_MODE_PRESETS,
  type GameModePresetId,
  applyAction,
  assertCardById,
  canArrangeAsWinningSequence,
  createGame,
  findWinningArrangement,
  validatePlayMove,
  validateWinningMove
} from "../src";
import { buildState, expectAccepted, expectRejected } from "./test-helpers";

const cards = (ids: readonly string[]) => ids.map(assertCardById);
const ALL_PRESET_IDS = Object.keys(GAME_MODE_PRESETS) as GameModePresetId[];

describe("Niko Kadi Arrangement, Declaration Window & Winning Rules", () => {
  it("identifies valid and invalid winning-hand arrangements accurately", () => {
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

    const arranged = findWinningArrangement(
      cards(["4_DIAMONDS", "Q_CLUBS", "4_CLUBS"]),
      DEFAULT_RULES
    );
    expect(arranged?.map((c) => c.id)).toEqual(["Q_CLUBS", "4_CLUBS", "4_DIAMONDS"]);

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

    const p2Draw = expectAccepted(
      applyAction(p1Play.state, {
        type: "DRAW_CARD",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p2"
      })
    );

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

    expect(p1Play.state.kadiWindow?.playerId).toBe("p1");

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

    expect(playJack.state.currentPlayerIndex).toBe(0);
    expect(playJack.state.kadiWindow?.playerId).toBe("p1");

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

  it("blocks winning in ALL game modes whenever another player is cardless", () => {
    for (const presetId of ALL_PRESET_IDS) {
      const rules = GAME_MODE_PRESETS[presetId].rules;
      expect(rules.cardlessBlocksWin).toBe(true);

      const state = buildState({
        players: [
          { id: "p1", hand: ["5_HEARTS"], hasDeclaredKadi: true },
          { id: "p2", hand: [], isCardless: true }
        ],
        discardPile: ["9_HEARTS"],
        rules
      });

      const validation = validatePlayMove(state, state.players[0]!, ["5_HEARTS"]);
      expect(validation.ok).toBe(true);
      if (validation.ok) {
        expect(validation.move.wouldWin).toBe(false);
        expect(validation.move.winBlockedReason).toBe("CARDLESS_PLAYER");
      }

      const winCheck = validateWinningMove(state, state.players[0]!, ["5_HEARTS"]);
      expect(winCheck.ok).toBe(false);
      if (!winCheck.ok) {
        expect(winCheck.code).toBe("INVALID_SEQUENCE");
      }

      const res = expectAccepted(
        applyAction(state, {
          type: "PLAY_CARDS",
          actionId: `cardless-block-${presetId}`,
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
    }
  });

  it("initializes every player with hasTakenTurn = false on createGame", () => {
    const fresh = createGame({
      players: [
        { id: "p1", nickname: "A" },
        { id: "p2", nickname: "B" },
        { id: "p3", nickname: "C" }
      ],
      seed: 101
    });

    expect(fresh.players.every((p) => p.hasTakenTurn === false)).toBe(true);
  });

  it("blocks winning in ALL game modes when a player was skipped by Jump and never played or drew, allowing cardless play or normal draw", () => {
    for (const presetId of ALL_PRESET_IDS) {
      const rules = GAME_MODE_PRESETS[presetId].rules;
      expect(rules.requireAllPlayersPlayedToWin).toBe(true);

      const state = buildState({
        players: [
          { id: "p1", hand: ["J_HEARTS", "9_HEARTS"], hasTakenTurn: false },
          { id: "p2", hand: ["6_CLUBS", "10_CLUBS"], hasTakenTurn: false },
          { id: "p3", hand: ["7_HEARTS", "4_SPADES"], hasTakenTurn: false }
        ],
        discardPile: ["5_HEARTS"],
        rules
      });

      // P1 plays J♥ (skips P2) + declares Kadi atomically
      const afterJump = expectAccepted(
        applyAction(state, {
          type: "PLAY_CARDS",
          actionId: `j-${presetId}`,
          expectedRevision: 0,
          playerId: "p1",
          cardIds: ["J_HEARTS"],
          declareKadi: true
        })
      );
      expect(afterJump.state.players[0]?.hasTakenTurn).toBe(true);
      expect(afterJump.state.players[1]?.hasTakenTurn).toBe(false);
      expect(afterJump.state.currentPlayerIndex).toBe(2);

      // P3 plays 7♥ -> turn returns to P1 while P2 still has NEVER played or drawn
      const afterP3 = expectAccepted(
        applyAction(afterJump.state, {
          type: "PLAY_CARDS",
          actionId: `p3-${presetId}`,
          expectedRevision: 1,
          playerId: "p3",
          cardIds: ["7_HEARTS"]
        })
      );
      expect(afterP3.state.currentPlayerIndex).toBe(0);
      expect(afterP3.state.players[1]?.hasTakenTurn).toBe(false);
      expect(afterP3.state.players[2]?.hasTakenTurn).toBe(true);

      const check = validatePlayMove(afterP3.state, afterP3.state.players[0]!, ["9_HEARTS"]);
      expect(check.ok).toBe(true);
      if (check.ok) {
        expect(check.move.wouldWin).toBe(false);
        expect(check.move.winBlockedReason).toBe("UNPLAYED_PLAYER");
      }

      const winCheck = validateWinningMove(
        afterP3.state,
        afterP3.state.players[0]!,
        ["9_HEARTS"]
      );
      expect(winCheck.ok).toBe(false);
      if (!winCheck.ok) {
        expect(winCheck.code).toBe("INVALID_SEQUENCE");
      }

      // Option A: P1 plays final card anyway -> becomes cardless (no win)
      const goCardless = expectAccepted(
        applyAction(afterP3.state, {
          type: "PLAY_CARDS",
          actionId: `cardless-${presetId}`,
          expectedRevision: 2,
          playerId: "p1",
          cardIds: ["9_HEARTS"]
        })
      );
      expect(goCardless.state.phase).toBe("PLAYING");
      expect(goCardless.state.winnerId).toBeNull();
      expect(goCardless.state.players[0]?.isCardless).toBe(true);
      expect(goCardless.state.players[0]?.hasDeclaredKadi).toBe(false);

      // Option B: P1 chooses to draw a card as normal instead of going cardless
      const drawNormal = expectAccepted(
        applyAction(afterP3.state, {
          type: "DRAW_CARD",
          actionId: `draw-${presetId}`,
          expectedRevision: 2,
          playerId: "p1"
        })
      );
      expect(drawNormal.state.phase).toBe("PLAYING");
      expect(drawNormal.state.players[0]?.isCardless).toBe(false);
      expect(drawNormal.state.players[0]?.hand.length).toBe(2);
      expect(drawNormal.state.currentPlayerIndex).toBe(1);
    }
  });

  it("blocks winning when Kickbacks bounce turns away from an unplayed seat, then unlocks winning once that seat acts", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["K_HEARTS", "9_SPADES"], hasTakenTurn: false },
        { id: "p2", hand: ["6_CLUBS", "10_CLUBS"], hasTakenTurn: false },
        { id: "p3", hand: ["K_SPADES", "4_SPADES"], hasTakenTurn: false }
      ],
      discardPile: ["5_HEARTS"]
    });

    // P1 plays K♥ (reverses CW -> CCW, bypassing P2 to P3) + declares Kadi
    const afterP1Kick = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "k1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["K_HEARTS"],
        declareKadi: true
      })
    );
    expect(afterP1Kick.state.direction).toBe(-1);
    expect(afterP1Kick.state.currentPlayerIndex).toBe(2);
    expect(afterP1Kick.state.players[1]?.hasTakenTurn).toBe(false);

    // P3 plays K♠ (reverses CCW -> CW, sending turn right back to P1 while P2 STILL hasn't played)
    const afterP3Kick = expectAccepted(
      applyAction(afterP1Kick.state, {
        type: "PLAY_CARDS",
        actionId: "k2",
        expectedRevision: 1,
        playerId: "p3",
        cardIds: ["K_SPADES"]
      })
    );
    expect(afterP3Kick.state.direction).toBe(1);
    expect(afterP3Kick.state.currentPlayerIndex).toBe(0);
    expect(afterP3Kick.state.players[1]?.hasTakenTurn).toBe(false);

    // P1 holds matching 9♠ with Kadi declared, but cannot win yet because P2 has never acted
    const blockedCheck = validatePlayMove(
      afterP3Kick.state,
      afterP3Kick.state.players[0]!,
      ["9_SPADES"]
    );
    expect(blockedCheck.ok).toBe(true);
    if (blockedCheck.ok) {
      expect(blockedCheck.move.wouldWin).toBe(false);
      expect(blockedCheck.move.winBlockedReason).toBe("UNPLAYED_PLAYER");
    }

    // Playing 9♠ right now leaves P1 cardless instead of winning
    const blockedPlay = expectAccepted(
      applyAction(afterP3Kick.state, {
        type: "PLAY_CARDS",
        actionId: "p1-cardless",
        expectedRevision: 2,
        playerId: "p1",
        cardIds: ["9_SPADES"]
      })
    );
    expect(blockedPlay.state.phase).toBe("PLAYING");
    expect(blockedPlay.state.players[0]?.isCardless).toBe(true);

    // Now test the unlocked flow: P2 draws on their turn -> P1 wins cleanly once everyone has acted
    const unlockedState = buildState({
      players: [
        { id: "p1", hand: ["9_SPADES"], hasDeclaredKadi: true, hasTakenTurn: true },
        { id: "p2", hand: ["6_CLUBS", "10_CLUBS"], hasTakenTurn: false },
        { id: "p3", hand: ["4_SPADES", "7_CLUBS"], hasTakenTurn: true }
      ],
      discardPile: ["K_SPADES"],
      currentPlayerIndex: 1
    });

    const afterP2Draw = expectAccepted(
      applyAction(unlockedState, {
        type: "DRAW_CARD",
        actionId: "p2-first-turn",
        expectedRevision: 0,
        playerId: "p2"
      })
    );
    expect(afterP2Draw.state.players[1]?.hasTakenTurn).toBe(true);

    const afterP3Play = expectAccepted(
      applyAction(afterP2Draw.state, {
        type: "PLAY_CARDS",
        actionId: "p3-play",
        expectedRevision: 1,
        playerId: "p3",
        cardIds: ["4_SPADES"]
      })
    );
    expect(afterP3Play.state.currentPlayerIndex).toBe(0);

    const win = expectAccepted(
      applyAction(afterP3Play.state, {
        type: "PLAY_CARDS",
        actionId: "p1-win",
        expectedRevision: 2,
        playerId: "p1",
        cardIds: ["9_SPADES"]
      })
    );
    expect(win.state.phase).toBe("ROUND_OVER");
    expect(win.state.winnerId).toBe("p1");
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