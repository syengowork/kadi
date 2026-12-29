import {
  ALL_RANKS,
  BOMB_RANKS,
  ENGINE_VERSION,
  JOKER_COLORS,
  MAX_INITIAL_HAND_SIZE,
  MAX_PLAYERS,
  MIN_INITIAL_HAND_SIZE,
  MIN_PLAYERS,
  REQUESTABLE_RANKS,
  RULESET_VERSION,
  STANDARD_RANKS,
  SUITS
} from "@kadi/game-engine";
import { z } from "zod";

export const PROTOCOL_VERSION = "1.0.0";
export const KADI_ROOM_NAME = "kadi_room";
export const SHARED_ENGINE_VERSION = ENGINE_VERSION;
export const SHARED_RULESET_VERSION = RULESET_VERSION;

export const MIN_ROOM_PLAYERS = MIN_PLAYERS;
export const MAX_ROOM_PLAYERS = MAX_PLAYERS;
export const DEFAULT_TURN_DURATION_MS = 25_000;
export const MIN_TURN_DURATION_MS = 10_000;
export const MAX_TURN_DURATION_MS = 90_000;
export const RECONNECT_GRACE_SECONDS = 60;

/** Unambiguous 6-char uppercase invite code (excludes 0/O and 1/I). */
export const INVITE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 6;
export const InviteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{6}$/, "Invite code must be 6 valid characters.");

export const BOT_CHARACTER_SKIN_IDS = [
  "nairobi_gold",
  "kitenge_crown",
  "westlands_neon",
  "savanna_brass"
] as const;

export const CHARACTER_SKIN_IDS = [
  ...BOT_CHARACTER_SKIN_IDS,
  "custom_signature"
] as const;
export const CharacterSkinIdSchema = z.enum(CHARACTER_SKIN_IDS);
export type SharedCharacterSkinId = z.infer<typeof CharacterSkinIdSchema>;

export const REACTION_EMOJIS = ["😂", "🔥", "💀", "👀", "💣", "👏"] as const;
export const ReactionEmojiSchema = z.enum(REACTION_EMOJIS);
export type ReactionEmoji = z.infer<typeof ReactionEmojiSchema>;

export const RoomVisibilitySchema = z.enum(["PRIVATE", "PUBLIC"]);
export type RoomVisibility = z.infer<typeof RoomVisibilitySchema>;

export const StartingPlayerPolicySchema = z.enum(["RANDOM", "ROTATE", "FIXED"]);
export const GameModePresetIdSchema = z.enum([
  "CLASSIC_LOUNGE",
  "NAIROBI_STREET",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
]);

export const SuitSchema = z.enum(SUITS);
export const JokerColorSchema = z.enum(JOKER_COLORS);
export const StandardRankSchema = z.enum(STANDARD_RANKS);
export const RequestableRankSchema = z.enum(REQUESTABLE_RANKS);
export const BombRankSchema = z.enum(BOMB_RANKS);
export const RankSchema = z.enum(ALL_RANKS);

export const StandardCardSchema = z.object({
  id: z.string().min(3).max(24),
  rank: StandardRankSchema,
  suit: SuitSchema
});

export const JokerCardSchema = z.object({
  id: z.enum(["JOKER_RED", "JOKER_BLACK"]),
  rank: z.literal("JOKER"),
  suit: z.null(),
  jokerColor: JokerColorSchema
});

export const CardSchema = z.union([StandardCardSchema, JokerCardSchema]);

