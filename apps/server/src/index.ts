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
import express from "express";
import { KadiRoom } from "./rooms/KadiRoom";
import { inviteRegistry } from "./services/session-service";

const PORT = Number(process.env.PORT ?? 2567);
const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

async function bootstrap(): Promise<void> {
  const app = express();
  app.set("trust proxy", 1);

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalized = requestOrigin.replace(/\/+$/, "");
        if (CORS_ORIGINS.includes("*") || CORS_ORIGINS.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${normalized} not allowed by CORS`));
      },
      credentials: true
    })
  );
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.json({
      ok: true,
      service: "@kadi/server",
      health: "/health"
    });
  });

  app.get("/health", (_req, res) => {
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
    res.json({
      ok: true,
      rooms: inviteRegistry.listPublicLobbyRooms()
    });
  });

  const httpServer = http.createServer(app);
  const gameServer = new Server({
    transport: new WebSocketTransport({
      server: httpServer
    })
  });

  gameServer.define(KADI_ROOM_NAME, KadiRoom);

  await gameServer.listen(PORT);
  console.log(
    `[KADI Server] Listening on port ${PORT} (CORS: ${CORS_ORIGINS.join(", ")})`
  );

  const shutdown = async () => {
    console.log("[KADI Server] Shutting down gracefully...");
    await gameServer.gracefullyShutdown(false);
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void bootstrap();