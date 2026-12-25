"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Activity, Layers, Zap } from "lucide-react";
import { type MutableRefObject, useEffect, useRef } from "react";
import * as THREE from "three";
import { resetCardTextureCacheForContextRestore } from "@/lib/card-texture-cache";

const WARMUP_SECONDS = 4.0;
const LOW_FPS_FRAME_TIME_MS = 50; // <20 FPS sustained
const CONSECUTIVE_SLOW_WINDOWS = 6; // 3 full seconds of sustained low FPS

export interface RenderPerfStats {
  readonly fps: number;
  readonly frameTimeMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly textures: number;
  readonly geometries: number;
  readonly jsHeapMb: number | null;
}

export interface WebGLContextActions {
  readonly simulateLoseContext: () => boolean;
  readonly simulateRestoreContext: () => boolean;
}

interface PerformanceWithMemory extends Performance {
  readonly memory?: {
    readonly usedJSHeapSize: number;
  };
}

function measureVisibleSceneGeometry(scene: THREE.Scene): {
  readonly drawCalls: number;
  readonly triangles: number;
} {
  let drawCalls = 0;
  let triangles = 0;

  scene.traverseVisible((obj) => {
    if (obj instanceof THREE.Mesh) {
      drawCalls += 1;
      const geo = obj.geometry;
      if (geo instanceof THREE.BufferGeometry) {
        const multiplier = obj instanceof THREE.InstancedMesh ? obj.count : 1;
        if (geo.index !== null) {
          triangles += Math.floor((geo.index.count / 3) * multiplier);
        } else {
          const pos = geo.getAttribute("position");
          if (pos) {
            triangles += Math.floor((pos.count / 3) * multiplier);
          }
        }
      }
    }
  });

  return { drawCalls, triangles };
}

export function detectWebGLSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return true;
  }
  try {
    const canvas = document.createElement("canvas");
    const ctx =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    return ctx !== null;
  } catch {
    return false;
  }
}

export interface ArenaWebGLGuardProps {
  readonly monitorEnabled: boolean;
  readonly highQuality: boolean;
  readonly contextActionsRef: MutableRefObject<WebGLContextActions | null>;
  readonly onContextLost: () => void;
  readonly onContextRestored: () => void;
  readonly onStatsUpdate: (stats: RenderPerfStats) => void;
  /** Fires once after sustained low FPS on High Graphics so the UI can ask the player whether to switch to Low-FX. */
  readonly onAutoDowngradeQuality: () => void;
}

