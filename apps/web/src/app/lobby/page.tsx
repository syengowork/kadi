"use client";

import dynamic from "next/dynamic";

const LobbyClient = dynamic(
  () =>
    import("@/components/multiplayer/LobbyClient").then((mod) => mod.LobbyClient),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-dvh items-center justify-center bg-[#06080D] text-xs font-semibold tracking-[0.22em] text-[#E6C987]">
        LOADING ONLINE KADI LOBBY...
      </main>
    )
  }
);

export default function LobbyPage() {
  return <LobbyClient />;
}