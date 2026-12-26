import {
  type Card,
  type Suit,
  createStandardDeck,
  isJokerCard
} from "@kadi/game-engine";
import { useCallback, useSyncExternalStore } from "react";
import * as THREE from "three";
import {
  MONARCH_PALETTE,
  MONARCH_SUIT_PRINT,
  SUIT_THEMES
} from "@/components/cards/card-tokens";

/** Bump whenever `npm run generate:cards` outputs revised card artwork. */
export const CARD_TEXTURE_VERSION = "monarch-1";

export const CARD_BACK_TEXTURE_URL = `/textures/cards/backs/kadi_back.webp?v=${CARD_TEXTURE_VERSION}`;

export function getCardFaceTextureUrl(card: Card): string {
  return `/textures/cards/faces/${card.id.toLowerCase()}.webp?v=${CARD_TEXTURE_VERSION}`;
}

export type CardTextureStatus = "loading" | "ready" | "error";

interface CacheEntry {
  readonly url: string;
  texture: THREE.Texture;
  isFallback: boolean;
  status: CardTextureStatus;
  lastUsedAt: number;
  pinned: boolean;
}

const MAX_GPU_TEXTURES = 40;
const FALLBACK_W = 504;
const FALLBACK_H = 704;

const imageLoader = new THREE.ImageLoader();
const textureCache = new Map<string, CacheEntry>();
const listeners = new Set<() => void>();
let httpWarmStarted = false;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function configureCardTexture(texture: THREE.Texture): THREE.Texture {
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Instant Nairobi Monarch Warm Ivory fallback painted while the high-res WebP streams in,
 * preventing any dark-mode flash on 3D cards.
 */
function createInstantCardFaceFallbackCanvas(card: Card): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = FALLBACK_W;
  canvas.height = FALLBACK_H;
  const ctx = canvas.getContext("2d");

  if (!ctx) return canvas;

  const isJoker = isJokerCard(card);
  const inkColor = isJoker
    ? card.jokerColor === "RED"
      ? MONARCH_PALETTE.inkCrimson
      : MONARCH_PALETTE.inkObsidian
    : MONARCH_SUIT_PRINT[card.suit as Suit].ink;
  const jewelColor = isJoker
    ? card.jokerColor === "RED"
      ? MONARCH_PALETTE.jewelHearts
      : MONARCH_PALETTE.jokerViolet
    : MONARCH_SUIT_PRINT[card.suit as Suit].jewel;

  const rankText = isJoker ? "JK" : card.rank;
  const suitSymbol = isJoker ? "+5" : SUIT_THEMES[card.suit as Suit].symbol;

  // Warm Ivory Paper Stock
  const grad = ctx.createLinearGradient(0, 0, FALLBACK_W, FALLBACK_H);
  grad.addColorStop(0, MONARCH_PALETTE.ivoryHighlight);
  grad.addColorStop(0.55, MONARCH_PALETTE.ivoryPaper);
  grad.addColorStop(1, "#EBE0CC");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FALLBACK_W, FALLBACK_H);

  // Antique Brass Rim
  ctx.strokeStyle = MONARCH_PALETTE.brass;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, FALLBACK_W - 12, FALLBACK_H - 12);

  // Subtle Inner Brass Hairline
  ctx.strokeStyle = "rgba(179, 139, 78, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, FALLBACK_W - 56, FALLBACK_H - 56);

  const drawIndex = () => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = inkColor;
    ctx.font = `800 ${rankText.length > 1 ? 52 : 64}px 'Cinzel', Georgia, serif`;
    ctx.fillText(rankText, 56, 86);

    ctx.font = "800 40px 'Cinzel', Georgia, serif";
    ctx.fillText(suitSymbol, 56, 142);
  };

  drawIndex();
  ctx.save();
  ctx.translate(FALLBACK_W, FALLBACK_H);
  ctx.rotate(Math.PI);
  drawIndex();
  ctx.restore();

  // Center Monarch Seal Placeholder
  ctx.strokeStyle = "rgba(179, 139, 78, 0.65)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(FALLBACK_W / 2, FALLBACK_H / 2, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = inkColor;
  ctx.font = "800 156px 'Cinzel', Georgia, serif";
  ctx.fillText(isJoker ? "★" : suitSymbol, FALLBACK_W / 2, FALLBACK_H / 2 - 8);

  ctx.fillStyle = jewelColor;
  ctx.font = "800 44px 'Cinzel', Georgia, serif";
  ctx.fillText(
    isJoker ? `${card.jokerColor} +5` : rankText,
    FALLBACK_W / 2,
    FALLBACK_H / 2 + 128
  );

  return canvas;
}

/**
 * Instant 180°-symmetric Nairobi Monarch card back fallback (ivory rim + emerald/midnight velvet).
 */
function createInstantCardBackFallbackCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = FALLBACK_W;
  canvas.height = FALLBACK_H;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Ivory print margin
    ctx.fillStyle = MONARCH_PALETTE.ivoryPaper;
    ctx.fillRect(0, 0, FALLBACK_W, FALLBACK_H);

    // Midnight-emerald radial velvet field
    const radial = ctx.createRadialGradient(
      FALLBACK_W / 2,
      FALLBACK_H / 2,
      30,
      FALLBACK_W / 2,
      FALLBACK_H / 2,
      360
    );
    radial.addColorStop(0, MONARCH_PALETTE.backEmeraldBright);
    radial.addColorStop(0.55, MONARCH_PALETTE.backEmerald);
    radial.addColorStop(1, MONARCH_PALETTE.backMidnight);
    ctx.fillStyle = radial;
    ctx.fillRect(22, 22, FALLBACK_W - 44, FALLBACK_H - 44);

    ctx.strokeStyle = MONARCH_PALETTE.brass;
    ctx.lineWidth = 5;
    ctx.strokeRect(22, 22, FALLBACK_W - 44, FALLBACK_H - 44);

    ctx.strokeStyle = "rgba(223, 193, 132, 0.65)";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(36, 36, FALLBACK_W - 72, FALLBACK_H - 72);

    // Symmetric center brass diamond crest
    ctx.beginPath();
    ctx.moveTo(FALLBACK_W / 2, FALLBACK_H / 2 - 92);
    ctx.lineTo(FALLBACK_W / 2 + 68, FALLBACK_H / 2);
    ctx.lineTo(FALLBACK_W / 2, FALLBACK_H / 2 + 92);
    ctx.lineTo(FALLBACK_W / 2 - 68, FALLBACK_H / 2);
    ctx.closePath();
    ctx.fillStyle = MONARCH_PALETTE.backMidnight;
    ctx.fill();
    ctx.strokeStyle = MONARCH_PALETTE.brassBright;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  return canvas;
}

function evictLeastRecentlyUsedIfNeeded(): void {
  if (textureCache.size <= MAX_GPU_TEXTURES) {
    return;
  }

  let oldestKey: string | null = null;
  let oldestTime = Infinity;

  for (const [key, entry] of textureCache.entries()) {
    if (entry.pinned) continue;
    if (entry.lastUsedAt < oldestTime) {
      oldestTime = entry.lastUsedAt;
      oldestKey = key;
    }
  }

  if (oldestKey !== null) {
    const victim = textureCache.get(oldestKey);
    if (victim) {
      const texToDispose = victim.texture;
      textureCache.delete(oldestKey);
      window.setTimeout(() => texToDispose.dispose(), 250);
    }
  }
}

function startTextureLoad(entry: CacheEntry): void {
  entry.status = "loading";

  imageLoader.load(
    entry.url,
    (image) => {
      if (textureCache.get(entry.url) !== entry) {
        return;
      }

      const loadedTexture = configureCardTexture(new THREE.Texture(image));
      const previousTexture = entry.texture;

      entry.texture = loadedTexture;
      entry.isFallback = false;
      entry.status = "ready";
      notifyListeners();

      window.setTimeout(() => previousTexture.dispose(), 250);
    },
    undefined,
    (error) => {
      if (textureCache.get(entry.url) !== entry) {
        return;
      }
      entry.status = "error";
      console.warn(`[KADI TextureCache] Failed to load "${entry.url}"`, error);
    }
  );
}

function getOrCreateEntry(
  url: string,
  buildFallback: () => HTMLCanvasElement,
  pinned: boolean
): CacheEntry {
  const now = performance.now();
  const existing = textureCache.get(url);

  if (existing) {
    existing.lastUsedAt = now;
    if (pinned) existing.pinned = true;
    if (existing.status === "error") {
      queueMicrotask(() => startTextureLoad(existing));
    }
    return existing;
  }

  const fallbackTexture = configureCardTexture(new THREE.Texture(buildFallback()));
  const entry: CacheEntry = {
    url,
    texture: fallbackTexture,
    isFallback: true,
    status: "loading",
    lastUsedAt: now,
    pinned
  };

  textureCache.set(url, entry);
  evictLeastRecentlyUsedIfNeeded();
  queueMicrotask(() => startTextureLoad(entry));
  return entry;
}

export function warmCardHttpCache(): void {
  if (httpWarmStarted || typeof window === "undefined") {
    return;
  }
  httpWarmStarted = true;

  getOrCreateEntry(CARD_BACK_TEXTURE_URL, createInstantCardBackFallbackCanvas, true);

  const deck = createStandardDeck();
  const batchSize = 9;
  let offset = 0;

  const loadBatch = () => {
    const slice = deck.slice(offset, offset + batchSize);
    for (const card of slice) {
      const img = new window.Image();
      img.decoding = "async";
      img.src = getCardFaceTextureUrl(card);
    }
    offset += batchSize;
    if (offset < deck.length) {
      window.setTimeout(loadBatch, 120);
    }
  };

  window.setTimeout(loadBatch, 150);
}

export function preloadCardTextures(cards: readonly Card[]): void {
  if (typeof window === "undefined") return;
  getOrCreateEntry(CARD_BACK_TEXTURE_URL, createInstantCardBackFallbackCanvas, true);
  for (const card of cards) {
    getOrCreateEntry(
      getCardFaceTextureUrl(card),
      () => createInstantCardFaceFallbackCanvas(card),
      false
    );
  }
}

export function getCardTextureStatus(url: string): CardTextureStatus | "missing" {
  return textureCache.get(url)?.status ?? "missing";
}

export function disposeCardTextureCache(): void {
  for (const entry of textureCache.values()) {
    entry.texture.dispose();
  }
  textureCache.clear();
}

/**
 * Purges GPU texture handles invalidated by a WebGL context loss/reset and
 * notifies all mounted hooks so fresh `THREE.Texture` instances bind cleanly
 * to the restored WebGL context (reusing the browser's warm HTTP cache).
 */
export function resetCardTextureCacheForContextRestore(): void {
  disposeCardTextureCache();
  notifyListeners();
}

export function useCardFaceTexture(card: Card): THREE.Texture {
  const url = getCardFaceTextureUrl(card);

  const getSnapshot = useCallback(
    () =>
      getOrCreateEntry(url, () => createInstantCardFaceFallbackCanvas(card), false)
        .texture,
    [card, url]
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useCardBackTexture(): THREE.Texture {
  const getSnapshot = useCallback(
    () =>
      getOrCreateEntry(
        CARD_BACK_TEXTURE_URL,
        createInstantCardBackFallbackCanvas,
        true
      ).texture,
    []
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}