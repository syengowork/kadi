"use client";

import { useCallback, useRef, useState } from "react";
import {
  type RenderPerfStats,
  type WebGLContextActions,
  detectWebGLSupport
} from "@/components/three/PerformanceMonitor3D";
import type { ArenaRenderMode } from "@/hooks/useArenaPreferences";
import { resetCardTextureCacheForContextRestore } from "@/lib/card-texture-cache";

export interface UseArenaStageLifecycleParams {
  readonly renderMode: ArenaRenderMode;
  readonly onChangeRenderMode: (mode: ArenaRenderMode) => void;
}

/**
 * Manages WebGL availability, context loss/restoration, canvas remounting,
 * FPS telemetry, low-FPS prompts, and orbit-inspect camera state.
 */
export function useArenaStageLifecycle({
  renderMode,
  onChangeRenderMode
}: UseArenaStageLifecycleParams) {
  const [webglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [canvasMountKey, setCanvasMountKey] = useState<number>(1);
  const [perfStats, setPerfStats] = useState<RenderPerfStats | null>(null);
  const [showLowFpsPrompt, setShowLowFpsPrompt] = useState<boolean>(false);
  const [inspectCamera, setInspectCamera] = useState<boolean>(false);

  const contextActionsRef = useRef<WebGLContextActions | null>(null);
  const use3DRenderer = webglAvailable && renderMode === "3D";

  const handleWebGLContextLost = useCallback(() => {
    setWebglLost(true);
    setPerfStats(null);
  }, []);

  const handleWebGLContextRestored = useCallback(() => {
    setWebglLost(false);
    setCanvasMountKey((k) => k + 1);
  }, []);

  const handleRetry3DEngine = useCallback(() => {
    resetCardTextureCacheForContextRestore();
    setWebglLost(false);
    setPerfStats(null);
    onChangeRenderMode("3D");
    setCanvasMountKey((k) => k + 1);
  }, [onChangeRenderMode]);

  const handleRestoreOrRemount3D = useCallback(() => {
    const restoredViaExt =
      contextActionsRef.current?.simulateRestoreContext() ?? false;
    if (!restoredViaExt) {
      handleRetry3DEngine();
    }
  }, [handleRetry3DEngine]);

  const handleSimulateContextLoss = useCallback(
    (onUnavailable?: (message: string) => void) => {
      const ok = contextActionsRef.current?.simulateLoseContext() ?? false;
      if (!ok) {
        onUnavailable?.(
          "WEBGL_lose_context extension is not available in this browser."
        );
      }
    },
    []
  );

  const handleSwitchTo2D = useCallback(() => {
    setWebglLost(false);
    setShowLowFpsPrompt(false);
    onChangeRenderMode("2D");
  }, [onChangeRenderMode]);

  const handleLowFpsDetected = useCallback(() => {
    setShowLowFpsPrompt(true);
  }, []);

  const dismissLowFpsPrompt = useCallback(() => {
    setShowLowFpsPrompt(false);
  }, []);

  const toggleInspectCamera = useCallback(() => {
    setInspectCamera((v) => !v);
  }, []);

  const lockInspectCamera = useCallback(() => {
    setInspectCamera(false);
  }, []);

  const resetForNewMatch = useCallback(() => {
    setShowLowFpsPrompt(false);
    setInspectCamera(false);
  }, []);

  const resetForSetup = useCallback(() => {
    setWebglLost(false);
    setPerfStats(null);
    setShowLowFpsPrompt(false);
    setInspectCamera(false);
  }, []);

  return {
    webglAvailable,
    use3DRenderer,
    webglLost,
    canvasMountKey,
    perfStats,
    showLowFpsPrompt,
    inspectCamera,
    contextActionsRef,
    setPerfStats,
    handleWebGLContextLost,
    handleWebGLContextRestored,
    handleRetry3DEngine,
    handleRestoreOrRemount3D,
    handleSimulateContextLoss,
    handleSwitchTo2D,
    handleLowFpsDetected,
    dismissLowFpsPrompt,
    toggleInspectCamera,
    lockInspectCamera,
    resetForNewMatch,
    resetForSetup
  };
}