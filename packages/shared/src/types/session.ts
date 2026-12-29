import { z } from "zod";
import {
  BombRankSchema,
  CardSchema,
  CharacterSkinIdSchema,
  GameModePresetIdSchema,
  InviteCodeSchema,
  JokerColorSchema,
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  NicknameSchema,
  RequestableRankSchema,
  RoomVisibilitySchema,
  RulesConfigSchema,
  StartingPlayerPolicySchema,
  SuitSchema,
  TurnDurationMsSchema
} from "../protocols/room-protocol";

export const RoomLifecyclePhaseSchema = z.enum([
  "LOBBY",
  "INTRO",
  "IN_PROGRESS",
  "ROUND_OVER",
  "CLOSED"
]);
export type RoomLifecyclePhase = z.infer<typeof RoomLifecyclePhaseSchema>;

export const SeatConnectionStatusSchema = z.enum([
  "CONNECTED",
  "DISCONNECTED",
  "LEFT"
]);
export type SeatConnectionStatus = z.infer<typeof SeatConnectionStatusSchema>;

export const GamePhaseSchema = z.enum([
  "PLAYING",
  "AWAITING_BOMB_RESPONSE",
  "CHOOSING_SUIT",
  "ROUND_OVER"
]);

export const TurnDirectionSchema = z.union([z.literal(1), z.literal(-1)]);

export const RoundEndReasonSchema = z.enum(["WIN", "STALLED"]);

export const PendingBombSchema = z.object({
  drawCount: z.number().int().positive(),
  lastRank: BombRankSchema,
  sourcePlayerId: z.string().min(1)
});

export const SuitChangeReasonSchema = z.enum([
  "NORMAL_ACE",
  "BOMB_BLOCK",
  "REQUEST_COUNTER"
]);

export const PendingSuitChoiceSchema = z.object({
  playerId: z.string().min(1),
  reason: SuitChangeReasonSchema,
  allowRankRequest: z.boolean(),
  afterSelection: z.literal("ADVANCE_TURN")
});

export const ActiveCardRequestSchema = z.object({
  kind: z.literal("SUIT_AND_RANK"),
  suit: SuitSchema,
  rank: RequestableRankSchema,
  sourcePlayerId: z.string().min(1)
});

export const PublicPlayerViewSchema = z.object({
  id: z.string().min(1),
  nickname: z.string().min(1),
  cardCount: z.number().int().min(0),
  isConnected: z.boolean(),
  isCardless: z.boolean(),
  hasDeclaredKadi: z.boolean(),
  hasTakenTurn: z.boolean()
});

/**
 * Frozen public table projection contract.
 * Explicitly uses `.strict()` so private fields (`drawPile`, `discardPile`, `hand`)
 * are rejected if ever accidentally included in a broadcast payload.
 */
export const PublicGameViewSchema = z
  .object({
    revision: z.number().int().min(0),
    phase: GamePhaseSchema,
    rules: RulesConfigSchema,
    topDiscard: CardSchema,
    discardCount: z.number().int().min(1),
    drawPileCount: z.number().int().min(0),
    deckCycle: z.number().int().min(1),
    currentPlayerId: z.string().min(1),
    direction: TurnDirectionSchema,
    activeSuit: SuitSchema,
    activeCardRequest: ActiveCardRequestSchema.nullable(),
    openColor: JokerColorSchema.nullable(),
    pendingBomb: PendingBombSchema.nullable(),
    pendingSuitChoice: PendingSuitChoiceSchema.nullable(),
    pendingSuitChoicePlayerId: z.string().min(1).nullable(),
    winnerId: z.string().min(1).nullable(),
    endReason: RoundEndReasonSchema.nullable(),
    players: z.array(PublicPlayerViewSchema).min(MIN_ROOM_PLAYERS).max(MAX_ROOM_PLAYERS)
  })
  .strict();
export type SharedPublicGameView = z.infer<typeof PublicGameViewSchema>;

/** Private per-socket hand projection — sent ONLY to the owning player. */
export const PrivatePlayerViewSchema = z
  .object({
    playerId: z.string().min(1),
    hand: z.array(CardSchema),
    canDeclareKadiNow: z.boolean(),
    canArrangeWinningHand: z.boolean()
  })
  .strict();
export type SharedPrivatePlayerView = z.infer<typeof PrivatePlayerViewSchema>;

/** Server-authoritative turn deadline contract (never enforced by client clocks). */
export const TurnDeadlineSchema = z.object({
  turnPlayerId: z.string().min(1),
  revision: z.number().int().min(0),
  startedAtMs: z.number().int().nonnegative(),
  deadlineAtMs: z.number().int().nonnegative(),
  durationMs: TurnDurationMsSchema
});
export type TurnDeadline = z.infer<typeof TurnDeadlineSchema>;

/** Lobby & match seat metadata (skins, host role, ready state, connection status, series wins). */
export const LobbySeatSchema = z.object({
  playerId: z.string().min(1),
  seatIndex: z.number().int().min(0).max(MAX_ROOM_PLAYERS - 1),
  nickname: NicknameSchema,
  skinId: CharacterSkinIdSchema,
  isHost: z.boolean(),
  isReady: z.boolean(),
  isBot: z.boolean(),
  connectionStatus: SeatConnectionStatusSchema,
  wins: z.number().int().min(0)
});
export type LobbySeat = z.infer<typeof LobbySeatSchema>;

/** Persisted client-side reconnection ticket for recovering seat & private hand after drops. */
export const ReconnectionTicketSchema = z.object({
  roomId: z.string().min(1),
  inviteCode: InviteCodeSchema,
  playerId: z.string().min(1),
  reconnectionToken: z.string().min(8),
  expiresAtMs: z.number().int().nonnegative()
});
export type ReconnectionTicket = z.infer<typeof ReconnectionTicketSchema>;

/** Public listing metadata exposed in Colyseus room metadata / invite previews. */
export const RoomMetadataSchema = z.object({
  inviteCode: InviteCodeSchema,
  hostNickname: z.string().min(1),
  preset: z.union([GameModePresetIdSchema, z.literal("CUSTOM")]),
  visibility: RoomVisibilitySchema,
  lifecycle: RoomLifecyclePhaseSchema,
  playerCount: z.number().int().min(0).max(MAX_ROOM_PLAYERS),
  maxPlayers: z.number().int().min(MIN_ROOM_PLAYERS).max(MAX_ROOM_PLAYERS),
  startingPolicy: StartingPlayerPolicySchema,
  protocolVersion: z.string().min(1),
  engineVersion: z.string().min(1),
  rulesetVersion: z.string().min(1)
});
export type RoomMetadata = z.infer<typeof RoomMetadataSchema>;