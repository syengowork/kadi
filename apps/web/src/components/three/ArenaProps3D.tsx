"use client";

import {
  type GamePhase,
  type PendingBomb,
  type PublicPlayerView,
  type Suit,
  SUITS
} from "@kadi/game-engine";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type ReactNode, Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { OpponentCharacter3D } from "@/components/characters/OpponentCharacter3D";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import type { CharacterAnimationCue } from "@/hooks/useCharacterAnimation";
import {
  type CardBackFlightCue,
  type CardFaceFlightCue,
  type FlyingCardCue,
  type TableShockwaveCue,
  getSeatWorldPosition
} from "@/lib/animation-director";
import { useCardBackTexture } from "@/lib/card-texture-cache";
import { CARD_MODEL_URL, KadiCard3D } from "./KadiCard3D";
import { DISCARD_PILE_POS, TABLE_CARD_SCALE } from "./KadiTable3D";

export const SUIT_TOTEMS_MODEL_URL = "/models/suit_totems.glb";
export const KADI_PROPS_MODEL_URL = "/models/kadi_props.glb";
export const PLAYER_SEATS_MODEL_URL = "/models/player_seats.glb";

const TOTEM_MESH_BY_SUIT: Readonly<Record<Suit, string>> = {
  HEARTS: "TotemHearts",
  DIAMONDS: "TotemDiamonds",
  CLUBS: "TotemClubs",
  SPADES: "TotemSpades"
};

const SHOCKWAVE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;

  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;

    // Silky leading energy ring + soft trailing inner wash, feathered cleanly before outer edge
    float ringPos = mix(0.14, 0.92, uProgress);
    float ring = exp(-pow((r - ringPos) * 14.0, 2.0));
    float innerWash = smoothstep(ringPos, ringPos - 0.34, r) * smoothstep(0.0, 0.35, r) * 0.24;
    float edgeFade = 1.0 - smoothstep(0.84, 1.0, r);
    float timeFade = pow(1.0 - uProgress, 1.35);

    float alpha = (ring * 0.72 + innerWash) * edgeFade * timeFade;
    if (alpha < 0.004) discard;

    vec3 col = uColor * (1.1 + ring * 0.45);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSoftRadialGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, innerColor);
    grad.addColorStop(0.38, midColor);
    grad.addColorStop(1.0, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SharedCardBackAsset {
  readonly primitives: readonly {
    readonly key: string;
    readonly geometry: THREE.BufferGeometry;
    readonly isEdge: boolean;
  }[];
  readonly backMaterial: THREE.MeshStandardMaterial;
  readonly edgeMaterial: THREE.MeshStandardMaterial;
}

function useSharedCardBackAsset(): SharedCardBackAsset {
  const cardGltf = useGLTF(CARD_MODEL_URL);
  const backTexture = useCardBackTexture();

  const primitives = useMemo(() => {
    const items: Array<{ key: string; geometry: THREE.BufferGeometry; isEdge: boolean }> = [];
    let idx = 0;
    cardGltf.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const matName = Array.isArray(child.material)
          ? (child.material[0]?.name ?? "")
          : child.material.name;
        const normalized = matName.toLowerCase();
        if (!normalized.includes("front")) {
          items.push({
            key: `back-prim-${idx}`,
            geometry: child.geometry,
            isEdge: normalized.includes("edge")
          });
        }
        idx += 1;
      }
    });
    return items;
  }, [cardGltf.scene]);

  const materials = useMemo(() => {
    return {
      backMaterial: new THREE.MeshStandardMaterial({
        map: backTexture,
        roughness: 0.3,
        metalness: 0.14
      }),
      edgeMaterial: new THREE.MeshStandardMaterial({
        color: new THREE.Color("#DFB96E"),
        roughness: 0.22,
        metalness: 0.88
      })
    };
  }, [backTexture]);

  useEffect(() => {
    return () => {
      materials.backMaterial.dispose();
      materials.edgeMaterial.dispose();
    };
  }, [materials]);

  return {
    primitives,
    backMaterial: materials.backMaterial,
    edgeMaterial: materials.edgeMaterial
  };
}

