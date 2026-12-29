"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CharacterAnimationCue } from "@/hooks/useCharacterAnimation";
import {
  CHARACTER_MODELS_URL,
  CHARACTER_SKINS,
  type CharacterSkinId
} from "./character-skins";

export const CHARACTER_ANIMATION_STATES = [
  "IDLE",
  "YOUR_TURN",
  "THINKING",
  "PLAY_CARD",
  "DRAW_CARD",
  "BOMBED",
  "KADI",
  "VICTORY",
  "DEFEAT",
  "REACTION"
] as const;

export type CharacterAnimationState = (typeof CHARACTER_ANIMATION_STATES)[number];

interface CharacterRigRefs {
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  eyebrows: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  leftElbow: THREE.Object3D | null;
  leftWrist: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  rightElbow: THREE.Object3D | null;
  rightWrist: THREE.Object3D | null;
}

interface AnchorMarker {
  readonly key: string;
  readonly position: readonly [number, number, number];
  readonly color: string;
}

export interface OpponentCharacter3DProps {
  readonly skinId: CharacterSkinId;
  readonly isActiveTurn: boolean;
  readonly hasDeclaredKadi: boolean;
  readonly isWinner: boolean;
  readonly isDefeated?: boolean;
  readonly accentColor: string;
  readonly cue?: CharacterAnimationCue;
  /** Optional explicit showroom animation state override (for `/characters-preview`). */
  readonly overrideState?: CharacterAnimationState;
  readonly wireframe?: boolean;
  readonly showAnchors?: boolean;
  readonly reducedMotion: boolean;
}

/**
 * Reusable low-poly Nairobi Lounge 3D character driven by Blender's shared
 * articulated hierarchy (`TorsoPivot`, `HeadPivot`, `EyebrowsPivot`,
 * `Left/RightArmPivot -> ElbowPivot -> WristPivot`) and standardized anchors.
 * Supports both shared multi-skin GLBs and standalone per-skin GLBs (e.g. `custom_signature`).
 */