export function ArenaWebGLGuard({
  monitorEnabled,
  highQuality,
  contextActionsRef,
  onContextLost,
  onContextRestored,
  onStatsUpdate,
  onAutoDowngradeQuality
}: ArenaWebGLGuardProps) {
  const { gl, scene } = useThree();

  const frameCountRef = useRef<number>(0);
  const accumSecRef = useRef<number>(0);
  const warmupElapsedRef = useRef<number>(0);
  const slowWindowsRef = useRef<number>(0);
  const didNotifyLowFpsRef = useRef<boolean>(false);
  const loseExtRef = useRef<WEBGL_lose_context | null>(null);

  const onContextLostRef = useRef(onContextLost);
  const onContextRestoredRef = useRef(onContextRestored);
  const onStatsUpdateRef = useRef(onStatsUpdate);
  const onAutoDowngradeRef = useRef(onAutoDowngradeQuality);

  useEffect(() => {
    onContextLostRef.current = onContextLost;
    onContextRestoredRef.current = onContextRestored;
    onStatsUpdateRef.current = onStatsUpdate;
    onAutoDowngradeRef.current = onAutoDowngradeQuality;
  }, [onContextLost, onContextRestored, onStatsUpdate, onAutoDowngradeQuality]);

  useEffect(() => {
    const canvas = gl.domElement;

    const handleLost = (event: Event) => {
      event.preventDefault();
      resetCardTextureCacheForContextRestore();
      onContextLostRef.current();
    };

    const handleRestored = () => {
      resetCardTextureCacheForContextRestore();
      onContextRestoredRef.current();
    };

    const handleVisibilityChange = () => {
      // Reset sampling accumulators after backgrounding so tab switches never cause false low-FPS alerts
      frameCountRef.current = 0;
      accumSecRef.current = 0;
      slowWindowsRef.current = 0;
    };

    canvas.addEventListener("webglcontextlost", handleLost, false);
    canvas.addEventListener("webglcontextrestored", handleRestored, false);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    contextActionsRef.current = {
      simulateLoseContext: () => {
        const rawGl = gl.getContext();
        const ext =
          loseExtRef.current ?? rawGl.getExtension("WEBGL_lose_context");
        if (!ext) return false;
        loseExtRef.current = ext;
        ext.loseContext();
        return true;
      },
      simulateRestoreContext: () => {
        const ext = loseExtRef.current;
        if (!ext) return false;
        ext.restoreContext();
        return true;
      }
    };

    return () => {
      canvas.removeEventListener("webglcontextlost", handleLost, false);
      canvas.removeEventListener("webglcontextrestored", handleRestored, false);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      contextActionsRef.current = null;
    };
  }, [gl, contextActionsRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.25);
    warmupElapsedRef.current += dt;
    frameCountRef.current += 1;
    accumSecRef.current += dt;

    if (accumSecRef.current < 0.5) {
      return;
    }

    const frames = frameCountRef.current;
    const elapsed = accumSecRef.current;
    frameCountRef.current = 0;
    accumSecRef.current = 0;

    const fps = Math.round(frames / elapsed);
    const frameTimeMs = Math.round((elapsed / Math.max(1, frames)) * 10000) / 10;

    if (
      highQuality &&
      warmupElapsedRef.current >= WARMUP_SECONDS &&
      !didNotifyLowFpsRef.current &&
      typeof document !== "undefined" &&
      document.visibilityState === "visible"
    ) {
      if (frameTimeMs > LOW_FPS_FRAME_TIME_MS) {
        slowWindowsRef.current += 1;
        if (slowWindowsRef.current >= CONSECUTIVE_SLOW_WINDOWS) {
          didNotifyLowFpsRef.current = true;
          slowWindowsRef.current = 0;
          onAutoDowngradeRef.current();
        }
      } else {
        slowWindowsRef.current = 0;
      }
    }

    if (!monitorEnabled) {
      return;
    }

    const perfWithMem = performance as PerformanceWithMemory;
    const jsHeapMb =
      perfWithMem.memory !== undefined
        ? Math.round((perfWithMem.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10
        : null;

    // EffectComposer overwrites gl.info.render with its 1-triangle final blit;
    // fall back to visible scene mesh totals when postprocessing is active.
    const rawCalls = gl.info.render.calls;
    const rawTris = gl.info.render.triangles;
    const measured =
      rawCalls <= 2
        ? measureVisibleSceneGeometry(scene)
        : { drawCalls: rawCalls, triangles: rawTris };

    onStatsUpdateRef.current({
      fps,
      frameTimeMs,
      drawCalls: measured.drawCalls,
      triangles: measured.triangles,
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
      jsHeapMb
    });
  });

  return null;
}

export interface PerfStatsHUDProps {
  readonly stats: RenderPerfStats | null;
  readonly highQuality: boolean;
  readonly activeAnimations: number;
  readonly onToggleQuality?: () => void;
  readonly onSimulateContextLoss: () => void;
  readonly onSwitchTo2D: () => void;
}

export function PerfStatsHUD({
  stats,
  highQuality,
  activeAnimations,
  onToggleQuality,
  onSimulateContextLoss,
  onSwitchTo2D
}: PerfStatsHUDProps) {
  const fpsColor =
    stats === null
      ? "text-neutral-300"
      : stats.fps >= 50
        ? "text-emerald-300"
        : stats.fps >= 30
          ? "text-amber-300"
          : "text-rose-400";

  return (
    <div className="pointer-events-auto absolute top-2 right-3 z-20 flex w-60 flex-col gap-2 rounded-2xl border border-sky-400/35 bg-[#0C1118]/92 p-3 font-mono text-[10px] shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
        <span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
          <Activity className="h-3.5 w-3.5" />
          3D PERF MONITOR
        </span>
        {onToggleQuality ? (
          <button
            type="button"
            title="Toggle High / Low-FX Graphics"
            onClick={onToggleQuality}
            className="rounded border border-[#E6C987]/35 bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-[#E6C987] transition hover:bg-[#C49A52]/25"
          >
            {highQuality ? "HIGH" : "LOW-FX"}
          </button>
        ) : (
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-[#E6C987]">
            {highQuality ? "HIGH" : "LOW-FX"}
          </span>
        )}
      </div>

      {stats === null ? (
        <p className="text-neutral-400">Sampling WebGL telemetry...</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-neutral-300">
          <div className="flex justify-between">
            <span className="text-neutral-500">FPS</span>
            <span className={`font-bold ${fpsColor}`}>{stats.fps}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Frame</span>
            <span>{stats.frameTimeMs}ms</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Draws</span>
            <span className="text-white">{stats.drawCalls}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Tris</span>
            <span className="text-white">{stats.triangles.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Tex</span>
            <span>{stats.textures}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Geos</span>
            <span>{stats.geometries}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Anims</span>
            <span>{activeAnimations}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Heap</span>
            <span>{stats.jsHeapMb !== null ? `${stats.jsHeapMb}MB` : "n/a"}</span>
          </div>
        </div>
      )}

      <div className="flex gap-1.5 border-t border-white/10 pt-2">
        <button
          type="button"
          onClick={onSimulateContextLoss}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 py-1 text-[9px] font-bold text-rose-200 hover:bg-rose-500/25"
        >
          <Zap className="h-3 w-3" />
          Test Loss
        </button>
        <button
          type="button"
          onClick={onSwitchTo2D}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 py-1 text-[9px] font-bold text-neutral-200 hover:border-[#E6C987]"
        >
          <Layers className="h-3 w-3 text-[#E6C987]" />
          2D Mode
        </button>
      </div>
    </div>
  );
}