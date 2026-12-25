import { z } from "zod";
import {
  ActionIdSchema,
  BombRankSchema,
  CardSchema,
  GameModePresetIdSchema,
  InviteCodeSchema,
  JokerColorSchema,
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  ReactionEmojiSchema,
  RequestableRankSchema,
  RoomVisibilitySchema,
  RulesConfigSchema,
  SERVER_MESSAGE,
  StartingPlayerPolicySchema,
  SuitSchema,
  TurnDurationMsSchema
} from "../protocols/room-protocol";
import {
  LobbySeatSchema,
  PrivatePlayerViewSchema,
  PublicGameViewSchema,
  RoomLifecyclePhaseSchema,
  SuitChangeReasonSchema,
  TurnDeadlineSchema,
  TurnDirectionSchema
} from "../types/session";

export const EngineErrorCodeSchema = z.enum([
  "INVALID_ACTION_ID",
  "UNKNOWN_PLAYER",
  "STALE_REVISION",
  "ROUND_ALREADY_OVER",
  "NOT_YOUR_TURN",
  "INVALID_PHASE",
  "EMPTY_PLAY",
  "DUPLICATE_CARD_IN_PLAY",
  "CARD_NOT_IN_HAND",
  "CARDLESS_MUST_DRAW",
  "MUST_RESPOND_TO_BOMB",
  "INVALID_SEQUENCE",
  "TABLE_MISMATCH",
  "INVALID_REQUEST",
  "KADI_WINDOW_CLOSED",
  "INVALID_KADI_HAND"
]);

export const RoomErrorCodeSchema = z.enum([
  "INVALID_PAYLOAD",
  "UNAUTHORIZED",
  "HOST_ONLY",
  "ROOM_FULL",
  "INVALID_INVITE_CODE",
  "NOT_ENOUGH_PLAYERS",
  "MATCH_ALREADY_STARTED",
  "RATE_LIMITED",
  "INTERNAL_ERROR"
]);
export type RoomErrorCode = z.infer<typeof RoomErrorCodeSchema>;

export const DrawReasonSchema = z.enum([
  "VOLUNTARY",
  "BOMB",
  "UNANSWERED_QUESTION",
  "CARDLESS"
]);

export const RequestCounterOutcomeSchema = z.enum([
  "STRIP_RANK",
  "NEW_SUIT_REQUEST",
  "NEW_DOUBLE_REQUEST",
  "JOKER_STRIP_RANK",
  "JOKER_OPEN_COLOR"
]);

export const DomainEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CARDS_PLAYED"),
    playerId: z.string().min(1),
    cards: z.array(CardSchema)
  }),
  z.object({
    type: z.literal("CARDS_DRAWN"),
    playerId: z.string().min(1),
    count: z.number().int().min(0),
    reason: DrawReasonSchema
  }),
  z.object({
    type: z.literal("BOMB_APPLIED"),
    playerId: z.string().min(1),
    drawCount: z.number().int().positive(),
    lastRank: BombRankSchema,
    stacked: z.boolean()
  }),
  z.object({
    type: z.literal("BOMB_BLOCKED"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("BOMB_REDIRECTED"),
    playerId: z.string().min(1),
    method: z.enum(["KICKBACK", "SELF_JUMP"]),
    drawCount: z.number().int().positive(),
    targetPlayerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("SUIT_CHANGED"),
    playerId: z.string().min(1),
    suit: SuitSchema,
    reason: SuitChangeReasonSchema,
    requestedRank: RequestableRankSchema.nullable().optional()
  }),
  z.object({
    type: z.literal("REQUEST_COUNTERED"),
    playerId: z.string().min(1),
    outcome: RequestCounterOutcomeSchema,
    retainedSuit: SuitSchema.optional(),
    openColor: JokerColorSchema.optional()
  }),
  z.object({
    type: z.literal("PLAYERS_SKIPPED"),
    actorPlayerId: z.string().min(1),
    skippedPlayerIds: z.array(z.string().min(1))
  }),
  z.object({
    type: z.literal("DIRECTION_REVERSED"),
    actorPlayerId: z.string().min(1),
    direction: TurnDirectionSchema,
    reverseCount: z.number().int().positive()
  }),
  z.object({
    type: z.literal("KADI_DECLARED"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("KADI_RESET"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("PLAYER_BECAME_CARDLESS"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("PLAYER_CLEARED_CARDLESS"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("PLAYER_PASSED_CARDLESS"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("LAST_DRAW_CARD_TAKEN"),
    playerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("DECK_RESHUFFLED"),
    deckCycle: z.number().int().min(2),
    cardsRecycled: z.number().int().positive()
  }),
  z.object({
    type: z.literal("DRAW_PILE_EXHAUSTED")
  }),
  z.object({
    type: z.literal("ROUND_WON"),
    winnerId: z.string().min(1)
  }),
  z.object({
    type: z.literal("ROUND_STALLED"),
    reason: z.literal("EXHAUSTED_DECK_NO_PROGRESS")
  })
]);

export const SessionWelcomeMessageSchema = z.object({
  protocolVersion: z.string().min(1),
  engineVersion: z.string().min(1),
  rulesetVersion: z.string().min(1),
  roomId: z.string().min(1),
  inviteCode: InviteCodeSchema,
  playerId: z.string().min(1),
  sessionId: z.string().min(1),
  reconnectionToken: z.string().min(8),
  serverNowMs: z.number().int().nonnegative()
});
export type SessionWelcomeMessage = z.infer<typeof SessionWelcomeMessageSchema>;

export const LobbyStateMessageSchema = z.object({
  roomId: z.string().min(1),
  inviteCode: InviteCodeSchema,
  lifecycle: RoomLifecyclePhaseSchema,
  visibility: RoomVisibilitySchema,
  hostPlayerId: z.string().min(1),
  maxPlayers: z.number().int().min(MIN_ROOM_PLAYERS).max(MAX_ROOM_PLAYERS),
  preset: z.union([GameModePresetIdSchema, z.literal("CUSTOM")]),
  rules: RulesConfigSchema,
  startingPolicy: StartingPlayerPolicySchema,
  turnDurationMs: TurnDurationMsSchema,
  fillWithBots: z.boolean(),
  seats: z.array(LobbySeatSchema).max(MAX_ROOM_PLAYERS),
  serverNowMs: z.number().int().nonnegative()
});
export type LobbyStateMessage = z.infer<typeof LobbyStateMessageSchema>;

export const PublicStateSyncMessageSchema = z.object({
  publicView: PublicGameViewSchema,
  turnDeadline: TurnDeadlineSchema.nullable(),
  serverNowMs: z.number().int().nonnegative()
});
export type PublicStateSyncMessage = z.infer<typeof PublicStateSyncMessageSchema>;

export const PrivateHandSyncMessageSchema = z.object({
  revision: z.number().int().min(0),
  privateView: PrivatePlayerViewSchema,
  serverNowMs: z.number().int().nonnegative()
});
export type PrivateHandSyncMessage = z.infer<typeof PrivateHandSyncMessageSchema>;

export const ActionAckMessageSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ACCEPTED"),
    actionId: ActionIdSchema,
    committedRevision: z.number().int().min(0),
    idempotentReplay: z.boolean(),
    events: z.array(DomainEventSchema),
    turnDeadline: TurnDeadlineSchema.nullable(),
    serverNowMs: z.number().int().nonnegative()
  }),
  z.object({
    status: z.literal("REJECTED"),
    actionId: ActionIdSchema,
    currentRevision: z.number().int().min(0),
    errorCode: z.union([EngineErrorCodeSchema, RoomErrorCodeSchema]),
    errorMessage: z.string().min(1),
    idempotentReplay: z.boolean()
  })
]);
export type ActionAckMessage = z.infer<typeof ActionAckMessageSchema>;

