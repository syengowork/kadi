import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center gap-6 px-6 text-center">
      <span className="rounded-full border border-[#C49A52]/40 bg-[#C49A52]/15 px-3.5 py-1 text-xs font-bold tracking-[0.22em] text-[#E6C987]">
        NAIROBI MIDNIGHT LOUNGE × NEO-ARCADE
      </span>
      <h1 className="text-5xl font-black tracking-tight text-[#E8E0D1]">
        KADI
      </h1>
      <p className="max-w-md text-sm text-neutral-400">
        The Nairobi Card Arena — built on a deterministic TypeScript rules
        engine, bespoke 54-card SVG/WebP artwork, and a Blender 3D arena.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/table"
          className="rounded-xl bg-[#C49A52] px-5 py-3 text-sm font-bold text-neutral-950 transition hover:bg-[#E6C987]"
        >
          Enter 3D Table Arena
        </Link>
        <Link
          href="/card-3d"
          className="rounded-xl border border-[#C49A52]/40 bg-[#123B32]/50 px-5 py-3 text-sm font-semibold text-[#E6C987] transition hover:bg-[#123B32]"
        >
          3D Card Benchmark
        </Link>
        <Link
          href="/cards-preview"
          className="rounded-xl border border-neutral-700 bg-neutral-900 px-5 py-3 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500"
        >
          54-Card System
        </Link>
        <Link
          href="/playground"
          className="rounded-xl border border-neutral-700 bg-neutral-900 px-5 py-3 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500"
        >
          Engine Playground
        </Link>
      </div>
    </main>
  );
}