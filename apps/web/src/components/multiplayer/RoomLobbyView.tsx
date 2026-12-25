"use client";

import {
  type GameModePresetId,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import type {
  LobbyStateMessage,
  SharedCharacterSkinId,
  UpdateRoomConfigPayload
} from "@kadi/shared";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  LogOut,
  Play,
  Share2,
  Sparkles,
  Users
} from "lucide-react";
import { useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import { CHARACTER_SKINS } from "@/components/characters/character-skins";

const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

const TURN_TIMERS = [15_000, 25_000, 45_000] as const;

export interface RoomLobbyViewProps {
  readonly lobbyState: LobbyStateMessage;
  readonly localPlayerId: string;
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
  errorToast,
  onUpdateProfile,
  onToggleReady,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom
}: RoomLobbyViewProps) {
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const localSeat = lobbyState.seats.find((s) => s.playerId === localPlayerId);
  const isHost = lobbyState.hostPlayerId === localPlayerId;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${lobbyState.inviteCode}`
      : `/room/${lobbyState.inviteCode}`;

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

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Join my Nairobi Kadi table! Code: ${lobbyState.inviteCode}\n${inviteUrl}`
  )}`;

  const connectedHumans = lobbyState.seats.filter(
    (s) => !s.isBot && s.connectionStatus === "CONNECTED"
  ).length;
  const canStart = isHost && (lobbyState.fillWithBots || connectedHumans >= 2);

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#06080D] p-4 text-[#E8E0D1]">
      <div className="flex w-full max-w-3xl flex-col gap-5 rounded-3xl border border-[#C49A52]/50 bg-gradient-to-b from-[#151A22] to-[#0B0E14] p-5 shadow-2xl md:p-7">
        {/* Header + Invite Code Banner */}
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
              Share this code or link so friends jump directly into your table.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C987]/50 bg-[#C49A52]/20 px-3.5 py-2 text-xs font-bold text-[#E6C987] hover:bg-[#C49A52]/30"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? "Link Copied!" : "Copy Link"}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
            >
              <Share2 className="h-3.5 w-3.5" />
              WhatsApp
            </a>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs font-semibold text-neutral-300 hover:border-rose-400/60 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>
        </div>

        {errorToast && (
          <div className="rounded-xl border border-rose-500/60 bg-rose-950/75 px-4 py-2 text-xs font-semibold text-rose-200">
            {errorToast}
          </div>
        )}

        {/* Two-Column Lobby Grid */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Left: Seated Roster */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E6C987]">
                <Users className="h-3.5 w-3.5" />
                Seated Players ({lobbyState.seats.length} / {lobbyState.maxPlayers})
              </span>
              {lobbyState.fillWithBots && (
                <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                  <Bot className="h-3 w-3" />
                  Bots Fill Empty Seats
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {lobbyState.seats.map((seat) => {
                const skin = CHARACTER_SKINS[seat.skinId];
                const isSelf = seat.playerId === localPlayerId;
                return (
                  <div
                    key={seat.playerId}
                    className={[
                      "flex items-center justify-between rounded-2xl border px-3.5 py-2.5",
                      isSelf
                        ? "border-[#E6C987]/60 bg-[#C49A52]/15"
                        : "border-white/10 bg-black/35"
                    ].join(" ")}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-xl border text-sm font-black"
                        style={{
                          backgroundColor: skin.swatchPrimary,
                          borderColor: skin.swatchAccent,
                          color: skin.swatchAccent
                        }}
                      >
                        {skin.badgeGlyph}
                      </span>
                      <div className="leading-tight">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white">
                            {seat.nickname}
                            {isSelf ? " (You)" : ""}
                          </span>
                          {seat.isHost && (
                            <Crown className="h-3.5 w-3.5 text-[#E6C987]" />
                          )}
                        </div>
                        <span className="text-[10px] text-neutral-400">
                          {skin.name} · {seat.wins} {seat.wins === 1 ? "win" : "wins"}
                        </span>
                      </div>
                    </div>

                    <span
                      className={[
                        "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-black uppercase",
                        seat.isReady
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-neutral-800 text-neutral-400"
                      ].join(" ")}
                    >
                      {seat.isReady && <CheckCircle2 className="h-3 w-3" />}
                      {seat.isHost ? "Host" : seat.isReady ? "Ready" : "Waiting"}
                    </span>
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
                    <span className="font-mono text-[10px]">
                      {lobbyState.fillWithBots ? "BOT ON START" : "WAITING..."}
                    </span>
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
                onSelectSkin={(skinId) => onUpdateProfile({ skinId })}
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
                          ? "border-[#E6C987] bg-[#C49A52]/25 text-white"
                          : "border-white/10 bg-black/40 text-neutral-300"
                      ].join(" ")}
                    >
                      <p className="font-bold leading-tight">{p.name}</p>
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
                      disabled={!isHost || n < connectedHumans}
                      onClick={() => onUpdateConfig({ maxPlayers: n })}
                      className={[
                        "rounded-md px-2 py-1 font-bold disabled:opacity-45",
                        lobbyState.maxPlayers === n
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300"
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
                        "rounded-md px-2 py-1 font-mono font-bold disabled:opacity-55",
                        lobbyState.turnDurationMs === ms
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300"
                      ].join(" ")}
                    >
                      {ms / 1000}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Fill With Bots Toggle */}
              <div className="flex items-center justify-between">
                <span className="text-neutral-300">Fill Empty Seats with Bots</span>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() =>
                    onUpdateConfig({ fillWithBots: !lobbyState.fillWithBots })
                  }
                  className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-[#E6C987] disabled:opacity-55"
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
            Authoritative server · Node CSPRNG shuffle · 60s reconnect protection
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
    </div>
  );
}