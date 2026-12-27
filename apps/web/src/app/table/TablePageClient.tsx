"use client";

import dynamic from "next/dynamic";
import { ArenaLoadingShell } from "@/components/table/ArenaLoadingShell";

const KadiArena = dynamic(
  () => import("@/components/table/KadiArena").then((mod) => mod.KadiArena),
  {
    ssr: false,
    loading: () => <ArenaLoadingShell />
  }
);

export function TablePageClient() {
  return <KadiArena />;
}