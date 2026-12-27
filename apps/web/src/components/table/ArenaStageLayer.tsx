"use client";

import type {
  ActiveCardRequest,
  Card,
  GamePhase,
  JokerColor,
  PendingBomb,
  PublicPlayerView,
  Suit,
  TurnDirection
} from "@kadi/game-engine";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Layers, RotateCcw } from "lucide-react";
import { type MutableRefObject, Suspense, useMemo, useState } from "react";
import * as THREE from "three";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import { ArenaCanvasErrorBoundary } from "@/components/three/ArenaCanvasErrorBoundary";
import { ArenaEnvironment3D } from "@/components/three/ArenaEnvironment3D";
import {
  ArenaFovZoomController,
  ArenaProps3D,
  ArenaShakeGroup
} from "@/components/three/ArenaProps3D";
import { type HologramMode, KadiTable3D } from "@/components/three/KadiTable3D";
import {
  ArenaWebGLGuard,
  type RenderPerfStats,
  type WebGLContextActions
} from "@/components/three/PerformanceMonitor3D";
import { DEFAULT_FOV } from "@/hooks/useArenaPreferences";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import type { CharacterAnimationCue } from "@/hooks/useCharacterAnimation";
import type {
  FlyingCardCue,
  TableShockwaveCue
} from "@/lib/animation-director";
import { getDeviceThermalProfile } from "@/lib/device-performance";
import { usePageVisibility } from "./arena/hooks/usePageVisibility";
import { TableFallback2D } from "./TableFallback2D";

export interface ArenaStageLayerProps {
  readonly use3DRenderer: boolean;
  readonly webglAvailable: boolean;
  readonly webglLost: boolean;
  readonly canvasMountKey: number;
  readonly highQuality: boolean;
  readonly reducedMotion: boolean;
  readonly targetFov: number;
  readonly hologramMode: HologramMode;
  readonly inspectCamera: boolean;
  readonly monitorEnabled: boolean;
  readonly contextActionsRef: MutableRefObject<WebGLContextActions | null>;
  readonly shakeState: { readonly token: number; readonly intensity: number };
  readonly accentColor: string;
  readonly players: readonly PublicPlayerView[];
  readonly playerSkins: Readonly<Record<string, CharacterSkinId>>;
  readonly characterCues: Readonly<Record<string, CharacterAnimationCue>>;
  readonly localPlayerId: string;
  readonly visualActivePlayerId: string;
  readonly winnerId: string | null;
  readonly phase: GamePhase;
  readonly discardCards: readonly Card[];
  readonly drawPileCount: number;
  readonly deckCycle: number;
  readonly activeSuit: Suit;
  readonly direction: TurnDirection;
  readonly pendingBomb: PendingBomb | null;
  readonly activeCardRequest: ActiveCardRequest | null;
  readonly openColor: JokerColor | null;
  readonly choosingSuit: boolean;
  readonly hideOpponentHands: boolean;
  readonly isLocalTurn: boolean;
  readonly canLocalSelectSuit: boolean;
  readonly flyingCards: readonly FlyingCardCue[];
  readonly shockwaves: readonly TableShockwaveCue[];
  readonly onDrawClick?: () => void;
  readonly onSelectSuit: (suit: Suit) => void;
  readonly onContextLost: () => void;
  readonly onContextRestored: () => void;
  readonly onStatsUpdate: (stats: RenderPerfStats) => void;
  readonly onAutoDowngradeQuality: () => void;
  readonly onRetry3D: () => void;
  readonly onRestore3D: () => void;
  readonly onSwitchTo2D: () => void;
}

/**
 * Layer 1 visual stage: mounts a thermally aware Three.js/R3F WebGL arena wrapped in an
 * Error Boundary and context-loss recovery dialog, or switches seamlessly to the 2D table.
 */
