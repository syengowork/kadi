"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import type { ServerHealthState } from "./types";

export interface LobbyNetworkBannerProps {
  readonly message: string | null;
  readonly serverStatus: ServerHealthState;
  readonly loading: boolean;
  readonly onRetry: () => void;
}

/** Compact top-level alert reserved strictly for multiplayer server outages. */
export function LobbyNetworkBanner({
  message,
  serverStatus,
  loading,
  onRetry
}: LobbyNetworkBannerProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/45 bg-rose-950/75 px-3.5 py-2 text-xs font-semibold text-rose-200 backdrop-blur-md"
    >
      <span className="inline-flex items-center gap-2">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />
        <span>{message}</span>
      </span>
      {serverStatus === "OFFLINE" && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 rounded border border-rose-300/40 bg-rose-500/20 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-100 transition hover:bg-rose-500/35"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Retry
        </button>
      )}
    </div>
  );
}

export interface InlineFieldErrorProps {
  readonly message: string | null;
}

/** Compact inline validation feedback displayed directly beside its triggering control. */
export function InlineFieldError({ message }: InlineFieldErrorProps) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className="rounded-md border border-rose-500/40 bg-rose-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200"
    >
      {message}
    </p>
  );
}