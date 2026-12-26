"use client";

import type { PublicPlayerView, RoundEndReason } from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { Trophy } from "lucide-react";
import { useMemo } from "react";
import { KadiRematchIcon } from "@/components/icons/KadiIcons";

export interface RoundOverModalProps {
  readonly open: boolean;
  readonly endReason: RoundEndReason | null;
  readonly winnerId: string | null;
  readonly winnerName: string | null;
  readonly localPlayerId: string;
  readonly roundDurationSec: number;
  readonly turnCount: number;
  readonly players: readonly PublicPlayerView[];
  readonly reducedMotion: boolean;
  readonly secondaryLabel?: string;
  readonly rematchLabel?: string;
  readonly rematchDisabled?: boolean;
  readonly onReturnToSetup: () => void;
  readonly onRematch: () => void;
}

function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

export function RoundOverModal({
  open,
  endReason,
  winnerId,
  winnerName,
  localPlayerId,
  roundDurationSec,
  turnCount,
  players,
  reducedMotion,
  secondaryLabel = "Table Setup",
  rematchLabel = "Play Rematch",
  rematchDisabled = false,
  onReturnToSetup,
  onRematch
}: RoundOverModalProps) {
  const isLocalWin = winnerId !== null && winnerId === localPlayerId;

  // Sort standings cleanly: winner first, then remaining players by fewest cards left
  const rankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (a.id === winnerId) return -1;
      if (b.id === winnerId) return 1;
      return a.cardCount - b.cardCount;
    });
  }, [players, winnerId]);

  const maxCards = useMemo(
    () => Math.max(1, ...rankedPlayers.map((p) => p.cardCount)),
    [rankedPlayers]
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Round Summary"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.94, y: 14 }}
            animate={{ scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { scale: 0.96, y: 8 }}
            className={[
              "flex w-full max-w-md flex-col items-center gap-5 rounded-xl border border-white/12 bg-[#0B0E14]/96 p-6 text-center shadow-2xl backdrop-blur-xl",
              isLocalWin
                ? "border-t-2 border-t-[#E6C987]"
                : endReason === "STALLED"
                  ? "border-t-2 border-t-amber-400"
                  : "border-t-2 border-t-sky-400/75"
            ].join(" ")}
          >
            {/* Header & Winner Headline */}
            <div className="flex flex-col items-center">
              <div
                className={[
                  "flex h-12 w-12 items-center justify-center rounded-lg border",
                  isLocalWin
                    ? "border-[#E6C987]/60 bg-[#C49A52]/20 text-[#E6C987]"
                    : "border-white/15 bg-white/5 text-neutral-300"
                ].join(" ")}
              >
                <Trophy className="h-6 w-6" />
              </div>

              <p className="mt-3 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#E6C987]">
                {endReason === "WIN"
                  ? isLocalWin
                    ? "VICTORY · ROUND CLEARED"
                    : "ROUND COMPLETE"
                  : "ROUND STALLED"}
              </p>

              <h2 className="mt-1 text-3xl font-black tracking-tight text-white">
                {isLocalWin
                  ? "You Won!"
                  : winnerName !== null
                    ? `${winnerName} Wins`
                    : "Deck Exhausted"}
              </h2>
            </div>

            {/* Compact Match Telemetry Strip */}
            <div className="grid w-full grid-cols-3 divide-x divide-white/10 rounded-lg border border-white/10 bg-white/[0.03] py-2 font-mono tabular-nums">
              <div className="flex flex-col items-center">
                <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">
                  Time
                </span>
                <span className="text-xs font-black text-white">
                  {formatDuration(roundDurationSec)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">
                  Turns
                </span>
                <span className="text-xs font-black text-white">{turnCount}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[9px] font-bold uppercase tracking-widest text-neutral-500">
                  Players
                </span>
                <span className="text-xs font-black text-[#E6C987]">
                  {players.length}P
                </span>
              </div>
            </div>

            {/* Ranked Standings */}
            <div className="flex w-full flex-col gap-1.5 text-left text-xs">
              {rankedPlayers.map((p, idx) => {
                const isWinner = p.id === winnerId;
                const isLocal = p.id === localPlayerId;
                const barPct = isWinner
                  ? 100
                  : Math.max(8, Math.round((p.cardCount / maxCards) * 100));

                return (
                  <div
                    key={p.id}
                    className={[
                      "flex flex-col overflow-hidden rounded-md border",
                      isWinner
                        ? "border-[#E6C987]/55 bg-[#C49A52]/14"
                        : "border-white/10 bg-white/[0.03]"
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={[
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm font-mono text-[10px] font-black",
                            isWinner
                              ? "bg-[#E6C987] text-neutral-950"
                              : "bg-white/10 text-neutral-300"
                          ].join(" ")}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className={[
                            "truncate font-bold",
                            isWinner
                              ? "text-white"
                              : isLocal
                                ? "text-[#F5E4BE]"
                                : "text-neutral-200"
                          ].join(" ")}
                        >
                          {p.nickname}
                          {isLocal ? " (You)" : ""}
                        </span>
                      </div>
                      <span
                        className={[
                          "shrink-0 font-mono text-[10px] font-black tabular-nums",
                          isWinner ? "text-[#E6C987]" : "text-neutral-400"
                        ].join(" ")}
                      >
                        {isWinner
                          ? "WINNER"
                          : `${p.cardCount} ${p.cardCount === 1 ? "card" : "cards"}`}
                      </span>
                    </div>
                    <div className="h-[2px] w-full bg-black/50">
                      <div
                        className="h-full"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: isWinner
                            ? "#E6C987"
                            : "rgba(232,224,209,0.22)"
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Actions */}
            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={onReturnToSetup}
                className="flex-1 rounded-lg border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-neutral-200 transition hover:border-[#E6C987]/60 hover:text-white"
              >
                {secondaryLabel}
              </button>
              <button
                type="button"
                disabled={rematchDisabled}
                onClick={onRematch}
                className="inline-flex flex-[1.5] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2.5 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110 disabled:opacity-45"
              >
                <KadiRematchIcon className="h-4 w-4" />
                {rematchLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}