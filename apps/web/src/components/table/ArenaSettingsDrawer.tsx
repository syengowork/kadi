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
  Camera,
  Check,
  Compass,
  Copy,
  Download,
  FileCheck2,
  Maximize2,
  Minimize2,
  Monitor,
  Radio,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import type { HologramMode } from "@/components/three/KadiTable3D";
import {
  type ArenaPreferences,
  DEFAULT_FOV,
  MAX_FOV,
  MIN_FOV,
  type MobileOrientationPreference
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

const HOLO_OPTIONS: readonly {
  readonly id: HologramMode;
  readonly label: string;
}[] = [
  { id: "SURFACE_AND_FLOAT", label: "FLOAT" },
  { id: "SURFACE_ONLY", label: "TABLE" },
  { id: "OFF", label: "OFF" }
];

const ORIENTATION_OPTIONS: readonly {
  readonly id: MobileOrientationPreference;
  readonly label: string;
}[] = [
  { id: "AUTO", label: "AUTO" },
  { id: "LANDSCAPE", label: "WIDE" },
  { id: "PORTRAIT", label: "TALL" }
];

export interface MatchTraceSummary {
  readonly matchId: string;
  readonly actionCount: number;
  readonly status: string | null;
}

export interface ArenaSettingsDrawerProps {
  readonly open: boolean;
  readonly mode?: "solo" | "online";
  readonly inviteCode?: string;
  readonly prefs: ArenaPreferences;
  readonly activePreset: GameModePresetId | "CUSTOM";
  readonly rules: RulesConfig;
  readonly webglAvailable: boolean;
  readonly use3DRenderer: boolean;
  readonly inspectCamera: boolean;
  readonly showDirectionDebug: boolean;
  readonly isFullscreen?: boolean;
  readonly canFullscreen?: boolean;
  readonly traceMeta?: MatchTraceSummary | null;
  readonly onClose?: () => void;
  readonly onUpdatePrefs: (patch: Partial<Omit<ArenaPreferences, "version">>) => void;
  readonly onSelectSkin: (skin: CharacterSkinId) => void;
  readonly onApplyPreset?: (presetId: GameModePresetId) => void;
  readonly onChangePlayerCount?: (count: ArenaPlayerCount) => void;
  readonly onPatchRules?: (patch: Partial<RulesConfig>) => void;
  readonly onToggleInspectCamera: () => void;
  readonly onToggleDirectionDebug: () => void;
  readonly onChangeOrientation?: (mode: MobileOrientationPreference) => void;
  readonly onToggleFullscreen?: () => void;
  readonly onVerifyTrace?: () => void;
  readonly onCopyTrace?: () => void;
  readonly onDownloadTrace?: () => void;
}

export function ArenaSettingsDrawer({
  open,
  mode = "solo",
  inviteCode,
  prefs,
  activePreset,
  rules,
  webglAvailable,
  use3DRenderer,
  inspectCamera,
  showDirectionDebug,
  isFullscreen = false,
  canFullscreen = false,
  traceMeta = null,
  onClose,
  onUpdatePrefs,
  onSelectSkin,
  onApplyPreset,
  onChangePlayerCount,
  onPatchRules,
  onToggleInspectCamera,
  onToggleDirectionDebug,
  onChangeOrientation,
  onToggleFullscreen,
  onVerifyTrace,
  onCopyTrace,
  onDownloadTrace
}: ArenaSettingsDrawerProps) {
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const isOnline = mode === "online";

  const handleCopyInviteCode = async () => {
    if (!inviteCode || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          data-allow-scroll="true"
          initial={prefs.reducedMotion ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -12 }}
          className="absolute top-14 right-[max(0.625rem,env(safe-area-inset-right))] z-40 flex max-h-[78dvh] w-[min(20.5rem,calc(100vw-1.25rem))] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[#C49A52]/40 bg-[#12151B]/96 p-4 text-xs shadow-2xl backdrop-blur-lg md:top-16 md:right-4"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-black uppercase tracking-wider text-[#E6C987]">
              {isOnline ? "Online Table Settings" : "Arena & House Rules"}
            </span>
            <div className="flex items-center gap-2">
              {!isOnline && (
                <>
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
                </>
              )}
              {onClose && (
                <button
                  type="button"
                  aria-label="Close settings"
                  onClick={onClose}
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/15 bg-black/40 text-neutral-300 hover:border-[#E6C987] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Online Invite Code Pill */}
          {isOnline && inviteCode && (
            <div className="flex items-center justify-between rounded-xl border border-[#C49A52]/30 bg-black/40 px-3 py-2">
              <div className="leading-tight">
                <p className="text-[9px] font-bold uppercase tracking-widest text-neutral-400">
                  Table Code
                </p>
                <p className="font-mono text-sm font-black tracking-[0.18em] text-[#E6C987]">
                  {inviteCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInviteCode()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6C987]/40 bg-[#C49A52]/15 px-2.5 py-1 text-[10px] font-bold text-[#E6C987] hover:bg-[#C49A52]/25"
              >
                {copiedCode ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedCode ? "Copied" : "Copy"}
              </button>
            </div>
          )}

          {/* Graphics, Hologram, Camera, Orientation & Audio */}
          <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Graphics, Display &amp; Camera
            </span>

            {/* 3D / 2D Renderer */}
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-neutral-800 px-2.5 py-1 font-mono font-bold text-[#E6C987] transition hover:border-[#E6C987]/50 disabled:opacity-45"
              >
                <Monitor className="h-3 w-3" />
                {use3DRenderer ? "3D WebGL" : "2D Table"}
              </button>
            </div>

            {use3DRenderer && (
              <>
                {/* Graphics Quality */}
                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Graphics</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({ highQuality: !prefs.highQuality })
                    }
                    className="rounded-lg border border-white/10 bg-neutral-800 px-2.5 py-1 font-mono font-bold text-[#E6C987] transition hover:border-[#E6C987]/50"
                  >
                    {prefs.highQuality ? "HIGH (Bloom)" : "LOW-FX"}
                  </button>
                </div>

                {/* Hologram Card 3-Way Selector */}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-neutral-300">
                    <Radio className="h-3 w-3 text-sky-400" />
                    Hologram Card
                  </span>
                  <div className="flex gap-1">
                    {HOLO_OPTIONS.map((opt) => {
                      const active = prefs.hologramMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdatePrefs({ hologramMode: opt.id })}
                          className={[
                            "rounded-md px-2 py-1 font-mono text-[10px] font-bold transition",
                            active
                              ? "bg-sky-400 text-neutral-950"
                              : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                          ].join(" ")}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Camera Mode (Locked vs Orbit Inspect) */}
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-neutral-300">
                    <Camera className="h-3 w-3 text-[#E6C987]" />
                    Camera
                  </span>
                  <button
                    type="button"
                    onClick={onToggleInspectCamera}
                    className={[
                      "rounded-lg border px-2.5 py-1 font-mono font-bold transition",
                      inspectCamera
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                        : "border-white/10 bg-neutral-800 text-[#E6C987]"
                    ].join(" ")}
                  >
                    {inspectCamera ? "INSPECT (Orbit)" : "LOCKED (Play)"}
                  </button>
                </div>

                {/* Field of View Slider + Reset */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-300">Camera FOV</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#E6C987]">
                        {Math.round(prefs.targetFov)}°
                      </span>
                      {Math.round(prefs.targetFov) !== DEFAULT_FOV && (
                        <button
                          type="button"
                          onClick={() => onUpdatePrefs({ targetFov: DEFAULT_FOV })}
                          className="text-[10px] font-semibold text-neutral-400 hover:text-white"
                        >
                          Reset
                        </button>
                      )}
                    </div>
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
              </>
            )}

            {/* Screen Orientation Preference (Auto / Landscape / Portrait) */}
            {onChangeOrientation && (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-neutral-300">
                  <Smartphone className="h-3 w-3 text-emerald-400" />
                  Orientation
                </span>
                <div className="flex gap-1">
                  {ORIENTATION_OPTIONS.map((opt) => {
                    const active = prefs.mobileOrientation === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeOrientation(opt.id)}
                        className={[
                          "rounded-md px-2 py-1 font-mono text-[10px] font-bold transition",
                          active
                            ? "bg-emerald-400 text-neutral-950"
                            : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                        ].join(" ")}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Fullscreen Toggle */}
            {canFullscreen && onToggleFullscreen && (
              <div className="flex items-center justify-between">
                <span className="text-neutral-300">Fullscreen</span>
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-neutral-800 px-2.5 py-1 font-mono font-bold text-[#E6C987] transition hover:border-[#E6C987]/50"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-3 w-3" />
                      EXIT
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3 w-3" />
                      ENTER
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Sound Volume */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ muted: !prefs.muted })}
                className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-white"
              >
                {prefs.muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-neutral-500" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#E6C987]" />
                )}
                <span>
                  {prefs.muted ? "Muted" : `Volume ${Math.round(prefs.volume * 100)}%`}
                </span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                disabled={prefs.muted}
                value={prefs.volume}
                onChange={(e) => onUpdatePrefs({ volume: Number(e.target.value) })}
                className="w-28 accent-[#C49A52] disabled:opacity-40"
              />
            </div>

            {/* Reduced Motion */}
            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Motion</span>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrefs({ reducedMotion: !prefs.reducedMotion })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-neutral-800 px-2.5 py-1 font-mono text-neutral-200"
              >
                <Sparkles className="h-3 w-3 text-[#E6C987]" />
                {prefs.reducedMotion ? "REDUCED" : "FULL"}
              </button>
            </div>
          </div>

          {/* Character Skin */}
          <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Your Character Skin {isOnline ? "(Live Sync)" : ""}
            </span>
            <CharacterSelector
              selectedSkinId={prefs.localSkinId}
              onSelectSkin={onSelectSkin}
            />
          </div>

          {/* Solo-Only Modes & House Rules */}
          {!isOnline && onApplyPreset && onChangePlayerCount && onPatchRules && (
            <>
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
                          rules.bombStacking === "CROSS_STACK"
                            ? "SAME_RANK"
                            : "CROSS_STACK"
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
              </div>
            </>
          )}

          {/* Diagnostics */}
          <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
              Diagnostics
            </span>

            {use3DRenderer && (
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
            )}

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
          </div>

          {/* Local QA Match Trace Replay & Export (Solo Only) */}
          {!isOnline && traceMeta !== null && onVerifyTrace && onCopyTrace && onDownloadTrace && (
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