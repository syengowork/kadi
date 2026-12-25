"use client";

import { useCallback, useEffect, useState } from "react";
import type { MobileOrientationPreference } from "./useArenaPreferences";
import type { ArenaViewportInfo } from "./useArenaViewport";

type OrientationLockTarget = "any" | "natural" | "landscape" | "portrait";

interface ScreenOrientationLike {
  readonly lock?: (orientation: OrientationLockTarget) => Promise<void>;
  readonly unlock?: () => void;
}

export interface UseMobileOrientationParams {
  readonly preference: MobileOrientationPreference;
  readonly viewport: ArenaViewportInfo;
  readonly onChangePreference: (next: MobileOrientationPreference) => void;
  readonly onNotice?: (title: string, subtitle: string) => void;
}

export interface MobileOrientationController {
  readonly isFullscreen: boolean;
  readonly canFullscreen: boolean;
  readonly needsManualRotate: boolean;
  readonly targetOrientation: "LANDSCAPE" | "PORTRAIT" | null;
  readonly applyOrientationPreference: (next: MobileOrientationPreference) => Promise<void>;
  readonly toggleOrientation: () => Promise<void>;
  readonly toggleFullscreen: () => Promise<void>;
  readonly dismissRotatePrompt: () => void;
}

function getScreenOrientation(): ScreenOrientationLike | null {
  if (typeof window === "undefined" || !("screen" in window)) return null;
  const raw: unknown = window.screen.orientation;
  if (typeof raw !== "object" || raw === null) return null;
  return raw as ScreenOrientationLike;
}

function detectFullscreenSupport(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.documentElement;
  return (
    document.fullscreenEnabled === true &&
    typeof el.requestFullscreen === "function"
  );
}

export function useMobileOrientation({
  preference,
  viewport,
  onChangePreference,
  onNotice
}: UseMobileOrientationParams): MobileOrientationController {
  const [canFullscreen] = useState<boolean>(() => detectFullscreenSupport());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== "undefined" ? Boolean(document.fullscreenElement) : false
  );
  const [dismissedMismatchKey, setDismissedMismatchKey] = useState<string | null>(
    null
  );

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        getScreenOrientation()?.unlock?.();
      } else if (typeof document.documentElement.requestFullscreen === "function") {
        await document.documentElement.requestFullscreen();
      } else {
        onNotice?.(
          "FULLSCREEN",
          "Add Kadi to your Home Screen for edge-to-edge fullscreen on this device"
        );
      }
    } catch {
      onNotice?.(
        "FULLSCREEN UNAVAILABLE",
        "Browser blocked fullscreen — rotate your phone directly anytime"
      );
    }
  }, [onNotice]);

  const applyOrientationPreference = useCallback(
    async (next: MobileOrientationPreference) => {
      onChangePreference(next);
      setDismissedMismatchKey(null);

      const orientation = getScreenOrientation();

      if (next === "AUTO") {
        try {
          orientation?.unlock?.();
        } catch {
          // Ignore unlock rejections on unsupported browsers
        }
        onNotice?.("AUTO ORIENTATION", "Screen rotates freely with your device");
        return;
      }

      const lockTarget: OrientationLockTarget =
        next === "LANDSCAPE" ? "landscape" : "portrait";

      // Android Chrome/Firefox require Fullscreen before ScreenOrientation.lock() succeeds
      if (
        typeof document !== "undefined" &&
        !document.fullscreenElement &&
        typeof document.documentElement.requestFullscreen === "function"
      ) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // Continue — some PWAs allow orientation.lock() without requestFullscreen()
        }
      }

      if (orientation && typeof orientation.lock === "function") {
        try {
          await orientation.lock(lockTarget);
          onNotice?.(
            next === "LANDSCAPE" ? "LANDSCAPE LOCKED" : "PORTRAIT LOCKED",
            next === "LANDSCAPE"
              ? "Widescreen arena active"
              : "One-handed portrait view active"
          );
          return;
        } catch {
          // Fall through to graceful rotation guidance (e.g. iOS Safari or desktop)
        }
      }

      const alreadyMatches =
        (next === "LANDSCAPE" && !viewport.isPortrait) ||
        (next === "PORTRAIT" && viewport.isPortrait);

      if (alreadyMatches) {
        onNotice?.(
          next === "LANDSCAPE" ? "LANDSCAPE MODE" : "PORTRAIT MODE",
          "Viewport optimized for your screen"
        );
      } else {
        onNotice?.(
          next === "LANDSCAPE" ? "ROTATE FOR LANDSCAPE" : "ROTATE FOR PORTRAIT",
          "Turn your phone sideways to switch orientation"
        );
      }
    },
    [onChangePreference, onNotice, viewport.isPortrait]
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

  return {
    isFullscreen,
    canFullscreen,
    needsManualRotate,
    targetOrientation: mismatchTarget,
    applyOrientationPreference,
    toggleOrientation,
    toggleFullscreen,
    dismissRotatePrompt
  };
}