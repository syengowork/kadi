"use client";

import type { Card } from "@kadi/game-engine";
import { useGLTF } from "@react-three/drei";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { getSpecialCardMeta } from "@/components/cards/card-tokens";
import {
  CARD_BACK_TEXTURE_URL,
  getCardFaceTextureUrl,
  useCardBackTexture,
  useCardFaceTexture
} from "@/lib/card-texture-cache";

export const CARD_MODEL_URL = "/models/kadi_card.glb";
export { CARD_BACK_TEXTURE_URL, getCardFaceTextureUrl };

type CardSlot = "front" | "back" | "edge";

interface CardPrimitive {
  readonly key: string;
  readonly geometry: THREE.BufferGeometry;
  readonly slot: CardSlot;
}

function resolveSlotFromMaterialName(name: string, index: number): CardSlot {
  const normalized = name.toLowerCase();
  if (normalized.includes("front")) return "front";
  if (normalized.includes("back")) return "back";
  if (normalized.includes("edge")) return "edge";
  if (index === 0) return "front";
  if (index === 1) return "back";
  return "edge";
}

export interface KadiCard3DProps {
  readonly card: Card;
  readonly faceDown?: boolean;
  readonly autoSpin?: boolean;
  readonly reducedMotion?: boolean;
  readonly scale?: number;
  readonly position?: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
  readonly onClick?: (event: ThreeEvent<MouseEvent>) => void;
}

/**
 * Reusable 3D Kadi playing card backed by Blender's `kadi_card.glb`.
 * Uses declarative R3F materials so textures update in place (React Compiler clean),
 * and handles clicks at the root group with `stopPropagation()` to prevent multi-mesh double hits.
 */
export function KadiCard3D({
  card,
  faceDown = false,
  autoSpin = false,
  reducedMotion = false,
  scale = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  onClick
}: KadiCard3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const flipAngleRef = useRef<number>(faceDown ? Math.PI : 0);
  const spinAngleRef = useRef<number>(0);

  const gltf = useGLTF(CARD_MODEL_URL);
  const faceTexture = useCardFaceTexture(card);
  const backTexture = useCardBackTexture();

  const primitives = useMemo<readonly CardPrimitive[]>(() => {
    const collected: CardPrimitive[] = [];
    let index = 0;

    gltf.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const matName = Array.isArray(child.material)
          ? (child.material[0]?.name ?? "")
          : child.material.name;

        collected.push({
          key: `${child.name || "primitive"}-${index}`,
          geometry: child.geometry,
          slot: resolveSlotFromMaterialName(matName, index)
        });
        index += 1;
      }
    });

    return collected;
  }, [gltf.scene]);

  const isPower = getSpecialCardMeta(card).isPower;

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const clamped = Math.min(delta, 0.05);
    const targetFlip = faceDown ? Math.PI : 0;

    if (reducedMotion) {
      flipAngleRef.current = targetFlip;
      spinAngleRef.current = 0;
    } else {
      const step = 1 - Math.exp(-10 * clamped);
      flipAngleRef.current += (targetFlip - flipAngleRef.current) * step;

      if (autoSpin) {
        spinAngleRef.current += clamped * 0.55;
      } else {
        spinAngleRef.current *= 1 - step;
      }
    }

    group.rotation.y = rotation[1] + flipAngleRef.current + spinAngleRef.current;
  });

  if (primitives.length === 0) {
    return null;
  }

  const handleGroupClick = onClick
    ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onClick(event);
      }
    : undefined;

  return (
    <group
      ref={groupRef}
      position={[position[0], position[1], position[2]]}
      rotation={[rotation[0], rotation[1], rotation[2]]}
      scale={scale}
      onClick={handleGroupClick}
    >
      {primitives.map((primitive) => (
        <mesh
          key={primitive.key}
          geometry={primitive.geometry}
          castShadow
          receiveShadow
        >
          {primitive.slot === "front" ? (
            <meshStandardMaterial
              name="CardFront"
              map={faceTexture}
              roughness={isPower ? 0.3 : 0.38}
              metalness={isPower ? 0.16 : 0.06}
            />
          ) : primitive.slot === "back" ? (
            <meshStandardMaterial
              name="CardBack"
              map={backTexture}
              roughness={0.36}
              metalness={0.14}
            />
          ) : (
            <meshStandardMaterial
              name="CardEdge"
              color="#C49A52"
              roughness={0.24}
              metalness={0.92}
            />
          )}
        </mesh>
      ))}
    </group>
  );
}

useGLTF.preload(CARD_MODEL_URL);