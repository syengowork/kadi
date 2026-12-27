"use client";

import { useSyncExternalStore } from "react";

function subscribeVisibility(listener: () => void): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }
  document.addEventListener("visibilitychange", listener);
  return () => {
    document.removeEventListener("visibilitychange", listener);
  };
}

function getClientVisibilitySnapshot(): boolean {
  if (typeof document === "undefined") {
    return true;
  }
  return document.visibilityState === "visible";
}

function getServerVisibilitySnapshot(): boolean {
  return true;
}

/**
 * Tracks whether the browser tab / standalone PWA is currently visible.
 * Uses a stable SSR snapshot (`true`) so components can suspend timers safely
 * without hydration mismatches.
 */
export function usePageVisibility(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    getClientVisibilitySnapshot,
    getServerVisibilitySnapshot
  );
}