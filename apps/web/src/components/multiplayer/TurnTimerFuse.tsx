"use client";

import type { TurnDeadline } from "@kadi/shared";
import { useEffect, useRef, useState } from "react";
import { KadiStopwatchIcon } from "@/components/icons/KadiIcons";
import { audioDirector } from "@/lib/audio-director";

export interface TurnTimerFuseProps {
  readonly deadline: TurnDeadline | null;
  readonly serverClockOffsetMs: number;
  readonly isLocalTurn: boolean;
  readonly compact?: boolean;
}

const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Minimalist HUD stopwatch with radial countdown ring (zero center-screen obstruction).
 * Updates strictly inside timer callbacks (React Compiler clean).
 */
export function TurnTimerFuse({
  deadline,
  serverClockOffsetMs,
  isLocalTurn,
  compact = false
}: TurnTimerFuseProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    deadline ? Math.max(0, deadline.deadlineAtMs - deadline.startedAtMs) : 0
  );
  const lastTickSecRef = useRef<number>(-1);

  useEffect(() => {
    lastTickSecRef.current = -1;
    if (!deadline) return;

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
  const ratio = Math.max(0, Math.min(1, remainingMs / totalSpan));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isCritical = secondsLeft <= 5;
  const isWarning = !isCritical && secondsLeft <= 9;

  const strokeColor = isCritical
    ? "#FB7185"
    : isWarning
      ? "#FBBF24"
      : isLocalTurn
        ? "#34D399"
        : "#E6C987";

  const textTone = isCritical
    ? "animate-pulse text-rose-300"
    : isWarning
      ? "text-amber-300"
      : isLocalTurn
        ? "text-emerald-300"
        : "text-[#E6C987]";

  const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

  return (
    <div
      role="timer"
      aria-live="off"
      title={isLocalTurn ? `Your turn: ${secondsLeft}s` : `Turn clock: ${secondsLeft}s`}
      className={[
        "pointer-events-none inline-flex shrink-0 items-center gap-1 pr-1",
        compact ? "h-7" : "h-8 md:h-9"
      ].join(" ")}
    >
      <div className="relative flex h-7 w-7 items-center justify-center">
        <svg viewBox="0 0 32 32" className="h-7 w-7 -rotate-90">
          <circle
            cx="16"
            cy="16"
            r={RING_RADIUS}
            fill="rgba(10, 13, 20, 0.72)"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="2.2"
          />
          <circle
            cx="16"
            cy="16"
            r={RING_RADIUS}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            strokeLinecap="butt"
          />
        </svg>
        <KadiStopwatchIcon
          className="absolute h-3.5 w-3.5"
          style={{ color: strokeColor }}
        />
      </div>
      <span
        className={`min-w-[22px] font-mono text-[11px] font-black drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${textTone}`}
      >
        {secondsLeft}s
      </span>
    </div>
  );
}