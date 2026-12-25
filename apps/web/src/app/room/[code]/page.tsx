"use client";

import dynamic from "next/dynamic";
import { use } from "react";

const OnlineRoomClient = dynamic(
  () =>
    import("@/components/multiplayer/OnlineRoomClient").then(
      (mod) => mod.OnlineRoomClient
    ),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-dvh items-center justify-center bg-[#06080D] text-xs font-semibold tracking-[0.22em] text-[#E6C987]">
        ENTERING KADI ROOM...
      </main>
    )
  }
);

export default function RoomPage({
  params
}: {
  readonly params: Promise<{ readonly code: string }>;
}) {
  const { code } = use(params);
  return <OnlineRoomClient code={code} />;
}