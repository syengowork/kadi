"use client";

import { ArrowLeft, Wifi, WifiOff } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { KadiPlayIcon, KadiRulesIcon } from "@/components/icons/KadiIcons";
import type { ServerHealthState } from "./types";

export interface LobbyHeaderProps {
  readonly serverStatus: ServerHealthState;
  readonly serverUrl: string;
  readonly identitySlot: ReactNode;
  readonly onOpenRules: () => void;
}

export function LobbyHeader({
  serverStatus,
  serverUrl,
  identitySlot,
  onOpenRules
}: LobbyHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2.5">
      {/* Left: Home Back + Brand + Directory Beacon */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/"
          aria-label="Back to Home"
          title="Back to Home"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/12 bg-[#0B0E14]/80 text-neutral-300 backdrop-blur-sm transition hover:border-[#E6C987]/65 hover:text-[#E6C987]"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-serif text-sm font-black tracking-[0.16em] text-[#E6C987] sm:text-base">
              KADI
            </span>
            <span
              title={`Directory endpoint: ${serverUrl}`}
              className={[
                "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider",
                serverStatus === "ONLINE"
                  ? "border-emerald-400/40 bg-emerald-500/12 text-emerald-300"
                  : serverStatus === "OFFLINE"
                    ? "border-rose-400/40 bg-rose-500/12 text-rose-300"
                    : "border-white/12 bg-white/5 text-neutral-400"
              ].join(" ")}
            >
              {serverStatus === "OFFLINE" ? (
                <WifiOff className="h-2.5 w-2.5" />
              ) : (
                <Wifi className="h-2.5 w-2.5" />
              )}
              <span>
                {serverStatus === "ONLINE"
                  ? "ONLINE"
                  : serverStatus === "OFFLINE"
                    ? "OFFLINE"
                    : "SYNC"}
              </span>
            </span>
          </div>
          <p className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500 sm:block">
            Nairobi Multiplayer Lounge
          </p>
        </div>
      </div>

      {/* Right: Player Identity Pill + Compact Utility Icons */}
      <div className="flex items-center gap-1.5">
        {identitySlot}

        <button
          type="button"
          title="Inspect Rules"
          aria-label="Inspect Rules"
          onClick={onOpenRules}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/12 bg-[#0B0E14]/80 text-[#E6C987] backdrop-blur-sm transition hover:border-[#E6C987]/65"
        >
          <KadiRulesIcon className="h-4 w-4" />
        </button>

        <Link
          href="/table"
          title="Play Solo vs AI"
          aria-label="Play Solo vs AI"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0E14]/80 px-2.5 text-[11px] font-bold text-neutral-200 backdrop-blur-sm transition hover:border-[#E6C987]/65 hover:text-[#E6C987]"
        >
          <KadiPlayIcon className="h-3.5 w-3.5 text-[#E6C987]" />
          <span className="hidden sm:inline">Solo</span>
        </Link>
      </div>
    </header>
  );
}