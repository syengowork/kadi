"use client";

import {
  type ActiveCardRequest,
  type Card,
  type JokerColor,
  type Suit,
  type TurnDirection,
  isJokerCard
} from "@kadi/game-engine";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  SUIT_THEMES,
  getCardTheme,
  getSpecialCardMeta
} from "@/components/cards/card-tokens";

const SURFACE_WIDTH = 0.784;
const SURFACE_HEIGHT = 0.532;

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

    float scanPhase = uReducedMotion > 0.5 ? 0.0 : uTime * 7.5;
    float scan = sin(vUv.y * 190.0 - scanPhase) * 0.5 + 0.5;
    float scanFactor = mix(0.88, 1.08, scan);

    vec2 discardUv = vec2(0.621, 0.477);
    vec2 aspectDelta = (vUv - discardUv) * vec2(1.474, 1.0);
    float dist = length(aspectDelta);

    float waveRadius = uRipple * 1.18;
    float waveRing = exp(-pow((dist - waveRadius) * 16.0, 2.0)) * (1.0 - uRipple);

    float breath = uReducedMotion > 0.5
      ? 1.0
      : 0.92 + 0.14 * sin(uTime * (uBombActive > 0.5 ? 5.2 : 2.1));

    vec2 centered = (vUv - 0.5) * 2.0;
    float edgeSoft = 1.0 - smoothstep(0.86, 1.04, max(abs(centered.x), abs(centered.y)));

    vec3 baseRgb = tex.rgb * scanFactor * breath * (uBombActive > 0.5 ? 1.28 : 1.12);
    vec3 shockRgb = uColor * waveRing * 1.65 * edgeSoft;

    float alpha = clamp(tex.a * 0.94 + waveRing * 0.55 * edgeSoft, 0.0, 1.0);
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
      ctx.moveTo(0, 9.8);
      ctx.bezierCurveTo(-2.8, 7.1, -10, 2.5, -10, -3.5);
      ctx.bezierCurveTo(-10, -7.6, -6.9, -10.2, -3.4, -10.2);
      ctx.bezierCurveTo(-1.4, -10.2, -0.3, -9.1, 0, -7.7);
      ctx.bezierCurveTo(0.3, -9.1, 1.4, -10.2, 3.4, -10.2);
      ctx.bezierCurveTo(6.9, -10.2, 10, -7.6, 10, -3.5);
      ctx.bezierCurveTo(10, 2.5, 2.8, 7.1, 0, 9.8);
      ctx.closePath();
      break;
    case "DIAMONDS":
      ctx.moveTo(0, -11.4);
      ctx.lineTo(9.4, 0);
      ctx.lineTo(0, 11.4);
      ctx.lineTo(-9.4, 0);
      ctx.closePath();
      break;
    case "CLUBS":
      ctx.arc(0, -5.6, 4.9, 0, Math.PI * 2);
      ctx.moveTo(9.6, 2.1);
      ctx.arc(4.8, 2.1, 4.8, 0, Math.PI * 2);
      ctx.moveTo(0, 2.1);
      ctx.arc(-4.8, 2.1, 4.8, 0, Math.PI * 2);
      ctx.moveTo(0, 1.5);
      ctx.lineTo(3.2, 10.6);
      ctx.lineTo(-3.2, 10.6);
      ctx.closePath();
      break;
    case "SPADES":
      ctx.moveTo(0, -11.2);
      ctx.bezierCurveTo(3.4, -7.5, 9.8, -2.3, 9.8, 2.6);
      ctx.bezierCurveTo(9.8, 6.1, 7.2, 8.2, 4.2, 8.2);
      ctx.bezierCurveTo(2.5, 8.2, 1.4, 7.4, 0.9, 6.5);
      ctx.lineTo(3.0, 11.0);
      ctx.lineTo(-3.0, 11.0);
      ctx.lineTo(-0.9, 6.5);
      ctx.bezierCurveTo(-1.4, 7.4, -2.5, 8.2, -4.2, 8.2);
      ctx.bezierCurveTo(-7.2, 8.2, -9.8, 6.1, -9.8, 2.6);
      ctx.bezierCurveTo(-9.8, -2.3, -3.4, -7.5, 0, -11.2);
      ctx.closePath();
      break;
  }

  ctx.restore();
}

function drawJokerStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function createSurfaceHologramTexture(
  card: Card,
  activeSuit: Suit,
  direction: TurnDirection,
  pendingBombCount: number,
  activeCardRequest: ActiveCardRequest | null,
  openColor: JokerColor | null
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
      ? "#FFD1DC"
      : activeCardRequest !== null
        ? "#FFF1C1"
        : openColor !== null
          ? "#E8E0D1"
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

    const pool = ctx.createRadialGradient(636, 368, 40, 512, 352, 470);
    pool.addColorStop(0, `${accent}36`);
    pool.addColorStop(0.55, `${accent}16`);
    pool.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = `${accent}1F`;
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

    ctx.strokeStyle = `${accent}66`;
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

    // LEFT WING
    const leftX = 158;
    const wingY = 358;
    ctx.save();
    ctx.strokeStyle = `${accent}70`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(leftX, wingY - 126);
    ctx.lineTo(leftX + 106, wingY);
    ctx.lineTo(leftX, wingY + 126);
    ctx.lineTo(leftX - 106, wingY);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = "#E6C98755";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(leftX, wingY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const leftHeroText =
      activeCardRequest !== null
        ? activeCardRequest.rank
        : openColor !== null
          ? "ANY"
          : isJokerCard(card)
            ? "★"
            : card.rank;

    ctx.font = `900 ${leftHeroText.length >= 3 ? 66 : leftHeroText.length > 1 ? 110 : 132}px 'Segoe UI', system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 24;
    ctx.fillStyle = `${highlight}E6`;
    ctx.fillText(leftHeroText, leftX, wingY - 4);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#FFFFFFBB";
    ctx.strokeText(leftHeroText, leftX, wingY - 4);

    ctx.shadowBlur = 10;
    ctx.font = "800 20px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = pendingBombCount > 0 ? "#FF7A99" : "#E6C987E0";
    const leftSub =
      pendingBombCount > 0
        ? `BOMB +${pendingBombCount}`
        : activeCardRequest !== null
          ? "LOCKED CARD"
          : openColor !== null
            ? `${openColor} OPEN`
            : meta.roleTag;
    ctx.fillText(leftSub, leftX, wingY + 96);
    ctx.restore();

    // RIGHT WING
    const rightX = 862;
    ctx.save();
    ctx.strokeStyle = `${accent}70`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(rightX, wingY - 126);
    ctx.lineTo(rightX + 106, wingY);
    ctx.lineTo(rightX, wingY + 126);
    ctx.lineTo(rightX - 106, wingY);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = "#E6C98755";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(rightX, wingY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.shadowColor = accent;
    ctx.shadowBlur = 28;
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
      drawJokerStar(ctx, rightX, wingY - 4, 66, 28, 6);
      ctx.fillStyle = `${accent}CC`;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = `${highlight}EE`;
      ctx.stroke();
    } else {
      drawSuitPath(ctx, displaySuit, rightX, wingY - 4, 5.7);
      ctx.fillStyle = `${suitTheme.accent}D4`;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = `${highlight}EE`;
      ctx.stroke();
    }

    ctx.shadowBlur = 10;
    ctx.font = "800 20px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = `${highlight}E6`;
    ctx.fillText(
      openColor !== null
        ? openColor === "RED"
          ? "♥ / ♦ RED"
          : "♣ / ♠ BLACK"
        : suitTheme.label.toUpperCase(),
      rightX,
      wingY + 96
    );
    ctx.restore();

    // TOP FELT ARC
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const topHeadline =
      activeCardRequest !== null
        ? `◆  LOCKED REQUEST  ·  ${activeCardRequest.rank} OF ${suitTheme.label.toUpperCase()}  ◆`
        : openColor !== null
          ? `★  OPEN ${openColor} TABLE  ·  ${openColor === "RED" ? "♥ HEARTS OR ♦ DIAMONDS" : "♣ CLUBS OR ♠ SPADES"}  ★`
          : isJokerCard(card)
            ? `★  ${card.jokerColor} JOKER  ·  ACTIVE ${suitTheme.symbol} ${suitTheme.label.toUpperCase()}  ★`
            : `${suitTheme.symbol}  ${card.rank} OF ${suitTheme.label.toUpperCase()}  ·  ${meta.roleTag}  ${suitTheme.symbol}`;

    ctx.font = "900 27px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#F7F1E5F0";
    ctx.fillText(topHeadline, width / 2, 76);

    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(250, 104);
    ctx.lineTo(774, 104);
    ctx.stroke();
    ctx.restore();

    // BOTTOM FELT ARC
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const dirGlyph = direction === 1 ? "↻ CLOCKWISE" : "↺ COUNTER-CW";
    const bottomCue =
      pendingBombCount > 0
        ? `⚠  STACK BOMB, REDIRECT (J/K), BLOCK (A), OR DRAW +${pendingBombCount}  ·  ${dirGlyph}`
        : activeCardRequest !== null
          ? `PLAY ${activeCardRequest.rank}${suitTheme.symbol}, COUNTER WITH ACE / JOKER, OR DRAW  ·  ${dirGlyph}`
          : openColor !== null
            ? `PLAY ANY ${openColor} CARD OR ACE  ·  ${dirGlyph}`
            : `PLAY ${suitTheme.symbol} ${suitTheme.label.toUpperCase()} OR RANK ${card.rank}  ·  ${dirGlyph}`;

    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(220, 600);
    ctx.lineTo(804, 600);
    ctx.stroke();

    ctx.font = "800 21px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = pendingBombCount > 0 ? "#FF92AC" : `${highlight}F0`;
    ctx.fillText(bottomCue, width / 2, 632);
    ctx.restore();

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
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
        openColor
      ),
    [card, activeSuit, direction, pendingBombCount, activeCardRequest, openColor]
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