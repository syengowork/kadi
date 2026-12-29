"use client";

import dynamic from "next/dynamic";
import { ArenaSetupBackdrop } from "@/components/table/arena/components/ArenaSetupBackdrop";

function ShowroomLoadingShell() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading Character Showroom"
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#06080D] px-6 text-[#E8E0D1]"
    >
      <ArenaSetupBackdrop />
      <div className="relative z-10 flex flex-col items-center gap-3 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#C49A52]/55 bg-[#0B0E14]/90 font-serif text-base font-black text-[#E6C987] shadow-lg">
          K
        </span>
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#E6C987]">
          Loading Character Showroom
        </p>
      </div>
    </main>
  );
}

const CharacterShowroom = dynamic(
  () =>
    import("@/components/characters/CharacterShowroom").then(
      (mod) => mod.CharacterShowroom
    ),
  {
    ssr: false,
    loading: () => <ShowroomLoadingShell />
  }
);

export function CharacterShowroomClient() {
  return <CharacterShowroom />;
}