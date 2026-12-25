"use client";

import { RECONNECT_GRACE_SECONDS, type ReconnectionTicket } from "@kadi/shared";
import { RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  clearReconnectionTicket,
  loadLatestReconnectionTicket
} from "@/lib/colyseus-client";

interface BannerSnapshot {
  readonly ticket: ReconnectionTicket | null;
  readonly secondsLeft: number;
}

function readSnapshot(): BannerSnapshot {
  const latest = loadLatestReconnectionTicket();
  if (!latest) {
    return { ticket: null, secondsLeft: 0 };
  }
  const secondsLeft = Math.max(0, Math.ceil((latest.expiresAtMs - Date.now()) / 1000));
  if (secondsLeft <= 0) {
    clearReconnectionTicket(latest.inviteCode);
    return { ticket: null, secondsLeft: 0 };
  }
  return { ticket: latest, secondsLeft };
}

/**
 * Hydration-safe active-seat banner.
 * Initial render returns `null` on both server and client, then syncs inside timer/event callbacks.
 */
export function ResumeRoomBanner() {
  const [snapshot, setSnapshot] = useState<BannerSnapshot>({
    ticket: null,
    secondsLeft: 0
  });

  useEffect(() => {
    const sync = () => {
      setSnapshot(readSnapshot());
    };

    const immediateTimer = window.setTimeout(sync, 0);
    const interval = window.setInterval(sync, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        sync();
      }
    };

    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearTimeout(immediateTimer);
      window.clearInterval(interval);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const { ticket, secondsLeft } = snapshot;
  if (!ticket) return null;

  const isGraceCountdown = secondsLeft <= RECONNECT_GRACE_SECONDS + 15;
  const isUrgent = isGraceCountdown && secondsLeft <= 15;
  const gracePct = isGraceCountdown
    ? Math.max(0, Math.min(100, (secondsLeft / RECONNECT_GRACE_SECONDS) * 100))
    : 100;

  return (
    <div
      className={[
        "flex w-full max-w-xl flex-col gap-2 rounded-2xl border px-4 py-3 text-left text-xs shadow-xl backdrop-blur-md transition",
        isUrgent
          ? "border-amber-400/65 bg-amber-950/60"
          : "border-emerald-400/50 bg-emerald-950/60"
      ].join(" ")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 leading-tight">
          <p
            className={[
              "text-[10px] font-extrabold uppercase tracking-[0.2em]",
              isUrgent ? "text-amber-300" : "text-emerald-300"
            ].join(" ")}
          >
            ACTIVE TABLE SEAT HELD
            {isGraceCountdown ? ` · ${secondsLeft}s LEFT` : ""}
          </p>
          <p className="mt-0.5 text-sm font-black text-white">
            Table{" "}
            <span className="font-mono tracking-[0.16em] text-[#E6C987]">
              {ticket.inviteCode}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/room/${ticket.inviteCode}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 px-3.5 py-2 font-black text-neutral-950 shadow transition hover:brightness-110"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reconnect
          </Link>

          <button
            type="button"
            aria-label="Dismiss saved table seat"
            title="Dismiss saved seat"
            onClick={() => {
              clearReconnectionTicket(ticket.inviteCode);
              setSnapshot({ ticket: null, secondsLeft: 0 });
            }}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-neutral-400 transition hover:border-rose-400/60 hover:text-rose-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {isGraceCountdown && (
        <div className="h-1 w-full overflow-hidden rounded-full bg-black/40">
          <div
            className={[
              "h-full rounded-full transition-[width] duration-1000 linear",
              isUrgent ? "bg-amber-400" : "bg-emerald-400"
            ].join(" ")}
            style={{ width: `${gracePct}%` }}
          />
        </div>
      )}
    </div>
  );
}