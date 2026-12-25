"use client";

import dynamic from "next/dynamic";

const CardBenchmarkStage = dynamic(
  () =>
    import("@/components/three/CardBenchmarkStage").then(
      (mod) => mod.CardBenchmarkStage
    ),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-dvh items-center justify-center bg-[#0B0D10] text-xs font-semibold tracking-widest text-[#E6C987]">
        LOADING 3D CARD BENCHMARK...
      </main>
    )
  }
);

export default function Card3DPage() {
  return <CardBenchmarkStage />;
}