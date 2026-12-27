"use client";

import dynamic from "next/dynamic";

function LobbyLoadingSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading Kadi Multiplayer Lounge"
      className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#06080D] pt-[max(0.85rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-[#E8E0D1] sm:px-6 md:py-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 48% at 50% 10%, rgba(18, 59, 50, 0.36) 0%, rgba(11, 22, 34, 0.28) 48%, rgba(6, 8, 13, 0.98) 100%)"
        }}
      />
      <div
        aria-hidden="true"
        className="bg-monarch-lattice pointer-events-none fixed inset-0 opacity-55"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
        {/* Skeleton Header */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 animate-pulse rounded-md border border-white/10 bg-[#0B0E14]/85" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 animate-pulse rounded bg-[#C49A52]/20" />
              <div className="hidden h-2 w-36 animate-pulse rounded bg-white/10 sm:block" />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-8 w-24 animate-pulse rounded-md border border-white/10 bg-[#0B0E14]/85" />
            <div className="h-8 w-8 animate-pulse rounded-md border border-white/10 bg-[#0B0E14]/85" />
            <div className="h-8 w-16 animate-pulse rounded-md border border-white/10 bg-[#0B0E14]/85" />
          </div>
        </div>

        {/* Vertically Balanced Center Console Skeleton */}
        <div className="my-auto flex w-full flex-col gap-4 py-2">
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#0B0E14]/90 p-1.5">
            <div className="h-9 animate-pulse rounded-lg bg-[#C49A52]/25" />
            <div className="h-9 animate-pulse rounded-lg bg-white/[0.04]" />
            <div className="h-9 animate-pulse rounded-lg bg-white/[0.04]" />
          </div>

          <div className="grid gap-4 rounded-xl border border-white/10 border-t-[#C49A52]/45 bg-[#0B0E14]/90 p-4 md:grid-cols-12 md:p-5">
            <div className="flex min-h-[250px] items-center justify-center rounded-xl border border-white/10 bg-[#091218]/80 md:col-span-5">
              <div className="relative flex h-12 w-12 items-center justify-center">
                <span
                  className="absolute inset-0 animate-spin rounded-full border border-dashed border-[#E6C987]/60"
                  style={{ animationDuration: "5s" }}
                />
                <span className="font-serif text-sm font-black text-[#E6C987]">
                  K
                </span>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-3 md:col-span-7">
              <div className="grid grid-cols-2 gap-2">
                <div className="h-14 animate-pulse rounded-lg bg-white/[0.05]" />
                <div className="h-14 animate-pulse rounded-lg bg-white/[0.04]" />
                <div className="h-14 animate-pulse rounded-lg bg-white/[0.04]" />
                <div className="h-14 animate-pulse rounded-lg bg-white/[0.04]" />
              </div>
              <div className="h-20 animate-pulse rounded-lg bg-white/[0.04]" />
              <div className="h-11 animate-pulse rounded-lg bg-[#C49A52]/25" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

const LobbyClient = dynamic(
  () =>
    import("@/components/multiplayer/LobbyClient").then(
      (mod) => mod.LobbyClient
    ),
  {
    ssr: false,
    loading: () => <LobbyLoadingSkeleton />
  }
);

export function LobbyPageClient() {
  return <LobbyClient />;
}