export type DeviceThermalTier = "LOW" | "BALANCED" | "HIGH";

export interface DeviceThermalProfile {
  readonly tier: DeviceThermalTier;
  readonly powerPreference: WebGLPowerPreference;
  readonly maxDprHigh: number;
  readonly maxDprEco: number;
  readonly allowSoftShadows: boolean;
  readonly allowPostProcessing: boolean;
  readonly allowEnvLighting: boolean;
  readonly shadowMapSize: 256 | 512;
  readonly antialias: boolean;
}

interface NavigatorWithHints extends Navigator {
  readonly deviceMemory?: number;
  readonly connection?: {
    readonly saveData?: boolean;
  };
}

const DEFAULT_PROFILE: DeviceThermalProfile = {
  tier: "BALANCED",
  powerPreference: "default",
  maxDprHigh: 1.4,
  maxDprEco: 1.1,
  allowSoftShadows: true,
  allowPostProcessing: true,
  allowEnvLighting: true,
  shadowMapSize: 512,
  antialias: true
};

/**
 * Computes conservative, heat-conscious WebGL rendering caps tailored to the
 * current device's hardware hints instead of forcing discrete-GPU overdrive.
 */
export function getDeviceThermalProfile(): DeviceThermalProfile {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return DEFAULT_PROFILE;
  }

  const nav = navigator as NavigatorWithHints;
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 4;
  const memoryGb = typeof nav.deviceMemory === "number" ? nav.deviceMemory : null;
  const saveData = nav.connection?.saveData === true;
  const isCoarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const isSmallScreen = Math.min(window.innerWidth, window.innerHeight) <= 540;
  const isMobileLike = isCoarsePointer && isSmallScreen;

  // Low-power phones, older laptops (<= 4 cores / <= 4GB RAM), or data-saver mode
  if (
    saveData ||
    cores <= 4 ||
    (memoryGb !== null && memoryGb <= 4) ||
    isMobileLike
  ) {
    return {
      tier: "LOW",
      powerPreference: "low-power",
      maxDprHigh: isMobileLike ? 1.25 : 1.2,
      maxDprEco: 1.0,
      allowSoftShadows: false,
      allowPostProcessing: false,
      allowEnvLighting: false,
      shadowMapSize: 256,
      antialias: !isMobileLike
    };
  }

  // High-core desktop / workstation GPUs — still avoids forcing discrete dGPU wake-up
  if (cores >= 8 && (memoryGb === null || memoryGb >= 8) && !isCoarsePointer) {
    return {
      tier: "HIGH",
      powerPreference: "default",
      maxDprHigh: 1.5,
      maxDprEco: 1.15,
      allowSoftShadows: true,
      allowPostProcessing: true,
      allowEnvLighting: true,
      shadowMapSize: 512,
      antialias: true
    };
  }

  return DEFAULT_PROFILE;
}