import { describe, expect, it } from "vitest";
import {
  CLASSIC_LOUNGE_RULES,
  NAIROBI_STREET_RULES,
  SUDDEN_SINGLE_RULES,
  TOP_CARD_BLITZ_RULES,
  applyAction,
  assertCardById,
  canArrangeAsWinningSequence
} from "../src";
import { buildState, expectAccepted, expectRejected } from "./test-helpers";

describe("Nairobi Street Rules: Special A♠, Double Requests, Counters, Free Q/8, Bomb Redirects & Modes", () => {
  it("lets A♠ (Special Ace) lock 9♣ + declare Kadi, forces draws, and wins when turn returns", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["A_SPADES", "9_CLUBS"] },
        { id: "p2", hand: ["7_CLUBS", "9_HEARTS"] },
        { id: "p3", hand: ["4_CLUBS", "10_SPADES"] }
      ],
      discardPile: ["5_HEARTS"],
      rules: NAIROBI_STREET_RULES
    });

    const s1 = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "a1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_SPADES"],
        declareKadi: true
      })
    );

    expect(s1.state.phase).toBe("CHOOSING_SUIT");
    expect(s1.state.pendingSuitChoice?.allowRankRequest).toBe(true);
    expect(s1.state.players[0]?.hasDeclaredKadi).toBe(true);

    const s2 = expectAccepted(
      applyAction(s1.state, {
        type: "CHOOSE_SUIT",
        actionId: "a2",
        expectedRevision: 1,
        playerId: "p1",
        suit: "CLUBS",
        rank: "9"
      })
    );

    expect(s2.state.activeCardRequest).toEqual({
      kind: "SUIT_AND_RANK",
      suit: "CLUBS",
      rank: "9",
      sourcePlayerId: "p1"
    });
    expect(s2.state.currentPlayerIndex).toBe(1);

    expectRejected(
      applyAction(s2.state, {
        type: "PLAY_CARDS",
        actionId: "p2-bad1",
        expectedRevision: 2,
        playerId: "p2",
        cardIds: ["7_CLUBS"]
      }),
      "TABLE_MISMATCH"
    );
    expectRejected(
      applyAction(s2.state, {
        type: "PLAY_CARDS",
        actionId: "p2-bad2",
        expectedRevision: 2,
        playerId: "p2",
        cardIds: ["9_HEARTS"]
      }),
      "TABLE_MISMATCH"
    );

    const s3 = expectAccepted(
      applyAction(s2.state, {
        type: "DRAW_CARD",
        actionId: "p2-draw",
        expectedRevision: 2,
        playerId: "p2"
      })
    );
    expect(s3.state.activeCardRequest?.rank).toBe("9");

    const s4 = expectAccepted(
      applyAction(s3.state, {
        type: "DRAW_CARD",
        actionId: "p3-draw",
        expectedRevision: 3,
        playerId: "p3"
      })
    );
    expect(s4.state.currentPlayerIndex).toBe(0);

    const win = expectAccepted(
      applyAction(s4.state, {
        type: "PLAY_CARDS",
        actionId: "p1-win",
        expectedRevision: 4,
        playerId: "p1",
        cardIds: ["9_CLUBS"]
      })
    );
    expect(win.state.phase).toBe("ROUND_OVER");
    expect(win.state.winnerId).toBe("p1");
  });

  it("forbids requesting Aces or Jokers on a Double Request and forbids rank requests on 1 normal Ace", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["A_HEARTS", "A_SPADES", "4_CLUBS"] },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["6_HEARTS"],
      rules: NAIROBI_STREET_RULES
    });

    const oneA = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "one-a",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_HEARTS"]
      })
    );
    expect(oneA.state.pendingSuitChoice?.allowRankRequest).toBe(false);
    expectRejected(
      applyAction(oneA.state, {
        type: "CHOOSE_SUIT",
        actionId: "one-a-rank",
        expectedRevision: 1,
        playerId: "p1",
        suit: "CLUBS",
        rank: "9"
      }),
      "INVALID_REQUEST"
    );

    const specialA = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "sp-a",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_SPADES"]
      })
    );
    expectRejected(
      applyAction(specialA.state, {
        type: "CHOOSE_SUIT",
        actionId: "spoof-ace",
        expectedRevision: 1,
        playerId: "p1",
        suit: "CLUBS",
        rank: "A" as unknown as "9"
      }),
      "INVALID_REQUEST"
    );
  });

  it("resolves 1A, 2A, and 3A counters against an active Double Request", () => {
    const lockedState = buildState({
      players: [
        { id: "p1", hand: ["A_HEARTS", "A_DIAMONDS", "A_CLUBS", "4_SPADES"] },
        { id: "p2", hand: ["7_CLUBS", "7_DIAMONDS", "5_HEARTS"] }
      ],
      discardPile: ["A_SPADES"],
      activeSuit: "CLUBS",
      activeCardRequest: {
        kind: "SUIT_AND_RANK",
        suit: "CLUBS",
        rank: "9",
        sourcePlayerId: "p2"
      },
      rules: NAIROBI_STREET_RULES
    });

    const counter1 = expectAccepted(
      applyAction(lockedState, {
        type: "PLAY_CARDS",
        actionId: "c1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_HEARTS"]
      })
    );
    expect(counter1.state.phase).toBe("PLAYING");
    expect(counter1.state.activeCardRequest).toBeNull();
    expect(counter1.state.activeSuit).toBe("CLUBS");
    expect(counter1.state.currentPlayerIndex).toBe(1);

    const p2Combo = expectAccepted(
      applyAction(counter1.state, {
        type: "PLAY_CARDS",
        actionId: "p2-combo",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["7_CLUBS", "7_DIAMONDS"]
      })
    );
    expect(p2Combo.state.activeSuit).toBe("DIAMONDS");

    const counter2 = expectAccepted(
      applyAction(lockedState, {
        type: "PLAY_CARDS",
        actionId: "c2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_HEARTS", "A_DIAMONDS"]
      })
    );
    expect(counter2.state.phase).toBe("CHOOSING_SUIT");
    expect(counter2.state.pendingSuitChoice?.allowRankRequest).toBe(false);

    const counter3 = expectAccepted(
      applyAction(lockedState, {
        type: "PLAY_CARDS",
        actionId: "c3",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["A_HEARTS", "A_DIAMONDS", "A_CLUBS"]
      })
    );
    expect(counter3.state.phase).toBe("CHOOSING_SUIT");
    expect(counter3.state.pendingSuitChoice?.allowRankRequest).toBe(true);
  });

  it("lets 1 Joker strip a Double Request purely defensively, and 2 Jokers open the last Joker's color", () => {
    const lockedState = buildState({
      players: [
        { id: "p1", hand: ["JOKER_RED", "JOKER_BLACK", "4_HEARTS"] },
        { id: "p2", hand: ["6_SPADES", "7_CLUBS", "5_HEARTS"] }
      ],
      discardPile: ["A_SPADES"],
      activeSuit: "CLUBS",
      activeCardRequest: {
        kind: "SUIT_AND_RANK",
        suit: "CLUBS",
        rank: "9",
        sourcePlayerId: "p2"
      },
      rules: NAIROBI_STREET_RULES
    });

    const oneJoker = expectAccepted(
      applyAction(lockedState, {
        type: "PLAY_CARDS",
        actionId: "j1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_RED"]
      })
    );
    expect(oneJoker.state.phase).toBe("PLAYING");
    expect(oneJoker.state.pendingBomb).toBeNull();
    expect(oneJoker.state.activeCardRequest).toBeNull();
    expect(oneJoker.state.activeSuit).toBe("CLUBS");

    const twoJokers = expectAccepted(
      applyAction(lockedState, {
        type: "PLAY_CARDS",
        actionId: "j2",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_RED", "JOKER_BLACK"]
      })
    );
    expect(twoJokers.state.phase).toBe("PLAYING");
    expect(twoJokers.state.pendingBomb).toBeNull();
    expect(twoJokers.state.activeCardRequest).toBeNull();
    expect(twoJokers.state.openColor).toBe("BLACK");

    expectRejected(
      applyAction(twoJokers.state, {
        type: "PLAY_CARDS",
        actionId: "p2-red",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["5_HEARTS"]
      }),
      "TABLE_MISMATCH"
    );

    const playClub = expectAccepted(
      applyAction(twoJokers.state, {
        type: "PLAY_CARDS",
        actionId: "p2-club",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["7_CLUBS"]
      })
    );
    expect(playClub.state.openColor).toBeNull();
    expect(playClub.state.activeSuit).toBe("CLUBS");
  });

  it("supports FREE_MIXED Q/8 chains in any order (8QQ8Q8) and opening any Q/8 on an unanswered Q/8", () => {
    const state = buildState({
      players: [
        {
          id: "p1",
          hand: [
            "8_CLUBS",
            "Q_HEARTS",
            "Q_DIAMONDS",
            "8_SPADES",
            "Q_SPADES",
            "8_HEARTS",
            "5_HEARTS",
            "4_DIAMONDS"
          ]
        },
        { id: "p2", hand: ["8_DIAMONDS", "6_DIAMONDS"] }
      ],
      discardPile: ["9_CLUBS"],
      rules: NAIROBI_STREET_RULES
    });

    const chain = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "free-q",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: [
          "8_CLUBS",
          "Q_HEARTS",
          "Q_DIAMONDS",
          "8_SPADES",
          "Q_SPADES",
          "8_HEARTS",
          "5_HEARTS"
        ]
      })
    );
    expect(chain.state.activeSuit).toBe("HEARTS");

    const unansweredState = buildState({
      players: [
        { id: "p1", hand: ["8_DIAMONDS", "6_DIAMONDS", "4_CLUBS"] },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["Q_SPADES"],
      rules: NAIROBI_STREET_RULES
    });

    const openOnQ = expectAccepted(
      applyAction(unansweredState, {
        type: "PLAY_CARDS",
        actionId: "open-q",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["8_DIAMONDS", "6_DIAMONDS"]
      })
    );
    expect(openOnQ.state.activeSuit).toBe("DIAMONDS");
  });

  it("supports Bomb ni Bomb mixed single-turn stacks, K Kickback, J Self-Jump, and Ace power bomb blocks", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["2_HEARTS", "3_SPADES", "JOKER_RED", "4_CLUBS"] },
        { id: "p2", hand: ["K_DIAMONDS", "J_CLUBS", "A_HEARTS", "A_SPADES", "5_CLUBS"] },
        { id: "p3", hand: ["6_CLUBS", "7_SPADES"] }
      ],
      discardPile: ["9_HEARTS"],
      rules: NAIROBI_STREET_RULES
    });

    const s1 = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "b1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["2_HEARTS", "3_SPADES", "JOKER_RED"]
      })
    );
    expect(s1.state.pendingBomb?.drawCount).toBe(10);
    expect(s1.state.currentPlayerIndex).toBe(1);

    const kickback = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "b-kick",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["K_DIAMONDS"]
      })
    );
    expect(kickback.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(kickback.state.pendingBomb?.drawCount).toBe(10);
    expect(kickback.state.direction).toBe(-1);
    expect(kickback.state.currentPlayerIndex).toBe(0);

    const selfJump = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "b-jump",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["J_CLUBS"]
      })
    );
    expect(selfJump.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(selfJump.state.pendingBomb?.drawCount).toBe(10);
    expect(selfJump.state.currentPlayerIndex).toBe(2);

    const normalAceBlock = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "b-ace1",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["A_HEARTS"]
      })
    );
    expect(normalAceBlock.state.phase).toBe("PLAYING");
    expect(normalAceBlock.state.pendingBomb).toBeNull();
    expect(normalAceBlock.state.activeSuit).toBe("HEARTS");
    expect(normalAceBlock.state.currentPlayerIndex).toBe(2);

    const specialAceBlock = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "b-ace2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["A_SPADES"]
      })
    );
    expect(specialAceBlock.state.phase).toBe("CHOOSING_SUIT");
    expect(specialAceBlock.state.pendingSuitChoice?.allowRankRequest).toBe(false);
  });

  it("allows playing any bomb (2, 3, or Joker of any suit/color) on a top-card Joker in Nairobi Street", () => {
    // 1. Settled top Joker (e.g. after someone absorbed a +5 bomb)
    const settledJoker = buildState({
      players: [
        { id: "p1", hand: ["2_SPADES", "3_CLUBS", "JOKER_BLACK", "5_SPADES", "4_HEARTS"] },
        { id: "p2", hand: ["6_CLUBS"] }
      ],
      discardPile: ["JOKER_RED"],
      activeSuit: "HEARTS",
      rules: NAIROBI_STREET_RULES
    });

    // Off-color non-bomb 5♠ is still rejected
    expectRejected(
      applyAction(settledJoker, {
        type: "PLAY_CARDS",
        actionId: "plain-offcolor",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["5_SPADES"]
      }),
      "TABLE_MISMATCH"
    );

    // Off-color 2♠ on Red Joker -> accepted & arms +2 bomb
    const play2 = expectAccepted(
      applyAction(settledJoker, {
        type: "PLAY_CARDS",
        actionId: "bomb-2-on-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["2_SPADES"]
      })
    );
    expect(play2.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(play2.state.pendingBomb?.drawCount).toBe(2);
    expect(play2.state.activeSuit).toBe("SPADES");

    // Off-color 3♣ on Red Joker -> accepted & arms +3 bomb
    const play3 = expectAccepted(
      applyAction(settledJoker, {
        type: "PLAY_CARDS",
        actionId: "bomb-3-on-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["3_CLUBS"]
      })
    );
    expect(play3.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(play3.state.pendingBomb?.drawCount).toBe(3);

    // Opposite-color Joker on Red Joker -> accepted & arms +5 bomb
    const playJoker = expectAccepted(
      applyAction(settledJoker, {
        type: "PLAY_CARDS",
        actionId: "bomb-joker-on-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_BLACK"]
      })
    );
    expect(playJoker.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(playJoker.state.pendingBomb?.drawCount).toBe(5);

    // Mixed bomb stack starting with off-color 2♠ -> 3♣ on Red Joker -> +5 bomb
    const playMixedStack = expectAccepted(
      applyAction(settledJoker, {
        type: "PLAY_CARDS",
        actionId: "bomb-mixed-on-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["2_SPADES", "3_CLUBS"]
      })
    );
    expect(playMixedStack.state.phase).toBe("AWAITING_BOMB_RESPONSE");
    expect(playMixedStack.state.pendingBomb?.drawCount).toBe(5);

    // 2. Also applies when a 2-Joker defense opened a color (openColor: RED, top: JOKER_RED)
    const openColorJoker = buildState({
      players: [
        { id: "p1", hand: ["3_SPADES", "6_SPADES"] },
        { id: "p2", hand: ["7_CLUBS"] }
      ],
      discardPile: ["JOKER_BLACK", "JOKER_RED"],
      openColor: "RED",
      activeSuit: "HEARTS",
      rules: NAIROBI_STREET_RULES
    });

    const bombOnOpenColor = expectAccepted(
      applyAction(openColorJoker, {
        type: "PLAY_CARDS",
        actionId: "bomb-on-open-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["3_SPADES"]
      })
    );
    expect(bombOnOpenColor.state.openColor).toBeNull();
    expect(bombOnOpenColor.state.pendingBomb?.drawCount).toBe(3);

    // 3. Also applies when responding to an active Joker bomb (+5 -> +7 via off-color 2♠)
    const activeJokerBomb = buildState({
      players: [
        { id: "p1", hand: ["2_SPADES", "4_CLUBS"] },
        { id: "p2", hand: ["7_CLUBS"] }
      ],
      discardPile: ["JOKER_RED"],
      activeSuit: "HEARTS",
      phase: "AWAITING_BOMB_RESPONSE",
      pendingBomb: { drawCount: 5, lastRank: "JOKER", sourcePlayerId: "p2" },
      rules: NAIROBI_STREET_RULES
    });

    const stackOnActiveJoker = expectAccepted(
      applyAction(activeJokerBomb, {
        type: "PLAY_CARDS",
        actionId: "stack-2-on-active-joker",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["2_SPADES"]
      })
    );
    expect(stackOnActiveJoker.state.pendingBomb?.drawCount).toBe(7);
  });

  it("restricts the top-card Joker open-bomb rule exclusively to Nairobi Street", () => {
    const nonNairobiModes = [
      ["CLASSIC_LOUNGE", CLASSIC_LOUNGE_RULES],
      ["TOP_CARD_BLITZ", TOP_CARD_BLITZ_RULES],
      ["SUDDEN_SINGLE", SUDDEN_SINGLE_RULES]
    ] as const;

    for (const [label, modeRules] of nonNairobiModes) {
      expect(modeRules.allowAnyBombOnTopJoker).toBe(false);

      const state = buildState({
        players: [
          { id: "p1", hand: ["2_SPADES", "3_CLUBS", "4_HEARTS"] },
          { id: "p2", hand: ["6_CLUBS"] }
        ],
        discardPile: ["JOKER_RED"],
        activeSuit: "HEARTS",
        rules: modeRules
      });

      expectRejected(
        applyAction(state, {
          type: "PLAY_CARDS",
          actionId: `reject-2-${label}`,
          expectedRevision: 0,
          playerId: "p1",
          cardIds: ["2_SPADES"]
        }),
        "TABLE_MISMATCH"
      );

      expectRejected(
        applyAction(state, {
          type: "PLAY_CARDS",
          actionId: `reject-3-${label}`,
          expectedRevision: 0,
          playerId: "p1",
          cardIds: ["3_CLUBS"]
        }),
        "TABLE_MISMATCH"
      );
    }
  });

  it("requires suit/color match for K/J bomb redirects under SAME_RANK rules", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["K_SPADES", "K_HEARTS", "4_CLUBS"] },
        { id: "p2", hand: ["5_CLUBS"] }
      ],
      discardPile: ["2_HEARTS"],
      phase: "AWAITING_BOMB_RESPONSE",
      pendingBomb: { drawCount: 2, lastRank: "2", sourcePlayerId: "p2" },
      rules: {
        bombStacking: "SAME_RANK",
        allowBombKickback: true,
        allowBombJump: true
      }
    });

    expectRejected(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "bad-k",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["K_SPADES"]
      }),
      "MUST_RESPOND_TO_BOMB"
    );

    const okK = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "good-k",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["K_HEARTS"]
      })
    );
    expect(okK.state.currentPlayerIndex).toBe(1);
    expect(okK.state.pendingBomb?.drawCount).toBe(2);
  });

  it("computes only the last played bomb card under TOP_CARD_ONLY mode", () => {
    const state = buildState({
      players: [
        { id: "p1", hand: ["JOKER_RED", "4_CLUBS"] },
        { id: "p2", hand: ["3_SPADES", "2_DIAMONDS", "5_CLUBS"] },
        { id: "p3", hand: ["6_CLUBS"] }
      ],
      discardPile: ["9_HEARTS"],
      rules: TOP_CARD_BLITZ_RULES
    });

    const s1 = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "t1",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["JOKER_RED"]
      })
    );
    expect(s1.state.pendingBomb?.drawCount).toBe(5);

    const s2 = expectAccepted(
      applyAction(s1.state, {
        type: "PLAY_CARDS",
        actionId: "t2",
        expectedRevision: 1,
        playerId: "p2",
        cardIds: ["3_SPADES", "2_DIAMONDS"]
      })
    );
    expect(s2.state.pendingBomb?.drawCount).toBe(2);
  });

  it("blocks multi-card stack wins and stack Kadi declarations in SINGLE_CARD_ONLY mode", () => {
    expect(
      canArrangeAsWinningSequence(
        [assertCardById("7_HEARTS"), assertCardById("7_SPADES")],
        SUDDEN_SINGLE_RULES
      )
    ).toBe(false);
    expect(
      canArrangeAsWinningSequence(
        [assertCardById("Q_HEARTS"), assertCardById("5_HEARTS")],
        SUDDEN_SINGLE_RULES
      )
    ).toBe(false);
    expect(
      canArrangeAsWinningSequence([assertCardById("7_HEARTS")], SUDDEN_SINGLE_RULES)
    ).toBe(true);

    const state = buildState({
      players: [
        { id: "p1", hand: ["7_HEARTS", "7_SPADES"], hasDeclaredKadi: true },
        { id: "p2", hand: ["9_CLUBS"] }
      ],
      discardPile: ["5_HEARTS"],
      rules: SUDDEN_SINGLE_RULES
    });

    const res = expectAccepted(
      applyAction(state, {
        type: "PLAY_CARDS",
        actionId: "no-stack-win",
        expectedRevision: 0,
        playerId: "p1",
        cardIds: ["7_HEARTS", "7_SPADES"]
      })
    );
    expect(res.state.phase).toBe("PLAYING");
    expect(res.state.winnerId).toBeNull();
    expect(res.state.players[0]?.isCardless).toBe(true);
  });
});