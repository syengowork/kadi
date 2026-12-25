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
import { ArrowLeftRight, Flame, Layers, Radio, Sparkles } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import * as THREE from "three";
import { SUIT_THEMES, getSpecialCardMeta } from "@/components/cards/card-tokens";
import { ArenaEnvironment3D } from "@/components/three/ArenaEnvironment3D";
import { type HologramMode, KadiTable3D } from "@/components/three/KadiTable3D";

const SAMPLE_DISCARD_STACK: readonly Card[] = [
  assertCardById("5_CLUBS"),
  assertCardById("Q_HEARTS"),
  assertCardById("K_DIAMONDS"),
  assertCardById("A_SPADES"),
  assertCardById("JOKER_RED"),
  assertCardById("2_HEARTS")
];

const HOLO_MODE_ORDER: readonly HologramMode[] = [
  "SURFACE_AND_FLOAT",
  "SURFACE_ONLY",
  "OFF"
];

const HOLO_MODE_LABEL: Readonly<Record<HologramMode, string>> = {
  SURFACE_AND_FLOAT: "Holo: Surface + Float",
  SURFACE_ONLY: "Holo: Surface Only",
  OFF: "Holo: OFF"
};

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

  const handleCycleHoloMode = () => {
    const idx = HOLO_MODE_ORDER.indexOf(hologramMode);
    const next = HOLO_MODE_ORDER[(idx + 1) % HOLO_MODE_ORDER.length]!;
    setHologramMode(next);
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-[#06080D] text-[#E8E0D1]">
      {/* Top Floating Lounge HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-4 md:p-5">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#C49A52]/30 bg-[#14171D]/80 px-4 py-2.5 shadow-xl backdrop-blur-md">
          <div>
            <p className="text-[10px] font-bold tracking-[0.22em] text-[#E6C987]">
              NAIROBI MIDNIGHT LOUNGE · HOLOGRAPHIC ARENA
            </p>
            <h1 className="text-sm font-black tracking-tight text-white md:text-base">
              KADI 3D Tabletop &amp; Surface Holo-Projector
            </h1>
          </div>
        </div>

        {/* Crisp Diegetic Top-Card Status Pill */}
        <div
          className="pointer-events-auto flex items-center gap-3 rounded-2xl border bg-[#11141A]/85 px-4 py-2 shadow-xl backdrop-blur-md"
          style={{ borderColor: `${accentColor}66` }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl text-lg font-black"
            style={{
              backgroundColor: `${accentColor}24`,
              color: accentColor
            }}
          >
            {isJokerCard(topCard) ? "★" : suitTheme.symbol}
          </span>
          <div className="leading-tight">
            <p className="text-[10px] font-bold tracking-widest text-neutral-400">
              ON TABLE · {direction === 1 ? "CLOCKWISE" : "COUNTER-CW"}
            </p>
            <p className="text-xs font-black text-white">
              {isJokerCard(topCard)
                ? `${topCard.jokerColor} JOKER`
                : `${topCard.rank} of ${suitTheme.label}`}
              <span className="ml-2 font-mono text-[11px]" style={{ color: accentColor }}>
                {bombCount > 0 ? `BOMB +${bombCount}` : topMeta.roleTag}
              </span>
            </p>
          </div>
        </div>

        <div className="pointer-events-auto hidden flex-wrap items-center gap-2 sm:flex">
          <Link
            href="/card-3d"
            className="rounded-xl border border-white/15 bg-[#14171D]/80 px-3 py-2 text-xs font-semibold text-neutral-200 backdrop-blur-md hover:border-[#C49A52]/60"
          >
            3D Card
          </Link>
          <Link
            href="/cards-preview"
            className="rounded-xl border border-white/15 bg-[#14171D]/80 px-3 py-2 text-xs font-semibold text-neutral-200 backdrop-blur-md hover:border-[#C49A52]/60"
          >
            54-Card System
          </Link>
          <Link
            href="/playground"
            className="rounded-xl border border-white/15 bg-[#14171D]/80 px-3 py-2 text-xs font-semibold text-neutral-200 backdrop-blur-md hover:border-[#C49A52]/60"
          >
            Playground
          </Link>
        </div>
      </header>

      {/* Fullscreen Three-Quarter Overhead 3D Arena */}
      <div className="h-dvh w-full">
        <Canvas
          shadows={highQuality}
          dpr={highQuality ? [1, 2] : [1, 1.25]}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08
          }}
          camera={{ position: [0, 0.56, 0.6], fov: 37, near: 0.02, far: 25 }}
        >
          <color attach="background" args={["#070A12"]} />
          <fog attach="fog" args={["#090D17", 2.0, 4.8]} />

          <ambientLight intensity={0.28} color="#DCE2EE" />
          <hemisphereLight args={["#2A3958", "#18130E", 0.34]} />

          <spotLight
            position={[0, 1.32, 0.16]}
            angle={0.62}
            penumbra={0.8}
            intensity={3.6}
            distance={4.0}
            decay={1.5}
            color="#FFE6BF"
            castShadow={highQuality}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-bias={-0.0003}
          />

          <directionalLight
            position={[-0.9, 0.72, -1.1]}
            intensity={0.65}
            color="#6EA8FF"
          />

          <pointLight
            position={[1.3, 0.45, -1.1]}
            intensity={1.1}
            distance={4.2}
            color="#E8A94B"
          />

          <pointLight
            position={[0.095, 0.22, 0.012]}
            intensity={bombCount > 0 ? 1.15 : 0.48}
            distance={0.95}
            color={accentColor}
          />

          <Suspense fallback={null}>
            {highQuality && (
              <Environment preset="night" environmentIntensity={0.34} />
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
              position={[0, -0.678, 0]}
              opacity={0.7}
              scale={1.8}
              blur={2.6}
              far={0.85}
            />
          )}

          {highQuality && (
            <EffectComposer multisampling={0}>
              <Bloom
                mipmapBlur
                luminanceThreshold={1.08}
                intensity={0.68}
                radius={0.58}
              />
              <Vignette eskil={false} offset={0.24} darkness={0.44} />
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

      {/* Bottom Interactive Preview Dock */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-4">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#C49A52]/30 bg-[#14171D]/90 px-4 py-2.5 text-xs shadow-2xl backdrop-blur-md">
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
                    "rounded-lg border px-2.5 py-1.5 font-semibold transition",
                    active
                      ? "border-[#E6C987] bg-white/15 text-white"
                      : "border-white/10 bg-black/35 text-neutral-300 hover:bg-black/60"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C49A52]/40 bg-[#C49A52]/15 px-3 py-1.5 font-semibold text-[#E6C987] hover:bg-[#C49A52]/25"
          >
            <Layers className="h-3.5 w-3.5" />
            Next Card: {topCard.id}
          </button>

          <button
            type="button"
            onClick={() => setDirection((d) => (d === 1 ? -1 : 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/35 px-3 py-1.5 font-semibold text-neutral-200 hover:bg-black/60"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#E6C987]" />
            {direction === 1 ? "CW" : "CCW"}
          </button>

          <button
            type="button"
            onClick={() => setBombCount((b) => (b === 0 ? 5 : 0))}
            className={[
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition",
              bombCount > 0
                ? "border-rose-400 bg-rose-500/25 text-rose-200"
                : "border-white/15 bg-black/35 text-neutral-200 hover:bg-black/60"
            ].join(" ")}
          >
            <Flame className="h-3.5 w-3.5 text-rose-400" />
            {bombCount > 0 ? `Bomb +${bombCount}` : "Bomb"}
          </button>

          <button
            type="button"
            onClick={handleCycleHoloMode}
            className={[
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition",
              hologramMode !== "OFF"
                ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                : "border-white/15 bg-black/35 text-neutral-400"
            ].join(" ")}
          >
            <Radio className="h-3.5 w-3.5" />
            {HOLO_MODE_LABEL[hologramMode]}
          </button>

          <button
            type="button"
            onClick={() => setHighQuality((q) => !q)}
            className="rounded-lg border border-white/15 bg-black/35 px-3 py-1.5 font-mono text-[#E6C987] hover:bg-black/60"
          >
            {highQuality ? "HIGH" : "LOW-FX"}
          </button>

          <button
            type="button"
            onClick={() => setReducedMotion((m) => !m)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-neutral-300 hover:bg-black/60"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E6C987]" />
            {reducedMotion ? "Static" : "Motion"}
          </button>
        </div>
      </footer>
    </div>
  );
}