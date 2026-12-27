"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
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

export type DisplayMode = "BROWSER" | "NATIVE_FULLSCREEN" | "STANDALONE_APP";

export type DeviceKind = "iphone" | "ipad" | "android" | "desktop" | "other";

export type IOSBrowserKind =
  | "safari"
  | "chrome"
  | "firefox"
  | "edge"
  | "other"
  | null;

export interface BrowserDisplayCapabilities {
  readonly hydrated: boolean;
  readonly displayMode: DisplayMode;
  readonly deviceKind: DeviceKind;
  readonly iosBrowser: IOSBrowserKind;
  readonly isStandaloneApp: boolean;
  readonly isFullscreenElement: boolean;
  readonly canRequestFullscreen: boolean;
  readonly shouldOfferInstallGuide: boolean;
  readonly canRequestOrientationLock: boolean;
}

export interface UseMobileOrientationParams {
  readonly preference: MobileOrientationPreference;
  readonly viewport: ArenaViewportInfo;
  readonly onChangePreference: (next: MobileOrientationPreference) => void;
  readonly onNotice?: (title: string, subtitle: string) => void;
}

export interface MobileOrientationController extends BrowserDisplayCapabilities {
  readonly showIosFullscreenGuide: boolean;
  readonly needsManualRotate: boolean;
  readonly targetOrientation: "LANDSCAPE" | "PORTRAIT" | null;
  readonly applyOrientationPreference: (
    next: MobileOrientationPreference
  ) => Promise<void>;
  readonly toggleOrientation: () => Promise<void>;
  readonly toggleFullscreen: () => Promise<void>;
  readonly openIosFullscreenGuide: () => void;
  readonly closeIosFullscreenGuide: () => void;
  readonly dismissRotatePrompt: () => void;
}

const SERVER_CAPABILITIES: BrowserDisplayCapabilities = {
  hydrated: false,
  displayMode: "BROWSER",
  deviceKind: "desktop",
  iosBrowser: null,
  isStandaloneApp: false,
  isFullscreenElement: false,
  canRequestFullscreen: false,
  shouldOfferInstallGuide: false,
  canRequestOrientationLock: false
};

let cachedCapabilities: BrowserDisplayCapabilities = SERVER_CAPABILITIES;
const capabilityListeners = new Set<() => void>();
let teardownCapabilityListeners: (() => void) | null = null;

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

export function detectDeviceKind(): DeviceKind {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;

  if (/iPhone|iPod/i.test(ua)) return "iphone";
  if (
    /iPad/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  ) {
    return "ipad";
  }
  if (/Android/i.test(ua)) return "android";
  if (navigator.maxTouchPoints > 0 && /Mobile|Tablet/i.test(ua)) return "other";
  return "desktop";
}

export function detectIOSBrowser(deviceKind?: DeviceKind): IOSBrowserKind {
  if (typeof navigator === "undefined") return null;
  const kind = deviceKind ?? detectDeviceKind();
  if (kind !== "iphone" && kind !== "ipad") return null;

  const ua = navigator.userAgent;
  if (/CriOS/i.test(ua)) return "chrome";
  if (/FxiOS/i.test(ua)) return "firefox";
  if (/EdgiOS/i.test(ua)) return "edge";
  if (/Safari/i.test(ua) && !/OPiOS|DuckDuckGo/i.test(ua)) return "safari";
  return "other";
}

export function detectStandalonePwa(): boolean {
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
    (doc.fullscreenEnabled === true &&
      typeof el.requestFullscreen === "function") ||
    (doc.webkitFullscreenEnabled === true &&
      typeof el.webkitRequestFullscreen === "function")
  );
}

function readClientCapabilities(): BrowserDisplayCapabilities {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return SERVER_CAPABILITIES;
  }

  const deviceKind = detectDeviceKind();
  const iosBrowser = detectIOSBrowser(deviceKind);
  const isStandaloneApp = detectStandalonePwa();
  const isFullscreenElement = getFullscreenElement() !== null;
  const canRequestFullscreen =
    !isStandaloneApp && detectNativeFullscreenSupport();
  const shouldOfferInstallGuide =
    deviceKind === "iphone" && !isStandaloneApp && !canRequestFullscreen;

  const orientation = getScreenOrientation();
  const hasOrientationLockApi =
    orientation !== null && typeof orientation.lock === "function";
  const canRequestOrientationLock =
    hasOrientationLockApi && (isStandaloneApp || canRequestFullscreen);

  const displayMode: DisplayMode = isStandaloneApp
    ? "STANDALONE_APP"
    : isFullscreenElement
      ? "NATIVE_FULLSCREEN"
      : "BROWSER";

  return {
    hydrated: true,
    displayMode,
    deviceKind,
    iosBrowser,
    isStandaloneApp,
    isFullscreenElement,
    canRequestFullscreen,
    shouldOfferInstallGuide,
    canRequestOrientationLock
  };
}

function areCapabilitiesEqual(
  a: BrowserDisplayCapabilities,
  b: BrowserDisplayCapabilities
): boolean {
  return (
    a.hydrated === b.hydrated &&
    a.displayMode === b.displayMode &&
    a.deviceKind === b.deviceKind &&
    a.iosBrowser === b.iosBrowser &&
    a.isStandaloneApp === b.isStandaloneApp &&
    a.isFullscreenElement === b.isFullscreenElement &&
    a.canRequestFullscreen === b.canRequestFullscreen &&
    a.shouldOfferInstallGuide === b.shouldOfferInstallGuide &&
    a.canRequestOrientationLock === b.canRequestOrientationLock
  );
}

