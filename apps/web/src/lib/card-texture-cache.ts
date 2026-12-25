import {
  type Card,
  type Suit,
  createStandardDeck,
  isJokerCard
} from "@kadi/game-engine";
import { useCallback, useSyncExternalStore } from "react";
import * as THREE from "three";
import {
  ARENA_PALETTE,
  SUIT_THEMES,
  getCardTheme
} from "@/components/cards/card-tokens";

export const CARD_BACK_TEXTURE_URL = "/textures/cards/backs/kadi_back.webp";

export function getCardFaceTextureUrl(card: Card): string {
  return `/textures/cards/faces/${card.id.toLowerCase()}.webp`;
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

function createInstantCardFaceFallbackCanvas(card: Card): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = FALLBACK_W;
  canvas.height = FALLBACK_H;
  const ctx = canvas.getContext("2d");

  if (!ctx) return canvas;

  const theme = getCardTheme(card);
  const rankText = isJokerCard(card) ? "★" : card.rank;
  const suitSymbol = isJokerCard(card)
    ? "+5"
    : SUIT_THEMES[card.suit as Suit].symbol;

  const grad = ctx.createLinearGradient(0, 0, FALLBACK_W, FALLBACK_H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FALLBACK_W, FALLBACK_H);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, FALLBACK_W - 20, FALLBACK_H - 20);

  const drawIndex = () => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ARENA_PALETTE.ivory;
    ctx.font = `900 ${rankText.length > 1 ? 58 : 70}px 'Segoe UI', system-ui, sans-serif`;
    ctx.fillText(rankText, 72, 92);

    ctx.fillStyle = theme.accent;
    ctx.font = "900 48px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(suitSymbol, 72, 152);
  };

  drawIndex();
  ctx.save();
  ctx.translate(FALLBACK_W, FALLBACK_H);
  ctx.rotate(Math.PI);
  drawIndex();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.accent;
  ctx.font = "900 180px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    isJokerCard(card) ? "★" : suitSymbol,
    FALLBACK_W / 2,
    FALLBACK_H / 2 - 20
  );

  ctx.fillStyle = theme.highlight;
  ctx.font = "900 62px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    isJokerCard(card) ? `${card.jokerColor} +5` : rankText,
    FALLBACK_W / 2,
    FALLBACK_H / 2 + 125
  );

  return canvas;
}

function createInstantCardBackFallbackCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = FALLBACK_W;
  canvas.height = FALLBACK_H;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = ARENA_PALETTE.obsidian;
    ctx.fillRect(0, 0, FALLBACK_W, FALLBACK_H);
    ctx.fillStyle = ARENA_PALETTE.emerald;
    ctx.fillRect(28, 28, FALLBACK_W - 56, FALLBACK_H - 56);
    ctx.strokeStyle = ARENA_PALETTE.brass;
    ctx.lineWidth = 8;
    ctx.strokeRect(28, 28, FALLBACK_W - 56, FALLBACK_H - 56);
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