export const GameEventsMessageSchema = z.object({
  committedRevision: z.number().int().min(0),
  actorPlayerId: z.string().min(1),
  events: z.array(DomainEventSchema),
  turnDeadline: TurnDeadlineSchema.nullable(),
  serverNowMs: z.number().int().nonnegative()
});
export type GameEventsMessage = z.infer<typeof GameEventsMessageSchema>;

export const TurnTimeoutMessageSchema = z.object({
  playerId: z.string().min(1),
  committedRevision: z.number().int().min(0),
  autoAction: z.enum(["DRAW_CARD", "CHOOSE_SUIT"]),
  serverNowMs: z.number().int().nonnegative()
});
export type TurnTimeoutMessage = z.infer<typeof TurnTimeoutMessageSchema>;

export const PlayerReactionMessageSchema = z.object({
  playerId: z.string().min(1),
  emoji: ReactionEmojiSchema,
  sentAtMs: z.number().int().nonnegative()
});
export type PlayerReactionMessage = z.infer<typeof PlayerReactionMessageSchema>;

export const RoomErrorMessageSchema = z.object({
  code: RoomErrorCodeSchema,
  message: z.string().min(1)
});
export type RoomErrorMessage = z.infer<typeof RoomErrorMessageSchema>;

export const SERVER_PAYLOAD_SCHEMAS = {
  [SERVER_MESSAGE.SESSION_WELCOME]: SessionWelcomeMessageSchema,
  [SERVER_MESSAGE.LOBBY_STATE]: LobbyStateMessageSchema,
  [SERVER_MESSAGE.PUBLIC_STATE_SYNC]: PublicStateSyncMessageSchema,
  [SERVER_MESSAGE.PRIVATE_HAND_SYNC]: PrivateHandSyncMessageSchema,
  [SERVER_MESSAGE.ACTION_ACK]: ActionAckMessageSchema,
  [SERVER_MESSAGE.GAME_EVENTS]: GameEventsMessageSchema,
  [SERVER_MESSAGE.TURN_TIMEOUT]: TurnTimeoutMessageSchema,
  [SERVER_MESSAGE.PLAYER_REACTION]: PlayerReactionMessageSchema,
  [SERVER_MESSAGE.ROOM_ERROR]: RoomErrorMessageSchema
} as const;

export type ServerMessageKey = keyof typeof SERVER_PAYLOAD_SCHEMAS;

export type ServerPayloadMap = {
  [K in ServerMessageKey]: z.infer<(typeof SERVER_PAYLOAD_SCHEMAS)[K]>;
};

export function parseServerPayload<K extends ServerMessageKey>(
  type: K,
  raw: unknown
): z.ZodSafeParseResult<ServerPayloadMap[K]> {
  return SERVER_PAYLOAD_SCHEMAS[type].safeParse(raw) as z.ZodSafeParseResult<
    ServerPayloadMap[K]
  >;
}