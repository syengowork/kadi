"use client";

import {
  type Card,
  type Suit,
  type TurnDirection,
  SUITS,
  assertCardById,
  isJokerCard
} from "@kadi/game-engine";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import * as THREE from "three";
import { SUIT_THEMES, getSpecialCardMeta } from "@/components/cards/card-tokens";
import {
  KadiBombIcon,
  KadiDeckDrawIcon,
  KadiGaugeIcon,
  KadiHoloIcon,
  KadiRematchIcon
} from "@/components/icons/KadiIcons";
import { ArenaEnvironment3D } from "@/components/three/ArenaEnvironment3D";
import { type HologramMode, KadiTable3D } from "@/components/three/KadiTable3D";

const IS_DEV = process.env.NODE_ENV !== "production";

const SAMPLE_DISCARD_STACK: readonly Card[] = [
  assertCardById("5_CLUBS"),
  assertCardById("Q_HEARTS"),
  assertCardById("K_DIAMONDS"),
  assertCardById("A_SPADES"),
  assertCardById("JOKER_RED"),
  assertCardById("2_HEARTS")
];

const HOLO_OPTIONS: readonly {
  readonly id: HologramMode;
  readonly label: string;
}[] = [
  { id: "SURFACE_AND_FLOAT", label: "FLOAT" },
  { id: "SURFACE_ONLY", label: "TABLE" },
  { id: "OFF", label: "OFF" }
];

