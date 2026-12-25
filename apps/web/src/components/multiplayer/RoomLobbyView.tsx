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
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  LogOut,
  Pencil,
  Play,
  Share2,
  Sparkles,
  Users,
  WifiOff,
  X
} from "lucide-react";
import { useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import { CHARACTER_SKINS } from "@/components/characters/character-skins";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import { audioDirector } from "@/lib/audio-director";
import { saveStoredNickname } from "@/lib/colyseus-client";

const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

const TURN_TIMERS = [15_000, 25_000, 45_000] as const;

const STARTING_POLICIES: readonly {
  readonly id: StartingPlayerPolicy;
  readonly label: string;
}[] = [
  { id: "RANDOM", label: "Random" },
  { id: "ROTATE", label: "Rotate" },
  { id: "FIXED", label: "Host" }
];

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

  const localSeat = lobbyState.seats.find((s) => s.playerId === localPlayerId);
  const isHost = lobbyState.hostPlayerId === localPlayerId;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${lobbyState.inviteCode}`
      : `/room/${lobbyState.inviteCode}`;

  const handleCopyCode = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(lobbyState.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleCopyInvite = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard rejection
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

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#06080D] p-3.5 text-[#E8E0D1] md:p-5">
      <div className="flex w-full max-w-4xl flex-col gap-5 rounded-3xl border border-[#C49A52]/50 bg-gradient-to-b from-[#151A22] to-[#0B0E14] p-5 shadow-2xl md:p-7">
        {/* Header + Invite Code & Share Actions */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C987]/40 bg-[#C49A52]/15 px-3 py-0.5 text-[10px] font-extrabold tracking-[0.22em] text-[#E6C987]">
              <Sparkles className="h-3 w-3" />
              {lobbyState.visibility} KADI TABLE · LIVE LOBBY
            </div>
            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-white">
              Invite Code:{" "}
              <span className="font-mono tracking-[0.18em] text-[#E6C987]">
                {lobbyState.inviteCode}
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-neutral-400">
              Share the code or link below. Friends joining automatically replace bot seats.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs font-bold text-white transition hover:border-[#E6C987]"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#E6C987]" />
              )}
              {copiedCode ? "Code Copied!" : "Copy Code"}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C987]/50 bg-[#C49A52]/20 px-3.5 py-2 text-xs font-bold text-[#E6C987] transition hover:bg-[#C49A52]/30"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? "Link Copied!" : "Copy Link"}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/30"
            >
              <Share2 className="h-3.5 w-3.5" />
              WhatsApp
            </a>

            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs font-semibold text-neutral-200 transition hover:border-[#E6C987]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#E6C987]" />
              Rules
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:border-rose-400 hover:bg-rose-950/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>
        </div>

        {displayedError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/60 bg-rose-950/75 px-4 py-2 text-xs font-semibold text-rose-200"
          >
            {displayedError}
          </div>
        )}

        {/* Two-Column Lobby Grid */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Left: Seated Roster (Humans + Live Bot Characters) */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E6C987]">
                <Users className="h-3.5 w-3.5" />
                Table Roster ({lobbyState.seats.length} / {lobbyState.maxPlayers})
              </span>
              <span className="font-mono text-[10px] text-neutral-400">
                {readyHumans}/{connectedHumans} Ready
                {botSeats.length > 0 ? ` · ${botSeats.length} Bots` : ""}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {lobbyState.seats.map((seat) => {
                const skin = CHARACTER_SKINS[seat.skinId];
                const isSelf = seat.playerId === localPlayerId;
                const isDisconnected = seat.connectionStatus === "DISCONNECTED";

                return (
                  <div
                    key={seat.playerId}
                    className={[
                      "flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition",
                      isSelf
                        ? "border-[#E6C987]/65 bg-[#C49A52]/15"
                        : seat.isBot
                          ? "border-sky-400/25 bg-[#0F1824]/75"
                          : "border-white/10 bg-black/35",
                      isDisconnected ? "opacity-70" : ""
                    ].join(" ")}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-black shadow-inner"
                        style={{
                          backgroundColor: skin.swatchPrimary,
                          borderColor: skin.swatchAccent,
                          color: skin.swatchAccent
                        }}
                      >
                        {skin.badgeGlyph}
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
                              className="w-32 rounded-lg border border-[#E6C987]/60 bg-black/60 px-2 py-0.5 text-xs font-bold text-white outline-none"
                            />
                            <button
                              type="button"
                              aria-label="Save nickname"
                              onClick={handleSaveName}
                              className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/25 text-emerald-300 hover:bg-emerald-500/40"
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
                              className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-neutral-300 hover:bg-white/20"
                            >
                              <X className="h-3.5 w-3.5" />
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
                              <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/25 px-1.5 py-0.5 font-mono text-[9px] font-black text-sky-300">
                                <Bot className="h-2.5 w-2.5" />
                                BOT
                              </span>
                            )}
                          </div>
                        )}
                        <span className="block truncate text-[10px] text-neutral-400">
                          {skin.name} · {seat.wins} {seat.wins === 1 ? "win" : "wins"}
                        </span>
                      </div>
                    </div>

                    {isDisconnected ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-1 text-[10px] font-black uppercase text-amber-300">
                        <WifiOff className="h-3 w-3 animate-pulse" />
                        Reconnecting
                      </span>
                    ) : (
                      <span
                        className={[
                          "inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-black uppercase",
                          seat.isBot
                            ? "bg-sky-500/15 text-sky-300"
                            : seat.isHost || seat.isReady
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-neutral-800 text-neutral-400"
                        ].join(" ")}
                      >
                        {(seat.isHost || seat.isReady || seat.isBot) && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {seat.isBot
                          ? "AI Ready"
                          : seat.isHost
                            ? "Host"
                            : seat.isReady
                              ? "Ready"
                              : "Waiting"}
                      </span>
                    )}
                  </div>
                );
              })}

              {Array.from(
                { length: Math.max(0, lobbyState.maxPlayers - lobbyState.seats.length) },
                (_, idx) => (
                  <div
                    key={`open-${idx}`}
                    className="flex items-center justify-between rounded-2xl border border-dashed border-white/10 bg-black/20 px-3.5 py-2.5 text-xs text-neutral-500"
                  >
                    <span>Open Seat #{lobbyState.seats.length + idx + 1}</span>
                    <span className="font-mono text-[10px]">WAITING FOR FRIEND...</span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Right: Your Skin + Host Table Settings */}
          <div className="flex flex-col gap-4 text-xs">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
                Your Character Skin
              </span>
              <CharacterSelector
                selectedSkinId={localSeat?.skinId ?? "nairobi_gold"}
                onSelectSkin={(skinId) => {
                  audioDirector.unlock();
                  audioDirector.play("card-flick");
                  onUpdateProfile({ skinId });
                }}
              />
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-black/35 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">
                Table Rules {isHost ? "(Host Controls)" : "(Host Managed)"}
              </span>

              {/* Mode Presets */}
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_ORDER.map((presetId) => {
                  const p = GAME_MODE_PRESETS[presetId];
                  const active = lobbyState.preset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateConfig({ preset: presetId })}
                      className={[
                        "rounded-xl border px-2.5 py-2 text-left transition disabled:opacity-75",
                        active
                          ? "border-[#E6C987] bg-[#C49A52]/25 text-white ring-1 ring-[#E6C987]/35"
                          : "border-white/10 bg-black/40 text-neutral-300 hover:border-white/25"
                      ].join(" ")}
                    >
                      <p className="font-bold leading-tight">{p.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-[9px] text-neutral-400">
                        {p.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Max Seats */}
              <div className="flex items-center justify-between">
                <span className="text-neutral-300">Max Seats</span>
                <div className="flex gap-1">
                  {([2, 3, 4, 5, 6] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!isHost || n < humanSeats.length}
                      onClick={() => onUpdateConfig({ maxPlayers: n })}
                      className={[
                        "rounded-md px-2 py-1 font-bold transition disabled:opacity-45",
                        lobbyState.maxPlayers === n
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {n}P
                    </button>
                  ))}
                </div>
              </div>

              {/* Turn Clock */}
              <div className="flex items-center justify-between">
                <span className="text-neutral-300">Turn Clock</span>
                <div className="flex gap-1">
                  {TURN_TIMERS.map((ms) => (
                    <button
                      key={ms}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateConfig({ turnDurationMs: ms })}
                      className={[
                        "rounded-md px-2 py-1 font-mono font-bold transition disabled:opacity-55",
                        lobbyState.turnDurationMs === ms
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {ms / 1000}s
                    </button>
                  ))}
                </div>
              </div>

              {/* First Turn Policy */}
              <div className="flex items-center justify-between">
                <span className="text-neutral-300">First Turn</span>
                <div className="flex gap-1">
                  {STARTING_POLICIES.map((pol) => (
                    <button
                      key={pol.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateConfig({ startingPolicy: pol.id })}
                      className={[
                        "rounded-md px-2 py-1 font-bold transition disabled:opacity-55",
                        lobbyState.startingPolicy === pol.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {pol.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fill With Bots Toggle */}
              <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                <span className="inline-flex items-center gap-1.5 text-neutral-300">
                  <Bot className="h-3.5 w-3.5 text-sky-300" />
                  Fill Empty Seats with Bots
                </span>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() =>
                    onUpdateConfig({ fillWithBots: !lobbyState.fillWithBots })
                  }
                  className={[
                    "rounded-md px-2.5 py-1 font-mono font-bold transition disabled:opacity-55",
                    lobbyState.fillWithBots
                      ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50"
                      : "bg-neutral-800 text-[#E6C987]"
                  ].join(" ")}
                >
                  {lobbyState.fillWithBots ? "ON" : "OFF"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className="text-[11px] text-neutral-400">
            Authoritative server · Switching apps holds your seat for 60s
          </p>

          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartMatch}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-7 py-3 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110 disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" />
              {canStart ? "Deal Online Match" : "Waiting for 2+ Players (or Enable Bots)"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleReady(!(localSeat?.isReady ?? false))}
              className={[
                "inline-flex items-center gap-2 rounded-2xl px-7 py-3 text-sm font-black shadow-xl transition",
                localSeat?.isReady
                  ? "border border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                  : "bg-gradient-to-r from-[#C49A52] to-[#E6C987] text-neutral-950"
              ].join(" ")}
            >
              <CheckCircle2 className="h-4 w-4" />
              {localSeat?.isReady ? "Ready — Waiting for Host" : "Mark Ready"}
            </button>
          )}
        </div>
      </div>

      <DynamicRulesModal
        open={showRulesModal}
        modeLabel={modeLabel}
        rules={lobbyState.rules}
        reducedMotion={reducedMotion}
        onClose={() => setShowRulesModal(false)}
      />
    </div>
  );
}