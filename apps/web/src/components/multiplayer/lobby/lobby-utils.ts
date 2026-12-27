import { type GameModePresetId, GAME_MODE_PRESETS } from "@kadi/game-engine";
import { InviteCodeSchema } from "@kadi/shared";
import { loadStoredNickname, saveStoredNickname } from "@/lib/colyseus-client";
import type { InviteParseResult, LobbyIntentMode } from "./types";

const NICKNAME_UPDATED_EVENT = "kadi:nickname-updated";
const ROOM_URL_CODE_REGEX =
  /(?:https?:\/\/[^\s/]+)?\/room\/([A-Za-z0-9]{6})(?:[/?#\s]|$)/i;

/**
 * Extracts a 6-character code only from a recognized KADI `/room/{code}` URL or path.
 */
export function extractRoomUrlCode(raw: string): string | null {
  const match = raw.match(ROOM_URL_CODE_REGEX);
  return match?.[1] ? match[1].toUpperCase() : null;
}

/**
 * Strict invite parser:
 * 1. Accepts a recognized KADI `/room/{6-char}` URL (including inside a pasted WhatsApp message).
 * 2. Accepts a standalone 6-character code (ignoring spaces/hyphens).
 * Rejects arbitrary text or unrelated URLs instead of silently slicing 6 characters.
 */
export function parseInviteInput(raw: string): InviteParseResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: "Enter a 6-character invite code or paste a KADI room link."
    };
  }

  const fromUrl = extractRoomUrlCode(trimmed);
  if (fromUrl !== null) {
    const validated = InviteCodeSchema.safeParse(fromUrl);
    if (validated.success) {
      return { ok: true, code: validated.data };
    }
    return {
      ok: false,
      error:
        "That room link has an invalid code (uses A–Z without I/O and digits 2–9)."
    };
  }

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("://")) {
    return {
      ok: false,
      error: "Paste a KADI room link (/room/CODE) or a 6-character invite code."
    };
  }

  const compact = trimmed.replace(/[\s-]+/g, "").toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(compact)) {
    const validated = InviteCodeSchema.safeParse(compact);
    if (validated.success) {
      return { ok: true, code: validated.data };
    }
    return {
      ok: false,
      error:
        "Invalid code — codes use letters A–Z (excluding I and O) and digits 2–9."
    };
  }

  return {
    ok: false,
    error: "Enter a valid 6-character code (e.g. KAD7X9) or KADI room link."
  };
}

export function formatPresetName(preset: string): string {
  if (preset in GAME_MODE_PRESETS) {
    return GAME_MODE_PRESETS[preset as GameModePresetId].name;
  }
  return preset === "CUSTOM" ? "Custom Rules" : preset;
}

export function buildServerOfflineMessage(serverUrl: string): string {
  const isLocal =
    serverUrl.includes("localhost") || serverUrl.includes("127.0.0.1");
  return isLocal
    ? `Server offline (${serverUrl}) — start it with \`npm run dev:server\`.`
    : "Multiplayer server is waking up or unreachable — tap Retry shortly.";
}

/** Saves nickname to storage and notifies same-tab listeners immediately. */
export function persistLobbyNickname(nickname: string): void {
  saveStoredNickname(nickname);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NICKNAME_UPDATED_EVENT));
  }
}

export function subscribeStoredNickname(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("storage", listener);
  window.addEventListener(NICKNAME_UPDATED_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(NICKNAME_UPDATED_EVENT, listener);
  };
}

export function readStoredNicknameClient(): string {
  return loadStoredNickname();
}

export function readStoredNicknameServer(): string {
  return "";
}

export function subscribeLocationSearch(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener("popstate", listener);
  };
}

export function readLobbyIntentClient(): LobbyIntentMode {
  if (typeof window === "undefined") return null;
  const mode = new URLSearchParams(window.location.search).get("mode");
  if (mode === "friends" || mode === "public") return mode;
  return null;
}

export function readLobbyIntentServer(): LobbyIntentMode {
  return null;
}