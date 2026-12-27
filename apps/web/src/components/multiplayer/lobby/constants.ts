import type { GameModePresetId, StartingPlayerPolicy } from "@kadi/game-engine";
import type { ArenaPlayerCount } from "@/components/table/PreMatchSetupModal";
import type { LobbyTab } from "./types";

export const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

export const SEAT_OPTIONS: readonly ArenaPlayerCount[] = [2, 3, 4, 5, 6];

export const TURN_CLOCK_OPTIONS = [15_000, 25_000, 45_000] as const;

export const STARTING_POLICIES: readonly {
  readonly id: StartingPlayerPolicy;
  readonly label: string;
  readonly shortLabel: string;
}[] = [
  { id: "RANDOM", label: "Random", shortLabel: "RND" },
  { id: "ROTATE", label: "Rotate", shortLabel: "ROT" },
  { id: "FIXED", label: "Host", shortLabel: "HOST" }
];

export const LOBBY_TABS: readonly {
  readonly id: LobbyTab;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "HOST", label: "Host", hint: "Create table" },
  { id: "CODE", label: "Code", hint: "Join friends" },
  { id: "SERVERS", label: "Servers", hint: "Public tables" }
];

export const PUBLIC_ROOMS_POLL_MS = 10_000;
export const DEFAULT_TURN_DURATION_MS = 25_000;