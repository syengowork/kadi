"use client";

import {
  type BombAccumulationRule,
  type GameModePresetId,
  type RulesConfig,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Compass, Copy, Download, FileCheck2, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import {
  KadiCameraIcon,
  KadiCloseIcon,
  KadiCube3DIcon,
  KadiFullscreenEnterIcon,
  KadiFullscreenExitIcon,
  KadiGaugeIcon,
  KadiHoloIcon,
  KadiRematchIcon,
  KadiRotateIcon,
  KadiRulesIcon,
  KadiSlidersIcon,
  KadiSoundOffIcon,
  KadiSoundOnIcon,
  KadiTable2DIcon
} from "@/components/icons/KadiIcons";
import type { HologramMode } from "@/components/three/KadiTable3D";
import {
  type ArenaPreferences,
  DEFAULT_FOV,
  MAX_FOV,
  MIN_FOV,
  type MobileOrientationPreference
} from "@/hooks/useArenaPreferences";
import type { ArenaPlayerCount } from "./PreMatchSetupModal";

const IS_DEV = process.env.NODE_ENV !== "production";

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
  readonly onOpenRules?: () => void;
  readonly onOpenSetup?: () => void;
  readonly onRematch?: () => void;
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
  onOpenRules,
  onOpenSetup,
  onRematch,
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
          initial={prefs.reducedMotion ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -10 }}
          transition={{ duration: 0.16 }}
          className="absolute top-12 right-[max(0.5rem,env(safe-area-inset-right))] z-40 flex max-h-[80dvh] w-[min(19.75rem,calc(100vw-1rem))] flex-col gap-3.5 overflow-y-auto rounded-lg border border-white/12 border-t-[#C49A52]/70 bg-[#0B0E14]/96 p-4 text-xs shadow-2xl backdrop-blur-xl md:top-14 md:right-4"
        >
          {/* Minimalist Header */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-black uppercase tracking-[0.2em] text-[#E6C987]">
              {isOnline ? "Table Settings" : "Arena Settings"}
            </span>

            <div className="flex items-center gap-2">
              {IS_DEV && !isOnline && (
                <Link
                  href="/playground"
                  className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-400 transition hover:text-[#E6C987]"
                >
                  Dev Lab
                </Link>
              )}
              {onClose && (
                <button
                  type="button"
                  aria-label="Close settings"
                  onClick={onClose}
                  className="flex h-6 w-6 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 transition hover:border-[#E6C987] hover:text-white"
                >
                  <KadiCloseIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Grouped Quick Table Actions */}
          {(onOpenRules || onOpenSetup || onRematch) && (
            <div className="grid grid-cols-3 gap-1.5">
              {onOpenRules && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenRules();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#C49A52]/40 bg-[#C49A52]/12 py-1.5 text-[11px] font-bold text-[#E6C987] transition hover:bg-[#C49A52]/24"
                >
                  <KadiRulesIcon className="h-3.5 w-3.5" />
                  Rules
                </button>
              )}
              {onOpenSetup && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenSetup();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/12 bg-white/5 py-1.5 text-[11px] font-bold text-neutral-200 transition hover:border-[#E6C987]/60 hover:text-white"
                >
                  <KadiSlidersIcon className="h-3.5 w-3.5 text-[#E6C987]" />
                  Setup
                </button>
              )}
              {onRematch && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onRematch();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/12 bg-white/5 py-1.5 text-[11px] font-bold text-neutral-200 transition hover:border-[#E6C987]/60 hover:text-white"
                >
                  <KadiRematchIcon className="h-3.5 w-3.5 text-[#E6C987]" />
                  Rematch
                </button>
              )}
            </div>
          )}

          {/* Online Room Code Strip */}
          {isOnline && inviteCode && (
            <div className="flex items-center justify-between rounded-md border border-white/10 border-l-2 border-l-[#E6C987] bg-white/[0.03] px-3 py-2">
              <div className="leading-tight">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  Table Code
                </p>
                <p className="font-mono text-sm font-black tracking-[0.2em] text-[#E6C987]">
                  {inviteCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInviteCode()}
                className="inline-flex items-center gap-1 rounded border border-[#E6C987]/40 bg-[#C49A52]/15 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987] transition hover:bg-[#C49A52]/25"
              >
                {copiedCode ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedCode ? "COPIED" : "COPY"}
              </button>
            </div>
          )}

          {/* Display, Graphics & Camera */}
          <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-400">
              Display &amp; Camera
            </span>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Renderer</span>
              <button
                type="button"
                disabled={!webglAvailable}
                onClick={() =>
                  onUpdatePrefs({
                    renderMode: prefs.renderMode === "3D" ? "2D" : "3D"
                  })
                }
                className="inline-flex items-center gap-1.5 rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987] transition hover:border-[#E6C987]/50 disabled:opacity-45"
              >
                {use3DRenderer ? (
                  <>
                    <KadiCube3DIcon className="h-3.5 w-3.5" />
                    3D ARENA
                  </>
                ) : (
                  <>
                    <KadiTable2DIcon className="h-3.5 w-3.5" />
                    2D TABLE
                  </>
                )}
              </button>
            </div>

            {use3DRenderer && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Graphics</span>
                  <div className="flex gap-1">
                    {(
                      [
                        { high: true, label: "HIGH" },
                        { high: false, label: "LOW-FX" }
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onUpdatePrefs({ highQuality: opt.high })}
                        className={[
                          "rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                          prefs.highQuality === opt.high
                            ? "bg-[#C49A52] text-neutral-950"
                            : "bg-white/5 text-neutral-400 hover:text-white"
                        ].join(" ")}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-neutral-300">
                    <KadiHoloIcon className="h-3.5 w-3.5 text-sky-400" />
                    Hologram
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
                            "rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                            active
                              ? "bg-sky-400 text-neutral-950"
                              : "bg-white/5 text-neutral-400 hover:text-white"
                          ].join(" ")}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-neutral-300">
                    <KadiCameraIcon className="h-3.5 w-3.5 text-[#E6C987]" />
                    Camera
                  </span>
                  <button
                    type="button"
                    onClick={onToggleInspectCamera}
                    className={[
                      "rounded border px-2.5 py-1 font-mono text-[10px] font-bold transition",
                      inspectCamera
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                        : "border-white/12 bg-white/5 text-[#E6C987]"
                    ].join(" ")}
                  >
                    {inspectCamera ? "ORBIT" : "LOCKED"}
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-300">Field of View</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#E6C987] tabular-nums">
                        {Math.round(prefs.targetFov)}°
                      </span>
                      {Math.round(prefs.targetFov) !== DEFAULT_FOV && (
                        <button
                          type="button"
                          onClick={() => onUpdatePrefs({ targetFov: DEFAULT_FOV })}
                          className="font-mono text-[9px] uppercase text-neutral-400 hover:text-white"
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
                    className="h-1 accent-[#C49A52]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-neutral-300">
                    <KadiGaugeIcon className="h-3.5 w-3.5 text-sky-300" />
                    FPS Counter
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({ showPerfMonitor: !prefs.showPerfMonitor })
                    }
                    className={[
                      "rounded border px-2.5 py-1 font-mono text-[10px] font-bold transition",
                      prefs.showPerfMonitor
                        ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                        : "border-white/12 bg-white/5 text-neutral-400"
                    ].join(" ")}
                  >
                    {prefs.showPerfMonitor ? "ON" : "OFF"}
                  </button>
                </div>
              </>
            )}

            {onChangeOrientation && (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-neutral-300">
                  <KadiRotateIcon className="h-3.5 w-3.5 text-emerald-400" />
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
                          "rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                          active
                            ? "bg-emerald-400 text-neutral-950"
                            : "bg-white/5 text-neutral-400 hover:text-white"
                        ].join(" ")}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {canFullscreen && onToggleFullscreen && (
              <div className="flex items-center justify-between">
                <span className="text-neutral-300">Fullscreen</span>
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="inline-flex items-center gap-1.5 rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987] transition hover:border-[#E6C987]/50"
                >
                  {isFullscreen ? (
                    <>
                      <KadiFullscreenExitIcon className="h-3.5 w-3.5" />
                      EXIT
                    </>
                  ) : (
                    <>
                      <KadiFullscreenEnterIcon className="h-3.5 w-3.5" />
                      ENTER
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Audio & Accessibility */}
          <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-400">
              Audio &amp; Motion
            </span>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ muted: !prefs.muted })}
                className="inline-flex items-center gap-1.5 text-neutral-300 transition hover:text-white"
              >
                {prefs.muted ? (
                  <KadiSoundOffIcon className="h-3.5 w-3.5 text-neutral-500" />
                ) : (
                  <KadiSoundOnIcon className="h-3.5 w-3.5 text-[#E6C987]" />
                )}
                <span className="tabular-nums">
                  {prefs.muted ? "Muted" : `${Math.round(prefs.volume * 100)}%`}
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
                className="h-1 w-28 accent-[#C49A52] disabled:opacity-40"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Animations</span>
              <button
                type="button"
                onClick={() =>
                  onUpdatePrefs({ reducedMotion: !prefs.reducedMotion })
                }
                className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-neutral-200 transition hover:border-[#E6C987]/50"
              >
                <Sparkles className="h-3 w-3 text-[#E6C987]" />
                {prefs.reducedMotion ? "REDUCED" : "FULL"}
              </button>
            </div>
          </div>

          {/* Character Skin */}
          <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-400">
              Character Skin {isOnline ? "· Live Sync" : ""}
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
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  Game Mode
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
                          "rounded-md border px-2.5 py-2 text-left transition",
                          isActive
                            ? "border-[#E6C987]/75 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white"
                            : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                        ].join(" ")}
                      >
                        <p className="font-bold leading-tight">{preset.name}</p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-neutral-400">
                          {preset.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  Table Rules
                </span>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Seats</span>
                  <div className="flex gap-1">
                    {([2, 3, 4, 5, 6] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onChangePlayerCount(n)}
                        className={[
                          "rounded px-2 py-0.5 font-mono text-[10px] font-bold transition",
                          prefs.playerCount === n
                            ? "bg-[#C49A52] text-neutral-950"
                            : "bg-white/5 text-neutral-300 hover:bg-white/10"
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
                    className="rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987]"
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
                    className="rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987]"
                  >
                    {rules.bombAccumulation === "TOP_CARD_ONLY"
                      ? "TOP CARD"
                      : rules.bombAccumulation}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Win Finish</span>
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
                    className="rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987]"
                  >
                    {rules.winCondition === "SINGLE_CARD_ONLY"
                      ? "SINGLE CARD"
                      : "STACKS OK"}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Match Intro</span>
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
                    className="rounded border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-[#E6C987]"
                  >
                    {prefs.introSpeed}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Developer-Only Debug Tools (Stripped from Production Builds) */}
          {IS_DEV && (
            <div className="flex flex-col gap-2 border-t border-amber-500/25 pt-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-amber-300/90">
                  Developer Tools (Local Only)
                </span>
                {traceMeta !== null && (
                  <span className="font-mono text-[9px] text-neutral-400">
                    {traceMeta.actionCount} acts
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-neutral-300">Direction Overlay</span>
                <button
                  type="button"
                  onClick={onToggleDirectionDebug}
                  className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2 py-1 font-mono text-[10px] font-bold text-emerald-300"
                >
                  <Compass className="h-3 w-3" />
                  {showDirectionDebug ? "ON" : "OFF"}
                </button>
              </div>

              {!isOnline &&
                traceMeta !== null &&
                onVerifyTrace &&
                onCopyTrace &&
                onDownloadTrace && (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={onVerifyTrace}
                        className="inline-flex items-center justify-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/15 py-1.5 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <FileCheck2 className="h-3 w-3" />
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={onCopyTrace}
                        className="inline-flex items-center justify-center gap-1 rounded border border-white/12 bg-white/5 py-1.5 font-mono text-[10px] font-bold text-neutral-200 hover:border-[#E6C987]"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={onDownloadTrace}
                        className="inline-flex items-center justify-center gap-1 rounded border border-white/12 bg-white/5 py-1.5 font-mono text-[10px] font-bold text-neutral-200 hover:border-[#E6C987]"
                      >
                        <Download className="h-3 w-3" />
                        JSON
                      </button>
                    </div>
                    {traceMeta.status && (
                      <p className="rounded bg-black/50 px-2 py-1 font-mono text-[10px] text-emerald-300">
                        {traceMeta.status}
                      </p>
                    )}
                  </>
                )}
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}