"use client";

import {
  type BombAccumulationRule,
  type GameModePresetId,
  type RulesConfig,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Compass,
  Copy,
  Download,
  FileCheck2,
  Monitor,
  Radio,
  Sparkles
} from "lucide-react";
import Link from "next/link";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import type { HologramMode } from "@/components/three/KadiTable3D";
import {
  type ArenaPreferences,
  MAX_FOV,
  MIN_FOV
} from "@/hooks/useArenaPreferences";
import type { ArenaPlayerCount } from "./PreMatchSetupModal";

const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

const ACCUMULATION_ORDER: readonly BombAccumulationRule[] = [
  "CUMULATIVE",
  "TOP_CARD_ONLY",
  "PASS_FIXED"
];

const HOLO_MODES: readonly HologramMode[] = [
  "SURFACE_ONLY",
  "SURFACE_AND_FLOAT",
  "OFF"
];

export interface MatchTraceSummary {
  readonly matchId: string;
  readonly actionCount: number;
  readonly status: string | null;
}

export interface ArenaSettingsDrawerProps {
  readonly open: boolean;
  readonly prefs: ArenaPreferences;
  readonly activePreset: GameModePresetId | "CUSTOM";
  readonly rules: RulesConfig;
  readonly webglAvailable: boolean;
  readonly use3DRenderer: boolean;
  readonly inspectCamera: boolean;
  readonly showDirectionDebug: boolean;
  readonly traceMeta: MatchTraceSummary | null;
  readonly onUpdatePrefs: (patch: Partial<Omit<ArenaPreferences, "version">>) => void;
  readonly onSelectSkin: (skin: CharacterSkinId) => void;
  readonly onApplyPreset: (presetId: GameModePresetId) => void;
  readonly onChangePlayerCount: (count: ArenaPlayerCount) => void;
  readonly onPatchRules: (patch: Partial<RulesConfig>) => void;
  readonly onToggleInspectCamera: () => void;
  readonly onToggleDirectionDebug: () => void;
  readonly onVerifyTrace: () => void;
  readonly onCopyTrace: () => void;
  readonly onDownloadTrace: () => void;
}