export function ArenaStageLayer({
  use3DRenderer,
  webglAvailable,
  webglLost,
  canvasMountKey,
  highQuality,
  reducedMotion,
  targetFov,
  hologramMode,
  inspectCamera,
  monitorEnabled,
  contextActionsRef,
  shakeState,
  accentColor,
  players,
  playerSkins,
  characterCues,
  localPlayerId,
  visualActivePlayerId,
  winnerId,
  phase,
  discardCards,
  drawPileCount,
  deckCycle,
  activeSuit,
  direction,
  pendingBomb,
  activeCardRequest,
  openColor,
  choosingSuit,
  hideOpponentHands,
  isLocalTurn,
  canLocalSelectSuit,
  flyingCards,
  shockwaves,
  onDrawClick,
  onSelectSuit,
  onContextLost,
  onContextRestored,
  onStatsUpdate,
  onAutoDowngradeQuality,
  onRetry3D,
  onRestore3D,
  onSwitchTo2D
}: ArenaStageLayerProps) {
  const { isPortrait, isCompactLandscape } = useArenaViewport();
  const isPageVisible = usePageVisibility();
  const [thermalProfile] = useState(() => getDeviceThermalProfile());

  const pendingBombCount = pendingBomb?.drawCount ?? 0;

  // Device-aware feature gates keep laptops & phones cool without degrading readability
  const enableSoftShadows = highQuality && thermalProfile.allowSoftShadows;
  const enablePostProcessing =
    highQuality && thermalProfile.allowPostProcessing && !reducedMotion;
  const enableEnvLighting = highQuality && thermalProfile.allowEnvLighting;
  const maxDpr = highQuality
    ? thermalProfile.maxDprHigh
    : thermalProfile.maxDprEco;

  const dprRange = useMemo<[number, number]>(() => [1, maxDpr], [maxDpr]);

  // Stable memoized orbit target prevents OrbitControls re-syncing on every game tick
  const orbitTarget = useMemo<[number, number, number]>(() => {
    if (isPortrait) return [0, -0.02, 0.03];
    if (isCompactLandscape) return [0, 0.01, 0.015];
    return [0, 0.03, -0.02];
  }, [isPortrait, isCompactLandscape]);

  // Freeze GPU loop completely when tab is hidden or WebGL context is lost
  const frameloop = isPageVisible && !webglLost ? "always" : "never";

  return (
    <>
      <div className="absolute inset-0 z-0">
        {use3DRenderer ? (
          <ArenaCanvasErrorBoundary
            key={`eb-${canvasMountKey}`}
            onRetry3D={onRetry3D}
            onSwitchTo2D={onSwitchTo2D}
          >
            <Canvas
              key={`canvas-${canvasMountKey}`}
              frameloop={frameloop}
              shadows={enableSoftShadows ? "percentage" : false}
              dpr={dprRange}
              gl={{
                antialias: thermalProfile.antialias,
                powerPreference: highQuality
                  ? thermalProfile.powerPreference
                  : "low-power",
                depth: true,
                stencil: false,
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.08
              }}
              camera={{
                position: [0, 0.52, 0.68],
                fov: DEFAULT_FOV,
                near: 0.02,
                far: 25
              }}
            >
              <color attach="background" args={["#070A12"]} />
              <fog attach="fog" args={["#090D17", 2.0, 4.8]} />

              <ArenaWebGLGuard
                monitorEnabled={monitorEnabled}
                highQuality={highQuality}
                contextActionsRef={contextActionsRef}
                onContextLost={onContextLost}
                onContextRestored={onContextRestored}
                onStatsUpdate={onStatsUpdate}
                onAutoDowngradeQuality={onAutoDowngradeQuality}
              />

              {/* Lean 4-light studio rig (zero per-frame pointLight overhead) */}
              <ambientLight intensity={0.4} color="#DCE4F2" />
              <hemisphereLight args={["#3C527A", "#241B12", 0.6]} />

              <spotLight
                position={[0, 1.32, 0.16]}
                angle={0.68}
                penumbra={0.85}
                intensity={3.1}
                distance={4.4}
                decay={1.45}
                color="#FFE6BF"
                castShadow={enableSoftShadows}
                shadow-mapSize-width={thermalProfile.shadowMapSize}
                shadow-mapSize-height={thermalProfile.shadowMapSize}
                shadow-bias={-0.0004}
              />

              <directionalLight
                position={[-0.9, 0.72, -1.1]}
                intensity={0.85}
                color="#7CB4FF"
              />

              <Suspense fallback={null}>
                {enableEnvLighting && (
                  <Environment
                    preset="night"
                    resolution={64}
                    frames={1}
                    environmentIntensity={0.36}
                  />
                )}
              </Suspense>

              <ArenaFovZoomController
                targetFov={targetFov}
                inspectCamera={inspectCamera}
                reducedMotion={reducedMotion}
              />

              <ArenaShakeGroup
                shakeToken={shakeState.token}
                shakeIntensity={shakeState.intensity}
                reducedMotion={reducedMotion}
              >
                <ArenaEnvironment3D
                  accentColor={accentColor}
                  highQuality={highQuality && thermalProfile.tier !== "LOW"}
                  reducedMotion={reducedMotion}
                />

                <KadiTable3D
                  discardCards={discardCards}
                  drawPileCount={drawPileCount}
                  activeSuit={activeSuit}
                  direction={direction}
                  pendingBombCount={pendingBombCount}
                  activeCardRequest={activeCardRequest}
                  openColor={openColor}
                  choosingSuit={choosingSuit}
                  hologramMode={hologramMode}
                  reducedMotion={reducedMotion}
                  onDrawClick={onDrawClick}
                />

                <Suspense fallback={null}>
                  <ArenaProps3D
                    players={players}
                    playerSkins={playerSkins}
                    characterCues={characterCues}
                    localPlayerId={localPlayerId}
                    currentPlayerId={visualActivePlayerId}
                    winnerId={winnerId}
                    accentColor={accentColor}
                    phase={phase}
                    pendingBomb={pendingBomb}
                    hideOpponentHands={hideOpponentHands}
                    canLocalSelectSuit={canLocalSelectSuit}
                    flyingCards={flyingCards}
                    shockwaves={shockwaves}
                    reducedMotion={reducedMotion}
                    onSelectSuit={onSelectSuit}
                  />
                </Suspense>
              </ArenaShakeGroup>

              {/* Static 1-frame baked table shadow: crisp look at ~0ms/frame runtime cost */}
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

              {enablePostProcessing && (
                <EffectComposer multisampling={0}>
                  <Bloom
                    mipmapBlur
                    resolutionScale={0.5}
                    luminanceThreshold={1.24}
                    intensity={0.42}
                    radius={0.5}
                  />
                  <Vignette eskil={false} offset={0.24} darkness={0.4} />
                </EffectComposer>
              )}

              <OrbitControls
                target={orbitTarget}
                enablePan={false}
                enableRotate={inspectCamera}
                enableZoom={false}
                minPolarAngle={0.35}
                maxPolarAngle={Math.PI / 2.22}
                enableDamping={!reducedMotion}
                dampingFactor={0.08}
              />
            </Canvas>
          </ArenaCanvasErrorBoundary>
        ) : (
          <TableFallback2D
            players={players}
            playerSkins={playerSkins}
            localPlayerId={localPlayerId}
            currentPlayerId={visualActivePlayerId}
            winnerId={winnerId}
            discardCards={discardCards}
            drawPileCount={drawPileCount}
            deckCycle={deckCycle}
            activeSuit={activeSuit}
            direction={direction}
            pendingBombCount={pendingBombCount}
            activeCardRequest={activeCardRequest}
            openColor={openColor}
            isLocalTurn={isLocalTurn}
            reducedMotion={reducedMotion}
            webglAvailable={webglAvailable}
            onDrawClick={onDrawClick}
            onSwitchTo3D={onRetry3D}
          />
        )}
      </div>

      {/* WebGL Context Lost Recovery Modal */}
      <AnimatePresence>
        {use3DRenderer && webglLost && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Recovering 3D Graphics Context"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-amber-400/50 border-t-2 border-t-[#E6C987] bg-[#0B0E14] p-6 text-center shadow-2xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-amber-400/50 bg-amber-500/15 text-amber-300">
                <AlertTriangle className="h-6 w-6" />
              </div>

              <div>
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.22em] text-amber-300">
                  WEBGL CONTEXT PAUSED
                </p>
                <h2 className="mt-1 font-serif text-lg font-black text-white">
                  Recovering 3D Graphics Context
                </h2>
                <p className="mt-1.5 text-xs text-neutral-400">
                  Your GPU context was reclaimed (for example after switching apps). Your
                  cards and turn state are untouched — restore 3D or switch immediately
                  to the 2D table.
                </p>
              </div>

              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={onRestore3D}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E6C987]/50 bg-[#C49A52]/20 py-2.5 text-xs font-bold text-[#E6C987] transition hover:bg-[#C49A52]/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore 3D
                </button>
                <button
                  type="button"
                  onClick={onSwitchTo2D}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2.5 text-xs font-black text-neutral-950 transition hover:brightness-110"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Play in 2D Mode
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}