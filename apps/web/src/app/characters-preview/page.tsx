"use client";

import dynamic from "next/dynamic";

const CharacterShowroom = dynamic(
  () =>
    import("@/components/characters/CharacterShowroom").then(
      (mod) => mod.CharacterShowroom
    ),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-dvh items-center justify-center bg-[#0B0E14] text-xs font-semibold tracking-[0.22em] text-[#E6C987]">
        LOADING NAIROBI LOUNGE CHARACTER SHOWROOM...
      </main>
    )
  }
);

export default function CharactersPreviewPage() {
  return <CharacterShowroom />;
}