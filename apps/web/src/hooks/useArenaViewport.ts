"use client";

import { useEffect, useState } from "react";

export interface ArenaViewportInfo {
  readonly width: number;
  readonly height: number;
  readonly isPortrait: boolean;
  readonly isMobile: boolean;
  readonly isCompactLandscape: boolean;
}

function readViewport(): ArenaViewportInfo {
  if (typeof window === "undefined") {
    return {
      width: 1280,
      height: 800,
      isPortrait: false,
      isMobile: false,
      isCompactLandscape: false
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isPortrait = height > width;
  const isMobile = width < 768 || height < 520;
  const isCompactLandscape = !isPortrait && height <= 520;

  return { width, height, isPortrait, isMobile, isCompactLandscape };
}

/**
 * Tracks viewport orientation & compact mobile landscape geometry cleanly
 * across desktop, mobile portrait, and rotated mobile landscape screens.
 */
export function useArenaViewport(): ArenaViewportInfo {
  const [viewport, setViewport] = useState<ArenaViewportInfo>(() => readViewport());

  useEffect(() => {
    const update = () => {
      const next = readViewport();
      setViewport((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next
      );
    };

    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return viewport;
}