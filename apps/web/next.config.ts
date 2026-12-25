import type { NextConfig } from "next";

const extraDevOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  transpilePackages: ["@kadi/game-engine", "@kadi/shared"],
  allowedDevOrigins: ["192.168.100.5", ...extraDevOrigins]
};

export default nextConfig;