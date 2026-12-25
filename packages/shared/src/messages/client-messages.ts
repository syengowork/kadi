import { z } from "zod";
import {
  ActionIdSchema,
  CLIENT_MESSAGE,
  CharacterSkinIdSchema,
  GameModePresetIdSchema,
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  NicknameSchema,
  PartialRulesConfigSchema,
  ReactionEmojiSchema,
  RequestableRankSchema,
  StartingPlayerPolicySchema,
  SuitSchema,
  TurnDurationMsSchema
} from "../protocols/room-protocol";

/**
 * Client -> Server gameplay payloads.
 * Security invariant: `playerId` is NEVER accepted from the client; the Colyseus room
 * always resolves the acting `playerId` from the authenticated socket session.
 */
export const PlayCardsPayloadSchema = z.object({
  actionId: ActionIdSchema,
  expectedRevision: z.number().int().min(0),
  cardIds: z.array(z.string().min(3).max(24)).min(1).max(16),
  declareKadi: z.boolean().optional()
});
export type PlayCardsPayload = z.infer<typeof PlayCardsPayloadSchema>;

export const DrawCardPayloadSchema = z.object({
  actionId: ActionIdSchema,
  expectedRevision: z.number().int().min(0)
});
export type DrawCardPayload = z.infer<typeof DrawCardPayloadSchema>;

export const ChooseSuitPayloadSchema = z.object({
  actionId: ActionIdSchema,
  expectedRevision: z.number().int().min(0),
  suit: SuitSchema,
  rank: RequestableRankSchema.nullable().optional()
});
export type ChooseSuitPayload = z.infer<typeof ChooseSuitPayloadSchema>;

export const DeclareKadiPayloadSchema = z.object({
  actionId: ActionIdSchema,
  expectedRevision: z.number().int().min(0)
});
export type DeclareKadiPayload = z.infer<typeof DeclareKadiPayloadSchema>;

/** Client -> Server lobby, profile, reaction & resync payloads. */
export const UpdateProfilePayloadSchema = z
  .object({
    nickname: NicknameSchema.optional(),
    skinId: CharacterSkinIdSchema.optional()
  })
  .refine(
    (data) => data.nickname !== undefined || data.skinId !== undefined,
    "At least one profile field must be provided."
  );
export type UpdateProfilePayload = z.infer<typeof UpdateProfilePayloadSchema>;

export const SetReadyPayloadSchema = z.object({
  ready: z.boolean()
});
export type SetReadyPayload = z.infer<typeof SetReadyPayloadSchema>;

export const UpdateRoomConfigPayloadSchema = z.object({
  preset: z.union([GameModePresetIdSchema, z.literal("CUSTOM")]).optional(),
  rules: PartialRulesConfigSchema.optional(),
  maxPlayers: z.number().int().min(MIN_ROOM_PLAYERS).max(MAX_ROOM_PLAYERS).optional(),
  startingPolicy: StartingPlayerPolicySchema.optional(),
  turnDurationMs: TurnDurationMsSchema.optional(),
  fillWithBots: z.boolean().optional()
});
export type UpdateRoomConfigPayload = z.infer<typeof UpdateRoomConfigPayloadSchema>;

export const StartMatchPayloadSchema = z.object({});
export type StartMatchPayload = z.infer<typeof StartMatchPayloadSchema>;

export const RequestRematchPayloadSchema = z.object({});
export type RequestRematchPayload = z.infer<typeof RequestRematchPayloadSchema>;

export const LeaveSeatPayloadSchema = z.object({});
export type LeaveSeatPayload = z.infer<typeof LeaveSeatPayloadSchema>;

export const SendReactionPayloadSchema = z.object({
  emoji: ReactionEmojiSchema
});
export type SendReactionPayload = z.infer<typeof SendReactionPayloadSchema>;

export const SyncRequestPayloadSchema = z.object({
  lastKnownRevision: z.number().int().min(0).optional()
});
export type SyncRequestPayload = z.infer<typeof SyncRequestPayloadSchema>;

export const CLIENT_PAYLOAD_SCHEMAS = {
  [CLIENT_MESSAGE.PLAY_CARDS]: PlayCardsPayloadSchema,
  [CLIENT_MESSAGE.DRAW_CARD]: DrawCardPayloadSchema,
  [CLIENT_MESSAGE.CHOOSE_SUIT]: ChooseSuitPayloadSchema,
  [CLIENT_MESSAGE.DECLARE_KADI]: DeclareKadiPayloadSchema,
  [CLIENT_MESSAGE.UPDATE_PROFILE]: UpdateProfilePayloadSchema,
  [CLIENT_MESSAGE.SET_READY]: SetReadyPayloadSchema,
  [CLIENT_MESSAGE.UPDATE_ROOM_CONFIG]: UpdateRoomConfigPayloadSchema,
  [CLIENT_MESSAGE.START_MATCH]: StartMatchPayloadSchema,
  [CLIENT_MESSAGE.REQUEST_REMATCH]: RequestRematchPayloadSchema,
  [CLIENT_MESSAGE.LEAVE_SEAT]: LeaveSeatPayloadSchema,
  [CLIENT_MESSAGE.SEND_REACTION]: SendReactionPayloadSchema,
  [CLIENT_MESSAGE.SYNC_REQUEST]: SyncRequestPayloadSchema
} as const;

export type ClientMessageKey = keyof typeof CLIENT_PAYLOAD_SCHEMAS;

export type ClientPayloadMap = {
  [K in ClientMessageKey]: z.infer<(typeof CLIENT_PAYLOAD_SCHEMAS)[K]>;
};

export function parseClientPayload<K extends ClientMessageKey>(
  type: K,
  raw: unknown
): z.ZodSafeParseResult<ClientPayloadMap[K]> {
  return CLIENT_PAYLOAD_SCHEMAS[type].safeParse(raw) as z.ZodSafeParseResult<
    ClientPayloadMap[K]
  >;
}