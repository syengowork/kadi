"use client";

import {
  type GameModePresetId,
  type RulesConfig,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import { motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import {
  KadiPlayIcon,
  KadiRulesIcon,
  KadiSlidersIcon,
  KadiSoundOffIcon,
  KadiSoundOnIcon
} from "@/components/icons/KadiIcons";

const IS_DEV = process.env.NODE_ENV !== "production";

export type IntroSpeedSetting = "FULL" | "QUICK" | "SKIP";
export type ArenaPlayerCount = 2 | 3 | 4 | 5 | 6;

const PLAYER_COUNTS: readonly ArenaPlayerCount[] = [2, 3, 4, 5, 6];
const HAND_SIZES: readonly number[] = [3, 4, 5, 6];
const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

export interface PreMatchSetupModalProps {
  readonly playerCount: ArenaPlayerCount;
  readonly activePreset: GameModePresetId | "CUSTOM";
  readonly rules: RulesConfig;
  readonly localSkinId: CharacterSkinId;
  readonly startingPolicy: StartingPlayerPolicy;
  readonly introSpeed: IntroSpeedSetting;
  readonly muted: boolean;
  readonly volume: number;
  readonly reducedMotion: boolean;
  readonly onChangePlayerCount: (count: ArenaPlayerCount) => void;
  readonly onSelectPreset: (presetId: GameModePresetId) => void;
  readonly onPatchRules: (patch: Partial<RulesConfig>) => void;
  readonly onSelectSkin: (skinId: CharacterSkinId) => void;
  readonly onChangeStartingPolicy: (policy: StartingPlayerPolicy) => void;
  readonly onChangeIntroSpeed: (speed: IntroSpeedSetting) => void;
  readonly onToggleMute: () => void;
  readonly onChangeVolume: (volume: number) => void;
  readonly onOpenRules: () => void;
  readonly onDealMatch: () => void;
}

export function PreMatchSetupModal({
  playerCount,
  activePreset,
  rules,
  localSkinId,
  startingPolicy,
  introSpeed,
  muted,
  volume,
  reducedMotion,
  onChangePlayerCount,
  onSelectPreset,
  onPatchRules,
  onSelectSkin,
  onChangeStartingPolicy,
  onChangeIntroSpeed,
  onToggleMute,
  onChangeVolume,
  onOpenRules,
  onDealMatch
}: PreMatchSetupModalProps) {
  const [showCustomRules, setShowCustomRules] = useState<boolean>(false);

  return (
    <div
      data-allow-scroll="true"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-[4px] sm:p-4"
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="my-auto flex w-full max-w-2xl flex-col gap-5 rounded-xl border border-white/12 border-t-[#C49A52]/75 bg-[#0B0E14]/96 p-5 text-xs shadow-2xl backdrop-blur-xl md:p-6"
      >
        {/* Minimalist Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
              NAIROBI MIDNIGHT LOUNGE · SOLO PRACTICE
            </p>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-white">
              Configure Kadi Table
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C49A52]/40 bg-[#C49A52]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#E6C987] transition hover:bg-[#C49A52]/24"
            >
              <KadiRulesIcon className="h-3.5 w-3.5" />
              Rules
            </button>
            <Link
              href="/lobby"
              className="rounded-md border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              Play Online
            </Link>
            <Link
              href="/"
              className="rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-300 transition hover:border-white/30 hover:text-white"
            >
              Home
            </Link>
            {IS_DEV && (
              <Link
                href="/playground"
                className="rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-amber-200 hover:border-amber-400/60"
              >
                DEV LAB
              </Link>
            )}
          </div>
        </div>

        {/* Two-Column Setup Grid */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Left: Seats, Mode Presets & Optional Custom Rules */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  Players
                </span>
                <span className="font-mono text-[10px] text-[#E6C987]">
                  {playerCount} Seats · {rules.initialHandSize} Cards
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {PLAYER_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangePlayerCount(n)}
                    className={[
                      "rounded-md border py-2 font-mono font-black transition",
                      playerCount === n
                        ? "border-[#E6C987] bg-[#C49A52] text-neutral-950"
                        : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                    ].join(" ")}
                  >
                    {n}P
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  Mode Preset
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomRules((v) => !v)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-sky-300 hover:text-sky-200"
                >
                  <KadiSlidersIcon className="h-3 w-3" />
                  {showCustomRules ? "Hide Custom" : "Custom Rules"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_ORDER.map((presetId) => {
                  const preset = GAME_MODE_PRESETS[presetId];
                  const isActive = activePreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => onSelectPreset(presetId)}
                      className={[
                        "rounded-md border p-2.5 text-left transition",
                        isActive
                          ? "border-[#E6C987]/75 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white"
                          : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                      ].join(" ")}
                    >
                      <p className="font-bold leading-tight">{preset.name}</p>
                      <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-neutral-400">
                        {preset.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {showCustomRules && (
              <div className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Starting Hand</span>
                  <div className="flex gap-1">
                    {HAND_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onPatchRules({ initialHandSize: sz })}
                        className={[
                          "rounded px-2 py-0.5 font-mono text-[10px] font-bold",
                          rules.initialHandSize === sz
                            ? "bg-[#C49A52] text-neutral-950"
                            : "bg-white/5 text-neutral-300 hover:bg-white/10"
                        ].join(" ")}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">A♠ Special (2× Lock)</span>
                  <button
                    type="button"
                    onClick={() =>
                      onPatchRules({
                        aceOfSpadesSpecial: !rules.aceOfSpadesSpecial,
                        allowMultiAceCombos:
                          !rules.aceOfSpadesSpecial || rules.allowMultiAceCombos
                      })
                    }
                    className="rounded border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6C987]"
                  >
                    {rules.aceOfSpadesSpecial ? "SPECIAL" : "NORMAL"}
                  </button>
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
                    className="rounded border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6C987]"
                  >
                    {rules.bombStacking === "CROSS_STACK" ? "BOMB NI BOMB" : "SAME RANK"}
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
                    className="rounded border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6C987]"
                  >
                    {rules.winCondition === "SINGLE_CARD_ONLY"
                      ? "SINGLE CARD"
                      : "STACKS OK"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Character Skin + Match Preferences */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                Character Skin
              </span>
              <CharacterSelector
                selectedSkinId={localSkinId}
                onSelectSkin={onSelectSkin}
              />
            </div>

            <div className="flex flex-col gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-300">First Turn</span>
                <div className="flex gap-1">
                  {(
                    [
                      { id: "RANDOM", label: "Random" },
                      { id: "ROTATE", label: "Rotate" },
                      { id: "FIXED", label: "You" }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeStartingPolicy(opt.id)}
                      className={[
                        "rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                        startingPolicy === opt.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-300">Match Intro</span>
                <div className="flex gap-1">
                  {(
                    [
                      { id: "FULL", label: "Full" },
                      { id: "QUICK", label: "Quick" },
                      { id: "SKIP", label: "Skip" }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeIntroSpeed(opt.id)}
                      className={[
                        "rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                        introSpeed === opt.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-1.5 text-neutral-300 transition hover:text-white"
                >
                  {muted ? (
                    <KadiSoundOffIcon className="h-3.5 w-3.5 text-neutral-500" />
                  ) : (
                    <KadiSoundOnIcon className="h-3.5 w-3.5 text-[#E6C987]" />
                  )}
                  <span className="tabular-nums">
                    {muted ? "Muted" : `Sound ${Math.round(volume * 100)}%`}
                  </span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={muted}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="h-1 w-28 accent-[#C49A52] disabled:opacity-40"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
            Fair Shuffle · Guaranteed Plain Opener
          </p>
          <button
            type="button"
            onClick={onDealMatch}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-7 py-2.5 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110"
          >
            <KadiPlayIcon className="h-4 w-4" />
            Deal Match
          </button>
        </div>
      </motion.div>
    </div>
  );
}