import {
  NAIROBI_STREET_RULES,
  applyAction,
  createGame
} from "@kadi/game-engine";
import {
  CLIENT_MESSAGE,
  InviteCodeSchema,
  PROTOCOL_VERSION,
  SHARED_ENGINE_VERSION,
  SHARED_RULESET_VERSION
} from "@kadi/shared";
import { describe, expect, it } from "vitest";
import {
  buildValidatedPrivateSync,
  buildValidatedPublicSync,
  syncPublicSchemaState
} from "../src/adapters/state-projector";
import { PublicGameSchema } from "../src/schemas/PublicGameSchema";
import {
  SocketRateLimiter,
  guardClientMessage,
  parseCreateRoomOptions
} from "../src/security/auth-guard";
import { computeServerBotAction } from "../src/services/server-bot";
import {
  InviteRegistry,
  createNodeCryptoRandomSource
} from "../src/services/session-service";

describe("@kadi/server Authoritative Services, Security & Privacy", () => {
  it("generates unbiased Node CSPRNG shuffles and valid 6-char invite codes", () => {
    const rng = createNodeCryptoRandomSource();
    const g1 = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "p2", nickname: "Brian" }
      ],
      random: rng,
      rules: NAIROBI_STREET_RULES
    });
    const g2 = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "p2", nickname: "Brian" }
      ],
      random: rng,
      rules: NAIROBI_STREET_RULES
    });

    expect(g1.drawPile.map((c) => c.id)).not.toEqual(g2.drawPile.map((c) => c.id));

    const registry = new InviteRegistry();
    const code = registry.allocateCode();
    expect(InviteCodeSchema.safeParse(code).success).toBe(true);

    registry.register("room-1", code, {
      inviteCode: code,
      hostNickname: "Amina",
      preset: "NAIROBI_STREET",
      visibility: "PUBLIC",
      lifecycle: "LOBBY",
      playerCount: 1,
      maxPlayers: 4,
      startingPolicy: "RANDOM",
      protocolVersion: PROTOCOL_VERSION,
      engineVersion: SHARED_ENGINE_VERSION,
      rulesetVersion: SHARED_RULESET_VERSION
    });

    expect(registry.resolve(code)?.roomId).toBe("room-1");
    expect(registry.listPublicLobbyRooms()).toHaveLength(1);

    registry.unregister("room-1");
    expect(registry.resolve(code)).toBeNull();
  });

  it("enforces per-socket rate limits and rejects invalid client payloads", () => {
    const limiter = new SocketRateLimiter();
    expect(limiter.allow("s1:act", 2, 1000, 100)).toBe(true);
    expect(limiter.allow("s1:act", 2, 1000, 200)).toBe(true);
    expect(limiter.allow("s1:act", 2, 1000, 300)).toBe(false);
    expect(limiter.allow("s1:act", 2, 1000, 1200)).toBe(true);

    const opts = parseCreateRoomOptions({ nickname: "Syengo" });
    expect(opts.preset).toBe("NAIROBI_STREET");

    const badPlay = guardClientMessage(CLIENT_MESSAGE.PLAY_CARDS, {
      actionId: "a1",
      expectedRevision: 0,
      cardIds: []
    });
    expect(badPlay.ok).toBe(false);
  });

  it("projects strictly isolated public and private snapshots and drives valid server bot moves", () => {
    const state = createGame({
      players: [
        { id: "p1", nickname: "Amina" },
        { id: "bot1", nickname: "Brian (Bot)" }
      ],
      seed: "server-proj-test",
      startingPlayerPolicy: "FIXED",
      startingPlayerIndex: 1,
      rules: NAIROBI_STREET_RULES
    });

    const pubMsg = buildValidatedPublicSync(state, null, 1_700_000_000_000);
    expect("drawPile" in pubMsg.publicView).toBe(false);
    expect("discardPile" in pubMsg.publicView).toBe(false);

    const privP1 = buildValidatedPrivateSync(state, "p1", 1_700_000_000_000);
    expect(privP1.privateView.playerId).toBe("p1");
    expect(privP1.privateView.hand).toHaveLength(4);

    const schema = new PublicGameSchema();
    syncPublicSchemaState({
      schema,
      roomId: "room-xyz",
      inviteCode: "KAD7X9",
      lifecycle: "IN_PROGRESS",
      hostPlayerId: "p1",
      gameState: state,
      turnDeadline: null
    });
    expect(schema.currentPlayerId).toBe("bot1");
    expect(schema.inviteCode).toBe("KAD7X9");

    // Server bot generates a 100% valid action accepted by the engine
    const botAction = computeServerBotAction(state, new Set(["bot1"]));
    expect(botAction).not.toBeNull();
    const res = applyAction(state, botAction!, {
      random: createNodeCryptoRandomSource()
    });
    expect(res.ok).toBe(true);
  });
});