export const RulesConfigSchema = z.object({
  initialHandSize: z
    .number()
    .int()
    .min(MIN_INITIAL_HAND_SIZE)
    .max(MAX_INITIAL_HAND_SIZE),
  bombStacking: z.enum(["SAME_RANK", "CROSS_STACK"]),
  bombAccumulation: z.enum(["CUMULATIVE", "PASS_FIXED", "TOP_CARD_ONLY"]),
  allowMixedQuestions: z.boolean(),
  questionChainMode: z.enum(["SAME_RANK_ONLY", "SAME_SUIT_MIXED", "FREE_MIXED"]),
  cardlessBlocksWin: z.boolean(),
  requireAllPlayersPlayedToWin: z.boolean(),
  winCondition: z.enum(["STACK_ALLOWED", "SINGLE_CARD_ONLY"]),
  aceOfSpadesSpecial: z.boolean(),
  allowMultiAceCombos: z.boolean(),
  jokerDefendsAceRequest: z.boolean(),
  allowAnyBombOnTopJoker: z.boolean(),
  allowBombKickback: z.boolean(),
  allowBombJump: z.boolean(),
  bombAceBlockBehavior: z.enum([
    "ALWAYS_CHOOSE_SUIT",
    "POWER_REQUIRED_FOR_REQUEST"
  ])
});

export const PartialRulesConfigSchema = RulesConfigSchema.partial();

export const NicknameSchema = z
  .string()
  .trim()
  .min(2, "Nickname must be at least 2 characters.")
  .max(20, "Nickname cannot exceed 20 characters.");

export const ActionIdSchema = z
  .string()
  .trim()
  .min(1, "actionId is required.")
  .max(96, "actionId is too long.");

export const TurnDurationMsSchema = z
  .number()
  .int()
  .min(MIN_TURN_DURATION_MS)
  .max(MAX_TURN_DURATION_MS);

/** Options supplied when creating a new Colyseus `kadi_room`. */
export const CreateRoomOptionsSchema = z.object({
  nickname: NicknameSchema,
  skinId: CharacterSkinIdSchema.default("nairobi_gold"),
  visibility: RoomVisibilitySchema.default("PRIVATE"),
  maxPlayers: z.number().int().min(MIN_ROOM_PLAYERS).max(MAX_ROOM_PLAYERS).default(4),
  preset: GameModePresetIdSchema.default("NAIROBI_STREET"),
  rules: PartialRulesConfigSchema.optional(),
  startingPolicy: StartingPlayerPolicySchema.default("RANDOM"),
  turnDurationMs: TurnDurationMsSchema.default(DEFAULT_TURN_DURATION_MS),
  fillWithBots: z.boolean().default(false)
});
export type CreateRoomOptions = z.infer<typeof CreateRoomOptionsSchema>;

/** Options supplied when joining an existing Colyseus `kadi_room`. */
export const JoinRoomOptionsSchema = z.object({
  nickname: NicknameSchema,
  skinId: CharacterSkinIdSchema.default("nairobi_gold"),
  inviteCode: InviteCodeSchema.optional()
});
export type JoinRoomOptions = z.infer<typeof JoinRoomOptionsSchema>;

/** Typed message identifiers shared by Colyseus room & browser client. */
export const CLIENT_MESSAGE = {
  PLAY_CARDS: "kadi:play_cards",
  DRAW_CARD: "kadi:draw_card",
  CHOOSE_SUIT: "kadi:choose_suit",
  DECLARE_KADI: "kadi:declare_kadi",
  UPDATE_PROFILE: "kadi:update_profile",
  SET_READY: "kadi:set_ready",
  UPDATE_ROOM_CONFIG: "kadi:update_room_config",
  START_MATCH: "kadi:start_match",
  REQUEST_REMATCH: "kadi:request_rematch",
  LEAVE_SEAT: "kadi:leave_seat",
  SEND_REACTION: "kadi:send_reaction",
  SYNC_REQUEST: "kadi:sync_request"
} as const;

export const SERVER_MESSAGE = {
  SESSION_WELCOME: "kadi:session_welcome",
  LOBBY_STATE: "kadi:lobby_state",
  PUBLIC_STATE_SYNC: "kadi:public_state_sync",
  PRIVATE_HAND_SYNC: "kadi:private_hand_sync",
  ACTION_ACK: "kadi:action_ack",
  GAME_EVENTS: "kadi:game_events",
  TURN_TIMEOUT: "kadi:turn_timeout",
  PLAYER_REACTION: "kadi:player_reaction",
  ROOM_ERROR: "kadi:room_error"
} as const;