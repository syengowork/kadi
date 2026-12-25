"use client";

import type { PublicPlayerView, TurnDirection } from "@kadi/game-engine";
import { getSeatPositionLabel } from "@/lib/animation-director";

export interface DirectionDiagnosticHudProps {
  readonly players: readonly PublicPlayerView[];
  readonly currentPlayerId: string;
  readonly direction: TurnDirection;
}

export function DirectionDiagnosticHud({
  players,
  currentPlayerId,
  direction
}: DirectionDiagnosticHudProps) {
  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 flex flex-col gap-1.5 rounded-2xl border border-emerald-400/45 bg-[#0E131A]/92 p-3 font-mono text-[10px] shadow-xl backdrop-blur-md">
      <div className="flex items-center justify-between gap-4">
        <span className="font-bold text-emerald-300">DIRECTION DIAGNOSTIC</span>
        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-200">
          {direction === 1 ? "CLOCKWISE · +1" : "COUNTER-CW · -1"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1 text-neutral-300">
        {players.map((p, idx) => {
          const active = p.id === currentPlayerId;
          const arrow = direction === 1 ? "→" : "←";
          return (
            <span key={p.id} className="inline-flex items-center gap-1">
              <span
                className={
                  active
                    ? "rounded bg-[#C49A52] px-1.5 py-0.5 font-bold text-neutral-950"
                    : "rounded bg-white/10 px-1.5 py-0.5"
                }
              >
                {idx + 1}:{p.nickname}({getSeatPositionLabel(idx, players.length)})
              </span>
              {idx < players.length - 1 && (
                <span className="text-emerald-400">{arrow}</span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}