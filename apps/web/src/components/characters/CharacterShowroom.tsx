"use client";

import { type Suit, SUITS } from "@kadi/game-engine";
import { ContactShadows, Environment, Grid, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Eye, Grid3X3, Orbit, RotateCw, Sparkles, Target } from "lucide-react";
import Link from "next/link";
import { Suspense, useRef, useState } from "react";
import * as THREE from "three";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import {
  CHARACTER_ANIMATION_STATES,
  type CharacterAnimationState,
  OpponentCharacter3D
} from "./OpponentCharacter3D";
import {
  CHARACTER_SKINS,
  CHARACTER_SKIN_IDS,
  type CharacterSkinId
} from "./character-skins";

type CameraAnglePreset = "FRONT" | "THREE_QUARTER" | "SIDE" | "REAR";

const CAMERA_PRESETS: Readonly<
  Record<
    CameraAnglePreset,
    { readonly label: string; readonly lineup: readonly [number, number, number]; readonly single: readonly [number, number, number] }
  >
> = {
  FRONT: {
    label: "Front",
    lineup: [0, 0.16, 0.92],
    single: [0, 0.14, 0.42]
  },
  THREE_QUARTER: {
    label: "3/4 Lounge",
    lineup: [0.46, 0.24, 0.84],
    single: [0.24, 0.18, 0.36]
  },
  SIDE: {
    label: "Side",
    lineup: [0.95, 0.16, 0.08],
    single: [0.42, 0.14, 0.02]
  },
  REAR: {
    label: "Rear",
    lineup: [0, 0.18, -0.92],
    single: [0, 0.15, -0.42]
  }
};

function ShowroomCameraRig({
  targetPosition,
  triggerToken,
  reducedMotion
}: {
  readonly targetPosition: readonly [number, number, number];
  readonly triggerToken: number;
  readonly reducedMotion: boolean;
}) {
  const activeRef = useRef<boolean>(false);
  const lastTokenRef = useRef<number>(triggerToken);
  const goalRef = useRef<THREE.Vector3>(new THREE.Vector3(...targetPosition));

  useFrame((state, delta) => {
    if (lastTokenRef.current !== triggerToken) {
      lastTokenRef.current = triggerToken;
      goalRef.current.set(targetPosition[0], targetPosition[1], targetPosition[2]);
      activeRef.current = true;
    }

    if (!activeRef.current) return;

    const cam = state.camera;
    if (reducedMotion) {
      cam.position.copy(goalRef.current);
      activeRef.current = false;
      return;
    }

    const step = 1 - Math.exp(-8 * Math.min(delta, 0.05));
    cam.position.lerp(goalRef.current, step);
    if (cam.position.distanceTo(goalRef.current) < 0.005) {
      cam.position.copy(goalRef.current);
      activeRef.current = false;
    }
  });

  return null;
}

function TurntableCharacterSlot({
  skinId,
  position,
  animState,
  accentColor,
  wireframe,
  showAnchors,
  autoSpin,
  reducedMotion
}: {
  readonly skinId: CharacterSkinId;
  readonly position: readonly [number, number, number];
  readonly animState: CharacterAnimationState;
  readonly accentColor: string;
  readonly wireframe: boolean;
  readonly showAnchors: boolean;
  readonly autoSpin: boolean;
  readonly reducedMotion: boolean;
}) {
  const spinRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const grp = spinRef.current;
    if (!grp) return;
    if (autoSpin && !reducedMotion) {
      grp.rotation.y += Math.min(delta, 0.05) * 0.65;
    } else if (!autoSpin) {
      grp.rotation.y += (0 - grp.rotation.y) * Math.min(1, delta * 8);
    }
  });

  const skin = CHARACTER_SKINS[skinId];

  return (
    <group position={[position[0], position[1], position[2]]}>
      {/* Neutral Showroom Pedestal Plinth */}
      <mesh position={[0, -0.012, 0]} receiveShadow>
        <cylinderGeometry args={[0.095, 0.105, 0.024, 24]} />
        <meshStandardMaterial color="#171B22" roughness={0.55} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.088, 0.094, 32]} />
        <meshStandardMaterial
          color={skin.swatchAccent}
          emissive={skin.swatchAccent}
          emissiveIntensity={0.45}
          roughness={0.3}
          metalness={0.85}
        />
      </mesh>

      <group ref={spinRef}>
        <OpponentCharacter3D
          skinId={skinId}
          isActiveTurn={animState === "YOUR_TURN"}
          hasDeclaredKadi={animState === "KADI"}
          isWinner={animState === "VICTORY"}
          isDefeated={animState === "DEFEAT"}
          accentColor={accentColor}
          overrideState={animState}
          wireframe={wireframe}
          showAnchors={showAnchors}
          reducedMotion={reducedMotion}
        />
      </group>
    </group>
  );
}

