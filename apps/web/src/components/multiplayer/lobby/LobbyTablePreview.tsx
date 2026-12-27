"use client";

import { GAME_MODE_PRESETS } from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Clock, Globe, Lock } from "lucide-react";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import type { ArenaPlayerCount } from "@/components/table/PreMatchSetupModal";
import { STARTING_POLICIES } from "./constants";
import type { CreateTableConfig } from "./types";

export interface LobbyTablePreviewProps {
  readonly nickname: string;
  readonly selectedSkinId: CharacterSkinId;
  readonly config: CreateTableConfig;
  readonly reducedMotion: boolean;
}

interface SeatPoint {
  readonly x: number;
  readonly y: number;
  readonly labelPos: "top" | "bottom";
}

/**
 * Symmetrical seat positions around the 380×264 SVG octagon
 * (outer rail occupies x: 82..298, y: 70..194).
 * Top seats place labels above the badge so text never intersects the brass rail.
 */
const SEAT_LAYOUTS: Readonly<Record<ArenaPlayerCount, readonly SeatPoint[]>> = {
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

const PRESET_GLYPH: Readonly<Record<CreateTableConfig["preset"], string>> = {
  NAIROBI_STREET: "◆",
  CLASSIC_LOUNGE: "♛",
  TOP_CARD_BLITZ: "⚡",
  SUDDEN_SINGLE: "♠"
};

export function LobbyTablePreview({
  nickname,
  selectedSkinId,
  config,
  reducedMotion
}: LobbyTablePreviewProps) {
  const skin = CHARACTER_SKINS[selectedSkinId];
  const seats = SEAT_LAYOUTS[config.maxPlayers];
  const presetMeta = GAME_MODE_PRESETS[config.preset];
  const startPolicyShort =
    STARTING_POLICIES.find((p) => p.id === config.startingPolicy)?.shortLabel ??
    "RND";
  const hostDisplayName =
    nickname.trim().length > 0 ? nickname.trim().slice(0, 10) : "YOU";

  return (
    <div className="relative flex h-full flex-col items-center justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-[#0E151E]/90 to-[#070A10]/95 p-3.5 shadow-inner">
      {/* Compact Telemetry Strip Above Tabletop */}
      <div className="flex w-full items-center justify-between gap-2 font-mono text-[9.5px] font-bold uppercase tracking-wider">
        <span
          className={[
            "inline-flex items-center gap-1 rounded border px-2 py-0.5",
            config.visibility === "PUBLIC"
              ? "border-sky-400/40 bg-sky-500/12 text-sky-300"
              : "border-[#C49A52]/45 bg-[#C49A52]/12 text-[#E6C987]"
          ].join(" ")}
        >
          {config.visibility === "PUBLIC" ? (
            <Globe className="h-3 w-3" />
          ) : (
            <Lock className="h-3 w-3" />
          )}
          {config.visibility}
        </span>

        <div className="flex items-center gap-1.5 text-neutral-400 tabular-nums">
          <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-neutral-200">
            <Clock className="h-2.5 w-2.5 text-[#E6C987]" />
            {config.turnDurationMs / 1000}s
          </span>
          <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-neutral-300">
            {startPolicyShort}
          </span>
          <span
            className={[
              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5",
              config.fillWithBots
                ? "border-sky-400/35 bg-sky-500/15 text-sky-300"
                : "border-white/10 bg-white/[0.04] text-neutral-500"
            ].join(" ")}
          >
            <Bot className="h-2.5 w-2.5" />
            {config.fillWithBots ? `${config.maxPlayers - 1}` : "0"}
          </span>
        </div>
      </div>

      {/* Live SVG Nairobi Octagon Tabletop */}
      <div className="relative my-1 w-full max-w-[360px]">
        <svg
          viewBox="0 0 380 264"
          className="h-auto w-full"
          role="img"
          aria-label={`${config.maxPlayers}-player ${config.visibility.toLowerCase()} ${presetMeta.name} table preview`}
        >
          <defs>
            <radialGradient id="lobby-felt-grad" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#185145" />
              <stop offset="68%" stopColor="#10362E" />
              <stop offset="100%" stopColor="#091D1A" />
            </radialGradient>
            <linearGradient id="lobby-brass-rail" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6C987" />
              <stop offset="50%" stopColor="#B38B4E" />
              <stop offset="100%" stopColor="#E6C987" />
            </linearGradient>
          </defs>

          {/* Ambient Table Shadow */}
          <ellipse
            cx="190"
            cy="136"
            rx="116"
            ry="66"
            fill="#000000"
            fillOpacity="0.45"
          />

          {/* Outer Obsidian Padded Rail (x: 82..298, y: 70..194) */}
          <polygon
            points="118,70 262,70 298,102 298,162 262,194 118,194 82,162 82,102"
            fill="#12161E"
            stroke="url(#lobby-brass-rail)"
            strokeWidth="2.4"
          />

          {/* Emerald Velvet Playing Field */}
          <polygon
            points="122,79 258,79 288,106 288,158 258,185 122,185 92,158 92,106"
            fill="url(#lobby-felt-grad)"
            stroke="#C49A52"
            strokeOpacity="0.45"
            strokeWidth="1.1"
          />

          {/* Subtle Inner Afro-Deco Diamond Ring */}
          <polygon
            points="190,92 242,132 190,172 138,132"
            fill="none"
            stroke="#E6C987"
            strokeOpacity="0.22"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Miniature Draw & Discard Card Slots */}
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
            {PRESET_GLYPH[config.preset]}
          </text>

          {/* Center Preset Watermark */}
          <text
            x="190"
            y="160"
            textAnchor="middle"
            fill="#E6C987"
            fillOpacity="0.88"
            fontSize="8.5"
            fontWeight="800"
            letterSpacing="2"
          >
            {presetMeta.name.toUpperCase()}
          </text>

          {/* Animated Seat Nodes Around Octagon */}
          <AnimatePresence>
            {seats.map((seat, idx) => {
              const isHostSeat = idx === 0;
              const isBotSeat = !isHostSeat && config.fillWithBots;
              const labelY = seat.labelPos === "top" ? -19 : 24;

              return (
                <motion.g
                  key={`seat-${idx}`}
                  initial={
                    reducedMotion
                      ? { x: seat.x, y: seat.y, opacity: 1, scale: 1 }
                      : { x: seat.x, y: seat.y, opacity: 0, scale: 0.6 }
                  }
                  animate={{ x: seat.x, y: seat.y, opacity: 1, scale: 1 }}
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.5 }
                  }
                  transition={{
                    type: "spring",
                    stiffness: 340,
                    damping: 26
                  }}
                >
                  {isHostSeat ? (
                    <>
                      <circle
                        cx="0"
                        cy="0"
                        r="17"
                        fill={skin.swatchPrimary}
                        stroke="#E6C987"
                        strokeWidth="2"
                      />
                      <text
                        x="0"
                        y="4.5"
                        textAnchor="middle"
                        fill={skin.swatchAccent}
                        fontSize="13"
                        fontWeight="900"
                      >
                        {skin.badgeGlyph}
                      </text>
                      <text
                        x="0"
                        y="27"
                        textAnchor="middle"
                        fill="#F5E4BE"
                        fontSize="8.5"
                        fontWeight="800"
                        letterSpacing="1"
                      >
                        {hostDisplayName.toUpperCase()}
                      </text>
                    </>
                  ) : isBotSeat ? (
                    <>
                      <circle
                        cx="0"
                        cy="0"
                        r="14"
                        fill="#0C1B2A"
                        stroke="#38BDF8"
                        strokeWidth="1.6"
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
                        BOT
                      </text>
                    </>
                  ) : (
                    <>
                      <circle
                        cx="0"
                        cy="0"
                        r="14"
                        fill="#0B0E14"
                        fillOpacity="0.88"
                        stroke="#C49A52"
                        strokeOpacity="0.72"
                        strokeWidth="1.4"
                        strokeDasharray="3 3"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill="#E6C987"
                        fontSize="11"
                        fontWeight="700"
                      >
                        +
                      </text>
                      <text
                        x="0"
                        y={labelY}
                        textAnchor="middle"
                        fill="#A3A3A3"
                        fontSize="7.5"
                        fontWeight="700"
                        letterSpacing="1"
                      >
                        OPEN
                      </text>
                    </>
                  )}
                </motion.g>
              );
            })}
          </AnimatePresence>
        </svg>
      </div>

      {/* Bottom Summary Micro-Strip */}
      <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-400">
        {config.maxPlayers} Seats ·{" "}
        {config.fillWithBots
          ? "AI Fills Open Slots"
          : "Friends Only · Wait for Seats"}
      </p>
    </div>
  );
}