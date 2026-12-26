"use client";

import { useEffect, useState } from "react";

export interface ArenaViewportInfo {
  readonly width: number;
  readonly height: number;
  readonly isPortrait: boolean;
  readonly isMobile: boolean;
  readonly isCompactPortrait: boolean;
  readonly isCompactLandscape: boolean;
  readonly isUltraCompactLandscape: boolean;
  readonly isTouchDevice: boolean;
}

function readViewport(): ArenaViewportInfo {
  if (typeof window === "undefined") {
    return {
      width: 1280,
      height: 800,
      isPortrait: false,
      isMobile: false,
      isCompactPortrait: false,
      isCompactLandscape: false,
      isUltraCompactLandscape: false,
      isTouchDevice: false
    };
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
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
    width,
    height,
    isPortrait,
    isMobile,
    isCompactPortrait,
    isCompactLandscape,
    isUltraCompactLandscape,
    isTouchDevice
  };
}

/**
 * Tracks live viewport geometry across desktop, mobile portrait, rotated mobile landscape,
 * and ultra-short iPhone Safari landscape viewports when browser toolbars are visible.
 */
export function useArenaViewport(): ArenaViewportInfo {
  const [viewport, setViewport] = useState<ArenaViewportInfo>(() => readViewport());

  useEffect(() => {
    const update = () => {
      const next = readViewport();
      setViewport((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.isTouchDevice === next.isTouchDevice
          ? prev
          : next
      );
    };

    const vv = window.visualViewport;
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    vv?.addEventListener("resize", update, { passive: true });

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      vv?.removeEventListener("resize", update);
    };
  }, []);

  return viewport;
}