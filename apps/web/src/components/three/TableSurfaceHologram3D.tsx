"use client";

import {
  type ActiveCardRequest,
  type Card,
  type JokerColor,
  type Suit,
  type TurnDirection,
  isJokerCard
} from "@kadi/game-engine";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  SUIT_THEMES,
  getCardTheme,
  getSpecialCardMeta
} from "@/components/cards/card-tokens";

const SURFACE_WIDTH = 0.784;
const SURFACE_HEIGHT = 0.532;
const SERIF_STACK = "'Cinzel', 'Georgia', 'Times New Roman', serif";
const SANS_STACK = "'Segoe UI', system-ui, sans-serif";

const SURFACE_HOLO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SURFACE_HOLO_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uRipple;
  uniform float uBombActive;
  uniform float uReducedMotion;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);

    // Gentle low-aliasing hologram texture shimmer (sharp on mobile & desktop DPR)
    float scanPhase = uReducedMotion > 0.5 ? 0.0 : uTime * 5.2;
    float scan = sin(vUv.y * 110.0 - scanPhase) * 0.5 + 0.5;
    float scanFactor = mix(0.96, 1.03, scan);

    vec2 discardUv = vec2(0.621, 0.477);
    vec2 aspectDelta = (vUv - discardUv) * vec2(1.474, 1.0);
    float dist = length(aspectDelta);

    float waveRadius = uRipple * 0.92;
    float waveRing = exp(-pow((dist - waveRadius) * 14.0, 2.0)) * (1.0 - uRipple);

    float breath = uReducedMotion > 0.5
      ? 1.0
      : 0.96 + 0.08 * sin(uTime * (uBombActive > 0.5 ? 4.8 : 2.0));

    vec2 centered = (vUv - 0.5) * 2.0;
    float edgeSoft = 1.0 - smoothstep(0.84, 1.0, max(abs(centered.x), abs(centered.y)));

    vec3 baseRgb = tex.rgb * scanFactor * breath * (uBombActive > 0.5 ? 1.15 : 1.06);
    vec3 shockRgb = uColor * waveRing * 1.15 * edgeSoft;

    float alpha = clamp(tex.a * 0.94 + waveRing * 0.42 * edgeSoft, 0.0, 1.0);
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(baseRgb + shockRgb, alpha);
  }
