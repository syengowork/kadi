"use client";

import { useCallback, useEffect, useState } from "react";
import type { MobileOrientationPreference } from "./useArenaPreferences";
import type { ArenaViewportInfo } from "./useArenaViewport";

type OrientationLockTarget = "any" | "natural" | "landscape" | "portrait";

interface ScreenOrientationLike {
  readonly lock?: (orientation: OrientationLockTarget) => Promise<void>;
  readonly unlock?: () => void;
}

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

export type FullscreenCapabilityMode =
  | "native"
  | "ios-guide"
  | "standalone"
  | "unsupported";

export interface UseMobileOrientationParams {
  readonly preference: MobileOrientationPreference;
  readonly viewport: ArenaViewportInfo;
  readonly onChangePreference: (next: MobileOrientationPreference) => void;
  readonly onNotice?: (title: string, subtitle: string) => void;
}

export interface MobileOrientationController {
  readonly isFullscreen: boolean;
  readonly isStandalonePwa: boolean;
  readonly fullscreenMode: FullscreenCapabilityMode;
  readonly canFullscreen: boolean;
  readonly showIosFullscreenGuide: boolean;
  readonly needsManualRotate: boolean;
  readonly targetOrientation: "LANDSCAPE" | "PORTRAIT" | null;
  readonly applyOrientationPreference: (next: MobileOrientationPreference) => Promise<void>;
  readonly toggleOrientation: () => Promise<void>;
  readonly toggleFullscreen: () => Promise<void>;
  readonly closeIosFullscreenGuide: () => void;
  readonly dismissRotatePrompt: () => void;
}

function getScreenOrientation(): ScreenOrientationLike | null {
  if (typeof window === "undefined" || !("screen" in window)) return null;
  const raw: unknown = window.screen.orientation;
  if (typeof raw !== "object" || raw === null) return null;
  return raw as ScreenOrientationLike;
}

function getFullscreenElement(): Element | null {
  if (typeof document === "undefined") return null;
  const doc = document as WebkitFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function detectStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as NavigatorWithStandalone;
  if (nav.standalone === true) return true;
  if (
    typeof window.matchMedia === "function" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches)
  ) {
    return true;
  }
  return false;
}

function detectNativeFullscreenSupport(): boolean {
  if (typeof document === "undefined") return false;
  const doc = document as WebkitFullscreenDocument;
  const el = document.documentElement as WebkitFullscreenElement;
  return (
    (doc.fullscreenEnabled === true && typeof el.requestFullscreen === "function") ||
    (doc.webkitFullscreenEnabled === true &&
      typeof el.webkitRequestFullscreen === "function")
  );
}

function detectIPhoneBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPod/i.test(navigator.userAgent);
}

function detectFullscreenMode(): FullscreenCapabilityMode {
  if (detectStandalonePwa()) return "standalone";
  if (detectNativeFullscreenSupport()) return "native";
  if (detectIPhoneBrowser()) return "ios-guide";
  return "unsupported";
}

async function enterEdgeToEdgeFullscreen(): Promise<boolean> {
  if (typeof document === "undefined") return false;
  if (getFullscreenElement() !== null) return true;

  const el = document.documentElement as WebkitFullscreenElement;
  try {
    if (typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen({ navigationUI: "hide" });
      } catch {
        await el.requestFullscreen();
      }
      window.scrollTo(0, 0);
      return true;
    }
    if (typeof el.webkitRequestFullscreen === "function") {
      await el.webkitRequestFullscreen();
      window.scrollTo(0, 0);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function exitEdgeToEdgeFullscreen(): Promise<void> {
  if (typeof document === "undefined") return;
  const doc = document as WebkitFullscreenDocument;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === "function") {
      await doc.exitFullscreen();
    } else if (
      doc.webkitFullscreenElement &&
      typeof doc.webkitExitFullscreen === "function"
    ) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore already-exited fullscreen
  }
}

