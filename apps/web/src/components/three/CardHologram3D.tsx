"use client";

import { type Card, type Suit, isJokerCard } from "@kadi/game-engine";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  SUIT_THEMES,
  getCardTheme,
  getSpecialCardMeta
} from "@/components/cards/card-tokens";
import { useCardFaceTexture } from "@/lib/card-texture-cache";

const HOLO_CARD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uMaterialize;

  float hash11(float p) {
    return fract(sin(p * 127.1) * 43758.5453123);
  }

  void main() {
    vUv = uv;
    vec3 pos = position;

    float glitchAmt = (1.0 - uMaterialize) * 0.011;
    float slice = floor(uv.y * 16.0 + uTime * 22.0);
    float offset = (hash11(slice) - 0.5) * 2.0 * glitchAmt;
    pos.x += offset;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const HOLO_CARD_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uMaterialize;
  uniform float uReducedMotion;

  varying vec2 vUv;

  void main() {
    vec2 centered = abs(vUv - 0.5) * 2.0;
    vec2 corner = max(centered - vec2(0.84, 0.88), 0.0);
    float cornerDist = length(corner / vec2(0.16, 0.12));
    // Smooth anti-aliased rounded corners (no jagged pixel steps on mobile)
    float cornerAlpha = 1.0 - smoothstep(0.92, 1.02, cornerDist);
    if (cornerAlpha < 0.01) discard;

    // Sample shared flipY=false card texture upright on PlaneGeometry
    vec2 sampleUv = vec2(vUv.x, 1.0 - vUv.y);
    vec4 tex = texture2D(uMap, sampleUv);

    float scanPhase = uReducedMotion > 0.5 ? 0.0 : uTime * 11.0;
    float scan = sin(vUv.y * 95.0 - scanPhase) * 0.5 + 0.5;
    float scanFactor = mix(0.96, 1.02, scan);

    float sweepPos = fract(uTime * 0.28);
    float sweepBand = uReducedMotion > 0.5
      ? 0.0
      : smoothstep(0.065, 0.0, abs(vUv.y - sweepPos)) * 0.14;

    float edgeX = smoothstep(0.89, 0.99, centered.x);
    float edgeY = smoothstep(0.92, 0.99, centered.y);
    float borderGlow = clamp(max(edgeX, edgeY), 0.0, 1.0);

    // Keep card artwork crisp and richly contrasted instead of milky/over-exposed
    vec3 cardRgb = tex.rgb * 1.02 * scanFactor;
    vec3 holoTint = uColor * (0.06 + sweepBand + borderGlow * 0.95);
    vec3 finalRgb = cardRgb + holoTint + uColor * (1.0 - uMaterialize) * 0.72;

    float alpha = (0.9 + borderGlow * 0.1) * cornerAlpha * smoothstep(0.0, 0.85, uMaterialize);
    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

const HOLO_BEAM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const HOLO_BEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uReducedMotion;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, 1.65);
    float verticalFade = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.48);

    float phase = uReducedMotion > 0.5 ? 0.0 : uTime * 2.0;
    float lines = 0.78 + 0.22 * sin((vUv.y * 22.0 - phase) * 6.28318);

    float alpha = verticalFade * (0.08 + fresnel * 0.26) * lines * uIntensity;
    vec3 col = uColor * (1.04 + fresnel * 0.45);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createHoloBannerTexture(
  card: Card,
  activeSuit: Suit,
  pendingBombCount: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");

  const cardTheme = getCardTheme(card);
  const suitTheme = SUIT_THEMES[activeSuit];
  const meta = getSpecialCardMeta(card);
  const accent = pendingBombCount > 0 ? "#FF3B6B" : suitTheme.accent;

  if (ctx) {
    ctx.clearRect(0, 0, 512, 112);

    ctx.fillStyle = "rgba(11, 14, 20, 0.88)";
    ctx.beginPath();
    ctx.moveTo(24, 12);
    ctx.lineTo(488, 12);
    ctx.lineTo(504, 30);
    ctx.lineTo(504, 82);
    ctx.lineTo(488, 100);
    ctx.lineTo(24, 100);
    ctx.lineTo(8, 82);
    ctx.lineTo(8, 30);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    const headline = isJokerCard(card)
      ? `${card.jokerColor === "RED" ? "FIRE" : "SHADOW"} JOKER`
      : `${suitTheme.symbol} ${card.rank} OF ${suitTheme.label.toUpperCase()}`;

    ctx.font = "900 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#F5EFE3";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(headline, 256, 44);

    const subtitle =
      pendingBombCount > 0 ? `ACTIVE BOMB · PICK +${pendingBombCount}` : meta.roleTag;

    ctx.font = "800 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = pendingBombCount > 0 ? "#FF7A99" : cardTheme.highlight;
    ctx.fillText(subtitle, 256, 78);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  return tex;
}

export interface CardHologram3DProps {
  readonly card: Card;
  readonly activeSuit: Suit;
  readonly pendingBombCount: number;
  readonly position: readonly [number, number, number];
  readonly showMiniBanner?: boolean;
  readonly enabled?: boolean;
  readonly reducedMotion?: boolean;
}

/**
 * Companion floating 3D hologram projecting the top discard card above the emitter bezel.
 */
export function CardHologram3D({
  card,
  activeSuit,
  pendingBombCount,
  position,
  showMiniBanner = false,
  enabled = true,
  reducedMotion = false
}: CardHologram3DProps) {
  const gl = useThree((s) => s.gl);
  const maxAnisotropy = gl.capabilities.getMaxAnisotropy();

  const holoFloatRef = useRef<THREE.Group | null>(null);
  const runeRingRef = useRef<THREE.Group | null>(null);
  const holoCardMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const beamMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const materializeRef = useRef<number>(1);
  const lastCardIdRef = useRef<string>(card.id);
  const targetColorRef = useRef<THREE.Color>(new THREE.Color("#38BDF8"));

  const faceTexture = useCardFaceTexture(card);

  const accentHex =
    pendingBombCount > 0 ? "#FF3B6B" : SUIT_THEMES[activeSuit].accent;

  const bannerTexture = useMemo(
    () =>
      showMiniBanner
        ? createHoloBannerTexture(card, activeSuit, pendingBombCount, maxAnisotropy)
        : null,
    [card, activeSuit, pendingBombCount, showMiniBanner, maxAnisotropy]
  );

  useEffect(() => {
    return () => {
      bannerTexture?.dispose();
    };
  }, [bannerTexture]);

  const initialCardUniforms = useMemo(
    () => ({
      uMap: { value: faceTexture },
      uColor: { value: new THREE.Color(accentHex) },
      uTime: { value: 0 },
      uMaterialize: { value: 1 },
      uReducedMotion: { value: reducedMotion ? 1 : 0 }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const initialBeamUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(accentHex) },
      uTime: { value: 0 },
      uIntensity: { value: 0.72 },
      uReducedMotion: { value: reducedMotion ? 1 : 0 }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    if (lastCardIdRef.current !== card.id) {
      lastCardIdRef.current = card.id;
      materializeRef.current = reducedMotion ? 1 : 0.08;
    }
  }, [card.id, reducedMotion]);

  useFrame((state, delta) => {
    if (!enabled) return;

    const elapsed = state.clock.elapsedTime;
    const clampedDelta = Math.min(delta, 0.05);

    if (reducedMotion) {
      materializeRef.current = 1;
    } else if (materializeRef.current < 1) {
      materializeRef.current = Math.min(1, materializeRef.current + clampedDelta * 3.8);
    }

    targetColorRef.current.set(accentHex);

    const cardMat = holoCardMatRef.current;
    if (cardMat) {
      const u = cardMat.uniforms;
      if (u.uMap) u.uMap.value = faceTexture;
      if (u.uColor) {
        (u.uColor.value as THREE.Color).lerp(targetColorRef.current, clampedDelta * 8);
      }
      if (u.uTime) u.uTime.value = elapsed;
      if (u.uMaterialize) u.uMaterialize.value = materializeRef.current;
      if (u.uReducedMotion) u.uReducedMotion.value = reducedMotion ? 1 : 0;
    }

    const beamMat = beamMatRef.current;
    if (beamMat) {
      const u = beamMat.uniforms;
      if (u.uColor) {
        (u.uColor.value as THREE.Color).lerp(targetColorRef.current, clampedDelta * 8);
      }
      if (u.uTime) u.uTime.value = elapsed;
      if (u.uIntensity) u.uIntensity.value = pendingBombCount > 0 ? 0.96 : 0.68;
      if (u.uReducedMotion) u.uReducedMotion.value = reducedMotion ? 1 : 0;
    }

    if (holoFloatRef.current) {
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 2.1) * 0.003;
      holoFloatRef.current.position.y = 0.114 + bob;
    }

    if (runeRingRef.current && !reducedMotion) {
      runeRingRef.current.rotation.y += clampedDelta * (pendingBombCount > 0 ? 0.85 : 0.26);
    }
  });

  if (!enabled) {
    return null;
  }

  return (
    <group position={[position[0], position[1], position[2]]}>
      <group ref={runeRingRef} position={[0, 0.0022, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.088, 0.0915, 64]} />
          <meshBasicMaterial
            color={accentHex}
            transparent
            opacity={0.44}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.075, 0.077, 48]} />
          <meshBasicMaterial
            color="#E6C987"
            transparent
            opacity={0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const ang = (i * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.096, 0.0005, Math.sin(ang) * 0.096]}
              rotation={[-Math.PI / 2, 0, ang]}
            >
              <circleGeometry args={[0.0052, 4]} />
              <meshBasicMaterial
                color={accentHex}
                transparent
                opacity={0.82}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>

      <mesh position={[0, 0.058, -0.02]} rotation={[0.16, 0, 0]}>
        <cylinderGeometry args={[0.074, 0.052, 0.106, 36, 1, true]} />
        <shaderMaterial
          ref={beamMatRef}
          vertexShader={HOLO_BEAM_VERTEX}
          fragmentShader={HOLO_BEAM_FRAGMENT}
          uniforms={initialBeamUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <group
        ref={holoFloatRef}
        position={[0, 0.114, -0.044]}
        rotation={[-0.38, 0, 0]}
      >
        <mesh>
          <planeGeometry args={[0.084, 0.117]} />
          <shaderMaterial
            ref={holoCardMatRef}
            vertexShader={HOLO_CARD_VERTEX}
            fragmentShader={HOLO_CARD_FRAGMENT}
            uniforms={initialCardUniforms}
            transparent
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        <mesh position={[0, 0, -0.002]}>
          <planeGeometry args={[0.091, 0.124]} />
          <meshBasicMaterial
            color={accentHex}
            transparent
            opacity={0.1}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {bannerTexture && (
          <mesh position={[0, 0.08, 0.006]}>
            <planeGeometry args={[0.145, 0.031]} />
            <meshBasicMaterial
              map={bannerTexture}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}