function refreshCapabilitiesSnapshot(): void {
  const next = readClientCapabilities();
  if (!areCapabilitiesEqual(cachedCapabilities, next)) {
    cachedCapabilities = next;
    for (const listener of capabilityListeners) {
      listener();
    }
  }
}

function attachCapabilityListeners(): () => void {
  refreshCapabilitiesSnapshot();

  const handleChange = () => {
    refreshCapabilitiesSnapshot();
  };

  const standaloneMedia =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(display-mode: standalone)")
      : null;

  document.addEventListener("fullscreenchange", handleChange);
  document.addEventListener("webkitfullscreenchange", handleChange);
  document.addEventListener("visibilitychange", handleChange);
  standaloneMedia?.addEventListener?.("change", handleChange);

  return () => {
    document.removeEventListener("fullscreenchange", handleChange);
    document.removeEventListener("webkitfullscreenchange", handleChange);
    document.removeEventListener("visibilitychange", handleChange);
    standaloneMedia?.removeEventListener?.("change", handleChange);
  };
}

function subscribeCapabilities(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  capabilityListeners.add(listener);
  if (teardownCapabilityListeners === null) {
    teardownCapabilityListeners = attachCapabilityListeners();
  }

  return () => {
    capabilityListeners.delete(listener);
    if (capabilityListeners.size === 0 && teardownCapabilityListeners !== null) {
      teardownCapabilityListeners();
      teardownCapabilityListeners = null;
    }
  };
}

function getClientCapabilitiesSnapshot(): BrowserDisplayCapabilities {
  if (typeof window === "undefined") {
    return SERVER_CAPABILITIES;
  }
  if (!cachedCapabilities.hydrated) {
    cachedCapabilities = readClientCapabilities();
  }
  return cachedCapabilities;
}

function getServerCapabilitiesSnapshot(): BrowserDisplayCapabilities {
  return SERVER_CAPABILITIES;
}

/**
 * Hydration-safe display capability hook separating device identity, standalone PWA mode,
 * native Fullscreen API availability, and feature-detected orientation lock capability.
 */
export function useBrowserDisplayCapabilities(): BrowserDisplayCapabilities {
  return useSyncExternalStore(
    subscribeCapabilities,
    getClientCapabilitiesSnapshot,
    getServerCapabilitiesSnapshot
  );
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
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      return true;
    }
    if (typeof el.webkitRequestFullscreen === "function") {
      await el.webkitRequestFullscreen();
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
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
  const capabilities = useBrowserDisplayCapabilities();
  const [showIosFullscreenGuide, setShowIosFullscreenGuide] =
    useState<boolean>(false);
  const [dismissedMismatchKey, setDismissedMismatchKey] = useState<string | null>(
    null
  );

  const openIosFullscreenGuide = useCallback(() => {
    setShowIosFullscreenGuide(true);
  }, []);

  const closeIosFullscreenGuide = useCallback(() => {
    setShowIosFullscreenGuide(false);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;

    if (capabilities.isStandaloneApp) {
      return;
    }

    if (!capabilities.canRequestFullscreen) {
      if (capabilities.shouldOfferInstallGuide) {
        setShowIosFullscreenGuide(true);
      }
      return;
    }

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
    if (!entered && capabilities.shouldOfferInstallGuide) {
      setShowIosFullscreenGuide(true);
    }
  }, [
    capabilities.canRequestFullscreen,
    capabilities.isStandaloneApp,
    capabilities.shouldOfferInstallGuide
  ]);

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

      if (capabilities.canRequestFullscreen) {
        await enterEdgeToEdgeFullscreen();
      }

      if (orientation && typeof orientation.lock === "function") {
        try {
          await orientation.lock(lockTarget);
          onNotice?.(
            next === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
            next === "LANDSCAPE"
              ? "Widescreen arena active"
              : "Portrait view active"
          );
          return;
        } catch {
          // Fall through to non-blocking rotation guidance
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
          "Turn your device to switch orientation"
        );
      }
    },
    [
      capabilities.canRequestFullscreen,
      onChangePreference,
      onNotice,
      viewport.isPortrait
    ]
  );

  const toggleOrientation = useCallback(async () => {
    const next: MobileOrientationPreference = viewport.isPortrait
      ? "LANDSCAPE"
      : "PORTRAIT";
    await applyOrientationPreference(next);
  }, [applyOrientationPreference, viewport.isPortrait]);

  const mismatchTarget: "LANDSCAPE" | "PORTRAIT" | null =
    capabilities.canRequestOrientationLock &&
    viewport.isMobile &&
    preference === "LANDSCAPE" &&
    viewport.isPortrait
      ? "LANDSCAPE"
      : capabilities.canRequestOrientationLock &&
          viewport.isMobile &&
          preference === "PORTRAIT" &&
          !viewport.isPortrait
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
    ...capabilities,
    showIosFullscreenGuide,
    needsManualRotate,
    targetOrientation: mismatchTarget,
    applyOrientationPreference,
    toggleOrientation,
    toggleFullscreen,
    openIosFullscreenGuide,
    closeIosFullscreenGuide,
    dismissRotatePrompt
  };
}