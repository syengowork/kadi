import { type RefObject, useEffect, useRef } from "react";

export interface UseArenaFovGesturesParams {
  readonly containerRef: RefObject<HTMLDivElement | null>;
  readonly enabled: boolean;
  readonly currentFov: number;
  readonly onChangeFov: (nextFov: number) => void;
}

const MIN_FOV_DELTA = 0.05;

/**
 * Handles laptop two-finger touchpad pinch/scroll, mouse wheel, and touchscreen
 * two-finger pinch FOV zooming. Coalesces rapid gesture ticks into a single
 * requestAnimationFrame flush to prevent main-thread re-render and storage spikes.
 */
export function useArenaFovGestures({
  containerRef,
  enabled,
  currentFov,
  onChangeFov
}: UseArenaFovGesturesParams): void {
  const fovRef = useRef<number>(currentFov);
  const onChangeFovRef = useRef(onChangeFov);
  const pinchDistanceRef = useRef<number | null>(null);
  const pendingDeltaRef = useRef<number>(0);

  useEffect(() => {
    fovRef.current = currentFov;
    onChangeFovRef.current = onChangeFov;
  }, [currentFov, onChangeFov]);

  useEffect(() => {
    if (!enabled) {
      pinchDistanceRef.current = null;
      pendingDeltaRef.current = 0;
      return;
    }

    const root = containerRef.current;
    if (!root) return;

    let rafId = 0;

    const flushPendingDelta = () => {
      rafId = 0;
      const delta = pendingDeltaRef.current;
      pendingDeltaRef.current = 0;
      if (Math.abs(delta) < MIN_FOV_DELTA) return;

      const nextFov = fovRef.current + delta;
      fovRef.current = nextFov;
      onChangeFovRef.current(nextFov);
    };

    const queueFovDelta = (delta: number) => {
      if (!Number.isFinite(delta) || delta === 0) return;
      pendingDeltaRef.current += delta;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(flushPendingDelta);
      }
    };

    const handleWheel = (event: WheelEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const inScrollableUi = target?.closest('[data-allow-scroll="true"]') !== null;

      if (event.ctrlKey) {
        event.preventDefault();
        queueFovDelta(event.deltaY * 0.18);
        return;
      }

      if (inScrollableUi) {
        return;
      }

      event.preventDefault();
      queueFovDelta(event.deltaY * 0.035);
    };

    const getTouchDistance = (touches: TouchList): number | null => {
      const t0 = touches[0];
      const t1 = touches[1];
      if (!t0 || !t1) return null;
      return Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        pinchDistanceRef.current = getTouchDistance(event.touches);
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      const nextDist = getTouchDistance(event.touches);
      const prevDist = pinchDistanceRef.current;
      if (nextDist !== null && prevDist !== null) {
        event.preventDefault();
        queueFovDelta((prevDist - nextDist) * 0.08);
      }
      pinchDistanceRef.current = nextDist;
    };

    const handleTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) {
        pinchDistanceRef.current = null;
      }
    };

    root.addEventListener("wheel", handleWheel, { passive: false });
    root.addEventListener("touchstart", handleTouchStart, { passive: true });
    root.addEventListener("touchmove", handleTouchMove, { passive: false });
    root.addEventListener("touchend", handleTouchEnd, { passive: true });
    root.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      pendingDeltaRef.current = 0;
      pinchDistanceRef.current = null;
      root.removeEventListener("wheel", handleWheel);
      root.removeEventListener("touchstart", handleTouchStart);
      root.removeEventListener("touchmove", handleTouchMove);
      root.removeEventListener("touchend", handleTouchEnd);
      root.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [containerRef, enabled]);
}