export function CharacterShowroom() {
  const [focusSkin, setFocusSkin] = useState<CharacterSkinId | "ALL">("ALL");
  const [animState, setAnimState] = useState<CharacterAnimationState>("IDLE");
  const [cameraPreset, setCameraPreset] = useState<CameraAnglePreset>("FRONT");
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [activeSuit, setActiveSuit] = useState<Suit>("SPADES");
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [showAnchors, setShowAnchors] = useState<boolean>(true);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const accentColor = SUIT_THEMES[activeSuit].accent;

  const visibleSkins: readonly CharacterSkinId[] =
    focusSkin === "ALL" ? CHARACTER_SKIN_IDS : [focusSkin];

  const cameraTargetPos =
    focusSkin === "ALL"
      ? CAMERA_PRESETS[cameraPreset].lineup
      : CAMERA_PRESETS[cameraPreset].single;

  const handleSelectCameraPreset = (preset: CameraAnglePreset) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleSelectFocus = (skin: CharacterSkinId | "ALL") => {
    setFocusSkin(skin);
    setCameraTrigger((n) => n + 1);
  };

  return (
    <div className="min-h-dvh bg-[#0B0E14] text-[#E8E0D1]">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 md:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C49A52]/25 bg-[#141820]/90 p-4 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#C49A52]/50 bg-[#C49A52]/15 px-3 py-0.5 text-[11px] font-bold tracking-[0.2em] text-[#E6C987]">
                CHARACTER SHOWROOM · PLAYER_CHARACTERS.GLB
              </span>
              <span className="font-mono text-xs text-neutral-400">
                Normalized 0.205m · Articulated Pivots + Anchors
              </span>
            </div>
            <h1 className="mt-1.5 text-xl font-black tracking-tight text-white md:text-2xl">
              Nairobi Lounge Low-Poly Character Inspector
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/table"
              className="rounded-xl bg-[#C49A52] px-4 py-2 text-xs font-bold text-neutral-950 transition hover:bg-[#E6C987]"
            >
              Open 3D Table Arena
            </Link>
            <Link
              href="/card-3d"
              className="rounded-xl border border-neutral-700 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-500 hover:text-white"
            >
              3D Card Benchmark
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
          {/* 3D Neutral Studio Canvas */}
          <section className="relative overflow-hidden rounded-3xl border border-[#C49A52]/30 bg-[#10141C] shadow-2xl lg:col-span-8">
            <div className="h-[520px] w-full md:h-[600px]">
              <Canvas
                shadows="percentage"
                dpr={[1, 2]}
                gl={{
                  antialias: true,
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.05
                }}
                camera={{ position: [0, 0.16, 0.92], fov: 34, near: 0.02, far: 15 }}
              >
                <color attach="background" args={["#11151E"]} />

                {/* Neutral 3-Point Studio Lighting Rig */}
                <ambientLight intensity={0.45} color="#EEF2F8" />
                <hemisphereLight args={["#DDE6F5", "#242830", 0.55]} />
                <directionalLight
                  position={[1.2, 1.8, 1.4]}
                  intensity={1.7}
                  color="#FFF4E4"
                  castShadow
                  shadow-mapSize-width={1024}
                  shadow-mapSize-height={1024}
                />
                <directionalLight
                  position={[-1.4, 1.1, -1.2]}
                  intensity={0.85}
                  color="#8CC0FF"
                />
                <directionalLight
                  position={[0, 0.6, -1.6]}
                  intensity={0.65}
                  color="#E6C987"
                />

                <Suspense fallback={null}>
                  <Environment preset="studio" environmentIntensity={0.35} />
                </Suspense>

                <Grid
                  position={[0, -0.024, 0]}
                  args={[4, 4]}
                  cellSize={0.08}
                  cellThickness={0.6}
                  cellColor="#252C38"
                  sectionSize={0.32}
                  sectionThickness={1.1}
                  sectionColor="#4A5568"
                  fadeDistance={2.8}
                />

                <Suspense fallback={null}>
                  {visibleSkins.map((skinId, idx) => {
                    const spacing = 0.25;
                    const x =
                      visibleSkins.length === 1
                        ? 0
                        : (idx - (visibleSkins.length - 1) / 2) * spacing;
                    return (
                      <TurntableCharacterSlot
                        key={skinId}
                        skinId={skinId}
                        position={[x, 0, 0]}
                        animState={animState}
                        accentColor={accentColor}
                        wireframe={wireframe}
                        showAnchors={showAnchors}
                        autoSpin={autoSpin}
                        reducedMotion={reducedMotion}
                      />
                    );
                  })}
                </Suspense>

                <ContactShadows
                  position={[0, -0.023, 0]}
                  opacity={0.55}
                  scale={2.2}
                  blur={2.1}
                  far={0.5}
                />

                <ShowroomCameraRig
                  targetPosition={cameraTargetPos}
                  triggerToken={cameraTrigger}
                  reducedMotion={reducedMotion}
                />

                <OrbitControls
                  target={[0, 0.1, 0]}
                  enablePan={false}
                  minDistance={0.26}
                  maxDistance={1.65}
                  enableDamping={!reducedMotion}
                  dampingFactor={0.08}
                />
              </Canvas>
            </div>

            {/* Bottom Camera & Viewport Controls */}
            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                {(Object.keys(CAMERA_PRESETS) as CameraAnglePreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectCameraPreset(preset)}
                    className={[
                      "rounded-lg border px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-md transition",
                      cameraPreset === preset
                        ? "border-[#E6C987] bg-[#C49A52] text-neutral-950"
                        : "border-white/15 bg-black/60 text-neutral-200 hover:bg-black/80"
                    ].join(" ")}
                  >
                    {CAMERA_PRESETS[preset].label}
                  </button>
                ))}
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className={[
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-md",
                    autoSpin
                      ? "border-[#E6C987] bg-[#C49A52]/25 text-[#E6C987]"
                      : "border-white/15 bg-black/60 text-neutral-200"
                  ].join(" ")}
                >
                  <Orbit className="h-3.5 w-3.5" />
                  Spin
                </button>
                <button
                  type="button"
                  onClick={() => setWireframe((w) => !w)}
                  className={[
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-md",
                    wireframe
                      ? "border-sky-400 bg-sky-500/25 text-sky-200"
                      : "border-white/15 bg-black/60 text-neutral-200"
                  ].join(" ")}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Wireframe
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnchors((a) => !a)}
                  className={[
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-md",
                    showAnchors
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                      : "border-white/15 bg-black/60 text-neutral-200"
                  ].join(" ")}
                >
                  <Target className="h-3.5 w-3.5" />
                  Anchors
                </button>
              </div>
            </div>
          </section>

          {/* Right Inspection Panel */}
          <aside className="flex flex-col gap-4 rounded-3xl border border-[#C49A52]/25 bg-[#141820]/90 p-5 lg:col-span-4">
            {/* 1. Lineup / Single Skin Focus */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#E6C987]">
                Character Roster (4 Skins)
              </h2>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectFocus("ALL")}
                  className={[
                    "flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition",
                    focusSkin === "ALL"
                      ? "border-[#E6C987] bg-[#C49A52]/25 text-white"
                      : "border-white/10 bg-black/30 text-neutral-300 hover:border-white/25"
                  ].join(" ")}
                >
                  <span>Side-by-Side Lineup (All 4)</span>
                  <Eye className="h-3.5 w-3.5 text-[#E6C987]" />
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  {CHARACTER_SKIN_IDS.map((skinId) => {
                    const skin = CHARACTER_SKINS[skinId];
                    const active = focusSkin === skinId;
                    return (
                      <button
                        key={skinId}
                        type="button"
                        onClick={() => handleSelectFocus(skinId)}
                        className={[
                          "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition",
                          active
                            ? "border-[#E6C987] bg-[#C49A52]/25 text-white"
                            : "border-white/10 bg-black/30 text-neutral-300 hover:border-white/25"
                        ].join(" ")}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-black"
                          style={{
                            backgroundColor: skin.swatchPrimary,
                            borderColor: skin.swatchAccent,
                            color: skin.swatchAccent
                          }}
                        >
                          {skin.badgeGlyph}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-[11px] font-bold text-white">
                            {skin.name}
                          </p>
                          <p className="truncate text-[9px] text-neutral-400">
                            {skin.vibe}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. Animation Contract Tester */}
            <div className="border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#E6C987]">
                  Animation Contract (10 States)
                </h2>
                <RotateCw className="h-3.5 w-3.5 text-neutral-400" />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {CHARACTER_ANIMATION_STATES.map((stateName) => (
                  <button
                    key={stateName}
                    type="button"
                    onClick={() => setAnimState(stateName)}
                    className={[
                      "rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition",
                      animState === stateName
                        ? "border-[#E6C987] bg-[#C49A52] text-neutral-950"
                        : "border-white/10 bg-black/35 text-neutral-300 hover:bg-black/60"
                    ].join(" ")}
                  >
                    {stateName}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Reactive Visor Suit Tint + Accessibility */}
            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#E6C987]">
                  Reactive Accent Tint
                </span>
                <div className="flex gap-1">
                  {SUITS.map((suit) => {
                    const theme = SUIT_THEMES[suit];
                    return (
                      <button
                        key={suit}
                        type="button"
                        onClick={() => setActiveSuit(suit)}
                        className={[
                          "rounded-md border px-2 py-1 text-xs font-bold",
                          activeSuit === suit
                            ? "border-[#E6C987] bg-white/15"
                            : "border-white/10 bg-black/35"
                        ].join(" ")}
                        style={{ color: theme.accent }}
                      >
                        {theme.symbol}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReducedMotion((m) => !m)}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-neutral-200 hover:bg-black/50"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#E6C987]" />
                  Reduced Motion
                </span>
                <span className="font-mono text-[#E6C987]">
                  {reducedMotion ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            {/* 4. Anchor Color Legend */}
            <div className="mt-auto rounded-xl border border-white/10 bg-black/30 p-3 text-[11px] leading-relaxed text-neutral-300">
              <p className="font-bold text-[#E6C987]">Anchor Gizmo Legend</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <span className="text-emerald-400">● CardFanAnchor</span>
                <span className="text-rose-400">● ReactionAnchor</span>
                <span className="text-sky-400">● NameplateAnchor</span>
                <span className="text-amber-300">● SeatAnchor</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}