export function OpponentCharacter3D({
  skinId,
  isActiveTurn,
  hasDeclaredKadi,
  isWinner,
  isDefeated = false,
  accentColor,
  cue,
  overrideState,
  wireframe = false,
  showAnchors = false,
  reducedMotion
}: OpponentCharacter3DProps) {
  const skinMeta = CHARACTER_SKINS[skinId];
  const gltf = useGLTF(skinMeta.modelUrl);

  const rigRef = useRef<CharacterRigRefs>({
    torso: null,
    head: null,
    eyebrows: null,
    leftArm: null,
    leftElbow: null,
    leftWrist: null,
    rightArm: null,
    rightElbow: null,
    rightWrist: null
  });
  const accentMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const targetAccentRef = useRef<THREE.Color>(new THREE.Color("#38BDF8"));
  const browsRestYRef = useRef<number>(0.0548);
  const wireframeRef = useRef<boolean>(wireframe);

  const idlePhase = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < skinId.length; i += 1) {
      sum += skinId.charCodeAt(i);
    }
    return (sum % 13) * 0.7;
  }, [skinId]);

  const { skinRoot, baseMaterials, anchorMarkers } = useMemo(() => {
    const targetName = `Skin_${skinId}`;
    let found: THREE.Object3D | null = null;
    gltf.scene.traverse((child) => {
      if (found === null && child.name === targetName) {
        found = child;
      }
    });

    // Standalone single-skin GLBs fall back cleanly to the scene root if renamed on re-export
    if (found === null && skinMeta.modelUrl !== CHARACTER_MODELS_URL) {
      found = gltf.scene;
    }

    if (found === null) {
      return {
        skinRoot: new THREE.Group(),
        baseMaterials: new Map<THREE.Mesh, THREE.Material | THREE.Material[]>(),
        anchorMarkers: [] as AnchorMarker[]
      };
    }

    const clone = (found as THREE.Object3D).clone(true);
    const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    const markers: AnchorMarker[] = [];

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        originals.set(child, child.material);
      } else if (child.name.endsWith("Anchor")) {
        const color = child.name.endsWith("__CardFanAnchor")
          ? "#1AD196"
          : child.name.endsWith("__ReactionAnchor")
            ? "#FF3B6B"
            : child.name.endsWith("__NameplateAnchor")
              ? "#38BDF8"
              : "#F5C451";
        markers.push({
          key: child.name,
          position: [child.position.x, child.position.y, child.position.z],
          color
        });
      }
    });

    return { skinRoot: clone, baseMaterials: originals, anchorMarkers: markers };
  }, [gltf.scene, skinId, skinMeta.modelUrl]);

  // Bind pivots and clone per-instance materials safely inside useEffect (React StrictMode safe)
  useEffect(() => {
    const nextRig: CharacterRigRefs = {
      torso: null,
      head: null,
      eyebrows: null,
      leftArm: null,
      leftElbow: null,
      leftWrist: null,
      rightArm: null,
      rightElbow: null,
      rightWrist: null
    };

    const ownedMaterials = new Set<THREE.Material>();
    const dynamicAccentMat = skinMeta.reactiveAccent
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color("#38BDF8"),
          emissive: new THREE.Color("#38BDF8"),
          emissiveIntensity: 1.5,
          toneMapped: false,
          roughness: 0.2,
          metalness: 0.65,
          wireframe: wireframeRef.current
        })
      : null;

    if (dynamicAccentMat !== null) {
      ownedMaterials.add(dynamicAccentMat);
    }

    const cloneMaterialWithWireframe = (mat: THREE.Material): THREE.Material => {
      const cloned = mat.clone();
      if ("wireframe" in cloned) {
        (cloned as THREE.MeshStandardMaterial).wireframe = wireframeRef.current;
      }
      ownedMaterials.add(cloned);
      return cloned;
    };

    skinRoot.traverse((child) => {
      if (child.name.endsWith("__TorsoPivot")) nextRig.torso = child;
      else if (child.name.endsWith("__HeadPivot")) nextRig.head = child;
      else if (child.name.endsWith("__EyebrowsPivot")) {
        nextRig.eyebrows = child;
        browsRestYRef.current = child.position.y;
      } else if (child.name.endsWith("__LeftArmPivot")) nextRig.leftArm = child;
      else if (child.name.endsWith("__LeftElbowPivot")) nextRig.leftElbow = child;
      else if (child.name.endsWith("__LeftWristPivot")) nextRig.leftWrist = child;
      else if (child.name.endsWith("__RightArmPivot")) nextRig.rightArm = child;
      else if (child.name.endsWith("__RightElbowPivot")) nextRig.rightElbow = child;
      else if (child.name.endsWith("__RightWristPivot")) nextRig.rightWrist = child;

      if (child instanceof THREE.Mesh) {
        const origMat = baseMaterials.get(child) ?? child.material;
        const isReactiveAccentMesh =
          dynamicAccentMat !== null && child.name.endsWith("__Accent");

        if (Array.isArray(origMat)) {
          child.material = origMat.map((m, idx) =>
            isReactiveAccentMesh && idx === 0
              ? dynamicAccentMat
              : cloneMaterialWithWireframe(m)
          );
        } else {
          child.material = isReactiveAccentMesh
            ? dynamicAccentMat
            : cloneMaterialWithWireframe(origMat);
        }
      }
    });

    rigRef.current = nextRig;
    accentMatRef.current = dynamicAccentMat;

    return () => {
      accentMatRef.current = null;
      for (const [mesh, origMat] of baseMaterials) {
        mesh.material = origMat;
      }
      for (const mat of ownedMaterials) {
        mat.dispose();
      }
      ownedMaterials.clear();
    };
  }, [skinRoot, baseMaterials, skinMeta.reactiveAccent]);

  // Toggle wireframe inspection without recreating GPU materials
  useEffect(() => {
    wireframeRef.current = wireframe;
    skinRoot.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const mat of mats) {
          if ("wireframe" in mat) {
            (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
        }
      }
    });
  }, [skinRoot, wireframe]);

  useFrame((state, delta) => {
    const rig = rigRef.current;
    const clamped = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime + idlePhase;
    const lerpRate = reducedMotion ? 1 : 1 - Math.exp(-12 * clamped);

    // Resolve active animation state first so visor tints react to live gameplay cues too
    let mode: CharacterAnimationState = overrideState ?? "IDLE";
    let cueProgress: number | null = null;

    if (overrideState === undefined) {
      if (isWinner) mode = "VICTORY";
      else if (isDefeated) mode = "DEFEAT";
      else if (isActiveTurn) mode = "YOUR_TURN";

      if (cue !== undefined) {
        const elapsed = performance.now() - cue.startedAtMs;
        if (elapsed >= 0 && elapsed < cue.durationMs) {
          cueProgress = elapsed / cue.durationMs;
          mode =
            cue.kind === "PLAY_CARD"
              ? "PLAY_CARD"
              : cue.kind === "DRAW_CARD"
                ? "DRAW_CARD"
                : cue.kind === "BOMB_HIT"
                  ? "BOMBED"
                  : cue.kind === "KADI"
                    ? "KADI"
                    : "VICTORY";
        }
      }
    }

    if (accentMatRef.current) {
      const isGoldenAccent =
        overrideState === undefined
          ? hasDeclaredKadi || mode === "KADI" || mode === "VICTORY"
          : mode === "KADI" || mode === "VICTORY";
      const isBombAccent = mode === "BOMBED";

      targetAccentRef.current.set(
        isGoldenAccent ? "#F5C451" : isBombAccent ? "#FF3B6B" : accentColor
      );

      if (reducedMotion) {
        accentMatRef.current.color.copy(targetAccentRef.current);
        accentMatRef.current.emissive.copy(targetAccentRef.current);
      } else {
        const colorStep = 1 - Math.exp(-7 * clamped);
        accentMatRef.current.color.lerp(targetAccentRef.current, colorStep);
        accentMatRef.current.emissive.lerp(targetAccentRef.current, colorStep);
      }

      const targetIntensity =
        mode === "BOMBED"
          ? 2.2
          : mode === "YOUR_TURN" || mode === "KADI" || mode === "VICTORY"
            ? 1.9
            : 1.3;
      accentMatRef.current.emissiveIntensity +=
        (targetIntensity - accentMatRef.current.emissiveIntensity) * lerpRate;
    }

    if (haloMatRef.current) {
      const baseOpacity =
        isWinner || overrideState === "VICTORY" ? 0.92 : 0.68;
      haloMatRef.current.opacity = reducedMotion
        ? baseOpacity
        : baseOpacity + Math.sin(t * 3.4) * 0.14;
    }

    if (!rig.torso || !rig.head || !rig.leftArm || !rig.rightArm) {
      return;
    }

    let torsoY = 0;
    let torsoPitch = 0.03;
    let torsoYaw = 0;
    let torsoRoll = 0;
    let headPitch = 0.04;
    let headYaw = 0;
    let browsOffsetY = 0;
    let leftArmPitch = 0;
    let leftElbowPitch = 0;
    let leftWristPitch = 0;
    let rightArmPitch = 0;
    let rightElbowPitch = 0;
    let rightWristPitch = 0;

    // Looping phase helper when previewing transient states in `/characters-preview`
    const loopP = cueProgress ?? ((t * 1.15) % 1);
    const bell = Math.sin(loopP * Math.PI);

    if (!reducedMotion) {
      torsoY += Math.sin(t * 1.9) * 0.0024;

      switch (mode) {
        case "IDLE":
          headYaw += Math.sin(t * 0.58) * 0.13;
          break;

        case "YOUR_TURN":
          torsoPitch = 0.14 + Math.sin(t * 2.6) * 0.02;
          headPitch = 0.14;
          headYaw = Math.sin(t * 0.9) * 0.07;
          rightElbowPitch = -0.18;
          break;

        case "THINKING":
          torsoPitch = 0.08;
          torsoRoll = Math.sin(t * 0.9) * 0.045;
          headPitch = 0.06 + Math.sin(t * 1.4) * 0.05;
          headYaw = Math.sin(t * 1.7) * 0.24;
          browsOffsetY = 0.0024;
          rightArmPitch = -0.35;
          rightElbowPitch = -0.45;
          break;

        case "PLAY_CARD":
          torsoPitch = 0.06 + bell * 0.16;
          headPitch = 0.08 + bell * 0.08;
          rightArmPitch = -bell * 0.72;
          rightElbowPitch = bell * 0.36;
          rightWristPitch = -bell * 0.55;
          break;

        case "DRAW_CARD":
          torsoYaw = bell * 0.16;
          torsoPitch = 0.08 + bell * 0.1;
          leftArmPitch = -bell * 0.62;
          leftElbowPitch = bell * 0.32;
          leftWristPitch = -bell * 0.28;
          break;

        case "BOMBED":
          torsoPitch = -bell * 0.32;
          torsoRoll = Math.sin(loopP * Math.PI * 6) * (1 - loopP * 0.6) * 0.07;
          headYaw = Math.sin(loopP * Math.PI * 5) * (1 - loopP * 0.7) * 0.36;
          browsOffsetY = 0.0038 * bell;
          leftArmPitch = -bell * 0.38;
          leftElbowPitch = -bell * 0.42;
          rightArmPitch = -bell * 0.38;
          rightElbowPitch = -bell * 0.42;
          break;

        case "KADI":
          torsoY += bell * 0.012;
          torsoPitch = 0.12 + bell * 0.12;
          headPitch = Math.sin(loopP * Math.PI * 4) * 0.14;
          browsOffsetY = 0.0032;
          rightArmPitch = -0.45 - bell * 0.35;
          rightElbowPitch = -0.38;
          rightWristPitch = -0.25;
          break;

        case "VICTORY":
          torsoY += Math.abs(Math.sin(t * 5.2)) * 0.015;
          torsoRoll = Math.sin(t * 5.2) * 0.055;
          headPitch = -0.1;
          browsOffsetY = 0.0035;
          leftArmPitch = -0.62 - Math.sin(t * 5.8) * 0.18;
          leftElbowPitch = -0.35;
          rightArmPitch = -0.62 - Math.cos(t * 5.8) * 0.18;
          rightElbowPitch = -0.35;
          break;

        case "DEFEAT":
          torsoPitch = 0.18;
          headPitch = 0.28;
          headYaw = Math.sin(t * 1.1) * 0.12;
          browsOffsetY = -0.0018;
          leftArmPitch = 0.12;
          rightArmPitch = 0.12;
          break;

        case "REACTION":
          torsoY += Math.abs(Math.sin(t * 4.2)) * 0.008;
          headPitch = -0.06 + Math.sin(t * 4.2) * 0.12;
          browsOffsetY = 0.0032;
          leftArmPitch = -0.28;
          rightArmPitch = -0.28;
          break;
      }
    } else if (mode === "YOUR_TURN" || mode === "KADI") {
      torsoPitch = 0.12;
      headPitch = 0.12;
    }

    rig.torso.position.y += (torsoY - rig.torso.position.y) * lerpRate;
    rig.torso.rotation.x += (torsoPitch - rig.torso.rotation.x) * lerpRate;
    rig.torso.rotation.y += (torsoYaw - rig.torso.rotation.y) * lerpRate;
    rig.torso.rotation.z += (torsoRoll - rig.torso.rotation.z) * lerpRate;

    rig.head.rotation.x += (headPitch - rig.head.rotation.x) * lerpRate;
    rig.head.rotation.y += (headYaw - rig.head.rotation.y) * lerpRate;

    if (rig.eyebrows) {
      const targetBrowY = browsRestYRef.current + browsOffsetY;
      rig.eyebrows.position.y += (targetBrowY - rig.eyebrows.position.y) * lerpRate;
    }

    rig.leftArm.rotation.x += (leftArmPitch - rig.leftArm.rotation.x) * lerpRate;
    if (rig.leftElbow) {
      rig.leftElbow.rotation.x += (leftElbowPitch - rig.leftElbow.rotation.x) * lerpRate;
    }
    if (rig.leftWrist) {
      rig.leftWrist.rotation.x += (leftWristPitch - rig.leftWrist.rotation.x) * lerpRate;
    }

    rig.rightArm.rotation.x += (rightArmPitch - rig.rightArm.rotation.x) * lerpRate;
    if (rig.rightElbow) {
      rig.rightElbow.rotation.x += (rightElbowPitch - rig.rightElbow.rotation.x) * lerpRate;
    }
    if (rig.rightWrist) {
      rig.rightWrist.rotation.x += (rightWristPitch - rig.rightWrist.rotation.x) * lerpRate;
    }
  });

  const showGoldHalo =
    hasDeclaredKadi ||
    isWinner ||
    overrideState === "KADI" ||
    overrideState === "VICTORY";

  return (
    <group>
      <primitive object={skinRoot} />

      {/* Golden Niko Kadi / Victory Halo */}
      {showGoldHalo && (
        <mesh position={[0, 0.222, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.028, 0.036, 32]} />
          <meshBasicMaterial
            ref={haloMatRef}
            color="#F5C451"
            side={THREE.DoubleSide}
            transparent
            opacity={isWinner || overrideState === "VICTORY" ? 0.92 : 0.68}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Optional Showroom Anchor Gizmos (CardFan, Reaction, Nameplate, Seat) */}
      {showAnchors &&
        anchorMarkers.map((marker) => (
          <mesh
            key={marker.key}
            position={[marker.position[0], marker.position[1], marker.position[2]]}
          >
            <octahedronGeometry args={[0.0085, 0]} />
            <meshBasicMaterial color={marker.color} toneMapped={false} />
          </mesh>
        ))}
    </group>
  );
}

const preloadedModelUrls = new Set<string>();

/** Explicitly preloads required character GLB(s) only once a 3D match begins. */
export function preloadCharacterModels(
  skinIds?: readonly CharacterSkinId[]
): void {
  const urls = new Set<string>([CHARACTER_MODELS_URL]);
  if (skinIds) {
    for (const id of skinIds) {
      const meta = CHARACTER_SKINS[id];
      if (meta) {
        urls.add(meta.modelUrl);
      }
    }
  }
  for (const url of urls) {
    if (!preloadedModelUrls.has(url)) {
      preloadedModelUrls.add(url);
      useGLTF.preload(url);
    }
  }
}