export function ArenaSettingsDrawer({
  open,
  prefs,
  activePreset,
  rules,
  webglAvailable,
  use3DRenderer,
  inspectCamera,
  showDirectionDebug,
  traceMeta,
  onUpdatePrefs,
  onSelectSkin,
  onApplyPreset,
  onChangePlayerCount,
  onPatchRules,
  onToggleInspectCamera,
  onToggleDirectionDebug,
  onVerifyTrace,
  onCopyTrace,
  onDownloadTrace
}: ArenaSettingsDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          data-allow-scroll="true"
          initial={prefs.reducedMotion ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -12 }}
          className="absolute top-16 right-4 z-40 flex max-h-[78dvh] w-80 flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[#C49A52]/35 bg-[#12151B]/95 p-4 text-xs shadow-2xl backdrop-blur-lg"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-[#E6C987]">
              Arena &amp; House Rules
            </span>
            <div className="flex items-center gap-2.5">
              <Link
                href="/characters-preview"
                className="text-[11px] font-semibold text-[#E6C987] hover:underline"
              >
                Showroom
              </Link>
              <Link
                href="/playground"
                className="text-[11px] font-semibold text-neutral-400 hover:text-white"
              >
                Playground
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Your Character Skin
            </span>
            <CharacterSelector
              selectedSkinId={prefs.localSkinId}
              onSelectSkin={onSelectSkin}
            />
          </div>

          <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Game Modes
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_ORDER.map((presetId) => {
                const preset = GAME_MODE_PRESETS[presetId];
                const isActive = activePreset === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    title={preset.tagline}
                    onClick={() => onApplyPreset(presetId)}
                    className={[
                      "rounded-xl border px-2.5 py-2 text-left transition",
                      isActive
                        ? "border-[#E6C987] bg-[#C49A52]/25 text-white"
                        : "border-white/10 bg-black/35 text-neutral-300 hover:border-white/25"
                    ].join(" ")}
                  >
                    <p className="font-bold leading-tight">{preset.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-neutral-400">
                      {preset.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Room &amp; Card Rules
            </span>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Players</span>
              <div className="flex gap-1">
                {([2, 3, 4, 5, 6] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangePlayerCount(n)}
                    className={[
                      "rounded-md px-2 py-1 font-bold",
                      prefs.playerCount === n
                        ? "bg-[#C49A52] text-neutral-950"
                        : "bg-neutral-800 text-neutral-300"
                    ].join(" ")}
                  >
                    {n}P
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Bomb Stacking</span>
              <button
                type="button"
                onClick={() =>
                  onPatchRules({
                    bombStacking:
                      rules.bombStacking === "CROSS_STACK" ? "SAME_RANK" : "CROSS_STACK"
                  })
                }
                className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987]"
              >
                {rules.bombStacking === "CROSS_STACK" ? "BOMB NI BOMB" : "SAME RANK"}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Bomb Penalty</span>
              <button
                type="button"
                onClick={() => {
                  const idx = ACCUMULATION_ORDER.indexOf(rules.bombAccumulation);
                  const nextMode =
                    ACCUMULATION_ORDER[(idx + 1) % ACCUMULATION_ORDER.length]!;
                  onPatchRules({ bombAccumulation: nextMode });
                }}
                className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987]"
              >
                {rules.bombAccumulation === "TOP_CARD_ONLY"
                  ? "TOP CARD"
                  : rules.bombAccumulation}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Win Mode</span>
              <button
                type="button"
                onClick={() =>
                  onPatchRules({
                    winCondition:
                      rules.winCondition === "STACK_ALLOWED"
                        ? "SINGLE_CARD_ONLY"
                        : "STACK_ALLOWED"
                  })
                }
                className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987]"
              >
                {rules.winCondition === "SINGLE_CARD_ONLY"
                  ? "SINGLE CARD"
                  : "STACKS OK"}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Rendering, Camera &amp; Diagnostics
            </span>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Table Renderer</span>
              <button
                type="button"
                disabled={!webglAvailable}
                onClick={() =>
                  onUpdatePrefs({
                    renderMode: prefs.renderMode === "3D" ? "2D" : "3D"
                  })
                }
                className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987] disabled:opacity-45"
              >
                <Monitor className="h-3 w-3" />
                {use3DRenderer ? "3D WebGL" : "2D Fallback"}
              </button>
            </div>

            {use3DRenderer && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">3D Perf Monitor</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({ showPerfMonitor: !prefs.showPerfMonitor })
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-sky-300"
                  >
                    <Activity className="h-3 w-3" />
                    {prefs.showPerfMonitor ? "ON" : "OFF"}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Hologram</span>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = HOLO_MODES.indexOf(prefs.hologramMode);
                      onUpdatePrefs({
                        hologramMode: HOLO_MODES[(idx + 1) % HOLO_MODES.length]!
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-sky-300"
                  >
                    <Radio className="h-3 w-3" />
                    {prefs.hologramMode === "SURFACE_AND_FLOAT"
                      ? "FULL"
                      : prefs.hologramMode === "SURFACE_ONLY"
                        ? "TABLE"
                        : "OFF"}
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-300">Field of View</span>
                    <span className="font-mono text-[#E6C987]">
                      {Math.round(prefs.targetFov)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={MIN_FOV}
                    max={MAX_FOV}
                    step={1}
                    value={Math.round(prefs.targetFov)}
                    onChange={(e) =>
                      onUpdatePrefs({ targetFov: Number(e.target.value) })
                    }
                    className="accent-[#C49A52]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Camera</span>
                  <button
                    type="button"
                    onClick={onToggleInspectCamera}
                    className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987]"
                  >
                    {inspectCamera ? "INSPECT (Orbit)" : "LOCKED (Play)"}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Graphics</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({ highQuality: !prefs.highQuality })
                    }
                    className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987]"
                  >
                    {prefs.highQuality ? "HIGH (Bloom)" : "LOW-FX"}
                  </button>
                </div>
              </>
            )}

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Match Opener</span>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrefs({
                    introSpeed:
                      prefs.introSpeed === "FULL"
                        ? "QUICK"
                        : prefs.introSpeed === "QUICK"
                          ? "SKIP"
                          : "FULL"
                  })
                }
                className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987]"
              >
                {prefs.introSpeed}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Direction Diagnostic</span>
              <button
                type="button"
                onClick={onToggleDirectionDebug}
                className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-emerald-300"
              >
                <Compass className="h-3 w-3" />
                {showDirectionDebug ? "ON" : "OFF"}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Motion</span>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrefs({ reducedMotion: !prefs.reducedMotion })
                }
                className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-neutral-200"
              >
                <Sparkles className="h-3 w-3 text-[#E6C987]" />
                {prefs.reducedMotion ? "REDUCED" : "FULL"}
              </button>
            </div>
          </div>

          {/* Local QA Match Trace Replay & Export */}
          {traceMeta !== null && (
            <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
                  Match Trace (Local QA)
                </span>
                <span className="font-mono text-[10px] text-neutral-400">
                  {traceMeta.actionCount} actions
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onVerifyTrace}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 py-1.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <FileCheck2 className="h-3 w-3" />
                  Verify
                </button>
                <button
                  type="button"
                  onClick={onCopyTrace}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-black/40 py-1.5 text-[10px] font-bold text-neutral-200 hover:border-[#E6C987]"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={onDownloadTrace}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-black/40 py-1.5 text-[10px] font-bold text-neutral-200 hover:border-[#E6C987]"
                >
                  <Download className="h-3 w-3" />
                  JSON
                </button>
              </div>
              {traceMeta.status && (
                <p className="rounded-lg bg-black/40 px-2 py-1 font-mono text-[10px] text-emerald-300">
                  {traceMeta.status}
                </p>
              )}
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}