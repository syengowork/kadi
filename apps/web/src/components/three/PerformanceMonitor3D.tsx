"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type MutableRefObject, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  KadiAlertIcon,
  KadiGaugeIcon,
  KadiTable2DIcon
} from "@/components/icons/KadiIcons";
import { resetCardTextureCacheForContextRestore } from "@/lib/card-texture-cache";

const WARMUP_SECONDS = 4.0;
const LOW_FPS_FRAME_TIME_MS = 50; // <20 FPS sustained
const CONSECUTIVE_SLOW_WINDOWS = 6; // 3 full seconds of sustained low FPS
const MAX_SPARKLINE_SAMPLES = 12;
const IS_DEV = process.env.NODE_ENV !== "production";

export interface RenderPerfStats {
  readonly fps: number;
  readonly frameTimeMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly textures: number;
  readonly geometries: number;
  readonly jsHeapMb: number | null;
  readonly fpsHistory: readonly number[];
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

function formatCompactCount(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}k`;
  }
  return String(value);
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
  const fpsHistoryRef = useRef<number[]>([]);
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
    slowWindowsRef.current = 0;
  }, [highQuality]);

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
      frameCountRef.current = 0;
      accumSecRef.current = 0;
      slowWindowsRef.current = 0;
    };

    canvas.addEventListener("webglcontextlost", handleLost, false);
    canvas.addEventListener("webglcontextrestored", handleRestored, false);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    contextActionsRef.current = {
      simulateLoseContext: () => {
        if (!IS_DEV) return false;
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

    const nextHistory = [
      ...fpsHistoryRef.current.slice(-(MAX_SPARKLINE_SAMPLES - 1)),
      fps
    ];
    fpsHistoryRef.current = nextHistory;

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
      jsHeapMb,
      fpsHistory: nextHistory
    });
  });

  return null;
}

export interface PerfStatsHUDProps {
  readonly stats: RenderPerfStats | null;
  readonly highQuality: boolean;
  readonly activeAnimations: number;
  readonly onToggleQuality?: () => void;
  readonly onSimulateContextLoss?: () => void;
  readonly onSwitchTo2D: () => void;
}

/**
 * Minimalist docked 3D telemetry strip designed to sit directly beneath the top-right
 * HUD icons. Uses an absolute dropdown panel so expanding never shifts layout height.
 */
export function PerfStatsHUD({
  stats,
  highQuality,
  activeAnimations,
  onToggleQuality,
  onSimulateContextLoss,
  onSwitchTo2D
}: PerfStatsHUDProps) {
  const [expanded, setExpanded] = useState<boolean>(false);

  const tier =
    stats === null
      ? "idle"
      : stats.fps >= 50
        ? "good"
        : stats.fps >= 30
          ? "warn"
          : "crit";

  const accentHex =
    tier === "good"
      ? "#34D399"
      : tier === "warn"
        ? "#FBBF24"
        : tier === "crit"
          ? "#FB7185"
          : "#94A3B8";

  const fpsColor =
    tier === "good"
      ? "text-emerald-300"
      : tier === "warn"
        ? "text-amber-300"
        : tier === "crit"
          ? "text-rose-400"
          : "text-neutral-300";

  const history = stats?.fpsHistory ?? [];

  return (
    <div className="relative flex flex-col items-end font-mono text-[10px] tabular-nums select-none">
      {/* Compact Docked Telemetry Strip (Aligns Flush Under Top-Right Icons) */}
      <button
        type="button"
        aria-expanded={expanded}
        title={expanded ? "Collapse 3D telemetry" : "Expand 3D telemetry"}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex h-6 items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0E14]/76 px-2 backdrop-blur-sm transition hover:border-[#E6C987]/55"
        style={{ borderRight: `2px solid ${accentHex}` }}
      >
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{
            backgroundColor: accentHex,
            boxShadow: `0 0 6px ${accentHex}`
          }}
        />

        <span className={`font-black tracking-tight ${fpsColor}`}>
          {stats ? `${stats.fps}` : "--"}
          <span className="ml-0.5 text-[8px] font-bold opacity-75">FPS</span>
        </span>

        <span className="text-white/20">·</span>

        <span className="text-[9px] text-neutral-300">
          {stats ? `${stats.frameTimeMs}ms` : "--ms"}
        </span>

        {/* Live 12-sample micro frame-rate sparkline */}
        {history.length > 1 && (
          <span
            aria-hidden="true"
            className="hidden h-2.5 items-end gap-[1.5px] sm:inline-flex"
          >
            {history.map((sample, idx) => {
              const heightPct = Math.max(20, Math.min(100, (sample / 60) * 100));
              const barColor =
                sample >= 50
                  ? "#34D399"
                  : sample >= 30
                    ? "#FBBF24"
                    : "#FB7185";
              return (
                <span
                  key={idx}
                  className="w-[2px]"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: barColor,
                    opacity: idx === history.length - 1 ? 1 : 0.6
                  }}
                />
              );
            })}
          </span>
        )}

        <span className="text-[8px] font-bold tracking-wider text-[#E6C987]">
          {highQuality ? "HI" : "LO"}
        </span>

        <svg
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`h-2.5 w-2.5 text-neutral-400 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
        >
          <path d="M2.5 4.5L6 8L9.5 4.5" />
        </svg>
      </button>

      {/* Absolute Expandable Panel (Zero Header Height Shift) */}
      {expanded && (
        <div
          className="absolute top-full right-0 z-30 mt-1 flex w-44 flex-col gap-2 rounded-md border border-white/12 bg-[#0B0E14]/92 p-2.5 shadow-2xl backdrop-blur-md"
          style={{ borderRight: `2px solid ${accentHex}` }}
        >
          {stats === null ? (
            <p className="text-[10px] text-neutral-400">Sampling WebGL...</p>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-neutral-300">
              <div className="flex justify-between">
                <span className="text-neutral-500">DRAWS</span>
                <span className="font-bold text-white">{stats.drawCalls}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">TRIS</span>
                <span className="font-bold text-white">
                  {formatCompactCount(stats.triangles)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">TEX</span>
                <span>{stats.textures}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">GEOS</span>
                <span>{stats.geometries}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">ANIMS</span>
                <span>{activeAnimations}</span>
              </div>
              {stats.jsHeapMb !== null && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">HEAP</span>
                  <span>{stats.jsHeapMb}M</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 border-t border-white/10 pt-2">
            {onToggleQuality && (
              <button
                type="button"
                onClick={onToggleQuality}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#E6C987]/35 bg-[#C49A52]/15 py-1 text-[9px] font-black text-[#E6C987] transition hover:bg-[#C49A52]/25"
              >
                <KadiGaugeIcon className="h-3 w-3" />
                {highQuality ? "HIGH" : "LOW-FX"}
              </button>
            )}

            <button
              type="button"
              onClick={onSwitchTo2D}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-white/15 bg-white/5 py-1 text-[9px] font-bold text-neutral-200 transition hover:border-[#E6C987]"
            >
              <KadiTable2DIcon className="h-3 w-3 text-[#E6C987]" />
              2D
            </button>
          </div>

          {IS_DEV && onSimulateContextLoss && (
            <button
              type="button"
              onClick={onSimulateContextLoss}
              className="inline-flex w-full items-center justify-center gap-1 rounded border border-rose-400/35 bg-rose-950/50 py-1 text-[9px] font-bold text-rose-300 transition hover:border-rose-400 hover:bg-rose-900/60"
            >
              <KadiAlertIcon className="h-3 w-3" />
              Dev: Test Context Loss
            </button>
          )}
        </div>
      )}
    </div>
  );
}