"use client";

import type {
  ActiveCardRequest,
  Card,
  JokerColor,
  Suit,
  TurnDirection
} from "@kadi/game-engine";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { useCardBackTexture } from "@/lib/card-texture-cache";
import { CardHologram3D } from "./CardHologram3D";
import { CARD_MODEL_URL, KadiCard3D } from "./KadiCard3D";
import { TableSurfaceHologram3D } from "./TableSurfaceHologram3D";

export const TABLE_MODEL_URL = "/models/kadi_table.glb";

export const DRAW_PILE_POS: readonly [number, number, number] = [-0.125, 0, 0.012];
export const DISCARD_PILE_POS: readonly [number, number, number] = [0.095, 0, 0.012];

const RING_RX = 0.2755;
const RING_RZ = 0.1755;

export const TABLE_CARD_SCALE = 1.38;
const CARD_STEP_Y = 0.0017;

export type HologramMode = "SURFACE_AND_FLOAT" | "SURFACE_ONLY" | "OFF";

// ---------------------------------------------------------------------------
// GLSL Continuous-Phase Directional Ring Shader
// - Fixed canonical clockwise coordinate (never mirrors space on reversal)
// - Accumulates signed phase in JS so direction flips reverse smoothly in place
// - Strictly ascending smoothstep(edge0, edge1, x) bounds (zero undefined GLSL)
// ---------------------------------------------------------------------------
const FLOW_RING_VERTEX = /* glsl */ `
  varying vec2 vLocalPos;
  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLOW_RING_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPhase;
  uniform float uDirMix;
  uniform float uBombActive;

  varying vec2 vLocalPos;

  const float TAU = 6.28318530718;

  void main() {
    vec2 norm = vec2(vLocalPos.x / 0.2755, vLocalPos.y / 0.1755);
    float dist = length(norm);
    float ringMask =
      smoothstep(0.955, 0.992, dist) *
      (1.0 - smoothstep(1.008, 1.045, dist));
    if (ringMask < 0.01) discard;

    // Plane is rotated -PI/2 on X: local +Y maps to world -Z (top of table).
    // Fixed clockwise coordinate: Right(0.00) -> Bottom(0.25) -> Left(0.50) -> Top(0.75).
    float angle = atan(norm.y, norm.x);
    float clockwiseProgress = fract(-angle / TAU);

    // Signed circular distance in (-0.5, +0.5] from the 3 continuous pulse heads
    float cyclePos = fract(clockwiseProgress * 3.0 - uPhase);
    float signedDist = cyclePos > 0.5 ? cyclePos - 1.0 : cyclePos;

    float headCore = 1.0 - smoothstep(0.0, 0.048, abs(signedDist));
    float cwTail = signedDist < 0.0
      ? (1.0 - smoothstep(0.0, 0.28, -signedDist))
      : 0.0;
    float ccwTail = signedDist > 0.0
      ? (1.0 - smoothstep(0.0, 0.28, signedDist))
      : 0.0;

    float tail = mix(ccwTail, cwTail, uDirMix);
    float comet = max(headCore, tail * 0.86);

    float boost = uBombActive > 0.5 ? 2.05 : 1.38;
    vec3 col = uColor * (0.22 + comet * boost);
    float alpha = ringMask * clamp(0.26 + comet * 0.7, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

// 4 cardinal ellipse anchors where increasing parametric t = clockwise (Right -> Bottom -> Left -> Top)
const ARROW_ANGLES: readonly number[] = [
  0,
  Math.PI * 0.5,
  Math.PI,
  Math.PI * 1.5
];

function DirectionArrowheads3D({
  direction,
  colorHex,
  pendingBombCount,
  reducedMotion
}: {
  readonly direction: TurnDirection;
  readonly colorHex: string;
  readonly pendingBombCount: number;
  readonly reducedMotion: boolean;
}) {
  const arrowRefs = useRef<Array<THREE.Mesh | null>>([]);
  const flipAngleRef = useRef<number>(direction === 1 ? 0 : Math.PI);
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const targetColorRef = useRef<THREE.Color>(new THREE.Color("#38BDF8"));

  // Flat arrowhead pointing strictly along local +Z with upward (+Y) normal
  const arrowGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.0125);
    shape.lineTo(0.0085, 0.0085);
    shape.lineTo(0, 0.003);
    shape.lineTo(-0.0085, 0.0085);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#38BDF8"),
      emissive: new THREE.Color("#38BDF8"),
      emissiveIntensity: 1.5,
      toneMapped: false,
      roughness: 0.24,
      metalness: 0.6
    });
    materialRef.current = mat;

    for (const mesh of arrowRefs.current) {
      if (mesh) {
        mesh.material = mat;
      }
    }

    return () => {
      materialRef.current = null;
      mat.dispose();
    };
  }, []);

  useEffect(() => {
    return () => {
      arrowGeometry.dispose();
    };
  }, [arrowGeometry]);

  const placements = useMemo(() => {
    return ARROW_ANGLES.map((t) => {
      const x = Math.cos(t) * RING_RX;
      const z = Math.sin(t) * RING_RZ;
      const tx = -RING_RX * Math.sin(t);
      const tz = RING_RZ * Math.cos(t);
      const cwYaw = Math.atan2(tx, tz);
      return { x, z, cwYaw };
    });
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetFlip = direction === 1 ? 0 : Math.PI;

    if (reducedMotion) {
      flipAngleRef.current = targetFlip;
    } else {
      const step = 1 - Math.exp(-12 * dt);
      flipAngleRef.current += (targetFlip - flipAngleRef.current) * step;
    }

    for (let i = 0; i < placements.length; i += 1) {
      const mesh = arrowRefs.current[i];
      const p = placements[i];
      if (!mesh || !p) continue;
      mesh.rotation.y = p.cwYaw + flipAngleRef.current;
    }

    const mat = materialRef.current;
    if (mat) {
      targetColorRef.current.set(colorHex);
      mat.color.lerp(targetColorRef.current, reducedMotion ? 1 : dt * 7);
      mat.emissive.lerp(targetColorRef.current, reducedMotion ? 1 : dt * 7);
      mat.emissiveIntensity = pendingBombCount > 0 ? 2.1 : 1.45;
    }
  });

  return (
    <group>
      {placements.map((p, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            arrowRefs.current[idx] = el;
            if (el && materialRef.current) {
              el.material = materialRef.current;
            }
          }}
          geometry={arrowGeometry}
          position={[p.x, 0.0021, p.z]}
          rotation={[0, p.cwYaw + (direction === 1 ? 0 : Math.PI), 0]}
        />
      ))}
    </group>
  );
}

function getDiscreteStackTier(drawPileCount: number): number {
  if (drawPileCount <= 0) return 0;
  if (drawPileCount <= 3) return 2;
  if (drawPileCount <= 10) return 4;
  if (drawPileCount <= 22) return 7;
  if (drawPileCount <= 34) return 10;
  return 13;
}

function TablePlaceholder3D() {
  return (
    <group>
      <mesh position={[0, -0.02, 0]} scale={[1.32, 1, 0.96]}>
        <cylinderGeometry args={[0.35, 0.36, 0.04, 8]} />
        <meshStandardMaterial color="#17191C" roughness={0.4} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.34, 0.96, 1]}>
        <circleGeometry args={[0.3, 8]} />
        <meshStandardMaterial color="#0D2E27" roughness={0.92} metalness={0.02} />
      </mesh>
    </group>
  );
}

function TableModelMesh({
  activeColorHex,
  pendingBombCount,
  reducedMotion
}: {
  readonly activeColorHex: string;
  readonly pendingBombCount: number;
  readonly reducedMotion: boolean;
}) {
  const gltf = useGLTF(TABLE_MODEL_URL);
  const emitterMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const pulseTimeRef = useRef<number>(0);
  const targetColorRef = useRef<THREE.Color>(new THREE.Color("#38BDF8"));

  const tableScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.receiveShadow = true;
        child.castShadow = child.name === "TableRim" || child.name === "TablePedestal";
      }
    });
    return clone;
  }, [gltf.scene]);

  useEffect(() => {
    const emitterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#38BDF8"),
      emissive: new THREE.Color("#38BDF8"),
      emissiveIntensity: 1.4,
      toneMapped: false,
      roughness: 0.22,
      metalness: 0.55
    });
    emitterMatRef.current = emitterMat;

    tableScene.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name === "DiscardEmitterBezel") {
        child.material = emitterMat;
      }
    });

    return () => {
      emitterMatRef.current = null;
      emitterMat.dispose();
    };
  }, [tableScene]);

  useFrame((_, delta) => {
    const emitterMat = emitterMatRef.current;
    if (!emitterMat) return;

    const clampedDelta = Math.min(delta, 0.05);
    targetColorRef.current.set(activeColorHex);
    emitterMat.color.lerp(
      targetColorRef.current,
      reducedMotion ? 1 : clampedDelta * 7
    );
    emitterMat.emissive.lerp(
      targetColorRef.current,
      reducedMotion ? 1 : clampedDelta * 7
    );

    if (reducedMotion) {
      emitterMat.emissiveIntensity = pendingBombCount > 0 ? 1.8 : 1.15;
    } else {
      pulseTimeRef.current += clampedDelta * (pendingBombCount > 0 ? 5.0 : 2.0);
      const wave = (Math.sin(pulseTimeRef.current) + 1) * 0.5;
      emitterMat.emissiveIntensity =
        pendingBombCount > 0 ? 1.45 + wave * 1.15 : 1.05 + wave * 0.45;
    }
  });

  return <primitive object={tableScene} />;
}

interface DrawStack3DProps {
  readonly drawPileCount: number;
  readonly onDrawClick?: () => void;
}

/**
 * Optimized 3-draw-call draw pile: a single brushed-brass deck body scaled to the
 * discrete pile tier plus one crisp top card back (replaces 26 redundant card layers).
 */
function DrawStack3D({ drawPileCount, onDrawClick }: DrawStack3DProps) {
  const gltf = useGLTF(CARD_MODEL_URL);
  const backTexture = useCardBackTexture();

  const primitives = useMemo(() => {
    const items: Array<{ key: string; geometry: THREE.BufferGeometry; isEdge: boolean }> = [];
    let idx = 0;
    gltf.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const matName = Array.isArray(child.material)
          ? (child.material[0]?.name ?? "")
          : child.material.name;
        const normalized = matName.toLowerCase();
        if (!normalized.includes("front")) {
          items.push({
            key: `draw-prim-${idx}`,
            geometry: child.geometry,
            isEdge: normalized.includes("edge")
          });
        }
        idx += 1;
      }
    });
    return items;
  }, [gltf.scene]);

  const materials = useMemo(() => {
    const back = new THREE.MeshStandardMaterial({
      map: backTexture,
      roughness: 0.36,
      metalness: 0.16
    });
    const edge = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#C49A52"),
      roughness: 0.28,
      metalness: 0.9
    });
    return { back, edge };
  }, [backTexture]);

  useEffect(() => {
    return () => {
      materials.back.dispose();
      materials.edge.dispose();
    };
  }, [materials]);

  const tierCount = getDiscreteStackTier(drawPileCount);
  if (tierCount === 0 || primitives.length === 0) {
    return null;
  }

  const stackHeight = tierCount * CARD_STEP_Y;

  return (
    <group position={[DRAW_PILE_POS[0], 0, DRAW_PILE_POS[2]]}>
      {tierCount > 1 && (
        <mesh
          position={[0, stackHeight * 0.5, 0]}
          material={materials.edge}
          castShadow
          receiveShadow
          onClick={onDrawClick}
        >
          <boxGeometry
            args={[0.0622 * TABLE_CARD_SCALE, stackHeight, 0.0872 * TABLE_CARD_SCALE]}
          />
        </mesh>
      )}

      <group
        position={[0, stackHeight + 0.0005, 0]}
        rotation={[Math.PI / 2, 0, 0.012]}
        scale={TABLE_CARD_SCALE}
        onClick={onDrawClick}
      >
        {primitives.map((prim) => (
          <mesh
            key={prim.key}
            geometry={prim.geometry}
            material={prim.isEdge ? materials.edge : materials.back}
            receiveShadow
          />
        ))}
      </group>
    </group>
  );
}

function DiscardStack3D({
  visibleDiscards,
  reducedMotion
}: {
  readonly visibleDiscards: readonly Card[];
  readonly reducedMotion: boolean;
}) {
  if (visibleDiscards.length === 0) {
    return null;
  }

  return (
    <group position={[DISCARD_PILE_POS[0], 0, DISCARD_PILE_POS[2]]}>
      {visibleDiscards.map((card, idx) => {
        const isTop = idx === visibleDiscards.length - 1;
        const hash = card.id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        const jitterX = isTop ? 0 : ((hash % 7) - 3) * 0.0022;
        const jitterZ = isTop ? 0 : (((hash >> 2) % 7) - 3) * 0.0022;
        const jitterYaw = isTop ? 0.025 : (((hash % 11) - 5) * 0.055);
        const y = 0.0014 + idx * (CARD_STEP_Y * 1.15);

        return (
          <group
            key={`${card.id}-${idx}`}
            position={[jitterX, y, jitterZ]}
            rotation={[-Math.PI / 2, 0, jitterYaw]}
          >
            <KadiCard3D
              card={card}
              scale={TABLE_CARD_SCALE}
              reducedMotion={reducedMotion}
            />
          </group>
        );
      })}
    </group>
  );
}

export interface KadiTable3DProps {
  readonly discardCards: readonly Card[];
  readonly drawPileCount: number;
  readonly activeSuit: Suit;
  readonly direction: TurnDirection;
  readonly pendingBombCount?: number;
  readonly activeCardRequest?: ActiveCardRequest | null;
  readonly openColor?: JokerColor | null;
  readonly choosingSuit?: boolean;
  readonly hologramMode?: HologramMode;
  readonly reducedMotion?: boolean;
  readonly onDrawClick?: () => void;
}

export function KadiTable3D({
  discardCards,
  drawPileCount,
  activeSuit,
  direction,
  pendingBombCount = 0,
  activeCardRequest = null,
  openColor = null,
  choosingSuit = false,
  hologramMode = "SURFACE_ONLY",
  reducedMotion = false,
  onDrawClick
}: KadiTable3DProps) {
  const flowRingMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const flowPhaseRef = useRef<number>(0);
  const dirMixRef = useRef<number>(direction === 1 ? 1 : 0);
  const targetColorRef = useRef<THREE.Color>(new THREE.Color("#38BDF8"));

  const activeColorHex =
    pendingBombCount > 0
      ? "#FF3B6B"
      : activeCardRequest !== null
        ? "#F5C451"
        : openColor === "RED"
          ? "#FF4D8D"
          : openColor === "BLACK"
            ? "#38BDF8"
            : SUIT_THEMES[activeSuit].accent;

  const initialFlowUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(activeColorHex) },
      uPhase: { value: 0 },
      uDirMix: { value: direction === 1 ? 1 : 0 },
      uBombActive: { value: pendingBombCount > 0 ? 1 : 0 }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame((_, delta) => {
    const flowMat = flowRingMatRef.current;
    if (!flowMat) return;

    const dt = Math.min(delta, 0.05);
    const speed = pendingBombCount > 0 ? 0.54 : 0.25;

    if (!reducedMotion) {
      flowPhaseRef.current = (((flowPhaseRef.current + direction * speed * dt) % 1) + 1) % 1;
    }

    const targetMix = direction === 1 ? 1 : 0;
    if (reducedMotion) {
      dirMixRef.current = targetMix;
    } else {
      dirMixRef.current += (targetMix - dirMixRef.current) * Math.min(1, dt * 8);
    }

    targetColorRef.current.set(activeColorHex);

    const u = flowMat.uniforms;
    if (u.uColor) {
      (u.uColor.value as THREE.Color).lerp(
        targetColorRef.current,
        reducedMotion ? 1 : dt * 7
      );
    }
    if (u.uPhase) u.uPhase.value = flowPhaseRef.current;
    if (u.uDirMix) u.uDirMix.value = dirMixRef.current;
    if (u.uBombActive) u.uBombActive.value = pendingBombCount > 0 ? 1 : 0;
  });

  const visibleDiscards = useMemo(() => discardCards.slice(-5), [discardCards]);
  const topDiscard = visibleDiscards[visibleDiscards.length - 1];

  const showSurfaceHolo = hologramMode !== "OFF" && !choosingSuit;
  const showFloatingHolo = hologramMode === "SURFACE_AND_FLOAT" && !choosingSuit;

  return (
    <group>
      <Suspense fallback={<TablePlaceholder3D />}>
        <TableModelMesh
          activeColorHex={activeColorHex}
          pendingBombCount={pendingBombCount}
          reducedMotion={reducedMotion}
        />
      </Suspense>

      {topDiscard !== undefined && (
        <TableSurfaceHologram3D
          card={topDiscard}
          activeSuit={activeSuit}
          direction={direction}
          pendingBombCount={pendingBombCount}
          activeCardRequest={activeCardRequest}
          openColor={openColor}
          enabled={showSurfaceHolo}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Continuous-Phase GLSL Directional Flow Ring */}
      <mesh position={[0, 0.0014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.62, 0.42]} />
        <shaderMaterial
          ref={flowRingMatRef}
          vertexShader={FLOW_RING_VERTEX}
          fragmentShader={FLOW_RING_FRAGMENT}
          uniforms={initialFlowUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Explicit 3D Directional Arrowheads (readable in motion and Reduced Motion) */}
      <DirectionArrowheads3D
        direction={direction}
        colorHex={activeColorHex}
        pendingBombCount={pendingBombCount}
        reducedMotion={reducedMotion}
      />

      <Suspense fallback={null}>
        <DrawStack3D drawPileCount={drawPileCount} onDrawClick={onDrawClick} />
      </Suspense>

      <Suspense fallback={null}>
        <DiscardStack3D
          visibleDiscards={visibleDiscards}
          reducedMotion={reducedMotion}
        />
      </Suspense>

      {topDiscard !== undefined && (
        <CardHologram3D
          card={topDiscard}
          activeSuit={activeSuit}
          pendingBombCount={pendingBombCount}
          position={[DISCARD_PILE_POS[0], 0.008, DISCARD_PILE_POS[2]]}
          showMiniBanner={!showSurfaceHolo}
          enabled={showFloatingHolo}
          reducedMotion={reducedMotion}
        />
      )}
    </group>
  );
}

useGLTF.preload(TABLE_MODEL_URL);