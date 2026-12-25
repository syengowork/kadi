import { describe, expect, it } from "vitest";
import {
  ENGINE_VERSION,
  NAIROBI_STREET_RULES,
  RULESET_VERSION,
  appendMatchTraceEntry,
  applyAction,
  createGame,
  createMatchTrace,
  createRecordingRandomSource,
  createWebCryptoRandomSource,
  replayMatchTrace,
  serializeMatchTrace
} from "../src";
import { buildState, expectAccepted } from "./test-helpers";

describe("Match Trace Diagnostics & Bit-Exact CSPRNG Replay", () => {
  it("records live Web Crypto mid-game reshuffles and replays them bit-for-bit", () => {
    const initial = buildState({
      players: [
        { id: "p1", nickname: "You", hand: ["9_SPADES", "4_HEARTS"] },
        { id: "p2", nickname: "Amina", hand: ["7_CLUBS", "K_CLUBS"] }
      ],
      discardPile: ["4_CLUBS", "5_CLUBS", "6_CLUBS", "9_CLUBS", "10_CLUBS"],
      drawPile: ["6_HEARTS"], // 1 final card -> triggers immediate CSPRNG reshuffle
      overflowPlayerIndex: 1,
      rules: NAIROBI_STREET_RULES
    });

    let trace = createMatchTrace(initial, "trace-csprng-reshuffle");
    expect(trace.engineVersion).toBe(ENGINE_VERSION);
    expect(trace.rulesetVersion).toBe(RULESET_VERSION);

    const recorder = createRecordingRandomSource(createWebCryptoRandomSource());

    // Step 1: p1 draws final card -> triggers CSPRNG discard reshuffle (records exact rolls)
    const action1 = {
      type: "DRAW_CARD" as const,
      actionId: "a1",
      expectedRevision: 0,
      playerId: "p1"
    };
    const r1 = expectAccepted(applyAction(initial, action1, { random: recorder.source }));
    const rolls1 = recorder.drainRolls();
    expect(rolls1.length).toBeGreaterThan(0);

    trace = appendMatchTraceEntry(trace, {
      action: action1,
      committedRevision: r1.committedRevision,
      events: r1.events,
      randomRolls: rolls1
    });

    // Step 2: p2 draws from the freshly CSPRNG-shuffled draw pile
    const action2 = {
      type: "DRAW_CARD" as const,
      actionId: "a2",
      expectedRevision: 1,
      playerId: "p2"
    };
    const r2 = expectAccepted(applyAction(r1.state, action2, { random: recorder.source }));
    trace = appendMatchTraceEntry(trace, {
      action: action2,
      committedRevision: r2.committedRevision,
      events: r2.events,
      randomRolls: recorder.drainRolls()
    });

    // Round-trip through JSON serialization (simulating export + bug report import)
    const parsedTrace = JSON.parse(serializeMatchTrace(trace));
    const replay = replayMatchTrace(parsedTrace);

    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.replayedActions).toBe(2);
      // Every card in every hand and drawPile matches the live CSPRNG run identically!
      expect(replay.finalState.players[1]?.hand.map((c) => c.id)).toEqual(
        r2.state.players[1]?.hand.map((c) => c.id)
      );
      expect(replay.finalState.drawPile.map((c) => c.id)).toEqual(
        r2.state.drawPile.map((c) => c.id)
      );
      expect(replay.finalState.deckCycle).toBe(2);
    }
  });

  it("detects trace tampering or revision drift cleanly during replay", () => {
    const initial = createGame({
      players: [
        { id: "p1", nickname: "You" },
        { id: "p2", nickname: "Amina" }
      ],
      seed: "trace-drift-check",
      startingPlayerPolicy: "FIXED",
      startingPlayerIndex: 0
    });

    const action = {
      type: "DRAW_CARD" as const,
      actionId: "d1",
      expectedRevision: 0,
      playerId: "p1"
    };
    const res = expectAccepted(applyAction(initial, action));

    const tamperedTrace = appendMatchTraceEntry(createMatchTrace(initial, "tampered"), {
      action,
      committedRevision: 99, // deliberately wrong revision
      events: res.events,
      randomRolls: []
    });

    const replay = replayMatchTrace(tamperedTrace);
    expect(replay.ok).toBe(false);
    if (!replay.ok) {
      expect(replay.failedAtIndex).toBe(0);
      expect(replay.reason).toContain("Revision drift");
    }
  });
});