export function useMobileOrientation({
  preference,
  viewport,
  onChangePreference,
  onNotice
}: UseMobileOrientationParams): MobileOrientationController {
  const [fullscreenMode] = useState<FullscreenCapabilityMode>(() =>
    detectFullscreenMode()
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => getFullscreenElement() !== null
  );
  const [showIosFullscreenGuide, setShowIosFullscreenGuide] =
    useState<boolean>(false);
  const [dismissedMismatchKey, setDismissedMismatchKey] = useState<string | null>(
    null
  );

  const isStandalonePwa = fullscreenMode === "standalone";
  const canFullscreen =
    fullscreenMode === "native" || fullscreenMode === "ios-guide";

  useEffect(() => {
    const handleFsChange = () => {
      const active = getFullscreenElement() !== null;
      setIsFullscreen(active);
      if (active) {
        window.scrollTo(0, 0);
      }
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;

    if (fullscreenMode === "ios-guide") {
      setShowIosFullscreenGuide(true);
      return;
    }

    if (fullscreenMode !== "native") return;

    if (getFullscreenElement() !== null) {
      await exitEdgeToEdgeFullscreen();
      try {
        getScreenOrientation()?.unlock?.();
      } catch {
        // Ignore unlock rejections
      }
      return;
    }

    const entered = await enterEdgeToEdgeFullscreen();
    if (!entered) {
      setShowIosFullscreenGuide(true);
    }
  }, [fullscreenMode]);

  const applyOrientationPreference = useCallback(
    async (next: MobileOrientationPreference) => {
      onChangePreference(next);
      setDismissedMismatchKey(null);

      const orientation = getScreenOrientation();

      if (next === "AUTO") {
        try {
          orientation?.unlock?.();
        } catch {
          // Ignore unlock rejections
        }
        onNotice?.("AUTO ORIENTATION", "Screen rotates freely with your device");
        return;
      }

      const lockTarget: OrientationLockTarget =
        next === "LANDSCAPE" ? "landscape" : "portrait";

      if (fullscreenMode === "native") {
        await enterEdgeToEdgeFullscreen();
      }

      if (orientation && typeof orientation.lock === "function") {
        try {
          await orientation.lock(lockTarget);
          window.scrollTo(0, 0);
          onNotice?.(
            next === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
            next === "LANDSCAPE"
              ? "Widescreen arena active"
              : "Portrait view active"
          );
          return;
        } catch {
          // Fall through to rotation guidance on iOS Safari / desktop
        }
      }

      const alreadyMatches =
        (next === "LANDSCAPE" && !viewport.isPortrait) ||
        (next === "PORTRAIT" && viewport.isPortrait);

      if (alreadyMatches) {
        onNotice?.(
          next === "LANDSCAPE" ? "LANDSCAPE MODE" : "PORTRAIT MODE",
          "Viewport aligned"
        );
      } else {
        onNotice?.(
          next === "LANDSCAPE" ? "ROTATE SIDEWAYS" : "ROTATE UPRIGHT",
          "Turn your phone to switch orientation"
        );
      }
    },
    [fullscreenMode, onChangePreference, onNotice, viewport.isPortrait]
  );

  const toggleOrientation = useCallback(async () => {
    const next: MobileOrientationPreference = viewport.isPortrait
      ? "LANDSCAPE"
      : "PORTRAIT";
    await applyOrientationPreference(next);
  }, [applyOrientationPreference, viewport.isPortrait]);

  const mismatchTarget: "LANDSCAPE" | "PORTRAIT" | null =
    viewport.isMobile && preference === "LANDSCAPE" && viewport.isPortrait
      ? "LANDSCAPE"
      : viewport.isMobile && preference === "PORTRAIT" && !viewport.isPortrait
        ? "PORTRAIT"
        : null;

  const currentMismatchKey = mismatchTarget
    ? `${preference}:${viewport.isPortrait ? "P" : "L"}`
    : null;

  const needsManualRotate =
    mismatchTarget !== null && dismissedMismatchKey !== currentMismatchKey;

  const dismissRotatePrompt = useCallback(() => {
    if (currentMismatchKey) {
      setDismissedMismatchKey(currentMismatchKey);
    }
  }, [currentMismatchKey]);

  const closeIosFullscreenGuide = useCallback(() => {
    setShowIosFullscreenGuide(false);
  }, []);

  return {
    isFullscreen: isFullscreen || isStandalonePwa,
    isStandalonePwa,
    fullscreenMode,
    canFullscreen,
    showIosFullscreenGuide,
    needsManualRotate,
    targetOrientation: mismatchTarget,
    applyOrientationPreference,
    toggleOrientation,
    toggleFullscreen,
    closeIosFullscreenGuide,
    dismissRotatePrompt
  };
}