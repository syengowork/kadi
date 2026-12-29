"use client";

import { type Suit, SUITS } from "@kadi/game-engine";
import { ContactShadows, Environment, Grid, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Eye,
  Grid3X3,
  Orbit,
  RotateCw,
  Sparkles,
  Target
} from "lucide-react";
import Link from "next/link";
import { Suspense, useCallback, useRef, useState } from "react";
import * as THREE from "three";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { usePageVisibility } from "@/components/table/arena/hooks/usePageVisibility";
import { CharacterFacePortrait } from "./CharacterFacePortrait";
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
    {
      readonly label: string;
      readonly lineup: readonly [number, number, number];
      readonly single: readonly [number, number, number];
    }
  >
> = {
  FRONT: {
    label: "Front",
    lineup: [0, 0.17, 1.14],
    single: [0, 0.14, 0.42]
  },
  THREE_QUARTER: {
    label: "3/4 Lounge",
    lineup: [0.54, 0.26, 1.02],
    single: [0.24, 0.18, 0.36]
  },
  SIDE: {
    label: "Side",
    lineup: [1.12, 0.17, 0.08],
    single: [0.42, 0.14, 0.02]
  },
  REAR: {
    label: "Rear",
    lineup: [0, 0.19, -1.14],
    single: [0, 0.15, -0.42]
  }
};

function ShowroomCameraRig({
  targetPosition,
  triggerToken,
  cancelToken,
  reducedMotion
}: {
  readonly targetPosition: readonly [number, number, number];
  readonly triggerToken: number;
  readonly cancelToken: number;
  readonly reducedMotion: boolean;
}) {
  const activeRef = useRef<boolean>(false);
  const lastTriggerRef = useRef<number>(triggerToken);
  const lastCancelRef = useRef<number>(cancelToken);
  const goalRef = useRef<THREE.Vector3>(new THREE.Vector3(...targetPosition));

  useFrame((state, delta) => {
    if (lastTriggerRef.current !== triggerToken) {
      lastTriggerRef.current = triggerToken;
      goalRef.current.set(
        targetPosition[0],
        targetPosition[1],
        targetPosition[2]
      );
      activeRef.current = true;
    }

    if (lastCancelRef.current !== cancelToken) {
      lastCancelRef.current = cancelToken;
      activeRef.current = false;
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
    const clamped = Math.min(delta, 0.05);
    if (autoSpin && !reducedMotion) {
      grp.rotation.y += clamped * 0.65;
    } else if (!autoSpin) {
      grp.rotation.y += (0 - grp.rotation.y) * Math.min(1, clamped * 8);
    }
  });

  const skin = CHARACTER_SKINS[skinId];
  const ringColor = skin.reactiveAccent
    ? animState === "BOMBED"
      ? "#FF3B6B"
      : animState === "KADI" || animState === "VICTORY"
        ? "#F5C451"
        : accentColor
    : skin.swatchAccent;

  return (
    <group position={[position[0], position[1], position[2]]}>
      <mesh position={[0, -0.012, 0]} receiveShadow>
        <cylinderGeometry args={[0.092, 0.102, 0.024, 24]} />
        <meshStandardMaterial color="#141820" roughness={0.55} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.085, 0.091, 32]} />
        <meshStandardMaterial
          color={ringColor}
          emissive={ringColor}
          emissiveIntensity={0.48}
          roughness={0.3}
          metalness={0.85}
        />
      </mesh>

      <group ref={spinRef}>
        <Suspense fallback={null}>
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
        </Suspense>
      </group>
    </group>
  );
}