export function TablePreviewStage() {
  const [activeSuit, setActiveSuit] = useState<Suit>("SPADES");
  const [direction, setDirection] = useState<TurnDirection>(1);
  const [drawCount, setDrawCount] = useState<number>(36);
  const [bombCount, setBombCount] = useState<number>(0);
  const [discardCount, setDiscardCount] = useState<number>(4);
  const [hologramMode, setHologramMode] =
    useState<HologramMode>("SURFACE_AND_FLOAT");
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [highQuality, setHighQuality] = useState<boolean>(true);

  const visibleDiscards = SAMPLE_DISCARD_STACK.slice(0, discardCount);
  const topCard = visibleDiscards[visibleDiscards.length - 1]!;
  const topMeta = getSpecialCardMeta(topCard);
  const suitTheme = SUIT_THEMES[activeSuit];
  const accentColor = bombCount > 0 ? "#FF3B6B" : suitTheme.accent;

  const handleCycleTopCard = () => {
    const nextCount =
      discardCount >= SAMPLE_DISCARD_STACK.length ? 1 : discardCount + 1;
    setDiscardCount(nextCount);

    const nextTop = SAMPLE_DISCARD_STACK[nextCount - 1]!;
    if (!isJokerCard(nextTop)) {
      setActiveSuit(nextTop.suit);
    }
    if (nextTop.rank === "JOKER") {
      setBombCount(5);
    } else if (nextTop.rank === "2") {
      setBombCount(2);
    } else {
      setBombCount(0);
    }
  };

  return (
    <div className="fixed inset-0 flex h-full w-full flex-col overflow-hidden bg-[#06080D] text-[#E8E0D1] select-none">
      {/* Minimalist Top Bar (No Bulky Floating Ovals) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3.5 md:p-5">
        <div className="pointer-events-auto flex flex-col gap-0.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
            KADI · 3D TABLETOP PREVIEW
          </p>
          <div className="flex items-center gap-2 text-xs font-black text-white">
            <span style={{ color: accentColor }}>
              {isJokerCard(topCard) ? "★" : suitTheme.symbol}
            </span>
            <span>
              {isJokerCard(topCard)
                ? `${topCard.jokerColor} JOKER`
                : `${topCard.rank} of ${suitTheme.label}`}
            </span>
            <span className="font-mono text-[10px]" style={{ color: accentColor }}>
              {bombCount > 0 ? `BOMB +${bombCount}` : topMeta.roleTag}
            </span>
            <span className="font-mono text-[10px] text-neutral-400">
              · {direction === 1 ? "CW ↻" : "CCW ↺"}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <Link
            href="/table"
            className="rounded-md bg-[#C49A52] px-3 py-1.5 text-[11px] font-black text-neutral-950 transition hover:bg-[#E6C987]"
          >
            Play Arena
          </Link>
          <Link
            href="/card-3d"
            className="hidden rounded-md border border-white/12 bg-[#0B0E14]/75 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-200 backdrop-blur-sm transition hover:border-[#E6C987]/60 sm:inline-block"
          >
            3D Card
          </Link>
          <Link
            href="/cards-preview"
            className="hidden rounded-md border border-white/12 bg-[#0B0E14]/75 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-200 backdrop-blur-sm transition hover:border-[#E6C987]/60 sm:inline-block"
          >
            54 Cards
          </Link>
          {IS_DEV && (
            <Link
              href="/playground"
              className="hidden rounded-md border border-amber-400/35 bg-amber-500/12 px-2.5 py-1.5 font-mono text-[10px] font-bold text-amber-200 sm:inline-block"
            >
              DEV LAB
            </Link>
          )}
        </div>
      </header>

      {/* Fullscreen Three-Quarter Overhead 3D Arena (Matches Live ArenaStageLayer Lighting) */}
      <div className="h-full w-full">
        <Canvas
          shadows={highQuality ? "percentage" : false}
          dpr={highQuality ? [1, 1.75] : [1, 1.35]}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08
          }}
          camera={{ position: [0, 0.56, 0.62], fov: 38, near: 0.02, far: 25 }}
        >
          <color attach="background" args={["#070A12"]} />
          <fog attach="fog" args={["#090D17", 2.0, 4.8]} />

          <ambientLight intensity={0.38} color="#DCE4F2" />
          <hemisphereLight args={["#3C527A", "#241B12", 0.58]} />

          <spotLight
            position={[0, 1.32, 0.16]}
            angle={0.68}
            penumbra={0.85}
            intensity={3.1}
            distance={4.4}
            decay={1.45}
            color="#FFE6BF"
            castShadow={highQuality}
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
            shadow-bias={-0.0004}
          />

          <directionalLight
            position={[-0.9, 0.72, -1.1]}
            intensity={0.85}
            color="#7CB4FF"
          />

          <Suspense fallback={null}>
            {highQuality && (
              <Environment preset="night" environmentIntensity={0.38} />
            )}
          </Suspense>

          <ArenaEnvironment3D
            accentColor={accentColor}
            highQuality={highQuality}
            reducedMotion={reducedMotion}
          />

          <Suspense fallback={null}>
            <KadiTable3D
              discardCards={visibleDiscards}
              drawPileCount={drawCount}
              activeSuit={activeSuit}
              direction={direction}
              pendingBombCount={bombCount}
              hologramMode={hologramMode}
              reducedMotion={reducedMotion}
              onDrawClick={() =>
                setDrawCount((prev) => (prev > 0 ? Math.max(0, prev - 5) : 41))
              }
            />
          </Suspense>

          {highQuality && (
            <ContactShadows
              frames={1}
              resolution={128}
              position={[0, -0.678, 0]}
              opacity={0.7}
              scale={1.8}
              blur={2.4}
              far={0.85}
            />
          )}

          {highQuality && (
            <EffectComposer multisampling={0}>
              <Bloom
                mipmapBlur
                luminanceThreshold={1.22}
                intensity={0.44}
                radius={0.55}
              />
              <Vignette eskil={false} offset={0.24} darkness={0.42} />
            </EffectComposer>
          )}

          <OrbitControls
            target={[0, 0.03, 0]}
            enablePan={false}
            minDistance={0.42}
            maxDistance={1.45}
            minPolarAngle={0.28}
            maxPolarAngle={Math.PI / 2.15}
            enableDamping={!reducedMotion}
            dampingFactor={0.08}
          />
        </Canvas>
      </div>

      {/* Minimalist Bottom Preview Control Bar */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#0B0E14]/88 px-3 py-2 text-[11px] shadow-2xl backdrop-blur-md">
          {/* Suit Switcher */}
          <div className="flex items-center gap-1">
            {SUITS.map((suit) => {
              const theme = SUIT_THEMES[suit];
              const active = activeSuit === suit && bombCount === 0;
              return (
                <button
                  key={suit}
                  type="button"
                  onClick={() => {
                    setBombCount(0);
                    setActiveSuit(suit);
                  }}
                  className={[
                    "flex h-7 w-7 items-center justify-center rounded border text-sm font-black transition",
                    active
                      ? "border-[#E6C987] bg-white/12"
                      : "border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white"
                  ].join(" ")}
                  style={{ color: active ? theme.accent : undefined }}
                >
                  {theme.symbol}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCycleTopCard}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#C49A52]/40 bg-[#C49A52]/15 px-2.5 font-mono text-[10px] font-bold text-[#E6C987] transition hover:bg-[#C49A52]/25"
          >
            <KadiDeckDrawIcon className="h-3.5 w-3.5" />
            {topCard.id}
          </button>

          <button
            type="button"
            onClick={() => setDirection((d) => (d === 1 ? -1 : 1))}
            className="inline-flex h-7 items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 font-mono text-[10px] font-bold text-neutral-200 transition hover:border-[#E6C987]/60"
          >
            <KadiRematchIcon className="h-3.5 w-3.5 text-[#E6C987]" />
            {direction === 1 ? "CW" : "CCW"}
          </button>

          <button
            type="button"
            onClick={() => setBombCount((b) => (b === 0 ? 5 : 0))}
            className={[
              "inline-flex h-7 items-center gap-1 rounded border px-2.5 font-mono text-[10px] font-bold transition",
              bombCount > 0
                ? "border-rose-400 bg-rose-500/25 text-rose-200"
                : "border-white/12 bg-white/5 text-neutral-200 hover:border-rose-400/50"
            ].join(" ")}
          >
            <KadiBombIcon className="h-3.5 w-3.5 text-rose-400" />
            {bombCount > 0 ? `+${bombCount}` : "BOMB"}
          </button>

          {/* 3-Way Hologram Selector */}
          <div className="flex items-center gap-0.5 rounded border border-white/12 bg-black/40 p-0.5">
            <KadiHoloIcon className="mx-1 h-3.5 w-3.5 text-sky-400" />
            {HOLO_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHologramMode(opt.id)}
                className={[
                  "rounded px-1.5 py-0.5 font-mono text-[9px] font-bold transition",
                  hologramMode === opt.id
                    ? "bg-sky-400 text-neutral-950"
                    : "text-neutral-400 hover:text-white"
                ].join(" ")}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHighQuality((q) => !q)}
            className="inline-flex h-7 items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 font-mono text-[10px] font-bold text-[#E6C987] transition hover:border-[#E6C987]/60"
          >
            <KadiGaugeIcon className="h-3.5 w-3.5" />
            {highQuality ? "HIGH" : "LOW-FX"}
          </button>

          <button
            type="button"
            onClick={() => setReducedMotion((m) => !m)}
            className="inline-flex h-7 items-center gap-1 rounded border border-white/12 bg-white/5 px-2 font-mono text-[10px] font-bold text-neutral-300 transition hover:text-white"
          >
            <Sparkles className="h-3 w-3 text-[#E6C987]" />
            {reducedMotion ? "STATIC" : "MOTION"}
          </button>
        </div>
      </footer>
    </div>
  );
}