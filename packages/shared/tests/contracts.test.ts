import {
  NAIROBI_STREET_RULES,
  applyAction,
  createGame,
  projectPrivateView,
  projectPublicView
} from "@kadi/game-engine";
import { describe, expect, it } from "vitest";
import {
  ActionAckMessageSchema,
  CLIENT_MESSAGE,
  CreateRoomOptionsSchema,
  DomainEventSchema,
  InviteCodeSchema,
  PrivatePlayerViewSchema,
  PublicGameViewSchema,
  SERVER_MESSAGE,
  parseClientPayload,
  parseServerPayload
} from "../src";

describe("@kadi/shared Online-Readiness Wire Contracts", () => {
  it("validates real engine PublicGameView & PrivatePlayerView projections and blocks private leaks", () => {
    const state = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "p2", nickname: "Brian" },
        { id: "p3", nickname: "Chidi" }
      ],
      seed: "shared-contract-seed",
      rules: NAIROBI_STREET_RULES
    });

    const pub = projectPublicView(state);
    const priv = projectPrivateView(state, "p1");

    expect(PublicGameViewSchema.safeParse(pub).success).toBe(true);
    expect(PrivatePlayerViewSchema.safeParse(priv).success).toBe(true);

    // Privacy invariant: leaking drawPile or discardPile onto PublicGameView MUST fail strict schema
    const leaked = { ...pub, drawPile: state.drawPile };
    expect(PublicGameViewSchema.safeParse(leaked).success).toBe(false);
  });

  it("validates client gameplay payloads and strips/rejects malformed inputs", () => {
    const goodPlay = parseClientPayload(CLIENT_MESSAGE.PLAY_CARDS, {
      actionId: "act-101",
      expectedRevision: 3,
      cardIds: ["Q_HEARTS", "8_SPADES", "5_SPADES"],
      declareKadi: true
    });
    expect(goodPlay.success).toBe(true);

    // Empty play rejected at transport boundary before hitting game engine
    const emptyPlay = parseClientPayload(CLIENT_MESSAGE.PLAY_CARDS, {
      actionId: "act-102",
      expectedRevision: 3,
      cardIds: []
    });
    expect(emptyPlay.success).toBe(false);

    // Double Request rank cannot spoof Ace or Joker
    const badDoubleReq = parseClientPayload(CLIENT_MESSAGE.CHOOSE_SUIT, {
      actionId: "act-103",
      expectedRevision: 4,
      suit: "CLUBS",
      rank: "A"
    });
    expect(badDoubleReq.success).toBe(false);

    const goodDoubleReq = parseClientPayload(CLIENT_MESSAGE.CHOOSE_SUIT, {
      actionId: "act-104",
      expectedRevision: 4,
      suit: "CLUBS",
      rank: "9"
    });
    expect(goodDoubleReq.success).toBe(true);
  });

  it("validates room creation defaults, invite codes, and server ACK / event envelopes", () => {
    const createRoom = CreateRoomOptionsSchema.parse({ nickname: "Syengo" });
    expect(createRoom.preset).toBe("NAIROBI_STREET");
    expect(createRoom.maxPlayers).toBe(4);
    expect(createRoom.turnDurationMs).toBe(25_000);

    expect(InviteCodeSchema.safeParse("KAD7X9").success).toBe(true);
    expect(InviteCodeSchema.safeParse("0O1IXX").success).toBe(false); // rejects ambiguous 0/O/1/I

    const state = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "p2", nickname: "Brian" }
      ],
      seed: "ack-seed",
      startingPlayerPolicy: "FIXED",
      startingPlayerIndex: 0
    });

    const applied = applyAction(state, {
      type: "DRAW_CARD",
      actionId: "draw-1",
      expectedRevision: 0,
      playerId: "p1"
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;

    for (const evt of applied.events) {
      expect(DomainEventSchema.safeParse(evt).success).toBe(true);
    }

    const ack = ActionAckMessageSchema.safeParse({
      status: "ACCEPTED",
      actionId: "draw-1",
      committedRevision: applied.committedRevision,
      idempotentReplay: false,
      events: applied.events,
      turnDeadline: {
        turnPlayerId: "p2",
        revision: applied.committedRevision,
        startedAtMs: 1_700_000_000_000,
        deadlineAtMs: 1_700_000_025_000,
        durationMs: 25_000
      },
      serverNowMs: 1_700_000_000_000
    });
    expect(ack.success).toBe(true);

    const welcome = parseServerPayload(SERVER_MESSAGE.SESSION_WELCOME, {
      protocolVersion: "1.0.0",
      engineVersion: "0.2.0",
      rulesetVersion: "2026.12-nairobi-v1",
      roomId: "room-abc",
      inviteCode: "NBK4X7",
      playerId: "p1",
      sessionId: "sess-1",
      reconnectionToken: "tok_9f8e7d6c5b4a",
      serverNowMs: 1_700_000_000_000
    });
    expect(welcome.success).toBe(true);
  });
});