"use client";

import { ArenaSetupBackdrop } from "./arena/components/ArenaSetupBackdrop";

/**
 * Lightweight Nairobi Monarch loading shell shown while the client-only `/table`
 * arena bundle hydrates, maintaining visual continuity with pre-match setup.
 */
export function ArenaLoadingShell() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading Kadi Solo Arena"
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#06080D] px-6 text-[#E8E0D1] select-none"
    >
      <ArenaSetupBackdrop />

      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <div className="relative flex h-14 w-14 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full border border-dashed border-[#E6C987]/65"
            style={{ animationDuration: "6s" }}
          />
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#C49A52]/55 bg-[#0B0E14]/90 font-serif text-base font-black text-[#E6C987] shadow-lg">
            K
          </span>
        </div>

        <div className="space-y-1">
          <p className="font-serif text-sm font-black tracking-[0.22em] text-[#F5E4BE]">
            KADI
          </p>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#E6C987]/80">
            Preparing Solo Lounge
          </p>
        </div>
      </div>
    </main>
  );
}