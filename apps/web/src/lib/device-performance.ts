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
  maxDprHigh: 1.5,
  maxDprEco: 1.15,
  allowSoftShadows: true,
  allowPostProcessing: true,
  allowEnvLighting: true,
  shadowMapSize: 512,
  antialias: true
};

/**
 * Computes heat-conscious WebGL rendering caps tailored to the device's hardware hints.
 * Keeps 1-frame baked procedural environment lighting enabled on ALL tiers (~0ms/frame)
 * so brushed brass, card foil, and character materials stay vibrant even on mobile GPUs.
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
  const isUltraConstrained =
    saveData || cores <= 2 || (memoryGb !== null && memoryGb <= 2);

  // Mobile phones & low-power laptops: crisp DPR + AA + baked IBL, no expensive multi-pass bloom
  if (
    isUltraConstrained ||
    cores <= 4 ||
    (memoryGb !== null && memoryGb <= 4) ||
    isMobileLike
  ) {
    return {
      tier: "LOW",
      powerPreference: isMobileLike ? "default" : "low-power",
      maxDprHigh: isUltraConstrained ? 1.2 : isMobileLike ? 1.45 : 1.35,
      maxDprEco: isUltraConstrained ? 1.0 : 1.15,
      allowSoftShadows: false,
      allowPostProcessing: false,
      allowEnvLighting: true,
      shadowMapSize: 256,
      antialias: !isUltraConstrained
    };
  }

  // High-core desktop / workstation GPUs — still avoids forcing discrete dGPU wake-up
  if (cores >= 8 && (memoryGb === null || memoryGb >= 8) && !isCoarsePointer) {
    return {
      tier: "HIGH",
      powerPreference: "default",
      maxDprHigh: 1.6,
      maxDprEco: 1.2,
      allowSoftShadows: true,
      allowPostProcessing: true,
      allowEnvLighting: true,
      shadowMapSize: 512,
      antialias: true
    };
  }

  return DEFAULT_PROFILE;
}