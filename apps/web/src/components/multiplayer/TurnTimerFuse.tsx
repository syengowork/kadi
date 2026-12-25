"use client";

import type { TurnDeadline } from "@kadi/shared";
import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { audioDirector } from "@/lib/audio-director";

export interface TurnTimerFuseProps {
  readonly deadline: TurnDeadline | null;
  readonly serverClockOffsetMs: number;
  readonly activePlayerName: string;
  readonly isLocalTurn: boolean;
}

/**
 * Server-authoritative turn countdown fuse bar.
 * Updates strictly inside timer callbacks (React Compiler `set-state-in-effect` clean).
 */
export function TurnTimerFuse({
  deadline,
  serverClockOffsetMs,
  activePlayerName,
  isLocalTurn
}: TurnTimerFuseProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    deadline ? Math.max(0, deadline.deadlineAtMs - deadline.startedAtMs) : 0
  );
  const lastTickSecRef = useRef<number>(-1);

  useEffect(() => {
    lastTickSecRef.current = -1;
    if (!deadline) {
      return;
    }

    const update = () => {
      const approxServerNow = Date.now() + serverClockOffsetMs;
      const left = Math.max(0, deadline.deadlineAtMs - approxServerNow);
      setRemainingMs(left);

      const wholeSec = Math.ceil(left / 1000);
      if (
        isLocalTurn &&
        wholeSec > 0 &&
        wholeSec <= 5 &&
        wholeSec !== lastTickSecRef.current
      ) {
        lastTickSecRef.current = wholeSec;
        audioDirector.play("intro-tick", wholeSec);
      }
    };

    const immediateTimer = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 100);
    return () => {
      window.clearTimeout(immediateTimer);
      window.clearInterval(interval);
    };
  }, [deadline, isLocalTurn, serverClockOffsetMs]);

  if (!deadline) return null;

  const totalSpan = Math.max(1000, deadline.deadlineAtMs - deadline.startedAtMs);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalSpan) * 100));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isCritical = secondsLeft <= 5;
  const isWarning = !isCritical && secondsLeft <= 9;

  const barColor = isCritical
    ? "bg-rose-500"
    : isWarning
      ? "bg-amber-400"
      : isLocalTurn
        ? "bg-emerald-400"
        : "bg-[#C49A52]";

  const shellTone = isCritical
    ? "border-rose-400/55 bg-rose-950/80"
    : isLocalTurn
      ? "border-emerald-400/35 bg-[#0F171A]/88"
      : "border-white/15 bg-[#10141C]/88";

  return (
    <div
      role="timer"
      aria-live="off"
      className={[
        "pointer-events-none flex w-full max-w-[220px] flex-col gap-1 rounded-xl border px-2.5 py-1 shadow-xl backdrop-blur-md transition-colors sm:max-w-xs sm:px-3 sm:py-1.5",
        shellTone
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
        <span
          className={[
            "inline-flex min-w-0 items-center gap-1 truncate uppercase tracking-wider",
            isCritical
              ? "text-rose-200"
              : isLocalTurn
                ? "text-emerald-300"
                : "text-neutral-300"
          ].join(" ")}
        >
          <Clock className="h-3 w-3 shrink-0" />
          <span className="truncate">
            {isLocalTurn ? "Your Clock" : `${activePlayerName}'s Clock`}
          </span>
        </span>
        <span
          className={[
            "shrink-0 font-mono font-black",
            isCritical ? "animate-pulse text-rose-300" : "text-[#E6C987]"
          ].join(" ")}
        >
          {secondsLeft}s
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-[width] duration-100 ${barColor}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}