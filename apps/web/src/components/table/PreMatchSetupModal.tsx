"use client";

import {
  type GameModePresetId,
  type RulesConfig,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Crown,
  Flame,
  Globe,
  RotateCw,
  Shuffle,
  User,
  Users,
  Zap
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CharacterFacePortrait } from "@/components/characters/CharacterFacePortrait";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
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

const BOT_NAMES = ["AMINA", "BRIAN", "CHIDI", "DORA", "ELI"] as const;

interface SoloSeatPoint {
  readonly x: number;
  readonly y: number;
  readonly labelPos: "top" | "bottom";
}

const SOLO_SEAT_LAYOUTS: Readonly<
  Record<ArenaPlayerCount, readonly SoloSeatPoint[]>
> = {
  2: [
    { x: 190, y: 224, labelPos: "bottom" },
    { x: 190, y: 42, labelPos: "top" }
  ],
  3: [
    { x: 190, y: 224, labelPos: "bottom" },
    { x: 112, y: 42, labelPos: "top" },
    { x: 268, y: 42, labelPos: "top" }
  ],
  4: [
    { x: 190, y: 224, labelPos: "bottom" },
    { x: 46, y: 132, labelPos: "bottom" },
    { x: 190, y: 42, labelPos: "top" },
    { x: 334, y: 132, labelPos: "bottom" }
  ],
  5: [
    { x: 190, y: 224, labelPos: "bottom" },
    { x: 46, y: 142, labelPos: "bottom" },
    { x: 112, y: 42, labelPos: "top" },
    { x: 268, y: 42, labelPos: "top" },
    { x: 334, y: 142, labelPos: "bottom" }
  ],
  6: [
    { x: 190, y: 224, labelPos: "bottom" },
    { x: 46, y: 166, labelPos: "bottom" },
    { x: 46, y: 98, labelPos: "top" },
    { x: 190, y: 42, labelPos: "top" },
    { x: 334, y: 98, labelPos: "top" },
    { x: 334, y: 166, labelPos: "bottom" }
  ]
};

const PRESET_GLYPH: Readonly<Record<GameModePresetId | "CUSTOM", string>> = {
  NAIROBI_STREET: "◆",
  CLASSIC_LOUNGE: "♛",
  TOP_CARD_BLITZ: "⚡",
  SUDDEN_SINGLE: "♠",
  CUSTOM: "✦"
};

function PresetIcon({
  preset,
  className
}: {
  readonly preset: GameModePresetId;
  readonly className?: string;
}) {
  switch (preset) {
    case "NAIROBI_STREET":
      return <Flame className={className} />;
    case "CLASSIC_LOUNGE":
      return <Crown className={className} />;
    case "TOP_CARD_BLITZ":
      return <Zap className={className} />;
    case "SUDDEN_SINGLE":
      return (
        <span
          className={`font-serif text-sm leading-none font-black ${className ?? ""}`}
        >
          ♠
        </span>
      );
  }
}