export function CharacterShowroom() {
  const prefersReducedMotion = useReducedMotion();
  const isPageVisible = usePageVisibility();
  const [reducedMotionOverride, setReducedMotionOverride] = useState<boolean | null>(
    null
  );
  const reducedMotion = reducedMotionOverride ?? Boolean(prefersReducedMotion);

  const [focusSkin, setFocusSkin] = useState<CharacterSkinId | "ALL">("ALL");
  const [animState, setAnimState] = useState<CharacterAnimationState>("IDLE");
  const [cameraPreset, setCameraPreset] = useState<CameraAnglePreset>("FRONT");
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [cancelCameraToken, setCancelCameraToken] = useState<number>(0);
  const [activeSuit, setActiveSuit] = useState<Suit>("SPADES");
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [showAnchors, setShowAnchors] = useState<boolean>(false);

  const accentColor = SUIT_THEMES[activeSuit].accent;
  const totalSkins = CHARACTER_SKIN_IDS.length;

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

  const handleOrbitStart = useCallback(() => {
    setCancelCameraToken((n) => n + 1);
  }, []);

  const focusedSkinMeta = focusSkin === "ALL" ? null : CHARACTER_SKINS[focusSkin];

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-[#06080D] pt-[max(0.85rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-[#E8E0D1] md:px-6 md:py-6">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 48% at 50% 8%, rgba(18, 59, 50, 0.34) 0%, rgba(11, 22, 34, 0.25) 48%, rgba(6, 8, 13, 0.98) 100%)"
        }}
      />
      <div
        aria-hidden="true"
        className="bg-monarch-lattice pointer-events-none fixed inset-0 opacity-50"
      />

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 border-t-2 border-t-[#C49A52] bg-[#0B0E14]/92 p-4 shadow-xl backdrop-blur-lg">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Back to Home"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 transition hover:border-[#E6C987]/65 hover:text-[#E6C987]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="leading-tight">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
                  CHARACTER SHOWROOM
                </span>
                <span className="hidden font-mono text-[9.5px] text-neutral-500 sm:inline">
                  {totalSkins} Skins · 0.205m Rig
                </span>
              </div>
              <h1 className="mt-0.5 font-serif text-lg font-black tracking-wide text-white md:text-xl">
                Nairobi Lounge Roster
              </h1>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            <Link
              href="/table"
              className="rounded-md bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-3.5 py-1.5 font-mono text-[10.5px] font-black uppercase tracking-wider text-neutral-950 transition hover:brightness-110"
            >
              3D Table
            </Link>
            <Link
              href="/card-3d"
              className="rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 transition hover:border-[#E6C987]/60 hover:text-white"
            >
              3D Card
            </Link>
            <Link
              href="/cards-preview"
              className="rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 transition hover:border-[#E6C987]/60 hover:text-white"
            >
              54 Cards
            </Link>
            <Link
              href="/playground"
              className="rounded-md border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 transition hover:border-[#E6C987]/60 hover:text-white"
            >
              Playground
            </Link>
          </nav>
        </header>

        <div className="grid gap-4 lg:grid-cols-12">
          <section className="relative overflow-hidden rounded-xl border border-white/12 border-t-[#C49A52]/60 bg-[#0B0F16] shadow-2xl lg:col-span-8">
            <div className="h-[460px] w-full sm:h-[540px] lg:h-[600px]">
              <Canvas
                frameloop={isPageVisible ? "always" : "never"}
                shadows="percentage"
                dpr={[1, 1.5]}
                gl={{
                  antialias: true,
                  powerPreference: "default",
                  stencil: false,
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.05
                }}
                camera={{ position: [0, 0.17, 1.14], fov: 34, near: 0.02, far: 15 }}
              >
                <color attach="background" args={["#0D121B"]} />

                <ambientLight intensity={0.46} color="#EEF2F8" />
                <hemisphereLight args={["#DDE6F5", "#242830", 0.55]} />
                <directionalLight
                  position={[1.2, 1.8, 1.4]}
                  intensity={1.7}
                  color="#FFF4E4"
                  castShadow
                  shadow-mapSize-width={512}
                  shadow-mapSize-height={512}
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
                  <Environment
                    preset="studio"
                    resolution={64}
                    frames={1}
                    environmentIntensity={0.35}
                  />
                </Suspense>

                <Grid
                  position={[0, -0.024, 0]}
                  args={[4, 4]}
                  cellSize={0.08}
                  cellThickness={0.6}
                  cellColor="#1E2633"
                  sectionSize={0.32}
                  sectionThickness={1.1}
                  sectionColor="#3C4759"
                  fadeDistance={2.8}
                />

                {visibleSkins.map((skinId, idx) => {
                  const spacing = 0.23;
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

                <ContactShadows
                  frames={1}
                  resolution={128}
                  position={[0, -0.023, 0]}
                  opacity={0.55}
                  scale={2.4}
                  blur={2.1}
                  far={0.5}
                />

                <ShowroomCameraRig
                  targetPosition={cameraTargetPos}
                  triggerToken={cameraTrigger}
                  cancelToken={cancelCameraToken}
                  reducedMotion={reducedMotion}
                />

                <OrbitControls
                  target={[0, 0.1, 0]}
                  enablePan={false}
                  minDistance={0.26}
                  maxDistance={1.9}
                  enableDamping={!reducedMotion}
                  dampingFactor={0.08}
                  onStart={handleOrbitStart}
                />
              </Canvas>
            </div>

            <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase tracking-wider">
              <span className="rounded border border-white/12 bg-[#0B0E14]/82 px-2 py-1 text-[#E6C987] backdrop-blur-sm">
                {focusSkin === "ALL"
                  ? `${totalSkins}-Skin Lineup`
                  : CHARACTER_SKINS[focusSkin].name}
              </span>
              <span className="rounded border border-white/12 bg-[#0B0E14]/82 px-2 py-1 text-neutral-300 backdrop-blur-sm">
                {animState}
              </span>
            </div>

            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1">
                {(Object.keys(CAMERA_PRESETS) as CameraAnglePreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={cameraPreset === preset}
                    onClick={() => handleSelectCameraPreset(preset)}
                    className={[
                      "rounded-md border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition",
                      cameraPreset === preset
                        ? "border-[#E6C987] bg-[#C49A52] text-neutral-950"
                        : "border-white/12 bg-[#0B0E14]/75 text-neutral-200 hover:border-[#E6C987]/55"
                    ].join(" ")}
                  >
                    {CAMERA_PRESETS[preset].label}
                  </button>
                ))}
              </div>

              <div className="pointer-events-auto flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={autoSpin}
                  onClick={() => setAutoSpin((s) => !s)}
                  className={[
                    "inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase backdrop-blur-md transition",
                    autoSpin
                      ? "border-[#E6C987] bg-[#C49A52]/25 text-[#E6C987]"
                      : "border-white/12 bg-[#0B0E14]/75 text-neutral-200 hover:border-white/30"
                  ].join(" ")}
                >
                  <Orbit className="h-3.5 w-3.5" />
                  Spin
                </button>
                <button
                  type="button"
                  aria-pressed={wireframe}
                  onClick={() => setWireframe((w) => !w)}
                  className={[
                    "inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase backdrop-blur-md transition",
                    wireframe
                      ? "border-sky-400 bg-sky-500/25 text-sky-200"
                      : "border-white/12 bg-[#0B0E14]/75 text-neutral-200 hover:border-white/30"
                  ].join(" ")}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Wire
                </button>
                <button
                  type="button"
                  aria-pressed={showAnchors}
                  onClick={() => setShowAnchors((a) => !a)}
                  className={[
                    "inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase backdrop-blur-md transition",
                    showAnchors
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                      : "border-white/12 bg-[#0B0E14]/75 text-neutral-200 hover:border-white/30"
                  ].join(" ")}
                >
                  <Target className="h-3.5 w-3.5" />
                  Anchors
                </button>
              </div>
            </div>
          </section>

          <aside className="flex flex-col gap-4 rounded-xl border border-white/12 border-t-[#C49A52]/65 bg-[#0B0E14]/92 p-4 shadow-2xl backdrop-blur-lg lg:col-span-4">
            <div>
              <h2 className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-[#E6C987]">
                Character Roster ({totalSkins} Skins)
              </h2>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  aria-pressed={focusSkin === "ALL"}
                  onClick={() => handleSelectFocus("ALL")}
                  className={[
                    "flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold transition",
                    focusSkin === "ALL"
                      ? "border-[#E6C987]/80 border-l-2 border-l-[#E6C987] bg-[#C49A52]/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                  ].join(" ")}
                >
                  <span>Side-by-Side Lineup (All {totalSkins})</span>
                  <Eye className="h-3.5 w-3.5 text-[#E6C987]" />
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  {CHARACTER_SKIN_IDS.map((skinId) => {
                    const skin = CHARACTER_SKINS[skinId];
                    const active = focusSkin === skinId;
                    const isFeatured = skin.isSignature === true;

                    return (
                      <button
                        key={skinId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectFocus(skinId)}
                        className={[
                          "flex items-center gap-2 rounded-lg border p-1.5 text-left transition",
                          isFeatured ? "col-span-2" : "",
                          active
                            ? "border-[#E6C987]/85 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white"
                            : isFeatured
                              ? "border-[#C49A52]/35 bg-[#11192B]/75 text-neutral-200 hover:border-[#E6C987]/65"
                              : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "h-10 w-10 shrink-0 overflow-hidden rounded-md border",
                            active ? "border-[#E6C987]/80" : "border-white/15"
                          ].join(" ")}
                        >
                          <CharacterFacePortrait
                            skinId={skinId}
                            variant="bust"
                            accentColor={accentColor}
                            idPrefix={`showroom-${skinId}`}
                          />
                        </span>
                        <div className="min-w-0 flex-1 leading-tight">
                          <p className="truncate text-[10.5px] font-bold text-white">
                            {skin.name}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[8.5px] uppercase tracking-wider text-[#E6C987]/80">
                            {skin.roleTag}
                            {isFeatured ? " · Standalone GLB" : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {focusedSkinMeta && (
                  <div className="mt-1 flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                    <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E6C987]/65 shadow-md">
                      <CharacterFacePortrait
                        skinId={focusedSkinMeta.id}
                        variant="bust"
                        accentColor={accentColor}
                        idPrefix={`focus-${focusedSkinMeta.id}`}
                      />
                    </span>
                    <div className="min-w-0 leading-snug">
                      <p className="font-serif text-sm font-black text-white">
                        {focusedSkinMeta.name}
                      </p>
                      <p className="text-[10.5px] text-neutral-400">
                        {focusedSkinMeta.vibe}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <span
                          className="h-3 w-3 rounded-sm border border-white/25"
                          style={{ backgroundColor: focusedSkinMeta.swatchPrimary }}
                          title={`Primary ${focusedSkinMeta.swatchPrimary}`}
                        />
                        <span
                          className="h-3 w-3 rounded-sm border border-white/25"
                          style={{ backgroundColor: focusedSkinMeta.swatchAccent }}
                          title={`Accent ${focusedSkinMeta.swatchAccent}`}
                        />
                        {focusedSkinMeta.reactiveAccent && (
                          <span className="rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-sky-300">
                            Reactive Visor
                          </span>
                        )}
                        {focusedSkinMeta.isSignature && (
                          <span className="rounded border border-[#C49A52]/45 bg-[#C49A52]/15 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-[#E6C987]">
                            Player Only
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-[#E6C987]">
                  Animation States (10)
                </h2>
                <RotateCw className="h-3.5 w-3.5 text-neutral-500" />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {CHARACTER_ANIMATION_STATES.map((stateName) => (
                  <button
                    key={stateName}
                    type="button"
                    aria-pressed={animState === stateName}
                    onClick={() => setAnimState(stateName)}
                    className={[
                      "rounded-md border px-2.5 py-1.5 font-mono text-[10.5px] font-bold transition",
                      animState === stateName
                        ? "border-[#E6C987] bg-[#C49A52] text-neutral-950"
                        : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                    ].join(" ")}
                  >
                    {stateName}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-[#E6C987]">
                  Visor Suit Tint
                </span>
                <div className="flex gap-1">
                  {SUITS.map((suit) => {
                    const theme = SUIT_THEMES[suit];
                    return (
                      <button
                        key={suit}
                        type="button"
                        aria-pressed={activeSuit === suit}
                        aria-label={`Tint visor to ${theme.label}`}
                        onClick={() => setActiveSuit(suit)}
                        className={[
                          "rounded border px-2 py-1 text-xs font-bold transition",
                          activeSuit === suit
                            ? "border-[#E6C987] bg-white/15"
                            : "border-white/10 bg-white/[0.03] hover:border-white/25"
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
                aria-pressed={reducedMotion}
                onClick={() => setReducedMotionOverride(!reducedMotion)}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-neutral-200 transition hover:border-white/25"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#E6C987]" />
                  Reduced Motion
                </span>
                <span className="font-mono text-[10.5px] font-bold text-[#E6C987]">
                  {reducedMotion ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            <div className="mt-auto rounded-lg border border-white/10 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-neutral-300">
              <p className="font-mono text-[9.5px] font-black uppercase tracking-[0.18em] text-[#E6C987]">
                Anchor Gizmo Legend
              </p>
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