`;

function drawSuitPath(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.beginPath();

  switch (suit) {
    case "HEARTS":
      ctx.moveTo(0, 11.2);
      ctx.bezierCurveTo(-3.1, 7.9, -10.2, 3.1, -10.2, -3.1);
      ctx.bezierCurveTo(-10.2, -7.7, -7.1, -10.5, -3.7, -10.5);
      ctx.bezierCurveTo(-1.6, -10.5, -0.4, -9.2, 0, -7.2);
      ctx.bezierCurveTo(0.4, -9.2, 1.6, -10.5, 3.7, -10.5);
      ctx.bezierCurveTo(7.1, -10.5, 10.2, -7.7, 10.2, -3.1);
      ctx.bezierCurveTo(10.2, 3.1, 3.1, 7.9, 0, 11.2);
      ctx.closePath();
      break;

    case "DIAMONDS":
      ctx.moveTo(0, -11.5);
      ctx.quadraticCurveTo(4.1, -4.6, 9.4, 0);
      ctx.quadraticCurveTo(4.1, 4.6, 0, 11.5);
      ctx.quadraticCurveTo(-4.1, 4.6, -9.4, 0);
      ctx.quadraticCurveTo(-4.1, -4.6, 0, -11.5);
      ctx.closePath();
      break;

    case "CLUBS":
      ctx.moveTo(0, -10.8);
      ctx.bezierCurveTo(2.9, -10.8, 5.1, -8.6, 5.1, -5.8);
      ctx.bezierCurveTo(5.1, -4.4, 4.5, -3.2, 3.7, -2.3);
      ctx.bezierCurveTo(4.3, -2.5, 4.9, -2.6, 5.5, -2.6);
      ctx.bezierCurveTo(8.3, -2.6, 10.4, -0.4, 10.4, 2.2);
      ctx.bezierCurveTo(10.4, 5.0, 8.1, 7.2, 5.2, 7.2);
      ctx.bezierCurveTo(3.4, 7.2, 1.9, 6.3, 1.1, 5.0);
      ctx.lineTo(2.2, 9.7);
      ctx.lineTo(3.8, 11.2);
      ctx.lineTo(-3.8, 11.2);
      ctx.lineTo(-2.2, 9.7);
      ctx.lineTo(-1.1, 5.0);
      ctx.bezierCurveTo(-1.9, 6.3, -3.4, 7.2, -5.2, 7.2);
      ctx.bezierCurveTo(-8.1, 7.2, -10.4, 5.0, -10.4, 2.2);
      ctx.bezierCurveTo(-10.4, -0.4, -8.3, -2.6, -5.5, -2.6);
      ctx.bezierCurveTo(-4.9, -2.6, -4.3, -2.5, -3.7, -2.3);
      ctx.bezierCurveTo(-4.5, -3.2, -5.1, -4.4, -5.1, -5.8);
      ctx.bezierCurveTo(-5.1, -8.6, -2.9, -10.8, 0, -10.8);
      ctx.closePath();
      break;

    case "SPADES":
      ctx.moveTo(0, -11.6);
      ctx.bezierCurveTo(2.7, -8.1, 9.8, -2.9, 9.8, 2.4);
      ctx.bezierCurveTo(9.8, 6.1, 7.1, 8.1, 4.1, 8.1);
      ctx.bezierCurveTo(2.5, 8.1, 1.4, 7.3, 0.9, 6.3);
      ctx.lineTo(2.2, 9.8);
      ctx.lineTo(3.8, 11.4);
      ctx.lineTo(-3.8, 11.4);
      ctx.lineTo(-2.2, 9.8);
      ctx.lineTo(-0.9, 6.3);
      ctx.bezierCurveTo(-1.4, 7.3, -2.5, 8.1, -4.1, 8.1);
      ctx.bezierCurveTo(-7.1, 8.1, -9.8, 6.1, -9.8, 2.4);
      ctx.bezierCurveTo(-9.8, -2.9, -2.7, -8.1, 0, -11.6);
      ctx.closePath();
      break;
  }

  ctx.restore();
}

function drawJesterCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.moveTo(-10.5, 5.5);
  ctx.lineTo(-11.5, -3.5);
  ctx.quadraticCurveTo(-6.2, -1.5, -4.5, 1.0);
  ctx.lineTo(0, -10.5);
  ctx.lineTo(4.5, 1.0);
  ctx.quadraticCurveTo(6.2, -1.5, 11.5, -3.5);
  ctx.lineTo(10.5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const bells: readonly [number, number][] = [
    [-11.5, -5.4],
    [0, -12.4],
    [11.5, -5.4]
  ];
  for (const [bx, by] of bells) {
    ctx.beginPath();
    ctx.arc(bx, by, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillRect(-10.5, 6.6, 21, 2.4);
  ctx.restore();
}

function createSurfaceHologramTexture(
  card: Card,
  activeSuit: Suit,
  direction: TurnDirection,
  pendingBombCount: number,
  activeCardRequest: ActiveCardRequest | null,
  openColor: JokerColor | null,
  hideBottomCue: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 1024;
  const height = 704;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const cardTheme = getCardTheme(card);
  const displaySuit = activeCardRequest?.suit ?? activeSuit;
  const suitTheme = SUIT_THEMES[displaySuit];
  const meta = getSpecialCardMeta(card);

  const accent =
    pendingBombCount > 0
      ? "#FF3B6B"
      : activeCardRequest !== null
        ? "#F5C451"
        : openColor === "RED"
          ? "#FF4D8D"
          : openColor === "BLACK"
            ? "#38BDF8"
            : suitTheme.accent;

  const highlight =
    pendingBombCount > 0
      ? "#FFD5DF"
      : activeCardRequest !== null
        ? "#FFF2C6"
        : openColor !== null
          ? "#EFE7D8"
          : cardTheme.highlight;

  if (ctx) {
    ctx.clearRect(0, 0, width, height);

    const padX = 24;
    const padY = 20;
    const cxChamfer = (width - padX * 2) * 0.165;
    const cyChamfer = (height - padY * 2) * 0.165;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(padX + cxChamfer, padY);
    ctx.lineTo(width - padX - cxChamfer, padY);
    ctx.lineTo(width - padX, padY + cyChamfer);
    ctx.lineTo(width - padX, height - padY - cyChamfer);
    ctx.lineTo(width - padX - cxChamfer, height - padY);
    ctx.lineTo(padX + cxChamfer, height - padY);
    ctx.lineTo(padX, height - padY - cyChamfer);
    ctx.lineTo(padX, padY + cyChamfer);
    ctx.closePath();
    ctx.clip();

    // Clean radial pool centered behind discard pile without washing out ivory card faces
    const pool = ctx.createRadialGradient(636, 368, 48, 512, 352, 470);
    pool.addColorStop(0, `${accent}24`);
    pool.addColorStop(0.55, `${accent}0E`);
    pool.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, width, height);

    // Subtle Kenyan diamond lattice watermark
    ctx.strokeStyle = `${accent}1A`;
    ctx.lineWidth = 1.25;
    const step = 64;
    for (let x = -step; x <= width + step; x += step) {
      for (let y = -step; y <= height + step; y += step) {
        ctx.beginPath();
        ctx.moveTo(x, y - 22);
        ctx.lineTo(x + 22, y);
        ctx.lineTo(x, y + 22);
        ctx.lineTo(x - 22, y);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Crisp chamfered inner table pinstripe
    ctx.strokeStyle = `${accent}6E`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padX + cxChamfer + 12, padY + 12);
    ctx.lineTo(width - padX - cxChamfer - 12, padY + 12);
    ctx.lineTo(width - padX - 12, padY + cyChamfer + 12);
    ctx.lineTo(width - padX - 12, height - padY - cyChamfer - 12);
    ctx.lineTo(width - padX - cxChamfer - 12, height - padY - 12);
    ctx.lineTo(padX + cxChamfer + 12, height - padY - 12);
    ctx.lineTo(padX + 12, height - padY - cyChamfer - 12);
    ctx.lineTo(padX + 12, padY + cyChamfer + 12);
    ctx.closePath();
    ctx.stroke();

    // LEFT WING (Hero Rank / Bomb Count Emblem)
    const leftX = 158;
    const wingY = 354;
    ctx.save();
    ctx.strokeStyle = `${accent}78`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(leftX, wingY - 122);
    ctx.lineTo(leftX + 104, wingY);
    ctx.lineTo(leftX, wingY + 122);
    ctx.lineTo(leftX - 104, wingY);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = "#E6C98760";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(leftX, wingY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const leftHeroText =
      pendingBombCount > 0
        ? `+${pendingBombCount}`
        : activeCardRequest !== null
          ? activeCardRequest.rank
          : openColor !== null
            ? "ANY"
            : isJokerCard(card)
              ? "+5"
              : card.rank;

    ctx.font = `800 ${
      leftHeroText.length >= 3 ? 68 : leftHeroText.length > 1 ? 104 : 126
    }px ${SERIF_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.fillStyle = `${highlight}F2`;
    ctx.fillText(leftHeroText, leftX, wingY - 2);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#FFFFFFB8";
    ctx.strokeText(leftHeroText, leftX, wingY - 2);

    ctx.shadowBlur = 8;
    ctx.font = `800 19px ${SANS_STACK}`;
    ctx.fillStyle = pendingBombCount > 0 ? "#FF8EA8" : "#E6C987E8";
    const leftSub =
      pendingBombCount > 0
        ? "ACTIVE BOMB"
        : activeCardRequest !== null
          ? "LOCKED CARD"
          : openColor !== null
            ? `${openColor} OPEN`
            : meta.roleTag;
    ctx.fillText(leftSub, leftX, wingY + 94);
    ctx.restore();

    // RIGHT WING (Hero Suit / Jester Crest Emblem)
    const rightX = 862;
    ctx.save();
    ctx.strokeStyle = `${accent}78`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(rightX, wingY - 122);
    ctx.lineTo(rightX + 104, wingY);
    ctx.lineTo(rightX, wingY + 122);
    ctx.lineTo(rightX - 104, wingY);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = "#E6C98760";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(rightX, wingY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    if (openColor !== null) {
      const pair: readonly [Suit, Suit] =
        openColor === "RED" ? ["HEARTS", "DIAMONDS"] : ["CLUBS", "SPADES"];
      drawSuitPath(ctx, pair[0], rightX - 38, wingY - 6, 3.3);
      ctx.fillStyle = SUIT_THEMES[pair[0]].accent;
      ctx.fill();
      drawSuitPath(ctx, pair[1], rightX + 38, wingY - 6, 3.3);
      ctx.fillStyle = SUIT_THEMES[pair[1]].accent;
      ctx.fill();
    } else if (activeCardRequest === null && isJokerCard(card)) {
      ctx.fillStyle = `${accent}D4`;
      ctx.strokeStyle = `${highlight}F2`;
      ctx.lineWidth = 0.85;
      drawJesterCrest(ctx, rightX, wingY + 2, 4.6);
    } else {
      drawSuitPath(ctx, displaySuit, rightX, wingY - 4, 5.5);
      ctx.fillStyle = `${suitTheme.accent}DC`;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = `${highlight}F2`;
      ctx.stroke();
    }

    ctx.shadowBlur = 8;
    ctx.font = `800 19px ${SANS_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = `${highlight}EE`;
    ctx.fillText(
      openColor !== null
        ? openColor === "RED"
          ? "♥ / ♦ RED"
          : "♣ / ♠ BLACK"
        : activeCardRequest === null && isJokerCard(card)
          ? card.jokerColor === "RED"
            ? "FIRE JOKER"
            : "SHADOW JOKER"
          : suitTheme.label.toUpperCase(),
      rightX,
      wingY + 94
    );
    ctx.restore();

    // TOP FELT ARC
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const topHeadline =
      activeCardRequest !== null
        ? `◆  LOCKED REQUEST  ·  ${activeCardRequest.rank} OF ${suitTheme.label.toUpperCase()}  ◆`
        : openColor !== null
          ? `◆  OPEN ${openColor} TABLE  ·  ${
              openColor === "RED" ? "♥ HEARTS OR ♦ DIAMONDS" : "♣ CLUBS OR ♠ SPADES"
            }  ◆`
          : isJokerCard(card)
            ? `◆  ${card.jokerColor === "RED" ? "FIRE" : "SHADOW"} JOKER  ·  ACTIVE ${
                suitTheme.symbol
              } ${suitTheme.label.toUpperCase()}  ◆`
            : `${suitTheme.symbol}  ${card.rank} OF ${suitTheme.label.toUpperCase()}  ·  ${
                meta.roleTag
              }  ${suitTheme.symbol}`;

    ctx.font = `800 24px ${SERIF_STACK}`;
    ctx.fillStyle = "#F7F1E5F5";
    ctx.fillText(topHeadline, width / 2, 74);

    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(250, 102);
    ctx.lineTo(774, 102);
    ctx.stroke();
    ctx.restore();

    // BOTTOM FELT ARC (Text hidden on compact mobile landscape to prevent overlap with action buttons)
    ctx.save();
    ctx.strokeStyle = `${accent}78`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(240, 604);
    ctx.lineTo(784, 604);
    ctx.stroke();

    if (!hideBottomCue) {
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const dirGlyph = direction === 1 ? "↻ CLOCKWISE" : "↺ COUNTER-CW";
      const bottomCue =
        pendingBombCount > 0
          ? `STACK BOMB, REDIRECT (J/K), BLOCK (A), OR DRAW +${pendingBombCount}  ·  ${dirGlyph}`
          : activeCardRequest !== null
            ? `PLAY ${activeCardRequest.rank}${suitTheme.symbol}, COUNTER WITH ACE / JOKER, OR DRAW  ·  ${dirGlyph}`
            : openColor !== null
              ? `PLAY ANY ${openColor} CARD OR ACE  ·  ${dirGlyph}`
              : `PLAY ${suitTheme.symbol} ${suitTheme.label.toUpperCase()} OR RANK ${card.rank}  ·  ${dirGlyph}`;

      ctx.font = `800 20px ${SANS_STACK}`;
      ctx.fillStyle = pendingBombCount > 0 ? "#FF92AC" : `${highlight}F0`;
      ctx.fillText(bottomCue, width / 2, 634);
    }
    ctx.restore();

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return texture;
}

export interface TableSurfaceHologram3DProps {
  readonly card: Card;
  readonly activeSuit: Suit;
  readonly direction: TurnDirection;
  readonly pendingBombCount: number;
  readonly activeCardRequest?: ActiveCardRequest | null;
  readonly openColor?: JokerColor | null;
  readonly enabled?: boolean;
  readonly reducedMotion?: boolean;
}

export function TableSurfaceHologram3D({
  card,
  activeSuit,
  direction,
  pendingBombCount,
  activeCardRequest = null,
  openColor = null,
  enabled = true,
  reducedMotion = false
}: TableSurfaceHologram3DProps) {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const hideBottomCue = size.width > size.height && size.height <= 520;
  const maxAnisotropy = gl.capabilities.getMaxAnisotropy();

  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const rippleRef = useRef<number>(1);
  const lastKeyRef = useRef<string>(
    `${card.id}:${activeSuit}:${pendingBombCount}:${activeCardRequest?.rank ?? ""}:${openColor ?? ""}`
  );
  const targetColorRef = useRef<THREE.Color>(new THREE.Color("#38BDF8"));

  const accentHex =
    pendingBombCount > 0
      ? "#FF3B6B"
      : activeCardRequest !== null
        ? "#F5C451"
        : openColor === "RED"
          ? "#FF4D8D"
          : openColor === "BLACK"
            ? "#38BDF8"
            : SUIT_THEMES[activeSuit].accent;

  const surfaceTexture = useMemo(
    () =>
      createSurfaceHologramTexture(
        card,
        activeSuit,
        direction,
        pendingBombCount,
        activeCardRequest,
        openColor,
        hideBottomCue,
        maxAnisotropy
      ),
    [
      card,
      activeSuit,
      direction,
      pendingBombCount,
      activeCardRequest,
      openColor,
      hideBottomCue,
      maxAnisotropy
    ]
  );

  useEffect(() => {
    return () => {
      surfaceTexture.dispose();
    };
  }, [surfaceTexture]);

  useEffect(() => {
    const key = `${card.id}:${activeSuit}:${pendingBombCount}:${activeCardRequest?.rank ?? ""}:${openColor ?? ""}`;
    if (lastKeyRef.current !== key) {
      lastKeyRef.current = key;
      rippleRef.current = reducedMotion ? 1 : 0;
    }
  }, [card.id, activeSuit, pendingBombCount, activeCardRequest, openColor, reducedMotion]);

  const initialUniforms = useMemo(
    () => ({
      uMap: { value: surfaceTexture },
      uColor: { value: new THREE.Color(accentHex) },
      uTime: { value: 0 },
      uRipple: { value: 1 },
      uBombActive: { value: pendingBombCount > 0 ? 1 : 0 },
      uReducedMotion: { value: reducedMotion ? 1 : 0 }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame((state, delta) => {
    const mat = materialRef.current;
    if (!mat || !enabled) return;

    const clampedDelta = Math.min(delta, 0.05);
    if (reducedMotion) {
      rippleRef.current = 1;
    } else if (rippleRef.current < 1) {
      rippleRef.current = Math.min(1, rippleRef.current + clampedDelta * 1.45);
    }

    targetColorRef.current.set(accentHex);

    const uniforms = mat.uniforms;
    if (uniforms.uMap) uniforms.uMap.value = surfaceTexture;
    if (uniforms.uColor) {
      (uniforms.uColor.value as THREE.Color).lerp(
        targetColorRef.current,
        reducedMotion ? 1 : clampedDelta * 7
      );
    }
    if (uniforms.uTime) uniforms.uTime.value = state.clock.elapsedTime;
    if (uniforms.uRipple) uniforms.uRipple.value = rippleRef.current;
    if (uniforms.uBombActive) uniforms.uBombActive.value = pendingBombCount > 0 ? 1 : 0;
    if (uniforms.uReducedMotion) uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
  });

  if (!enabled) {
    return null;
  }

  return (
    <mesh position={[0, 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[SURFACE_WIDTH, SURFACE_HEIGHT]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={SURFACE_HOLO_VERTEX}
        fragmentShader={SURFACE_HOLO_FRAGMENT}
        uniforms={initialUniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}