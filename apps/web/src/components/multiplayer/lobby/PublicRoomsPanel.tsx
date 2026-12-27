"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Globe,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  WifiOff
} from "lucide-react";
import type { ResolvedInviteRoom } from "@/lib/colyseus-client";
import { formatPresetName } from "./lobby-utils";
import type { ServerHealthState } from "./types";

export interface PublicRoomsPanelProps {
  readonly rooms: readonly ResolvedInviteRoom[];
  readonly loading: boolean;
  readonly serverStatus: ServerHealthState;
  readonly isNavigating: boolean;
  readonly joiningCode: string | null;
  readonly reducedMotion: boolean;
  readonly onRefresh: () => void;
  readonly onJoinRoom: (inviteCode: string) => void;
  readonly onHostPublicTable: () => void;
}

const AVATAR_TONES = [
  "border-[#E6C987]/60 bg-[#C49A52]/20 text-[#E6C987]",
  "border-sky-400/55 bg-sky-500/18 text-sky-300",
  "border-emerald-400/55 bg-emerald-500/18 text-emerald-300",
  "border-violet-400/55 bg-violet-500/18 text-violet-300"
] as const;

function toneForHost(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length]!;
}

export function PublicRoomsPanel({
  rooms,
  loading,
  serverStatus,
  isNavigating,
  joiningCode,
  reducedMotion,
  onRefresh,
  onJoinRoom,
  onHostPublicTable
}: PublicRoomsPanelProps) {
  const openCount = rooms.filter(
    (r) => r.metadata.playerCount < r.metadata.maxPlayers
  ).length;

  return (
    <div
      id="lobby-panel-servers"
      role="tabpanel"
      aria-labelledby="lobby-tab-servers"
      className="flex flex-col gap-4 rounded-xl border border-white/12 border-t-sky-400/75 bg-[#0B0E14]/92 p-4 text-xs shadow-2xl backdrop-blur-lg md:p-5"
    >
      {/* Server Browser Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-sky-300" />
          <h2 className="font-mono text-[11px] font-black uppercase tracking-[0.2em] text-white">
            Open Tables
          </h2>
          <span className="rounded border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-bold text-sky-300 tabular-nums">
            {openCount} OPEN
          </span>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          aria-label="Refresh public tables"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-300 transition hover:border-[#E6C987] hover:text-[#E6C987] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* State 1: Initial Loading Crest */}
      {loading && rooms.length === 0 ? (
        <div className="flex min-h-[210px] flex-col items-center justify-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-6 text-center">
          <div className="relative flex h-12 w-12 items-center justify-center">
            <span
              className={`absolute inset-0 rounded-full border border-dashed border-[#E6C987]/60 ${
                reducedMotion ? "" : "animate-spin"
              }`}
              style={reducedMotion ? undefined : { animationDuration: "5s" }}
            />
            <span className="font-serif text-sm font-black text-[#E6C987]">
              K
            </span>
          </div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400">
            Scanning Nairobi Servers...
          </p>
        </div>
      ) : serverStatus === "OFFLINE" && rooms.length === 0 ? (
        /* State 2: Offline Server Beacon */
        <div className="flex min-h-[210px] flex-col items-center justify-center gap-3 rounded-lg border border-rose-500/30 bg-rose-950/15 p-6 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-rose-400/40 bg-rose-500/15 text-rose-300">
            <WifiOff className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold text-rose-200">Server Unreachable</p>
            <p className="mt-0.5 text-[11px] text-neutral-400">
              Unable to reach the multiplayer directory.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/45 bg-rose-500/20 px-4 py-2 font-mono text-[10px] font-black uppercase tracking-wider text-rose-100 transition hover:bg-rose-500/30"
          >
            <RefreshCw className="h-3 w-3" />
            Retry Connection
          </button>
        </div>
      ) : rooms.length === 0 ? (
        /* State 3: Illustrated Empty Table + Host Public CTA */
        <div className="flex min-h-[210px] flex-col items-center justify-center gap-3.5 rounded-lg border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
          <svg
            viewBox="0 0 120 64"
            className="h-12 w-24 opacity-70"
            aria-hidden="true"
          >
            <polygon
              points="34,8 86,8 106,24 106,40 86,56 34,56 14,40 14,24"
              fill="#0E2A24"
              stroke="#C49A52"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <circle cx="60" cy="32" r="9" fill="none" stroke="#E6C987" strokeOpacity="0.45" />
          </svg>
          <div className="leading-snug">
            <p className="font-serif text-sm font-black text-white">
              No Open Tables Yet
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-400">
              Open a public table and let players drop in.
            </p>
          </div>
          <button
            type="button"
            onClick={onHostPublicTable}
            className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-4 py-2 font-mono text-[11px] font-black uppercase tracking-wider text-neutral-950 transition hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            Host a Public Table
          </button>
        </div>
      ) : (
        /* State 4: Arcade Server Plates */
        <div className="grid gap-2 sm:grid-cols-2">
          <AnimatePresence initial={false}>
            {rooms.map((room) => {
              const { playerCount, maxPlayers, hostNickname, preset } =
                room.metadata;
              const isFull = playerCount >= maxPlayers;
              const isJoiningThis = joiningCode === room.inviteCode;
              const hostInitial = hostNickname.trim().charAt(0).toUpperCase() || "K";

              return (
                <motion.div
                  key={room.roomId}
                  layout={!reducedMotion}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className={[
                    "flex items-center justify-between gap-3 rounded-lg border p-3 transition",
                    isFull
                      ? "border-white/10 bg-white/[0.02] opacity-65"
                      : "border-white/12 border-l-2 border-l-sky-400 bg-white/[0.035] hover:border-[#C49A52]/55"
                  ].join(" ")}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {/* Host Initial Emblem */}
                    <span
                      aria-hidden="true"
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border font-serif text-sm font-black ${toneForHost(hostNickname)}`}
                    >
                      {hostInitial}
                    </span>

                    <div className="min-w-0 leading-tight">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-bold text-white">
                          {hostNickname}&apos;s Table
                        </p>
                        <span className="shrink-0 rounded bg-black/50 px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wider text-[#E6C987]">
                          {room.inviteCode}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="truncate font-mono text-[9.5px] font-semibold uppercase tracking-wider text-neutral-400">
                          {formatPresetName(preset)}
                        </span>

                        {/* Visual Seat Occupancy Pips */}
                        <span
                          aria-label={`${playerCount} of ${maxPlayers} seats filled`}
                          className="inline-flex shrink-0 items-center gap-1"
                        >
                          {Array.from({ length: maxPlayers }, (_, idx) => (
                            <span
                              key={idx}
                              className={[
                                "h-1.5 w-1.5 rounded-full",
                                idx < playerCount
                                  ? isFull
                                    ? "bg-amber-400"
                                    : "bg-emerald-400"
                                  : "bg-white/20"
                              ].join(" ")}
                            />
                          ))}
                          <span className="ml-0.5 font-mono text-[9.5px] font-bold text-neutral-400 tabular-nums">
                            {playerCount}/{maxPlayers}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Join / Joining / Full Button */}
                  <button
                    type="button"
                    disabled={isNavigating || isFull}
                    onClick={() => onJoinRoom(room.inviteCode)}
                    className={[
                      "inline-flex shrink-0 items-center gap-1 rounded-md border px-3 py-2 font-mono text-[10px] font-black uppercase tracking-wider transition",
                      isFull
                        ? "border-white/10 bg-black/40 text-neutral-500"
                        : "border-[#C49A52]/50 bg-[#C49A52]/18 text-[#E6C987] hover:bg-[#C49A52] hover:text-neutral-950 disabled:opacity-50"
                    ].join(" ")}
                  >
                    {isJoiningThis ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Join</span>
                      </>
                    ) : isFull ? (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Full</span>
                      </>
                    ) : (
                      <>
                        <span>Join</span>
                        <ArrowRight className="h-3 w-3" />
                      </>
                    )}
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}