// ---------------------------------------------------------------------------
// 1. Aspect-Aware Field-of-View & Mobile Portrait/Landscape Framing Controller
// ---------------------------------------------------------------------------
const BASE_CAM_Y = 0.52;
const BASE_CAM_Z = 0.68;

export interface ArenaFovZoomControllerProps {
  readonly targetFov: number;
  readonly inspectCamera?: boolean;
  readonly reducedMotion: boolean;
}

export function ArenaFovZoomController({
  targetFov,
  inspectCamera = false,
  reducedMotion
}: ArenaFovZoomControllerProps) {
  useFrame((state, delta) => {
    const cam = state.camera;
    if (!(cam instanceof THREE.PerspectiveCamera)) {
      return;
    }

    const width = Math.max(1, state.size.width);
    const height = Math.max(1, state.size.height);
    const aspect = Math.max(0.35, width / height);
    const isPortrait = aspect < 1.0;
    const isCompactLandscape = !isPortrait && height <= 520;
    const userZoomDelta = targetFov - 40;

    let effectiveFov = targetFov;
    let desiredY = BASE_CAM_Y;
    let desiredZ = BASE_CAM_Z;

    if (isPortrait) {
      const minHorizontalRad = THREE.MathUtils.degToRad(41);
      const minVerticalRad = 2 * Math.atan(Math.tan(minHorizontalRad / 2) / aspect);
      const portraitBaseFov = Math.min(72, THREE.MathUtils.radToDeg(minVerticalRad));
      effectiveFov = THREE.MathUtils.clamp(portraitBaseFov + userZoomDelta * 0.72, 34, 78);
      desiredY = 0.61;
      desiredZ = 0.75;
    } else if (isCompactLandscape) {
      const wideBoost = aspect > 1.95 ? 4 : 2;
      effectiveFov = THREE.MathUtils.clamp(targetFov + wideBoost, 26, 60);
      desiredY = 0.5;
      desiredZ = 0.65;
    } else if (aspect < 1.25) {
      const minHorizontalRad = THREE.MathUtils.degToRad(40);
      const minVerticalRad = 2 * Math.atan(Math.tan(minHorizontalRad / 2) / aspect);
      const tabletBaseFov = Math.min(60, THREE.MathUtils.radToDeg(minVerticalRad));
      effectiveFov = THREE.MathUtils.clamp(tabletBaseFov + userZoomDelta * 0.85, 26, 66);
      desiredY = 0.55;
      desiredZ = 0.7;
    }

    const alpha = reducedMotion ? 1 : 1 - Math.exp(-10 * Math.min(delta, 0.05));
    let needsMatrixUpdate = false;

    const fovDiff = effectiveFov - cam.fov;
    if (Math.abs(fovDiff) > 0.02) {
      cam.fov += fovDiff * alpha;
      needsMatrixUpdate = true;
    } else if (cam.fov !== effectiveFov) {
      cam.fov = effectiveFov;
      needsMatrixUpdate = true;
    }

    if (!inspectCamera) {
      if (Math.abs(cam.position.x) > 0.001) {
        cam.position.x += (0 - cam.position.x) * alpha;
      }
      if (Math.abs(desiredY - cam.position.y) > 0.001) {
        cam.position.y += (desiredY - cam.position.y) * alpha;
      }
      if (Math.abs(desiredZ - cam.position.z) > 0.001) {
        cam.position.z += (desiredZ - cam.position.z) * alpha;
      }
    }

    if (needsMatrixUpdate) {
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

// ---------------------------------------------------------------------------
// 2. Scene-Level Shake Group (Zero camera mutation, zero drift)
// ---------------------------------------------------------------------------
export function ArenaShakeGroup({
  shakeToken,
  shakeIntensity,
  reducedMotion,
  children
}: {
  readonly shakeToken: number;
  readonly shakeIntensity: number;
  readonly reducedMotion: boolean;
  readonly children: ReactNode;
}) {
  const stageRef = useRef<THREE.Group | null>(null);
  const traumaRef = useRef<number>(0);
  const lastTokenRef = useRef<number>(shakeToken);

  useEffect(() => {
    if (shakeToken !== lastTokenRef.current) {
      lastTokenRef.current = shakeToken;
      if (!reducedMotion) {
        traumaRef.current = Math.min(1, Math.max(traumaRef.current, shakeIntensity));
      }
    }
  }, [shakeToken, shakeIntensity, reducedMotion]);

  useFrame((state, delta) => {
    const stage = stageRef.current;
    if (!stage) return;

    if (reducedMotion || traumaRef.current <= 0.001) {
      traumaRef.current = 0;
      stage.position.set(0, 0, 0);
      stage.rotation.set(0, 0, 0);
      return;
    }

    const clamped = Math.min(delta, 0.05);
    const amplitude = traumaRef.current * traumaRef.current * 0.011;
    const t = state.clock.elapsedTime * 38;

    stage.position.set(
      Math.sin(t * 1.1) * amplitude,
      Math.cos(t * 1.35) * amplitude * 0.7,
      0
    );
    stage.rotation.set(0, 0, Math.sin(t * 1.5) * amplitude * 0.14);

    traumaRef.current = Math.max(0, traumaRef.current - clamped * 2.5);
  });

  return <group ref={stageRef}>{children}</group>;
}

// ---------------------------------------------------------------------------
// 3. Sculpted 3D Bomb Core with Zero-Cost Fake-Bloom Aura & Felt Pool
// ---------------------------------------------------------------------------
function BombCore3D({
  pendingBomb,
  reducedMotion
}: {
  readonly pendingBomb: PendingBomb;
  readonly reducedMotion: boolean;
}) {
  const gltf = useGLTF(KADI_PROPS_MODEL_URL);
  const rootRef = useRef<THREE.Group | null>(null);
  const haloRef = useRef<THREE.Object3D | null>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const auraSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const feltPoolMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const glowTexture = useMemo(
    () =>
      createSoftRadialGlowTexture(
        "rgba(255, 198, 128, 0.92)",
        "rgba(255, 68, 96, 0.42)",
        "rgba(255, 59, 107, 0)"
      ),
    []
  );

  useEffect(() => {
    return () => {
      glowTexture.dispose();
    };
  }, [glowTexture]);

  const bombGroup = useMemo(() => {
    const group = new THREE.Group();
    const names = new Set(["BombCore", "BombCage", "BombHaloRing"]);
    gltf.scene.traverse((child) => {
      if (names.has(child.name)) {
        group.add(child.clone(true));
      }
    });
    return group;
  }, [gltf.scene]);

  useEffect(() => {
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#FF5C77"),
      emissive: new THREE.Color("#FF5A2A"),
      emissiveIntensity: 2.1,
      toneMapped: false,
      roughness: 0.16,
      metalness: 0.22
    });
    // Sleek metallic gunmetal-bronze cage (reads cleanly instead of flat black lines)
    const cageMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#363E4F"),
      emissive: new THREE.Color("#38151D"),
      emissiveIntensity: 0.35,
      roughness: 0.26,
      metalness: 0.86
    });
    const haloMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#F2D28B"),
      emissive: new THREE.Color("#E8A83C"),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.92
    });

    coreMatRef.current = coreMat;

    bombGroup.traverse((child) => {
      if (child.name === "BombHaloRing") {
        haloRef.current = child;
        if (child instanceof THREE.Mesh) {
          child.material = haloMat;
        }
      } else if (child instanceof THREE.Mesh && child.name === "BombCore") {
        child.material = coreMat;
      } else if (child instanceof THREE.Mesh && child.name === "BombCage") {
        child.material = cageMat;
      }
    });

    return () => {
      coreMatRef.current = null;
      haloRef.current = null;
      coreMat.dispose();
      cageMat.dispose();
      haloMat.dispose();
    };
  }, [bombGroup]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const clamped = Math.min(delta, 0.05);
    const scaleBoost = 1 + Math.min(0.38, (pendingBomb.drawCount - 2) * 0.055);
    const pulseSpeed = 3.4 + Math.min(6, pendingBomb.drawCount * 0.55);
    const wave = reducedMotion ? 0.5 : (Math.sin(t * pulseSpeed) + 1) * 0.5;

    if (rootRef.current) {
      const pulse = reducedMotion ? 1 : 1 + (wave - 0.5) * 0.12;
      rootRef.current.scale.setScalar(1.14 * scaleBoost * pulse);
      rootRef.current.position.y =
        0.055 + (reducedMotion ? 0 : Math.sin(t * 2.9) * 0.0045);
      if (!reducedMotion) {
        rootRef.current.rotation.y += clamped * (1.1 + pendingBomb.drawCount * 0.12);
      }
    }

    if (haloRef.current && !reducedMotion) {
      haloRef.current.rotation.z -= clamped * 2.5;
      haloRef.current.rotation.x += clamped * 1.2;
    }

    if (coreMatRef.current) {
      coreMatRef.current.emissiveIntensity = 1.75 + wave * 1.35;
    }

    if (auraSpriteMatRef.current) {
      auraSpriteMatRef.current.opacity = 0.44 + wave * 0.24;
    }

    if (feltPoolMatRef.current) {
      feltPoolMatRef.current.opacity = 0.34 + wave * 0.2;
    }
  });

  return (
    <group position={[-0.015, 0, 0.012]}>
      {/* Grounded crimson-amber energy glow cast onto the emerald felt */}
      <mesh position={[0, 0.0022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.145, 0.145]} />
        <meshBasicMaterial
          ref={feltPoolMatRef}
          map={glowTexture}
          transparent
          opacity={0.44}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <group ref={rootRef} position={[0, 0.055, 0]}>
        <primitive object={bombGroup} />

        {/* Soft camera-facing energy bloom aura (works identically on mobile & desktop) */}
        <sprite scale={[0.095, 0.095, 1]}>
          <spriteMaterial
            ref={auraSpriteMatRef}
            map={glowTexture}
            transparent
            opacity={0.56}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 4. Sculpted 3D Kadi Declaration Token
// ---------------------------------------------------------------------------
function KadiToken3D({
  position,
  reducedMotion
}: {
  readonly position: readonly [number, number, number];
  readonly reducedMotion: boolean;
}) {
  const gltf = useGLTF(KADI_PROPS_MODEL_URL);
  const groupRef = useRef<THREE.Group | null>(null);
  const dropProgressRef = useRef<number>(0);

  const goldPoolTexture = useMemo(
    () =>
      createSoftRadialGlowTexture(
        "rgba(255, 226, 138, 0.85)",
        "rgba(230, 180, 76, 0.35)",
        "rgba(230, 180, 76, 0)"
      ),
    []
  );

  useEffect(() => {
    return () => {
      goldPoolTexture.dispose();
    };
  }, [goldPoolTexture]);

  const tokenGroup = useMemo(() => {
    const group = new THREE.Group();
    const names = new Set(["KadiTokenBody", "KadiTokenRim", "KadiTokenCrest"]);
    gltf.scene.traverse((child) => {
      if (names.has(child.name)) {
        group.add(child.clone(true));
      }
    });
    return group;
  }, [gltf.scene]);

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const clamped = Math.min(delta, 0.05);

    if (reducedMotion) {
      dropProgressRef.current = 1;
      grp.position.y = 0.001;
      grp.rotation.y = 0;
      return;
    }

    if (dropProgressRef.current < 1) {
      dropProgressRef.current = Math.min(1, dropProgressRef.current + clamped * 4.5);
      const easeOut = 1 - Math.pow(1 - dropProgressRef.current, 3);
      grp.position.y = 0.001 + (1 - easeOut) * 0.14;
    } else {
      grp.position.y = 0.001;
      grp.rotation.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.15;
    }
  });

  return (
    <group position={[position[0], 0, position[2]]}>
      <mesh position={[0, 0.0016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.105, 0.105]} />
        <meshBasicMaterial
          map={goldPoolTexture}
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <group ref={groupRef} position={[0, 0.001, 0]} scale={1.15}>
        <primitive object={tokenGroup} />
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 5. Interactive Orbiting 3D Suit Totems
// ---------------------------------------------------------------------------
function SuitTotemsSelector3D({
  canSelect,
  reducedMotion,
  onSelectSuit
}: {
  readonly canSelect: boolean;
  readonly reducedMotion: boolean;
  readonly onSelectSuit: (suit: Suit) => void;
}) {
  const gltf = useGLTF(SUIT_TOTEMS_MODEL_URL);
  const orbitRef = useRef<THREE.Group | null>(null);

  const totemMeshes = useMemo(() => {
    const map: Partial<Record<Suit, THREE.Object3D>> = {};
    for (const suit of SUITS) {
      const targetName = TOTEM_MESH_BY_SUIT[suit];
      gltf.scene.traverse((child) => {
        if (child.name === targetName && !map[suit]) {
          map[suit] = child.clone(true);
        }
      });
    }
    return map;
  }, [gltf.scene]);

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, []);

  useFrame((state, delta) => {
    if (!orbitRef.current || reducedMotion) return;
    orbitRef.current.rotation.y += Math.min(delta, 0.05) * 0.48;
    orbitRef.current.position.y = 0.135 + Math.sin(state.clock.elapsedTime * 2.4) * 0.006;
  });

  const radius = 0.115;

  return (
    <group ref={orbitRef} position={[DISCARD_PILE_POS[0], 0.135, DISCARD_PILE_POS[2]]}>
      {SUITS.map((suit, idx) => {
        const obj = totemMeshes[suit];
        if (!obj) return null;
        const angle = (idx * Math.PI) / 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const color = SUIT_THEMES[suit].accent;

        return (
          <group
            key={suit}
            position={[x, 0, z]}
            scale={1.35}
            onPointerOver={(e) => {
              e.stopPropagation();
              if (canSelect && typeof document !== "undefined") {
                document.body.style.cursor = "pointer";
              }
            }}
            onPointerOut={() => {
              if (typeof document !== "undefined") {
                document.body.style.cursor = "auto";
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (canSelect) {
                onSelectSuit(suit);
              }
            }}
          >
            <primitive object={obj} />
            <mesh visible={false}>
              <sphereGeometry args={[0.032, 8, 8]} />
              <meshBasicMaterial transparent opacity={0} />
            </mesh>
            <mesh position={[0, -0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.018, 0.023, 24]} />
              <meshBasicMaterial
                color={color}
                transparent
                opacity={0.75}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 6. Opponent 3D Seat Pedestal + Low-Poly Character Skin + Fanned Card Backs
// ---------------------------------------------------------------------------
function OpponentSeat3D({
  player,
  skinId,
  position,
  seatScale,
  maxVisibleBacks,
  hideHandFan,
  isCurrentTurn,
  isWinner,
  isDefeated,
  accentColor,
  characterCue,
  cardBackAsset,
  reducedMotion
}: {
  readonly player: PublicPlayerView;
  readonly skinId: CharacterSkinId;
  readonly position: readonly [number, number, number];
  readonly seatScale: number;
  readonly maxVisibleBacks: number;
  readonly hideHandFan: boolean;
  readonly isCurrentTurn: boolean;
  readonly isWinner: boolean;
  readonly isDefeated: boolean;
  readonly accentColor: string;
  readonly characterCue?: CharacterAnimationCue;
  readonly cardBackAsset: SharedCardBackAsset;
  readonly reducedMotion: boolean;
}) {
  const seatGltf = useGLTF(PLAYER_SEATS_MODEL_URL);
  const glowMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const targetGlowColorRef = useRef<THREE.Color>(new THREE.Color("#6B5A38"));

  const facingYaw = Math.atan2(-position[0], -position[2]);
  const seatClone = useMemo(() => seatGltf.scene.clone(true), [seatGltf.scene]);

  useEffect(() => {
    const glowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#C49A52"),
      emissive: new THREE.Color("#C49A52"),
      emissiveIntensity: 0.85,
      toneMapped: false,
      roughness: 0.22
    });
    glowMatRef.current = glowMat;

    seatClone.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name === "SeatGlowArc") {
        child.material = glowMat;
      }
    });

    return () => {
      glowMatRef.current = null;
      glowMat.dispose();
    };
  }, [seatClone]);

  const statusColor = !player.isConnected
    ? "#F59E0B"
    : isWinner
      ? "#F5C451"
      : player.hasDeclaredKadi
        ? "#F5C451"
        : player.isCardless
          ? "#FF3B6B"
          : isCurrentTurn
            ? "#1AD196"
            : "#7D6A43";

  useEffect(() => {
    targetGlowColorRef.current.set(statusColor);
  }, [statusColor]);

  useFrame((state, delta) => {
    const mat = glowMatRef.current;
    if (!mat) return;

    const lerpStep = reducedMotion ? 1 : Math.min(1, Math.min(delta, 0.05) * 8);
    mat.color.lerp(targetGlowColorRef.current, lerpStep);
    mat.emissive.lerp(targetGlowColorRef.current, lerpStep);

    if (!player.isConnected) {
      const slowPulse = reducedMotion
        ? 0.65
        : 0.45 + ((Math.sin(state.clock.elapsedTime * 2.2) + 1) * 0.5) * 0.45;
      mat.emissiveIntensity = slowPulse;
    } else if (isWinner || isCurrentTurn || player.hasDeclaredKadi) {
      const wave = reducedMotion
        ? 1
        : 0.85 + ((Math.sin(state.clock.elapsedTime * 4) + 1) * 0.5) * 1.05;
      mat.emissiveIntensity = (isWinner ? 1.7 : 1.45) * wave;
    } else {
      mat.emissiveIntensity = 0.52;
    }
  });

  const visibleBackCount = hideHandFan
    ? 0
    : Math.min(maxVisibleBacks, player.cardCount);
  const mid = (visibleBackCount - 1) / 2;

  return (
    <group
      position={[position[0], 0.025, position[2]]}
      rotation={[0, facingYaw, 0]}
      scale={seatScale}
    >
      <primitive object={seatClone} />

      <group position={[0, -0.055, -0.088]} scale={1.06}>
        <Suspense fallback={null}>
          <OpponentCharacter3D
            skinId={skinId}
            isActiveTurn={isCurrentTurn}
            hasDeclaredKadi={player.hasDeclaredKadi}
            isWinner={isWinner}
            isDefeated={isDefeated}
            accentColor={accentColor}
            cue={characterCue}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      </group>

      {visibleBackCount > 0 && cardBackAsset.primitives.length > 0 && (
        <group position={[0, 0.042, -0.01]} rotation={[0.24, Math.PI, 0]}>
          {Array.from({ length: visibleBackCount }, (_, idx) => {
            const offset = idx - mid;
            return (
              <group
                key={idx}
                position={[offset * 0.017, -Math.abs(offset) * 0.002, idx * 0.0014]}
                rotation={[0, 0, -offset * 0.085]}
                scale={0.78}
              >
                {cardBackAsset.primitives.map((prim) => (
                  <mesh
                    key={prim.key}
                    geometry={prim.geometry}
                    material={
                      prim.isEdge ? cardBackAsset.edgeMaterial : cardBackAsset.backMaterial
                    }
                  />
                ))}
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 7. Flying 3D Cards & Table-Contained Feathered GLSL Shockwave Ripple
// ---------------------------------------------------------------------------
function CardFaceFlight3DItem({
  cue,
  reducedMotion
}: {
  readonly cue: CardFaceFlightCue;
  readonly reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const travelYaw = Math.atan2(cue.to[0] - cue.from[0], cue.to[2] - cue.from[2]);

  useFrame(() => {
    const grp = groupRef.current;
    if (!grp) return;

    if (reducedMotion) {
      grp.visible = false;
      return;
    }

    const elapsed = performance.now() - cue.startedAtMs - cue.delayMs;
    if (elapsed < 0) {
      grp.visible = false;
      return;
    }

    const t = Math.min(1, elapsed / cue.durationMs);
    if (t >= 1) {
      grp.visible = false;
      return;
    }

    grp.visible = true;
    const ease = 1 - Math.pow(1 - t, 3);
    const arcHeight = Math.sin(t * Math.PI) * 0.145;

    grp.position.set(
      cue.from[0] + (cue.to[0] - cue.from[0]) * ease,
      cue.from[1] + (cue.to[1] - cue.from[1]) * ease + arcHeight,
      cue.from[2] + (cue.to[2] - cue.from[2]) * ease
    );
    grp.rotation.set(
      -Math.PI / 2 + Math.sin(t * Math.PI) * 0.45,
      0,
      travelYaw * (1 - ease) * 0.45
    );
  });

  return (
    <group ref={groupRef} visible={false}>
      <KadiCard3D
        card={cue.card}
        faceDown={false}
        scale={TABLE_CARD_SCALE}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}

function CardBackFlight3DItem({
  cue,
  cardBackAsset,
  reducedMotion
}: {
  readonly cue: CardBackFlightCue;
  readonly cardBackAsset: SharedCardBackAsset;
  readonly reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const travelYaw = Math.atan2(cue.to[0] - cue.from[0], cue.to[2] - cue.from[2]);

  useFrame(() => {
    const grp = groupRef.current;
    if (!grp) return;

    if (reducedMotion) {
      grp.visible = false;
      return;
    }

    const elapsed = performance.now() - cue.startedAtMs - cue.delayMs;
    if (elapsed < 0) {
      grp.visible = false;
      return;
    }

    const t = Math.min(1, elapsed / cue.durationMs);
    if (t >= 1) {
      grp.visible = false;
      return;
    }

    grp.visible = true;
    const ease = 1 - Math.pow(1 - t, 3);
    const arcHeight = Math.sin(t * Math.PI) * 0.115;

    grp.position.set(
      cue.from[0] + (cue.to[0] - cue.from[0]) * ease,
      cue.from[1] + (cue.to[1] - cue.from[1]) * ease + arcHeight,
      cue.from[2] + (cue.to[2] - cue.from[2]) * ease
    );
    grp.rotation.set(
      Math.PI / 2 - Math.sin(t * Math.PI) * 0.35,
      0,
      travelYaw * (1 - ease) * 0.45
    );
  });

  return (
    <group ref={groupRef} visible={false} scale={TABLE_CARD_SCALE * 0.92}>
      {cardBackAsset.primitives.map((prim) => (
        <mesh
          key={prim.key}
          geometry={prim.geometry}
          material={prim.isEdge ? cardBackAsset.edgeMaterial : cardBackAsset.backMaterial}
        />
      ))}
    </group>
  );
}

/**
 * Feathered GLSL energy ripple clamped cleanly inside the emerald felt so shockwaves
 * dissolve smoothly before reaching the brass rim, characters, or HUD.
 */
function ShockwaveRing3D({ cue }: { readonly cue: TableShockwaveCue }) {
  const meshRef = useRef<THREE.Mesh | null>(null);
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  // Clamp ripple diameter cleanly within the octagonal table felt
  const clampedDiameter = Math.min(cue.maxRadius, 0.31) * 2.0;

  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(cue.color) },
      uProgress: { value: 0 }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame(() => {
    const mesh = meshRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;

    const t = (performance.now() - cue.startedAtMs) / cue.durationMs;
    if (t < 0 || t >= 1) {
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    const easeOut = 1 - Math.pow(1 - t, 2.4);
    if (mat.uniforms.uProgress) {
      mat.uniforms.uProgress.value = easeOut;
    }
  });

  return (
    <mesh
      ref={meshRef}
      visible={false}
      position={[cue.origin[0], 0.0032, cue.origin[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[clampedDiameter, clampedDiameter]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={SHOCKWAVE_VERTEX}
        fragmentShader={SHOCKWAVE_FRAGMENT}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Main ArenaProps3D Composite
// ---------------------------------------------------------------------------
export interface ArenaProps3DProps {
  readonly players: readonly PublicPlayerView[];
  readonly playerSkins: Readonly<Record<string, CharacterSkinId>>;
  readonly characterCues: Readonly<Record<string, CharacterAnimationCue>>;
  readonly localPlayerId: string;
  readonly currentPlayerId: string;
  readonly winnerId: string | null;
  readonly accentColor: string;
  readonly phase: GamePhase;
  readonly pendingBomb: PendingBomb | null;
  readonly hideOpponentHands?: boolean;
  readonly canLocalSelectSuit: boolean;
  readonly flyingCards: readonly FlyingCardCue[];
  readonly shockwaves: readonly TableShockwaveCue[];
  readonly reducedMotion: boolean;
  readonly onSelectSuit: (suit: Suit) => void;
}

export function ArenaProps3D({
  players,
  playerSkins,
  characterCues,
  localPlayerId,
  currentPlayerId,
  winnerId,
  accentColor,
  phase,
  pendingBomb,
  hideOpponentHands = false,
  canLocalSelectSuit,
  flyingCards,
  shockwaves,
  reducedMotion,
  onSelectSuit
}: ArenaProps3DProps) {
  const cardBackAsset = useSharedCardBackAsset();
  const seatScale = players.length >= 5 ? 0.9 : 1.0;
  const maxVisibleBacks = players.length >= 5 ? 6 : 7;

  return (
    <group>
      {players.map((player, idx) => {
        if (player.id === localPlayerId) return null;
        const pos = getSeatWorldPosition(idx, players.length);
        const isWinner = phase === "ROUND_OVER" && winnerId === player.id;
        const isDefeated =
          phase === "ROUND_OVER" && winnerId !== null && winnerId !== player.id;

        return (
          <OpponentSeat3D
            key={player.id}
            player={player}
            skinId={playerSkins[player.id] ?? "nairobi_gold"}
            position={pos}
            seatScale={seatScale}
            maxVisibleBacks={maxVisibleBacks}
            hideHandFan={hideOpponentHands}
            isCurrentTurn={player.id === currentPlayerId && phase !== "ROUND_OVER"}
            isWinner={isWinner}
            isDefeated={isDefeated}
            accentColor={accentColor}
            characterCue={characterCues[player.id]}
            cardBackAsset={cardBackAsset}
            reducedMotion={reducedMotion}
          />
        );
      })}

      {players.map((player, idx) => {
        if (!player.hasDeclaredKadi) return null;
        const seat = getSeatWorldPosition(idx, players.length);
        const tokenPos: readonly [number, number, number] = [
          seat[0] * 0.62,
          0.001,
          seat[2] * 0.56
        ];
        return (
          <KadiToken3D
            key={`kadi-token-${player.id}`}
            position={tokenPos}
            reducedMotion={reducedMotion}
          />
        );
      })}

      {pendingBomb !== null && (
        <BombCore3D pendingBomb={pendingBomb} reducedMotion={reducedMotion} />
      )}

      {phase === "CHOOSING_SUIT" && (
        <SuitTotemsSelector3D
          canSelect={canLocalSelectSuit}
          reducedMotion={reducedMotion}
          onSelectSuit={onSelectSuit}
        />
      )}

      {flyingCards.map((cue) =>
        cue.variant === "BACK" ? (
          <CardBackFlight3DItem
            key={cue.id}
            cue={cue}
            cardBackAsset={cardBackAsset}
            reducedMotion={reducedMotion}
          />
        ) : (
          <CardFaceFlight3DItem
            key={cue.id}
            cue={cue}
            reducedMotion={reducedMotion}
          />
        )
      )}

      {shockwaves.map((wave) => (
        <ShockwaveRing3D key={wave.id} cue={wave} />
      ))}
    </group>
  );
}

useGLTF.preload(SUIT_TOTEMS_MODEL_URL);
useGLTF.preload(KADI_PROPS_MODEL_URL);
useGLTF.preload(PLAYER_SEATS_MODEL_URL);