function FirstTurnIcon({
  policy,
  className
}: {
  readonly policy: StartingPlayerPolicy;
  readonly className?: string;
}) {
  switch (policy) {
    case "RANDOM":
      return <Shuffle className={className} />;
    case "ROTATE":
      return <RotateCw className={className} />;
    case "FIXED":
      return <User className={className} />;
  }
}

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

  const skin = CHARACTER_SKINS[localSkinId];
  const seats = SOLO_SEAT_LAYOUTS[playerCount];
  const modeTitle =
    activePreset === "CUSTOM"
      ? "CUSTOM RULES"
      : GAME_MODE_PRESETS[activePreset].name.toUpperCase();

  return (
    <div
      data-allow-scroll="true"
      className="pointer-events-auto relative z-30 flex min-h-full w-full flex-1 flex-col overflow-y-auto pt-[max(0.85rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 md:py-6"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
        {/* Minimalist Solo Lounge Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to Home"
              title="Back to Home"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/12 bg-[#0B0E14]/90 text-neutral-300 transition hover:border-[#E6C987]/65 hover:text-[#E6C987]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-serif text-sm font-black tracking-[0.16em] text-[#E6C987] sm:text-base">
                  KADI
                </span>
                <span className="rounded border border-[#C49A52]/40 bg-[#C49A52]/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#E6C987]">
                  SOLO ARENA
                </span>
              </div>
              <p className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500 sm:block">
                Nairobi Midnight Lounge · Practice vs AI
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenRules}
              title="Inspect Active Rules"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0E14]/90 px-2.5 text-[11px] font-bold text-[#E6C987] transition hover:border-[#E6C987]/65"
            >
              <KadiRulesIcon className="h-3.5 w-3.5" />
              <span>Rules</span>
            </button>

            <Link
              href="/lobby"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald-400/40 bg-emerald-500/12 px-3 text-[11px] font-bold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-500/20"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Online</span>
            </Link>

            {IS_DEV && (
              <Link
                href="/playground"
                className="hidden h-8 items-center rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 font-mono text-[10px] font-bold text-amber-200 transition hover:border-amber-400/60 sm:inline-flex"
              >
                DEV
              </Link>
            )}
          </nav>
        </header>

        {/* Vertically Balanced Solo Console (Zero backdrop-blur GPU overhead) */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="my-auto grid w-full gap-4 rounded-xl border border-white/12 border-t-2 border-t-[#C49A52] bg-[#0B0E14]/95 p-3.5 text-xs shadow-2xl sm:p-4 md:grid-cols-12 md:p-5"
        >
          {/* Left: Lightweight SVG Solo Octagon Tabletop Preview */}
          <div className="flex flex-col justify-between gap-3 md:col-span-5">
            <div className="relative flex flex-1 flex-col items-center justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-[#0E151E] to-[#070A10] p-3.5 shadow-inner">
              <div className="flex w-full items-center justify-between gap-2 font-mono text-[9.5px] font-bold uppercase tracking-wider">
                <span className="rounded border border-[#C49A52]/40 bg-[#C49A52]/12 px-2 py-0.5 text-[#E6C987]">
                  {playerCount}P TABLE
                </span>
                <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-neutral-300 tabular-nums">
                  {rules.initialHandSize} CARDS · AI ×{playerCount - 1}
                </span>
              </div>

              <div className="relative my-1 w-full max-w-[360px]">
                <svg
                  viewBox="0 0 380 264"
                  className="h-auto w-full"
                  role="img"
                  aria-label={`${playerCount}-player solo ${modeTitle} table preview`}
                >
                  <defs>
                    <radialGradient id="solo-felt-grad" cx="50%" cy="50%" r="60%">
                      <stop offset="0%" stopColor="#185145" />
                      <stop offset="68%" stopColor="#10362E" />
                      <stop offset="100%" stopColor="#091D1A" />
                    </radialGradient>
                    <linearGradient id="solo-brass-rail" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#E6C987" />
                      <stop offset="50%" stopColor="#B38B4E" />
                      <stop offset="100%" stopColor="#E6C987" />
                    </linearGradient>
                    <clipPath id="solo-host-seat-clip">
                      <circle cx="0" cy="0" r="17" />
                    </clipPath>
                  </defs>

                  <ellipse
                    cx="190"
                    cy="136"
                    rx="116"
                    ry="66"
                    fill="#000000"
                    fillOpacity="0.45"
                  />

                  <polygon
                    points="118,70 262,70 298,102 298,162 262,194 118,194 82,162 82,102"
                    fill="#12161E"
                    stroke="url(#solo-brass-rail)"
                    strokeWidth="2.4"
                  />

                  <polygon
                    points="122,79 258,79 288,106 288,158 258,185 122,185 92,158 92,106"
                    fill="url(#solo-felt-grad)"
                    stroke="#C49A52"
                    strokeOpacity="0.45"
                    strokeWidth="1.1"
                  />

                  <polygon
                    points="190,92 242,132 190,172 138,132"
                    fill="none"
                    stroke="#E6C987"
                    strokeOpacity="0.22"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />

                  <rect
                    x="160"
                    y="108"
                    width="24"
                    height="34"
                    rx="3"
                    fill="#0B1622"
                    stroke="#C49A52"
                    strokeWidth="1.2"
                  />
                  <rect
                    x="196"
                    y="108"
                    width="24"
                    height="34"
                    rx="3"
                    fill="#F3EBDD"
                    stroke="#B38B4E"
                    strokeWidth="1.2"
                  />
                  <text
                    x="208"
                    y="129"
                    textAnchor="middle"
                    fill="#17212B"
                    fontSize="12"
                    fontWeight="800"
                  >
                    {PRESET_GLYPH[activePreset]}
                  </text>

                  <text
                    x="190"
                    y="160"
                    textAnchor="middle"
                    fill="#E6C987"
                    fillOpacity="0.9"
                    fontSize="8.5"
                    fontWeight="800"
                    letterSpacing="2"
                  >
                    {modeTitle}
                  </text>

                  <AnimatePresence>
                    {seats.map((seat, idx) => {
                      const isLocal = idx === 0;
                      const labelY = seat.labelPos === "top" ? -19 : 24;
                      const botLabel = BOT_NAMES[(idx - 1) % BOT_NAMES.length] ?? "AI";

                      return (
                        <motion.g
                          key={`solo-seat-${idx}`}
                          initial={
                            reducedMotion
                              ? { x: seat.x, y: seat.y, opacity: 1, scale: 1 }
                              : { x: seat.x, y: seat.y, opacity: 0, scale: 0.65 }
                          }
                          animate={{ x: seat.x, y: seat.y, opacity: 1, scale: 1 }}
                          exit={
                            reducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 0.55 }
                          }
                          transition={{
                            type: "spring",
                            stiffness: 340,
                            damping: 26
                          }}
                        >
                          {isLocal ? (
                            <>
                              {/* Circular Character Skin Portrait Medallion */}
                              <circle
                                cx="0"
                                cy="0"
                                r="18"
                                fill={skin.swatchPrimary}
                              />
                              <g clipPath="url(#solo-host-seat-clip)">
                                <svg x="-17" y="-17" width="34" height="34">
                                  <CharacterFacePortrait
                                    skinId={localSkinId}
                                    variant="avatar"
                                    idPrefix="solo-seat-you"
                                  />
                                </svg>
                              </g>
                              <circle
                                cx="0"
                                cy="0"
                                r="17.8"
                                fill="none"
                                stroke={skin.swatchAccent}
                                strokeWidth="2.1"
                              />
                              <text
                                x="0"
                                y="29"
                                textAnchor="middle"
                                fill="#F5E4BE"
                                fontSize="8.5"
                                fontWeight="800"
                                letterSpacing="1"
                              >
                                YOU
                              </text>
                            </>
                          ) : (
                            <>
                              <circle
                                cx="0"
                                cy="0"
                                r="14"
                                fill="#0C1B2A"
                                stroke="#38BDF8"
                                strokeWidth="1.5"
                              />
                              <rect
                                x="-6"
                                y="-3.5"
                                width="12"
                                height="5.5"
                                rx="2"
                                fill="#38BDF8"
                              />
                              <circle cx="-2.5" cy="-0.8" r="1" fill="#06080D" />
                              <circle cx="2.5" cy="-0.8" r="1" fill="#06080D" />
                              <text
                                x="0"
                                y={labelY}
                                textAnchor="middle"
                                fill="#7DD3FC"
                                fontSize="7.5"
                                fontWeight="800"
                                letterSpacing="1"
                              >
                                {botLabel}
                              </text>
                            </>
                          )}
                        </motion.g>
                      );
                    })}
                  </AnimatePresence>
                </svg>
              </div>

              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-400">
                Fair Shuffle · Guaranteed Plain Opener
              </p>
            </div>
          </div>

          {/* Right: Character Portrait Picker, Mode Tiles, Tactile Dock & Deal CTA */}
          <div className="flex flex-col justify-between gap-3.5 md:col-span-7">
            {/* Character Portrait Picker */}
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                Your Character
              </span>
              <CharacterSelector
                selectedSkinId={localSkinId}
                onSelectSkin={onSelectSkin}
                compact
              />
            </div>

            {/* Mode Presets + Expandable Custom Rules */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  Mode
                </span>
                <button
                  type="button"
                  aria-expanded={showCustomRules}
                  onClick={() => setShowCustomRules((v) => !v)}
                  className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-sky-300 transition hover:text-sky-200"
                >
                  <KadiSlidersIcon className="h-3 w-3" />
                  {showCustomRules ? "Hide Custom" : "House Rules"}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {PRESET_ORDER.map((presetId) => {
                  const preset = GAME_MODE_PRESETS[presetId];
                  const isActive = activePreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSelectPreset(presetId)}
                      className={[
                        "group flex items-start gap-2.5 rounded-lg border p-2 text-left transition",
                        isActive
                          ? "border-[#E6C987]/80 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white"
                          : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border",
                          isActive
                            ? "border-[#E6C987]/60 bg-[#C49A52]/25 text-[#E6C987]"
                            : "border-white/10 bg-black/40 text-neutral-400 group-hover:text-neutral-200"
                        ].join(" ")}
                      >
                        <PresetIcon preset={presetId} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <p className="truncate font-bold">{preset.name}</p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-neutral-400">
                          {preset.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {showCustomRules && (
                <div className="mt-1 grid gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-300">Hand Size</span>
                    <div className="flex gap-1">
                      {HAND_SIZES.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          aria-pressed={rules.initialHandSize === sz}
                          onClick={() => onPatchRules({ initialHandSize: sz })}
                          className={[
                            "min-w-[26px] rounded px-2 py-0.5 font-mono text-[10px] font-bold",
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

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-300">A♠ Special</span>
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
                      {rules.aceOfSpadesSpecial ? "2× LOCK" : "NORMAL"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-300">Bombs</span>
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
                      {rules.bombStacking === "CROSS_STACK"
                        ? "BOMB NI BOMB"
                        : "SAME RANK"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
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

            {/* Compact Icon Controls Dock (Seats · First Turn · Intro · Audio) */}
            <div className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1" role="group" aria-label="Seats">
                  <Users className="mr-1 h-3.5 w-3.5 shrink-0 text-[#E6C987]" />
                  {PLAYER_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={playerCount === n}
                      onClick={() => onChangePlayerCount(n)}
                      className={[
                        "min-h-[30px] min-w-[30px] rounded px-2 py-1 font-mono text-[10.5px] font-black transition",
                        playerCount === n
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      {n}P
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="First Turn">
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
                      aria-pressed={startingPolicy === opt.id}
                      onClick={() => onChangeStartingPolicy(opt.id)}
                      className={[
                        "inline-flex min-h-[30px] items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                        startingPolicy === opt.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      <FirstTurnIcon policy={opt.id} className="h-3 w-3" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="flex items-center gap-1" role="group" aria-label="Match Intro Speed">
                  <span className="mr-1 font-mono text-[9.5px] font-bold uppercase text-neutral-400">
                    Intro
                  </span>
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
                      aria-pressed={introSpeed === opt.id}
                      onClick={() => onChangeIntroSpeed(opt.id)}
                      className={[
                        "min-h-[28px] rounded px-2 py-0.5 font-mono text-[10px] font-bold transition",
                        introSpeed === opt.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={muted ? "Unmute sound" : "Mute sound"}
                    onClick={onToggleMute}
                    className="inline-flex items-center gap-1 text-neutral-300 transition hover:text-white"
                  >
                    {muted ? (
                      <KadiSoundOffIcon className="h-3.5 w-3.5 text-neutral-500" />
                    ) : (
                      <KadiSoundOnIcon className="h-3.5 w-3.5 text-[#E6C987]" />
                    )}
                    <span className="font-mono text-[10px] tabular-nums">
                      {muted ? "OFF" : `${Math.round(volume * 100)}%`}
                    </span>
                  </button>
                  <input
                    type="range"
                    aria-label="Sound volume"
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={muted}
                    value={volume}
                    onChange={(e) => onChangeVolume(Number(e.target.value))}
                    className="h-1 w-20 accent-[#C49A52] disabled:opacity-40 sm:w-24"
                  />
                </div>
              </div>
            </div>

            {/* Primary Deal Match CTA */}
            <button
              type="button"
              onClick={onDealMatch}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#C49A52] via-[#D8B46E] to-[#E6C987] py-3 text-sm font-black uppercase tracking-[0.12em] text-neutral-950 shadow-[0_12px_30px_rgba(196,154,82,0.22)] transition hover:brightness-110 active:scale-[0.99]"
            >
              <KadiPlayIcon className="h-4 w-4" />
              Deal Match
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}