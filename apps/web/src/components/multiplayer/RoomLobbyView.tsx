"use client";

import {
  type GameModePresetId,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import {
  type LobbyStateMessage,
  NicknameSchema,
  type SharedCharacterSkinId,
  type UpdateRoomConfigPayload
} from "@kadi/shared";
import { motion } from "framer-motion";
import {
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Flame,
  Globe,
  Link2,
  Lock,
  LogOut,
  Pencil,
  RotateCw,
  Share2,
  Shuffle,
  User,
  Users,
  WifiOff,
  Zap
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CharacterFacePortrait } from "@/components/characters/CharacterFacePortrait";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import {
  KadiCloseIcon,
  KadiPlayIcon,
  KadiRulesIcon
} from "@/components/icons/KadiIcons";
import { ArenaSetupBackdrop } from "@/components/table/arena/components/ArenaSetupBackdrop";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import { audioDirector } from "@/lib/audio-director";
import { saveStoredNickname } from "@/lib/colyseus-client";

const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

const SEAT_OPTIONS = [2, 3, 4, 5, 6] as const;
const TURN_TIMERS = [15_000, 25_000, 45_000] as const;

const STARTING_POLICIES: readonly {
  readonly id: StartingPlayerPolicy;
  readonly label: string;
}[] = [
  { id: "RANDOM", label: "Random" },
  { id: "ROTATE", label: "Rotate" },
  { id: "FIXED", label: "Host" }
];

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

export interface RoomLobbyViewProps {
  readonly lobbyState: LobbyStateMessage;
  readonly localPlayerId: string;
  readonly reducedMotion?: boolean;
  readonly errorToast: string | null;
  readonly onUpdateProfile: (patch: {
    nickname?: string;
    skinId?: SharedCharacterSkinId;
  }) => void;
  readonly onToggleReady: (ready: boolean) => void;
  readonly onUpdateConfig: (patch: UpdateRoomConfigPayload) => void;
  readonly onStartMatch: () => void;
  readonly onLeaveRoom: () => void;
}

export function RoomLobbyView({
  lobbyState,
  localPlayerId,
  reducedMotion = false,
  errorToast,
  onUpdateProfile,
  onToggleReady,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom
}: RoomLobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [editingName, setEditingName] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);

  const copyCodeTimerRef = useRef<number | null>(null);
  const copyLinkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyCodeTimerRef.current !== null) {
        window.clearTimeout(copyCodeTimerRef.current);
      }
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
      }
    };
  }, []);

  const localSeat = lobbyState.seats.find((s) => s.playerId === localPlayerId);
  const isHost = lobbyState.hostPlayerId === localPlayerId;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${lobbyState.inviteCode}`
      : `/room/${lobbyState.inviteCode}`;

  const playTapSound = () => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
  };

  const handleCopyCode = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(lobbyState.inviteCode);
      playTapSound();
      setCopiedCode(true);
      if (copyCodeTimerRef.current !== null) {
        window.clearTimeout(copyCodeTimerRef.current);
      }
      copyCodeTimerRef.current = window.setTimeout(() => {
        copyCodeTimerRef.current = null;
        setCopiedCode(false);
      }, 2000);
    } catch {
      setLocalError("Clipboard permission denied — copy the code manually.");
    }
  };

  const handleCopyInvite = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      playTapSound();
      setCopiedLink(true);
      if (copyLinkTimerRef.current !== null) {
        window.clearTimeout(copyLinkTimerRef.current);
      }
      copyLinkTimerRef.current = window.setTimeout(() => {
        copyLinkTimerRef.current = null;
        setCopiedLink(false);
      }, 2000);
    } catch {
      setLocalError("Clipboard permission denied — share via WhatsApp instead.");
    }
  };

  const handleStartEditName = () => {
    setDraftName(localSeat?.nickname ?? "");
    setLocalError(null);
    setEditingName(true);
  };

  const handleSaveName = () => {
    const parsed = NicknameSchema.safeParse(draftName);
    if (!parsed.success) {
      setLocalError(
        parsed.error.issues[0]?.message ?? "Nickname must be 2–20 characters."
      );
      return;
    }
    playTapSound();
    setLocalError(null);
    setEditingName(false);
    saveStoredNickname(parsed.data);
    onUpdateProfile({ nickname: parsed.data });
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Join my Nairobi Kadi table! Code: ${lobbyState.inviteCode}\n${inviteUrl}`
  )}`;

  const humanSeats = lobbyState.seats.filter((s) => !s.isBot);
  const botSeats = lobbyState.seats.filter((s) => s.isBot);
  const connectedHumans = humanSeats.filter(
    (s) => s.connectionStatus === "CONNECTED"
  ).length;
  const readyHumans = humanSeats.filter(
    (s) => s.connectionStatus === "CONNECTED" && (s.isHost || s.isReady)
  ).length;
  const canStart = isHost && (lobbyState.fillWithBots || connectedHumans >= 2);
  const modeLabel =
    lobbyState.preset === "CUSTOM"
      ? "Custom Rules"
      : GAME_MODE_PRESETS[lobbyState.preset].name;
  const displayedError = localError ?? errorToast;
  const openSlotCount = Math.max(0, lobbyState.maxPlayers - lobbyState.seats.length);

  return (
    <main className="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-[#06080D] pt-[max(0.85rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-[#E8E0D1] select-none sm:px-6 md:py-6">
      <ArenaSetupBackdrop />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
        {/* Minimalist Top Bar: Code + Share + Utility Controls */}
        <header className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-serif text-sm font-black tracking-[0.16em] text-[#E6C987] sm:text-base">
                  KADI
                </span>
                <span
                  className={[
                    "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider",
                    lobbyState.visibility === "PUBLIC"
                      ? "border-sky-400/40 bg-sky-500/12 text-sky-300"
                      : "border-[#C49A52]/45 bg-[#C49A52]/12 text-[#E6C987]"
                  ].join(" ")}
                >
                  {lobbyState.visibility === "PUBLIC" ? (
                    <Globe className="h-2.5 w-2.5" />
                  ) : (
                    <Lock className="h-2.5 w-2.5" />
                  )}
                  {lobbyState.visibility}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500">
                Table Waiting Lounge
              </p>
            </div>

            {/* Interactive 1-Tap Copy Invite Code Plate */}
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              title="Copy 6-character invite code"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E6C987]/50 bg-[#0B0E14]/92 px-3 py-1.5 font-mono transition hover:border-[#E6C987] hover:bg-[#C49A52]/15"
            >
              <span className="text-sm font-black tracking-[0.22em] text-[#E6C987] sm:text-base">
                {lobbyState.inviteCode}
              </span>
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-neutral-400" />
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#C49A52]/45 bg-[#C49A52]/15 px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#E6C987] transition hover:bg-[#C49A52]/25"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>{copiedLink ? "Copied" : "Link"}</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald-400/45 bg-emerald-500/15 px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              title="Inspect Active Rules"
              aria-label="Inspect Active Rules"
              onClick={() => {
                playTapSound();
                setShowRulesModal(true);
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/12 bg-[#0B0E14]/90 text-[#E6C987] transition hover:border-[#E6C987]/65"
            >
              <KadiRulesIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              title="Leave Table"
              aria-label="Leave Table"
              onClick={onLeaveRoom}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-950/45 px-2.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-rose-200 transition hover:border-rose-400 hover:bg-rose-950/75"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          </div>
        </header>

        {displayedError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/55 bg-rose-950/75 px-3.5 py-2 text-xs font-semibold text-rose-200"
          >
            {displayedError}
          </div>
        )}

        {/* Vertically Centered Console Card */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="my-auto grid w-full gap-4 rounded-xl border border-white/12 border-t-2 border-t-[#C49A52] bg-[#0B0E14]/95 p-3.5 text-xs shadow-2xl sm:p-4 md:grid-cols-12 md:p-5"
        >
          {/* Left: Seated Roster with Live Character Face Portraits */}
          <div className="flex flex-col gap-3 md:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-[0.2em] text-[#E6C987]">
                <Users className="h-3.5 w-3.5" />
                Seats ({lobbyState.seats.length}/{lobbyState.maxPlayers})
              </span>
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-neutral-400 tabular-nums">
                {readyHumans}/{connectedHumans} Ready
                {botSeats.length > 0 ? ` · ${botSeats.length} AI` : ""}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {lobbyState.seats.map((seat) => {
                const resolvedSkinId: CharacterSkinId =
                  seat.skinId in CHARACTER_SKINS ? seat.skinId : "nairobi_gold";
                const skin = CHARACTER_SKINS[resolvedSkinId];
                const isSelf = seat.playerId === localPlayerId;
                const isDisconnected = seat.connectionStatus === "DISCONNECTED";

                return (
                  <div
                    key={seat.playerId}
                    className={[
                      "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition",
                      isSelf
                        ? "border-[#E6C987]/75 border-l-2 border-l-[#E6C987] bg-[#C49A52]/16"
                        : seat.isBot
                          ? "border-sky-400/25 bg-[#0D1623]/80"
                          : "border-white/10 bg-white/[0.03]",
                      isDisconnected ? "opacity-65" : ""
                    ].join(" ")}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className="h-10 w-10 shrink-0 overflow-hidden rounded-md border shadow-inner"
                        style={{ borderColor: skin.swatchAccent }}
                      >
                        <CharacterFacePortrait
                          skinId={resolvedSkinId}
                          variant="bust"
                          idPrefix={`room-seat-${seat.playerId}`}
                        />
                      </span>

                      <div className="min-w-0 flex-1 leading-tight">
                        {isSelf && editingName ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              maxLength={20}
                              autoFocus
                              value={draftName}
                              onChange={(e) => setDraftName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleSaveName();
                                if (e.key === "Escape") {
                                  setEditingName(false);
                                  setLocalError(null);
                                }
                              }}
                              className="w-28 rounded border border-[#E6C987]/65 bg-black/60 px-2 py-0.5 text-xs font-bold text-white outline-none sm:w-32"
                            />
                            <button
                              type="button"
                              aria-label="Save nickname"
                              onClick={handleSaveName}
                              className="flex h-6 w-6 items-center justify-center rounded bg-emerald-500/25 text-emerald-300 hover:bg-emerald-500/40"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel nickname edit"
                              onClick={() => {
                                setEditingName(false);
                                setLocalError(null);
                              }}
                              className="flex h-6 w-6 items-center justify-center rounded bg-white/10 text-neutral-300 hover:bg-white/20"
                            >
                              <KadiCloseIcon className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-white">
                              {seat.nickname}
                              {isSelf ? " (You)" : ""}
                            </span>
                            {isSelf && (
                              <button
                                type="button"
                                title="Edit your nickname"
                                aria-label="Edit your nickname"
                                onClick={handleStartEditName}
                                className="rounded p-0.5 text-neutral-400 transition hover:bg-white/10 hover:text-[#E6C987]"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                            {seat.isHost && (
                              <Crown className="h-3.5 w-3.5 shrink-0 text-[#E6C987]" />
                            )}
                            {seat.isBot && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[8.5px] font-black text-sky-300">
                                <Bot className="h-2.5 w-2.5" />
                                AI
                              </span>
                            )}
                          </div>
                        )}
                        <span className="mt-0.5 block truncate text-[10px] text-neutral-400 tabular-nums">
                          {skin.name} · {seat.wins}{" "}
                          {seat.wins === 1 ? "win" : "wins"}
                        </span>
                      </div>
                    </div>

                    {isDisconnected ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2 py-1 font-mono text-[9.5px] font-black uppercase text-amber-300">
                        <WifiOff
                          className={`h-3 w-3 ${reducedMotion ? "" : "animate-pulse"}`}
                        />
                        Sync
                      </span>
                    ) : (
                      <span
                        className={[
                          "inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 font-mono text-[9.5px] font-black uppercase",
                          seat.isBot
                            ? "bg-sky-500/15 text-sky-300"
                            : seat.isHost || seat.isReady
                              ? "bg-emerald-500/18 text-emerald-300"
                              : "bg-white/5 text-neutral-400"
                        ].join(" ")}
                      >
                        {(seat.isHost || seat.isReady || seat.isBot) && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {seat.isBot
                          ? "Ready"
                          : seat.isHost
                            ? "Host"
                            : seat.isReady
                              ? "Ready"
                              : "Wait"}
                      </span>
                    )}
                  </div>
                );
              })}

              {Array.from({ length: openSlotCount }, (_, idx) => (
                <div
                  key={`open-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-dashed border-white/12 bg-white/[0.015] px-3 py-2.5 font-mono text-[10px] text-neutral-500"
                >
                  <span>SEAT #{lobbyState.seats.length + idx + 1}</span>
                  <span>OPEN FOR FRIEND</span>
                </div>
              ))}
            </div>

            <p className="mt-auto font-mono text-[9.5px] uppercase tracking-[0.14em] text-neutral-500">
              Friends joining auto-replace AI · 60s reconnect hold
            </p>
          </div>

          {/* Right: 5-Skin Portrait Selector, Host Table Controls & Action CTA */}
          <div className="flex flex-col justify-between gap-3.5 md:col-span-7">
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                Your Character
              </span>
              <CharacterSelector
                selectedSkinId={localSeat?.skinId ?? "nairobi_gold"}
                onSelectSkin={(skinId) => {
                  playTapSound();
                  onUpdateProfile({ skinId });
                }}
                compact
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  Mode {isHost ? "" : "· Host Managed"}
                </span>
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#E6C987]">
                  {modeLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {PRESET_ORDER.map((presetId) => {
                  const p = GAME_MODE_PRESETS[presetId];
                  const active = lobbyState.preset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      disabled={!isHost}
                      aria-pressed={active}
                      onClick={() => {
                        playTapSound();
                        onUpdateConfig({ preset: presetId });
                      }}
                      className={[
                        "group flex items-start gap-2 rounded-lg border p-2 text-left transition disabled:cursor-default disabled:opacity-75",
                        active
                          ? "border-[#E6C987]/80 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white"
                          : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border",
                          active
                            ? "border-[#E6C987]/60 bg-[#C49A52]/25 text-[#E6C987]"
                            : "border-white/10 bg-black/40 text-neutral-400"
                        ].join(" ")}
                      >
                        <PresetIcon preset={presetId} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 leading-snug">
                        <p className="truncate font-bold">{p.name}</p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-neutral-400">
                          {p.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Icon Controls Dock (Seats · Clock · First Turn · Bots) */}
            <div className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1" role="group" aria-label="Max Seats">
                  <Users className="mr-1 h-3.5 w-3.5 shrink-0 text-[#E6C987]" />
                  {SEAT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!isHost || n < humanSeats.length}
                      aria-pressed={lobbyState.maxPlayers === n}
                      onClick={() => {
                        playTapSound();
                        onUpdateConfig({ maxPlayers: n });
                      }}
                      className={[
                        "min-h-[30px] min-w-[30px] rounded px-2 py-1 font-mono text-[10.5px] font-black transition disabled:opacity-45",
                        lobbyState.maxPlayers === n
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
                  {TURN_TIMERS.map((ms) => (
                    <button
                      key={ms}
                      type="button"
                      disabled={!isHost}
                      aria-pressed={lobbyState.turnDurationMs === ms}
                      onClick={() => {
                        playTapSound();
                        onUpdateConfig({ turnDurationMs: ms });
                      }}
                      className={[
                        "min-h-[30px] rounded px-2.5 py-1 font-mono text-[10.5px] font-black transition tabular-nums disabled:opacity-55",
                        lobbyState.turnDurationMs === ms
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      {ms / 1000}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="flex items-center gap-1" role="group" aria-label="First Turn">
                  {STARTING_POLICIES.map((pol) => (
                    <button
                      key={pol.id}
                      type="button"
                      disabled={!isHost}
                      aria-pressed={lobbyState.startingPolicy === pol.id}
                      onClick={() => {
                        playTapSound();
                        onUpdateConfig({ startingPolicy: pol.id });
                      }}
                      className={[
                        "inline-flex min-h-[30px] items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold transition disabled:opacity-55",
                        lobbyState.startingPolicy === pol.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-white/5 text-neutral-300 hover:bg-white/10"
                      ].join(" ")}
                    >
                      <FirstTurnIcon policy={pol.id} className="h-3 w-3" />
                      <span>{pol.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!isHost}
                  aria-pressed={lobbyState.fillWithBots}
                  onClick={() => {
                    playTapSound();
                    onUpdateConfig({ fillWithBots: !lobbyState.fillWithBots });
                  }}
                  className={[
                    "inline-flex min-h-[30px] items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[10px] font-bold transition disabled:opacity-55",
                    lobbyState.fillWithBots
                      ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                      : "border-white/12 bg-white/5 text-neutral-400 hover:text-white"
                  ].join(" ")}
                >
                  <Bot className="h-3 w-3" />
                  <span>{lobbyState.fillWithBots ? "Bots ON" : "Bots OFF"}</span>
                </button>
              </div>
            </div>

            {/* Primary Deal / Ready CTA */}
            {isHost ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  playTapSound();
                  onStartMatch();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#C49A52] via-[#D8B46E] to-[#E6C987] py-3 text-sm font-black uppercase tracking-[0.12em] text-neutral-950 shadow-[0_12px_30px_rgba(196,154,82,0.22)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
              >
                <KadiPlayIcon className="h-4 w-4" />
                {canStart
                  ? "Deal Online Match"
                  : "Waiting for 2+ Players (or Enable Bots)"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onToggleReady(!(localSeat?.isReady ?? false));
                }}
                className={[
                  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-black uppercase tracking-[0.12em] shadow-xl transition active:scale-[0.99]",
                  localSeat?.isReady
                    ? "border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "bg-gradient-to-r from-[#C49A52] via-[#D8B46E] to-[#E6C987] text-neutral-950 hover:brightness-110"
                ].join(" ")}
              >
                <CheckCircle2 className="h-4 w-4" />
                {localSeat?.isReady ? "Ready — Waiting for Host" : "Mark Ready"}
              </button>
            )}
          </div>
        </motion.div>
      </div>

      <DynamicRulesModal
        open={showRulesModal}
        modeLabel={modeLabel}
        rules={lobbyState.rules}
        reducedMotion={reducedMotion}
        onClose={() => setShowRulesModal(false)}
      />
    </main>
  );
}