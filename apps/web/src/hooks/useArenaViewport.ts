"use client";

import { useSyncExternalStore } from "react";

export interface ArenaViewportInfo {
  readonly hydrated: boolean;
  readonly width: number;
  readonly height: number;
  readonly offsetTop: number;
  readonly isPortrait: boolean;
  readonly isMobile: boolean;
  readonly isCompactPortrait: boolean;
  readonly isCompactLandscape: boolean;
  readonly isUltraCompactLandscape: boolean;
  readonly isTouchDevice: boolean;
}

const DEFAULT_VIEWPORT: ArenaViewportInfo = {
  hydrated: false,
  width: 0,
  height: 0,
  offsetTop: 0,
  isPortrait: false,
  isMobile: false,
  isCompactPortrait: false,
  isCompactLandscape: false,
  isUltraCompactLandscape: false,
  isTouchDevice: false
};

let cachedViewport: ArenaViewportInfo = DEFAULT_VIEWPORT;
const viewportListeners = new Set<() => void>();
let teardownListeners: (() => void) | null = null;

function readClientViewport(): ArenaViewportInfo {
  if (typeof window === "undefined") {
    return DEFAULT_VIEWPORT;
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const offsetTop = Math.max(0, Math.round(vv?.offsetTop ?? 0));
  const isPortrait = height > width;
  const isTouchDevice =
    (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches);
  const isMobile =
    width < 768 ||
    height < 540 ||
    (isTouchDevice && Math.min(width, height) <= 540);
  const isCompactPortrait = isPortrait && width < 480;
  const isCompactLandscape = !isPortrait && height <= 520;
  const isUltraCompactLandscape = !isPortrait && height <= 360;

  return {
    hydrated: true,
    width,
    height,
    offsetTop,
    isPortrait,
    isMobile,
    isCompactPortrait,
    isCompactLandscape,
    isUltraCompactLandscape,
    isTouchDevice
  };
}

function areViewportsEqual(a: ArenaViewportInfo, b: ArenaViewportInfo): boolean {
  return (
    a.hydrated === b.hydrated &&
    a.width === b.width &&
    a.height === b.height &&
    a.offsetTop === b.offsetTop &&
    a.isTouchDevice === b.isTouchDevice
  );
}

function syncVisualViewportCssVars(info: ArenaViewportInfo): void {
  if (typeof document === "undefined" || !info.hydrated || info.height <= 0) {
    return;
  }
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--arena-vh", `${info.height}px`);
  rootStyle.setProperty("--arena-top", `${info.offsetTop}px`);
}

function clearVisualViewportCssVars(): void {
  if (typeof document === "undefined") return;
  document.documentElement.style.removeProperty("--arena-vh");
  document.documentElement.style.removeProperty("--arena-top");
}

function refreshViewportSnapshot(): void {
  const next = readClientViewport();
  syncVisualViewportCssVars(next);

  if (!areViewportsEqual(cachedViewport, next)) {
    cachedViewport = next;
    for (const listener of viewportListeners) {
      listener();
    }
  }
}

function attachGlobalViewportListeners(): () => void {
  let rafId = 0;
  let settleTimerId = 0;

  const scheduleRefresh = () => {
    window.cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      refreshViewportSnapshot();
    });
  };

  const scheduleSettledRefresh = () => {
    scheduleRefresh();
    window.clearTimeout(settleTimerId);
    settleTimerId = window.setTimeout(() => {
      settleTimerId = 0;
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      refreshViewportSnapshot();
    }, 220);
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      scheduleSettledRefresh();
    }
  };

  refreshViewportSnapshot();

  const vv = window.visualViewport;
  window.addEventListener("resize", scheduleRefresh, { passive: true });
  window.addEventListener("orientationchange", scheduleSettledRefresh, {
    passive: true
  });
  document.addEventListener("visibilitychange", handleVisibilityChange);
  vv?.addEventListener("resize", scheduleRefresh, { passive: true });
  vv?.addEventListener("scroll", scheduleRefresh, { passive: true });

  return () => {
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(settleTimerId);
    window.removeEventListener("resize", scheduleRefresh);
    window.removeEventListener("orientationchange", scheduleSettledRefresh);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    vv?.removeEventListener("resize", scheduleRefresh);
    vv?.removeEventListener("scroll", scheduleRefresh);
    clearVisualViewportCssVars();
  };
}

function subscribeViewport(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  viewportListeners.add(listener);
  if (teardownListeners === null) {
    teardownListeners = attachGlobalViewportListeners();
  }

  return () => {
    viewportListeners.delete(listener);
    if (viewportListeners.size === 0 && teardownListeners !== null) {
      teardownListeners();
      teardownListeners = null;
    }
  };
}

function getClientViewportSnapshot(): ArenaViewportInfo {
  if (typeof window === "undefined") {
    return DEFAULT_VIEWPORT;
  }
  if (!cachedViewport.hydrated) {
    cachedViewport = readClientViewport();
  }
  return cachedViewport;
}

function getServerViewportSnapshot(): ArenaViewportInfo {
  return DEFAULT_VIEWPORT;
}

/**
 * Hydration-safe live viewport tracker synced to `window.visualViewport`.
 * Uses a stable SSR snapshot (`DEFAULT_VIEWPORT`) and updates CSS `--arena-vh` / `--arena-top`
 * with managed rAF + cleanup so iOS browser bars and rotations never clip the arena HUD.
 */
export function useArenaViewport(): ArenaViewportInfo {
  return useSyncExternalStore(
    subscribeViewport,
    getClientViewportSnapshot,
    getServerViewportSnapshot
  );
}