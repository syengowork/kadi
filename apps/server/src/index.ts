import "dotenv/config";
import http from "node:http";
import {
  InviteCodeSchema,
  KADI_ROOM_NAME,
  PROTOCOL_VERSION,
  SHARED_ENGINE_VERSION,
  SHARED_RULESET_VERSION
} from "@kadi/shared";
import { Server, WebSocketTransport } from "colyseus";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { KadiRoom } from "./rooms/KadiRoom";
import { inviteRegistry } from "./services/session-service";

const rawPort = Number(process.env.PORT);
const PORT = Number.isInteger(rawPort) && rawPort > 0 ? rawPort : 2567;

const RAW_CORS_CONFIG =
  process.env.CORS_ORIGIN ??
  process.env.CORS_ORIGINS ??
  "http://localhost:3000";

const CORS_ORIGIN_PATTERNS = RAW_CORS_CONFIG.split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const EXACT_ORIGINS = new Set<string>(
  CORS_ORIGIN_PATTERNS.filter((pattern) => !pattern.includes("*"))
);
const ALLOW_ANY_ORIGIN = CORS_ORIGIN_PATTERNS.includes("*");
const WILDCARD_ORIGIN_REGEXES = CORS_ORIGIN_PATTERNS.filter(
  (pattern) => pattern !== "*" && pattern.includes("*")
).map((pattern) => {
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\\\*/g, "[a-zA-Z0-9-]+");
  return new RegExp(`^${escaped}$`, "i");
});

const loggedBlockedOrigins = new Set<string>();

function isOriginAllowed(normalizedOrigin: string): boolean {
  if (ALLOW_ANY_ORIGIN || EXACT_ORIGINS.has(normalizedOrigin)) {
    return true;
  }
  return WILDCARD_ORIGIN_REGEXES.some((re) => re.test(normalizedOrigin));
}

async function bootstrap(): Promise<void> {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalized = requestOrigin.trim().replace(/\/+$/, "");
        if (isOriginAllowed(normalized)) {
          callback(null, true);
          return;
        }

        if (loggedBlockedOrigins.size < 64 && !loggedBlockedOrigins.has(normalized)) {
          loggedBlockedOrigins.add(normalized);
          console.warn(
            `[KADI Server] Rejected CORS origin "${normalized}". Add it to CORS_ORIGIN to allow.`
          );
        }

        // Return false instead of throwing an Error so Express never replies with HTTP 500
        callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"]
    })
  );

  app.use(express.json({ limit: "64kb" }));

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });

  app.get("/", (_req, res) => {
    res.json({
      ok: true,
      service: "@kadi/server",
      health: "/health"
    });
  });

  app.get("/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      service: "@kadi/server",
      protocolVersion: PROTOCOL_VERSION,
      engineVersion: SHARED_ENGINE_VERSION,
      rulesetVersion: SHARED_RULESET_VERSION,
      activeRooms: inviteRegistry.size(),
      serverNowMs: Date.now()
    });
  });

  /** Resolves a shareable 6-char invite code (e.g. from `/room/KAD7X9`) to its Colyseus `roomId`. */
  app.get("/api/rooms/resolve/:inviteCode", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const parsed = InviteCodeSchema.safeParse(req.params.inviteCode);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        code: "INVALID_INVITE_CODE",
        message: "Invite code must be 6 valid characters."
      });
      return;
    }

    const entry = inviteRegistry.resolve(parsed.data);
    if (!entry) {
      res.status(404).json({
        ok: false,
        code: "INVALID_INVITE_CODE",
        message: `No active Kadi table found for code "${parsed.data}".`
      });
      return;
    }

    res.json({
      ok: true,
      roomId: entry.roomId,
      inviteCode: entry.inviteCode,
      metadata: entry.metadata
    });
  });

  /** Lists open PUBLIC lobby rooms for quick join. */
  app.get("/api/rooms", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ok: true,
      rooms: inviteRegistry.listPublicLobbyRooms()
    });
  });

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      console.error("[KADI Server] Unhandled HTTP error:", err);
      if (res.headersSent) return;
      res.status(500).json({
        ok: false,
        code: "INTERNAL_ERROR",
        message: "Internal server error."
      });
    }
  );

  const httpServer = http.createServer(app);
  const gameServer = new Server({
    transport: new WebSocketTransport({
      server: httpServer
    })
  });

  gameServer.define(KADI_ROOM_NAME, KadiRoom);

  await gameServer.listen(PORT);
  console.log(
    `[KADI Server] Listening on port ${PORT} (CORS: ${CORS_ORIGIN_PATTERNS.join(", ")})`
  );

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[KADI Server] Received ${signal}, shutting down gracefully...`);
    try {
      await gameServer.gracefullyShutdown(false);
      process.exit(0);
    } catch (error) {
      console.error("[KADI Server] Error during shutdown:", error);
      process.exit(1);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  console.error("[KADI Server] Failed to start:", error);
  process.exit(1);
});