import {
  type InternalGameState,
  projectPrivateView,
  projectPublicView
} from "@kadi/game-engine";
import {
  type PrivateHandSyncMessage,
  PrivateHandSyncMessageSchema,
  type PublicStateSyncMessage,
  PublicStateSyncMessageSchema,
  type RoomLifecyclePhase,
  type TurnDeadline
} from "@kadi/shared";
import type { PublicGameSchema } from "../schemas/PublicGameSchema";

/**
 * Projects and strictly validates the public table snapshot (throws if private deck/hand fields leak).
 */
export function buildValidatedPublicSync(
  state: InternalGameState,
  turnDeadline: TurnDeadline | null,
  serverNowMs: number = Date.now()
): PublicStateSyncMessage {
  const publicView = projectPublicView(state);
  return PublicStateSyncMessageSchema.parse({
    publicView,
    turnDeadline,
    serverNowMs
  });
}

/**
 * Projects and strictly validates a single player's private hand snapshot.
 */
export function buildValidatedPrivateSync(
  state: InternalGameState,
  playerId: string,
  serverNowMs: number = Date.now()
): PrivateHandSyncMessage {
  const privateView = projectPrivateView(state, playerId);
  return PrivateHandSyncMessageSchema.parse({
    revision: state.revision,
    privateView,
    serverNowMs
  });
}

/**
 * Updates the compact Colyseus synchronized schema fields cleanly.
 */
export function syncPublicSchemaState(params: {
  readonly schema: PublicGameSchema;
  readonly roomId: string;
  readonly inviteCode: string;
  readonly lifecycle: RoomLifecyclePhase;
  readonly hostPlayerId: string;
  readonly gameState: InternalGameState | null;
  readonly turnDeadline: TurnDeadline | null;
}): void {
  const {
    schema,
    roomId,
    inviteCode,
    lifecycle,
    hostPlayerId,
    gameState,
    turnDeadline
  } = params;

  schema.roomId = roomId;
  schema.inviteCode = inviteCode;
  schema.lifecycle = lifecycle;
  schema.hostPlayerId = hostPlayerId;
  schema.turnDeadlineAtMs = turnDeadline?.deadlineAtMs ?? 0;

  if (gameState === null) {
    schema.revision = 0;
    schema.phase = "PLAYING";
    schema.currentPlayerId = "";
    schema.activeSuit = "SPADES";
    schema.direction = 1;
    schema.drawPileCount = 54;
    schema.discardCount = 0;
    schema.deckCycle = 1;
    schema.pendingBombCount = 0;
    schema.winnerId = "";
    return;
  }

  const pub = projectPublicView(gameState);
  schema.revision = pub.revision;
  schema.phase = pub.phase;
  schema.currentPlayerId = pub.currentPlayerId;
  schema.activeSuit = pub.activeSuit;
  schema.direction = pub.direction;
  schema.drawPileCount = pub.drawPileCount;
  schema.discardCount = pub.discardCount;
  schema.deckCycle = pub.deckCycle;
  schema.pendingBombCount = pub.pendingBomb?.drawCount ?? 0;
  schema.winnerId = pub.winnerId ?? "";
}