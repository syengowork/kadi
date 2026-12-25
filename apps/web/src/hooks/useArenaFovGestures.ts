import { type RefObject, useEffect, useRef } from "react";

export interface UseArenaFovGesturesParams {
  readonly containerRef: RefObject<HTMLDivElement | null>;
  readonly enabled: boolean;
  readonly currentFov: number;
  readonly onChangeFov: (nextFov: number) => void;
}

/**
 * Handles laptop two-finger touchpad pinch/scroll, mouse wheel, and touchscreen
 * two-finger pinch FOV zooming without re-binding DOM listeners on every FOV tick.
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

  useEffect(() => {
    fovRef.current = currentFov;
    onChangeFovRef.current = onChangeFov;
  }, [currentFov, onChangeFov]);

  useEffect(() => {
    if (!enabled) return;
    const root = containerRef.current;
    if (!root) return;

    const handleWheel = (event: WheelEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const inScrollableUi = target?.closest('[data-allow-scroll="true"]') !== null;

      if (event.ctrlKey) {
        event.preventDefault();
        onChangeFovRef.current(fovRef.current + event.deltaY * 0.18);
        return;
      }

      if (inScrollableUi) {
        return;
      }

      event.preventDefault();
      onChangeFovRef.current(fovRef.current + event.deltaY * 0.035);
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
        const delta = prevDist - nextDist;
        onChangeFovRef.current(fovRef.current + delta * 0.08);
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

    return () => {
      root.removeEventListener("wheel", handleWheel);
      root.removeEventListener("touchstart", handleTouchStart);
      root.removeEventListener("touchmove", handleTouchMove);
      root.removeEventListener("touchend", handleTouchEnd);
    };
  }, [containerRef, enabled]);
}