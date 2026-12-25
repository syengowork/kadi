"use client";

import {
  type Card,
  assertCardById,
  createStandardDeck
} from "@kadi/game-engine";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Eye, FlipHorizontal2, Orbit, Sparkles } from "lucide-react";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { ARENA_PALETTE, getSpecialCardMeta } from "@/components/cards/card-tokens";
import { KadiCard3D } from "./KadiCard3D";

const ALL_CARDS: readonly Card[] = createStandardDeck();

const FEATURED_BENCHMARK_IDS: readonly string[] = [
  "A_SPADES",
  "JOKER_RED",
  "JOKER_BLACK",
  "K_DIAMONDS",
  "Q_HEARTS",
  "J_CLUBS",
  "2_HEARTS",
  "3_DIAMONDS",
  "8_SPADES",
  "7_CLUBS"
];

export function CardBenchmarkStage() {
  const [selectedCardId, setSelectedCardId] = useState<string>("A_SPADES");
  const [faceDown, setFaceDown] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [highQuality, setHighQuality] = useState<boolean>(true);

  const selectedCard = useMemo(
    () => assertCardById(selectedCardId),
    [selectedCardId]
  );
  const meta = getSpecialCardMeta(selectedCard);

  return (
    <div
      className="min-h-dvh text-[#E8E0D1]"
      style={{
        background: `radial-gradient(circle at 50% 20%, ${ARENA_PALETTE.emeraldGlow}40 0%, ${ARENA_PALETTE.obsidianDeep} 64%)`
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 md:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C49A52]/25 bg-[#17191C]/85 p-4 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#C49A52]/50 bg-[#C49A52]/15 px-3 py-0.5 text-[11px] font-bold tracking-[0.2em] text-[#E6C987]">
                3D BENCHMARK · KADI_CARD.GLB
              </span>
              <span className="font-mono text-xs text-neutral-400">
                63×88×1.1mm · Brushed Brass Bevel
              </span>
            </div>
            <h1 className="mt-1.5 text-xl font-black tracking-tight text-white md:text-2xl">
              Single-Card 3D Quality Benchmark
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/cards-preview"
              className="rounded-xl border border-neutral-700 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-500 hover:text-white"
            >
              54-Card 2D System
            </Link>
            <Link
              href="/playground"
              className="rounded-xl border border-neutral-700 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-500 hover:text-white"
            >
              Engine Playground
            </Link>
          </div>
        </header>

        {/* Main Studio Grid */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* 3D WebGL Canvas */}
          <section className="relative overflow-hidden rounded-3xl border border-[#C49A52]/30 bg-[#0B0D10] shadow-2xl lg:col-span-8">
            <div className="h-[520px] w-full md:h-[600px]">
              <Canvas
                shadows={highQuality}
                dpr={highQuality ? [1, 2] : [1, 1.25]}
                camera={{ position: [0, 0.03, 0.19], fov: 36, near: 0.01, far: 10 }}
              >
                <color attach="background" args={["#0B0D10"]} />

                {/* Nairobi Midnight Lounge Lighting Rig */}
                <ambientLight intensity={0.5} color="#E8E0D1" />
                <spotLight
                  position={[0.16, 0.28, 0.24]}
                  angle={0.48}
                  penumbra={0.65}
                  intensity={2.8}
                  color="#FFE5BA"
                  castShadow={highQuality}
                />
                <pointLight
                  position={[-0.22, 0.08, -0.18]}
                  intensity={1.3}
                  color="#60A5FA"
                />
                <pointLight
                  position={[0.18, -0.1, -0.16]}
                  intensity={1.0}
                  color="#C49A52"
                />

                {/* Static Emerald Velvet Pedestal */}
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, -0.056, 0]}
                  receiveShadow
                >
                  <circleGeometry args={[0.14, 48]} />
                  <meshStandardMaterial
                    color="#123B32"
                    roughness={0.92}
                    metalness={0.04}
                  />
                </mesh>
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, -0.0555, 0]}
                >
                  <ringGeometry args={[0.136, 0.142, 64]} />
                  <meshStandardMaterial
                    color="#C49A52"
                    roughness={0.28}
                    metalness={0.88}
                  />
                </mesh>

                <Suspense fallback={null}>
                  {highQuality && (
                    <Environment preset="city" environmentIntensity={0.45} />
                  )}
                </Suspense>

                {/* Isolated Suspense around the card so swapping textures never flickers the stage */}
                <Suspense fallback={null}>
                  <KadiCard3D
                    card={selectedCard}
                    faceDown={faceDown}
                    autoSpin={autoSpin}
                    reducedMotion={reducedMotion}
                    onClick={() => setFaceDown((prev) => !prev)}
                  />
                </Suspense>

                {highQuality && (
                  <ContactShadows
                    position={[0, -0.055, 0]}
                    opacity={0.65}
                    scale={0.3}
                    blur={2.2}
                    far={0.14}
                  />
                )}

                <OrbitControls
                  target={[0, 0, 0]}
                  enablePan={false}
                  minDistance={0.1}
                  maxDistance={0.42}
                  dampingFactor={0.08}
                  enableDamping={!reducedMotion}
                />
              </Canvas>
            </div>

            {/* Canvas Overlay Controls */}
            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFaceDown((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C49A52] px-4 py-2 text-xs font-bold text-neutral-950 shadow-lg transition hover:bg-[#E6C987]"
                >
                  <FlipHorizontal2 className="h-4 w-4" />
                  {faceDown ? "Flip to Front" : "Flip to Back"}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoSpin((prev) => !prev)}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition",
                    autoSpin
                      ? "border-[#E6C987] bg-[#C49A52]/25 text-[#E6C987]"
                      : "border-white/15 bg-black/55 text-neutral-200 hover:bg-black/75"
                  ].join(" ")}
                >
                  <Orbit className="h-3.5 w-3.5" />
                  {autoSpin ? "Stop Spin" : "Turntable Spin"}
                </button>
              </div>

              <span className="rounded-lg border border-white/10 bg-black/60 px-2.5 py-1 text-[11px] text-neutral-300 backdrop-blur-md">
                Drag to inspect bevels · Scroll to zoom · Click card to flip
              </span>
            </div>
          </section>

          {/* Right Inspection Panel */}
          <aside className="flex flex-col gap-4 rounded-3xl border border-[#C49A52]/25 bg-[#17191C]/85 p-5 lg:col-span-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#E6C987]">
                Active Card Material
              </h2>
              <div className="mt-2 flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-bold text-white">{selectedCard.id}</p>
                  <p className="text-[11px] text-neutral-400">
                    {meta.isPower ? `Power Card · ${meta.roleTag}` : "Plain Winning Card"}
                  </p>
                </div>
                <span className="rounded-md bg-[#123B32] px-2 py-1 font-mono text-[10px] font-semibold text-[#E6C987]">
                  504×704 WebP
                </span>
              </div>
            </div>

            {/* Featured Power & Plain Cards */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#E6C987]">
                Quick Swap Benchmark Cards
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FEATURED_BENCHMARK_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedCardId(id)}
                    className={[
                      "rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold transition",
                      selectedCardId === id
                        ? "bg-[#C49A52] text-neutral-950"
                        : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
                    ].join(" ")}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>

            {/* Full 54-Card Selector */}
            <label className="flex flex-col gap-1.5 text-xs text-neutral-300">
              <span className="font-bold uppercase tracking-wider text-[#E6C987]">
                All 54 Deck Textures
              </span>
              <select
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
                className="rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2 font-mono text-xs text-white"
              >
                {ALL_CARDS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}
                  </option>
                ))}
              </select>
            </label>

            {/* Performance & Accessibility Toggles */}
            <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#E6C987]">
                Rendering &amp; Accessibility
              </h2>

              <button
                type="button"
                onClick={() => setHighQuality((prev) => !prev)}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs font-medium text-neutral-200 hover:bg-black/50"
              >
                <span className="inline-flex items-center gap-2">
                  <Eye className="h-3.5 w-3.5 text-[#E6C987]" />
                  Quality Preset
                </span>
                <span className="font-mono text-[#E6C987]">
                  {highQuality ? "HIGH (HDR + Shadows)" : "LOW-FX (Mobile Safe)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setReducedMotion((prev) => !prev)}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs font-medium text-neutral-200 hover:bg-black/50"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#E6C987]" />
                  Reduced Motion
                </span>
                <span className="font-mono text-[#E6C987]">
                  {reducedMotion ? "ON (Instant Flip)" : "OFF (Spring Flip)"}
                </span>
              </button>
            </div>

            {/* Verification Checklist */}
            <div className="mt-auto rounded-xl border border-[#123B32] bg-[#123B32]/30 p-3.5 text-[11px] leading-relaxed text-neutral-300">
              <p className="font-bold text-[#E6C987]">Benchmark Checklist</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>Front &amp; back UVs align cleanly inside the brass bevel with zero clipping.</li>
                <li>Rotating to the side reveals crisp metallic brass edge highlights.</li>
                <li>Back design reads cleanly when rotated 180° (no mirroring).</li>
                <li>Swapping any of the 54 cards updates instantaneously with 1 shared mesh.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}