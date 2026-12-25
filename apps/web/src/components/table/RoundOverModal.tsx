"use client";

import type { PublicPlayerView, RoundEndReason } from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { Trophy } from "lucide-react";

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
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.88, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-[#E6C987]/55 bg-gradient-to-b from-[#171B22] to-[#0D1015] p-7 text-center shadow-2xl"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E6C987]/60 bg-[#C49A52]/20 text-[#E6C987]">
              <Trophy className="h-9 w-9" />
            </div>

            <div>
              <p className="text-[11px] font-bold tracking-[0.24em] text-[#E6C987]">
                {endReason === "WIN"
                  ? "NAIROBI CARD ARENA CHAMPION"
                  : "ROUND STALLED"}
              </p>
              <h2 className="mt-1 text-3xl font-black text-white">
                {winnerId === localPlayerId
                  ? "You Won!"
                  : winnerName !== null
                    ? `${winnerName} Wins!`
                    : "Deck Exhausted"}
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                Finished in {roundDurationSec}s · {turnCount} turns
              </p>
            </div>

            <div className="flex w-full flex-col gap-1.5 rounded-2xl border border-white/10 bg-black/35 p-3 text-xs">
              {players.map((p) => (
                <div key={p.id} className="flex items-center justify-between">
                  <span className="font-semibold text-neutral-200">
                    {p.nickname}
                  </span>
                  <span className="font-mono text-neutral-400">
                    {p.id === winnerId ? "WINNER" : `${p.cardCount} cards left`}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={onReturnToSetup}
                className="flex-1 rounded-2xl border border-white/15 bg-black/45 py-3 text-xs font-bold text-neutral-200 transition hover:border-[#E6C987]/60 hover:text-white"
              >
                {secondaryLabel}
              </button>
              <button
                type="button"
                disabled={rematchDisabled}
                onClick={onRematch}
                className="flex-[1.5] rounded-2xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-3 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110 disabled:opacity-45"
              >
                {rematchLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}