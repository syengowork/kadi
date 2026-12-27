"use client";

import {
  type GameModePresetId,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import type { RoomVisibility } from "@kadi/shared";
import {
  Bot,
  Clock,
  Crown,
  Flame,
  Globe,
  Info,
  Lock,
  Plus,
  RotateCw,
  Shuffle,
  User,
  Users,
  Zap
} from "lucide-react";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import type { ArenaPlayerCount } from "@/components/table/PreMatchSetupModal";
import {
  PRESET_ORDER,
  SEAT_OPTIONS,
  STARTING_POLICIES,
  TURN_CLOCK_OPTIONS
} from "./constants";
import { InlineFieldError } from "./LobbyFeedback";
import { LobbyTablePreview } from "./LobbyTablePreview";
import type { CreateTableConfig } from "./types";

export interface CreateTablePanelProps {
  readonly nickname: string;
  readonly selectedSkinId: CharacterSkinId;
  readonly config: CreateTableConfig;
  readonly formError: string | null;
  readonly isNavigating: boolean;
  readonly reducedMotion: boolean;
  readonly onVisibilityChange: (visibility: RoomVisibility) => void;
  readonly onPresetChange: (preset: GameModePresetId) => void;
  readonly onMaxPlayersChange: (count: ArenaPlayerCount) => void;
  readonly onTurnDurationChange: (ms: number) => void;
  readonly onStartingPolicyChange: (policy: StartingPlayerPolicy) => void;
  readonly onToggleBots: () => void;
  readonly onInspectRules: () => void;
  readonly onCreateRoom: () => void;
}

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

export function CreateTablePanel({
  nickname,
  selectedSkinId,
  config,
  formError,
  isNavigating,
  reducedMotion,
  onVisibilityChange,
  onPresetChange,
  onMaxPlayersChange,
  onTurnDurationChange,
  onStartingPolicyChange,
  onToggleBots,
  onInspectRules,
  onCreateRoom
}: CreateTablePanelProps) {
  return (
    <div
      id="lobby-panel-host"
      role="tabpanel"
      aria-labelledby="lobby-tab-host"
      className="grid gap-4 rounded-xl border border-white/12 border-t-[#C49A52]/65 bg-[#0B0E14]/92 p-3.5 text-xs shadow-2xl backdrop-blur-lg sm:p-4 md:grid-cols-12 md:p-5"
    >
      {/* Left: Live SVG Octagon Tabletop Preview */}
      <div className="md:col-span-5">
        <LobbyTablePreview
          nickname={nickname}
          selectedSkinId={selectedSkinId}
          config={config}
          reducedMotion={reducedMotion}
        />
      </div>

      {/* Right: Compact Icon-Led Host Controls */}
      <div className="flex flex-col justify-between gap-3.5 md:col-span-7">
        {/* Ruleset Grid (Names & Taglines Sourced from GAME_MODE_PRESETS) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-neutral-400">
              Mode
            </span>
            <button
              type="button"
              onClick={onInspectRules}
              className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#E6C987] transition hover:text-white"
            >
              <Info className="h-3 w-3" />
              Rules
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {PRESET_ORDER.map((id) => {
              const p = GAME_MODE_PRESETS[id];
              const active = config.preset === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onPresetChange(id)}
                  className={[
                    "group flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition",
                    active
                      ? "border-[#E6C987]/80 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white shadow-[0_0_18px_rgba(196,154,82,0.14)]"
                      : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                  ].join(" ")}
                >
                  <span
                    className={[
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border",
                      active
                        ? "border-[#E6C987]/60 bg-[#C49A52]/25 text-[#E6C987]"
                        : "border-white/10 bg-black/40 text-neutral-400 group-hover:text-neutral-200"
                    ].join(" ")}
                  >
                    <PresetIcon preset={id} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 leading-snug">
                    <p className="truncate font-bold">{p.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] text-neutral-400">
                      {p.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tactile Icon Controls Dock (Seats · Clock · First Turn · Bots · Privacy) */}
        <div className="flex flex-col gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] p-2.5 sm:p-3">
          {/* Row 1: Seats & Turn Clock */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Seats">
              <Users className="mr-1 h-3.5 w-3.5 shrink-0 text-[#E6C987]" />
              {SEAT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={config.maxPlayers === n}
                  onClick={() => onMaxPlayersChange(n)}
                  className={[
                    "min-h-[30px] min-w-[30px] rounded px-2 py-1 font-mono text-[10.5px] font-black transition",
                    config.maxPlayers === n
                      ? "bg-[#C49A52] text-neutral-950"
                      : "bg-white/5 text-neutral-300 hover:bg-white/10"
                  ].join(" ")}
                >
                  {n}P
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1" role="group" aria-label="Turn Clock">
              <Clock className="mr-1 h-3.5 w-3.5 shrink-0 text-[#E6C987]" />
              {TURN_CLOCK_OPTIONS.map((ms) => (
                <button
                  key={ms}
                  type="button"
                  aria-pressed={config.turnDurationMs === ms}
                  onClick={() => onTurnDurationChange(ms)}
                  className={[
                    "min-h-[30px] rounded px-2.5 py-1 font-mono text-[10.5px] font-black transition tabular-nums",
                    config.turnDurationMs === ms
                      ? "bg-[#C49A52] text-neutral-950"
                      : "bg-white/5 text-neutral-300 hover:bg-white/10"
                  ].join(" ")}
                >
                  {ms / 1000}s
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: First Turn, Bots Toggle & Privacy Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
            <div className="flex items-center gap-1" role="group" aria-label="First Turn">
              {STARTING_POLICIES.map((pol) => (
                <button
                  key={pol.id}
                  type="button"
                  title={`First Turn: ${pol.label}`}
                  aria-pressed={config.startingPolicy === pol.id}
                  onClick={() => onStartingPolicyChange(pol.id)}
                  className={[
                    "inline-flex min-h-[30px] items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold transition",
                    config.startingPolicy === pol.id
                      ? "bg-[#C49A52] text-neutral-950"
                      : "bg-white/5 text-neutral-300 hover:bg-white/10"
                  ].join(" ")}
                >
                  <FirstTurnIcon policy={pol.id} className="h-3 w-3" />
                  <span>{pol.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={config.fillWithBots}
                onClick={onToggleBots}
                className={[
                  "inline-flex min-h-[30px] items-center gap-1 rounded border px-2.5 py-1 font-mono text-[10px] font-bold transition",
                  config.fillWithBots
                    ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                    : "border-white/12 bg-white/5 text-neutral-400 hover:text-white"
                ].join(" ")}
              >
                <Bot className="h-3 w-3" />
                <span>Bots</span>
              </button>

              <div className="flex rounded border border-white/12 bg-black/40 p-0.5">
                <button
                  type="button"
                  aria-pressed={config.visibility === "PRIVATE"}
                  onClick={() => onVisibilityChange("PRIVATE")}
                  className={[
                    "inline-flex min-h-[26px] items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold transition",
                    config.visibility === "PRIVATE"
                      ? "bg-[#C49A52] text-neutral-950"
                      : "text-neutral-400 hover:text-white"
                  ].join(" ")}
                >
                  <Lock className="h-2.5 w-2.5" />
                  Private
                </button>
                <button
                  type="button"
                  aria-pressed={config.visibility === "PUBLIC"}
                  onClick={() => onVisibilityChange("PUBLIC")}
                  className={[
                    "inline-flex min-h-[26px] items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold transition",
                    config.visibility === "PUBLIC"
                      ? "bg-sky-400 text-neutral-950"
                      : "text-neutral-400 hover:text-white"
                  ].join(" ")}
                >
                  <Globe className="h-2.5 w-2.5" />
                  Public
                </button>
              </div>
            </div>
          </div>
        </div>

        <InlineFieldError message={formError} />

        {/* Primary Action CTA */}
        <button
          type="button"
          disabled={isNavigating}
          onClick={onCreateRoom}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#C49A52] via-[#D8B46E] to-[#E6C987] py-3 text-sm font-black uppercase tracking-[0.12em] text-neutral-950 shadow-[0_12px_30px_rgba(196,154,82,0.22)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isNavigating
            ? "Opening Table..."
            : config.visibility === "PUBLIC"
              ? "Create Public Table"
              : "Create Private Table"}
        </button>
      </div>
    </div>
  );
}