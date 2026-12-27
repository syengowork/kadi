import type { GameModePresetId, StartingPlayerPolicy } from "@kadi/game-engine";
import type { RoomVisibility } from "@kadi/shared";
import type { ArenaPlayerCount } from "@/components/table/PreMatchSetupModal";

export type LobbyTab = "HOST" | "CODE" | "SERVERS";

export type LobbyIntentMode = "friends" | "public" | null;

export type ServerHealthState = "CHECKING" | "ONLINE" | "OFFLINE";

export interface LobbyFeedbackState {
  readonly formError: string | null;
  readonly joinError: string | null;
  readonly networkError: string | null;
  readonly isNavigating: boolean;
  readonly joiningCode: string | null;
}

export interface CreateTableConfig {
  readonly visibility: RoomVisibility;
  readonly maxPlayers: ArenaPlayerCount;
  readonly preset: GameModePresetId;
  readonly startingPolicy: StartingPlayerPolicy;
  readonly turnDurationMs: number;
  readonly fillWithBots: boolean;
}

export type InviteParseResult =
  | { readonly ok: true; readonly code: string }
  | { readonly ok: false; readonly error: string };