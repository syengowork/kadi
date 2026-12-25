"use client";

import dynamic from "next/dynamic";

const KadiArena = dynamic(
  () => import("@/components/table/KadiArena").then((mod) => mod.KadiArena),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-dvh items-center justify-center bg-[#06080D] text-xs font-semibold tracking-[0.22em] text-[#E6C987]">
        ENTERING NAIROBI CARD ARENA...
      </main>
    )
  }
);

export default function TablePage() {
  return <KadiArena />;
}