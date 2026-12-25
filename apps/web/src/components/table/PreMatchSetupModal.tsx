"use client";

import {
  type GameModePresetId,
  type RulesConfig,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import { motion } from "framer-motion";
import {
  BookOpen,
  Play,
  SlidersHorizontal,
  Sparkles,
  Users,
  Volume2,
  VolumeX
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import type { CharacterSkinId } from "@/components/characters/character-skins";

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
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[4px]"
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="my-auto flex w-full max-w-2xl flex-col gap-5 rounded-3xl border border-[#C49A52]/55 bg-gradient-to-b from-[#151A22]/96 to-[#0B0E14]/96 p-5 text-xs shadow-2xl backdrop-blur-xl md:p-6"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C987]/40 bg-[#C49A52]/15 px-3 py-0.5 text-[10px] font-extrabold tracking-[0.22em] text-[#E6C987]">
              <Sparkles className="h-3 w-3" />
              NAIROBI MIDNIGHT LOUNGE
            </div>
            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-white">
              Configure Kadi Table
            </h1>
            <p className="mt-0.5 text-xs text-neutral-400">
              Choose table seats, house rules, and your character skin before dealing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C987]/40 bg-[#C49A52]/15 px-3 py-1.5 text-[11px] font-bold text-[#E6C987] hover:bg-[#C49A52]/25"
            >
              <BookOpen className="h-3.5 w-3.5" />
              How to Play
            </button>
            <Link
              href="/lobby"
              className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              Play Online
            </Link>
            <Link
              href="/characters-preview"
              className="rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 hover:border-[#E6C987]/60"
            >
              Showroom
            </Link>
            <Link
              href="/playground"
              className="rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 hover:text-white"
            >
              Playground
            </Link>
          </div>
        </div>

        {/* Two-Column Setup Grid */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Left Column: Seats + Mode Presets + Custom Rules */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
                  <Users className="h-3.5 w-3.5" />
                  Players at Table
                </span>
                <span className="font-mono text-[10px] text-neutral-400">
                  {playerCount} Seats · {rules.initialHandSize} Cards Each
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {PLAYER_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangePlayerCount(n)}
                    className={[
                      "rounded-xl border py-2 font-black transition",
                      playerCount === n
                        ? "border-[#E6C987] bg-[#C49A52] text-neutral-950"
                        : "border-white/10 bg-black/40 text-neutral-300 hover:border-white/25"
                    ].join(" ")}
                  >
                    {n}P
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
                  Game Mode Preset
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomRules((v) => !v)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-300 hover:underline"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  {showCustomRules ? "Hide Custom" : "Customize Rules"}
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
                        "rounded-xl border p-2.5 text-left transition",
                        isActive
                          ? "border-[#E6C987] bg-[#C49A52]/25 text-white ring-1 ring-[#E6C987]/40"
                          : "border-white/10 bg-black/35 text-neutral-300 hover:border-white/25"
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
              <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/35 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Starting Hand</span>
                  <div className="flex gap-1">
                    {HAND_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onPatchRules({ initialHandSize: sz })}
                        className={[
                          "rounded-md px-2 py-0.5 font-mono font-bold",
                          rules.initialHandSize === sz
                            ? "bg-[#C49A52] text-neutral-950"
                            : "bg-neutral-800 text-neutral-300"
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
                    className="rounded-md bg-neutral-800 px-2 py-0.5 font-mono text-[#E6C987]"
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
                          rules.bombStacking === "CROSS_STACK" ? "SAME_RANK" : "CROSS_STACK"
                      })
                    }
                    className="rounded-md bg-neutral-800 px-2 py-0.5 font-mono text-[#E6C987]"
                  >
                    {rules.bombStacking === "CROSS_STACK" ? "BOMB NI BOMB" : "SAME RANK"}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-300">Win Condition</span>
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
                    className="rounded-md bg-neutral-800 px-2 py-0.5 font-mono text-[#E6C987]"
                  >
                    {rules.winCondition === "SINGLE_CARD_ONLY"
                      ? "SINGLE CARD"
                      : "STACKS OK"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Character Skin + First Player + Intro + Audio */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
                Your Character Skin
              </span>
              <CharacterSelector
                selectedSkinId={localSkinId}
                onSelectSkin={onSelectSkin}
              />
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-300">First Player</span>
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
                        "rounded-md px-2 py-1 text-[11px] font-bold transition",
                        startingPolicy === opt.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-300">Match Opener</span>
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
                        "rounded-md px-2 py-1 text-[11px] font-bold transition",
                        introSpeed === opt.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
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
                  className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-white"
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5 text-neutral-500" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[#E6C987]" />
                  )}
                  <span>{muted ? "Muted" : `Sound ${Math.round(volume * 100)}%`}</span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={muted}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="w-28 accent-[#C49A52] disabled:opacity-40"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className="text-[11px] text-neutral-400">
            Cryptographic Web Crypto shuffle · Guaranteed opening Plain card
          </p>
          <button
            type="button"
            onClick={onDealMatch}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-7 py-3 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-current" />
            Deal Match
          </button>
        </div>
      </motion.div>
    </div>
  );
}