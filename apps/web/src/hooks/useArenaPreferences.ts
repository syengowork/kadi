import type { GameModePresetId, StartingPlayerPolicy } from "@kadi/game-engine";
import { useCallback, useEffect, useState } from "react";
import {
  CHARACTER_SKIN_IDS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import type {
  ArenaPlayerCount,
  IntroSpeedSetting
} from "@/components/table/PreMatchSetupModal";
import type { HologramMode } from "@/components/three/KadiTable3D";
import { audioDirector } from "@/lib/audio-director";
import { HAND_SORT_ORDER, type HandSortMode } from "@/lib/hand-sort";

const STORAGE_KEY = "kadi.arena.prefs.v1";

export const DEFAULT_FOV = 40;
export const MIN_FOV = 22;
export const MAX_FOV = 58;

export type ArenaRenderMode = "3D" | "2D";
export type MobileOrientationPreference = "AUTO" | "LANDSCAPE" | "PORTRAIT";

export interface ArenaPreferences {
  readonly version: 1;
  readonly playerCount: ArenaPlayerCount;
  readonly preset: GameModePresetId;
  readonly startingPolicy: StartingPlayerPolicy;
  readonly localSkinId: CharacterSkinId;
  readonly introSpeed: IntroSpeedSetting;
  readonly renderMode: ArenaRenderMode;
  readonly mobileOrientation: MobileOrientationPreference;
  readonly hologramMode: HologramMode;
  readonly targetFov: number;
  readonly highQuality: boolean;
  readonly reducedMotion: boolean;
  readonly muted: boolean;
  readonly volume: number;
  readonly handSortMode: HandSortMode;
  readonly showActivityFeed: boolean;
  readonly showPerfMonitor: boolean;
}

const VALID_PRESETS: ReadonlySet<string> = new Set<GameModePresetId>([
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
]);

const VALID_POLICIES: ReadonlySet<string> = new Set<StartingPlayerPolicy>([
  "RANDOM",
  "ROTATE",
  "FIXED"
]);

const VALID_INTRO_SPEEDS: ReadonlySet<string> = new Set<IntroSpeedSetting>([
  "FULL",
  "QUICK",
  "SKIP"
]);

const VALID_HOLO_MODES: ReadonlySet<string> = new Set<HologramMode>([
  "SURFACE_ONLY",
  "SURFACE_AND_FLOAT",
  "OFF"
]);

const VALID_RENDER_MODES: ReadonlySet<string> = new Set<ArenaRenderMode>(["3D", "2D"]);
const VALID_ORIENTATIONS: ReadonlySet<string> = new Set<MobileOrientationPreference>([
  "AUTO",
  "LANDSCAPE",
  "PORTRAIT"
]);
const VALID_SKINS: ReadonlySet<string> = new Set<string>(CHARACTER_SKIN_IDS);
const VALID_SORTS: ReadonlySet<string> = new Set<string>(HAND_SORT_ORDER);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getDefaultPreferences(): ArenaPreferences {
  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return {
    version: 1,
    playerCount: 4,
    preset: "NAIROBI_STREET",
    startingPolicy: "RANDOM",
    localSkinId: "nairobi_gold",
    introSpeed: "FULL",
    renderMode: "3D",
    mobileOrientation: "AUTO",
    hologramMode: "SURFACE_ONLY",
    targetFov: DEFAULT_FOV,
    highQuality: true,
    reducedMotion: prefersReduced,
    muted: false,
    volume: 0.65,
    handSortMode: "SUIT",
    showActivityFeed: true,
    showPerfMonitor: false
  };
}

function readStoredPreferences(): ArenaPreferences {
  const defaults = getDefaultPreferences();
  if (typeof window === "undefined") {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return defaults;
    }

    const record = parsed as Record<string, unknown>;
    const playerCountNum = Number(record.playerCount);
    const playerCount: ArenaPlayerCount =
      playerCountNum >= 2 && playerCountNum <= 6 && Number.isInteger(playerCountNum)
        ? (playerCountNum as ArenaPlayerCount)
        : defaults.playerCount;

    return {
      version: 1,
      playerCount,
      preset:
        typeof record.preset === "string" && VALID_PRESETS.has(record.preset)
          ? (record.preset as GameModePresetId)
          : defaults.preset,
      startingPolicy:
        typeof record.startingPolicy === "string" && VALID_POLICIES.has(record.startingPolicy)
          ? (record.startingPolicy as StartingPlayerPolicy)
          : defaults.startingPolicy,
      localSkinId:
        typeof record.localSkinId === "string" && VALID_SKINS.has(record.localSkinId)
          ? (record.localSkinId as CharacterSkinId)
          : defaults.localSkinId,
      introSpeed:
        typeof record.introSpeed === "string" && VALID_INTRO_SPEEDS.has(record.introSpeed)
          ? (record.introSpeed as IntroSpeedSetting)
          : defaults.introSpeed,
      renderMode:
        typeof record.renderMode === "string" && VALID_RENDER_MODES.has(record.renderMode)
          ? (record.renderMode as ArenaRenderMode)
          : defaults.renderMode,
      mobileOrientation:
        typeof record.mobileOrientation === "string" &&
        VALID_ORIENTATIONS.has(record.mobileOrientation)
          ? (record.mobileOrientation as MobileOrientationPreference)
          : defaults.mobileOrientation,
      hologramMode:
        typeof record.hologramMode === "string" && VALID_HOLO_MODES.has(record.hologramMode)
          ? (record.hologramMode as HologramMode)
          : defaults.hologramMode,
      targetFov:
        typeof record.targetFov === "number" && Number.isFinite(record.targetFov)
          ? clamp(record.targetFov, MIN_FOV, MAX_FOV)
          : defaults.targetFov,
      highQuality:
        typeof record.highQuality === "boolean"
          ? record.highQuality
          : defaults.highQuality,
      reducedMotion:
        typeof record.reducedMotion === "boolean"
          ? record.reducedMotion
          : defaults.reducedMotion,
      muted: typeof record.muted === "boolean" ? record.muted : defaults.muted,
      volume:
        typeof record.volume === "number" && Number.isFinite(record.volume)
          ? clamp(record.volume, 0, 1)
          : defaults.volume,
      handSortMode:
        typeof record.handSortMode === "string" && VALID_SORTS.has(record.handSortMode)
          ? (record.handSortMode as HandSortMode)
          : defaults.handSortMode,
      showActivityFeed:
        typeof record.showActivityFeed === "boolean"
          ? record.showActivityFeed
          : defaults.showActivityFeed,
      showPerfMonitor:
        typeof record.showPerfMonitor === "boolean"
          ? record.showPerfMonitor
          : defaults.showPerfMonitor
    };
  } catch {
    return defaults;
  }
}

export function useArenaPreferences() {
  const [prefs, setPrefs] = useState<ArenaPreferences>(() => readStoredPreferences());

  useEffect(() => {
    audioDirector.setMuted(prefs.muted);
    audioDirector.setVolume(prefs.volume);
  }, [prefs.muted, prefs.volume]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota / privacy mode restrictions
    }
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<Omit<ArenaPreferences, "version">>) => {
    setPrefs((prev) => ({
      ...prev,
      ...patch,
      targetFov:
        patch.targetFov !== undefined
          ? clamp(patch.targetFov, MIN_FOV, MAX_FOV)
          : prev.targetFov,
      volume:
        patch.volume !== undefined
          ? clamp(patch.volume, 0, 1)
          : prev.volume
    }));
  }, []);

  return { prefs, updatePrefs };
}