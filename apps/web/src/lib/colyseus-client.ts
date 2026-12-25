import { Client } from "@colyseus/sdk";
import {
  type CreateRoomOptions,
  type ReconnectionTicket,
  ReconnectionTicketSchema,
  type RoomMetadata
} from "@kadi/shared";

const DEFAULT_SERVER_HTTP_URL = "http://localhost:2567";
const TICKET_STORAGE_PREFIX = "kadi.mp.ticket.";
const LATEST_TICKET_KEY = "kadi.mp.latestTicketCode";
const PENDING_CREATE_KEY = "kadi.mp.pendingCreate";
const PROFILE_STORAGE_KEY = "kadi.mp.profile.v1";

export function getKadiServerHttpUrl(): string {
  const configured = process.env.NEXT_PUBLIC_KADI_SERVER_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && window.location.hostname) {
    const protocol = window.location.protocol === "https:" ? "https:" : "http:";
    return `${protocol}//${window.location.hostname}:2567`;
  }
  return DEFAULT_SERVER_HTTP_URL;
}

export function createColyseusClient(): Client {
  return new Client(getKadiServerHttpUrl());
}

export interface ResolvedInviteRoom {
  readonly roomId: string;
  readonly inviteCode: string;
  readonly metadata: RoomMetadata;
}

export async function resolveInviteCode(
  inviteCode: string
): Promise<ResolvedInviteRoom> {
  const clean = inviteCode.trim().toUpperCase();
  const res = await fetch(
    `${getKadiServerHttpUrl()}/api/rooms/resolve/${encodeURIComponent(clean)}`,
    { cache: "no-store" }
  );
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    roomId?: string;
    inviteCode?: string;
    metadata?: RoomMetadata;
    message?: string;
  };

  if (!res.ok || !body.ok || !body.roomId || !body.inviteCode || !body.metadata) {
    throw new Error(body.message ?? `Room "${clean}" was not found.`);
  }

  return {
    roomId: body.roomId,
    inviteCode: body.inviteCode,
    metadata: body.metadata
  };
}

export async function fetchPublicLobbyRooms(): Promise<
  readonly ResolvedInviteRoom[]
> {
  const res = await fetch(`${getKadiServerHttpUrl()}/api/rooms`, {
    cache: "no-store"
  });
  if (!res.ok) {
    throw new Error("Unable to reach Kadi multiplayer server.");
  }
  const body = (await res.json()) as {
    ok?: boolean;
    rooms?: ResolvedInviteRoom[];
  };
  return Array.isArray(body.rooms) ? body.rooms : [];
}

export function saveReconnectionTicket(ticket: ReconnectionTicket): void {
  if (typeof window === "undefined") return;
  const code = ticket.inviteCode.trim().toUpperCase();
  const payload = JSON.stringify(ticket);
  try {
    window.localStorage.setItem(`${TICKET_STORAGE_PREFIX}${code}`, payload);
    window.localStorage.setItem(LATEST_TICKET_KEY, code);
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

export function loadReconnectionTicket(
  inviteCode: string
): ReconnectionTicket | null {
  if (typeof window === "undefined") return null;
  const code = inviteCode.trim().toUpperCase();
  try {
    const raw =
      window.localStorage.getItem(`${TICKET_STORAGE_PREFIX}${code}`) ??
      window.sessionStorage.getItem(`${TICKET_STORAGE_PREFIX}${code}`);
    if (!raw) return null;

    const parsed = ReconnectionTicketSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      clearReconnectionTicket(code);
      return null;
    }
    if (Date.now() > parsed.data.expiresAtMs) {
      clearReconnectionTicket(code);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function loadLatestReconnectionTicket(): ReconnectionTicket | null {
  if (typeof window === "undefined") return null;
  try {
    const latestCode = window.localStorage.getItem(LATEST_TICKET_KEY);
    if (!latestCode) return null;
    return loadReconnectionTicket(latestCode);
  } catch {
    return null;
  }
}

export function clearReconnectionTicket(inviteCode: string): void {
  if (typeof window === "undefined") return;
  const code = inviteCode.trim().toUpperCase();
  try {
    window.localStorage.removeItem(`${TICKET_STORAGE_PREFIX}${code}`);
    window.sessionStorage.removeItem(`${TICKET_STORAGE_PREFIX}${code}`);
    if (window.localStorage.getItem(LATEST_TICKET_KEY) === code) {
      window.localStorage.removeItem(LATEST_TICKET_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function storePendingRoomCreate(options: CreateRoomOptions): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PENDING_CREATE_KEY, JSON.stringify(options));
  } catch {
    // Ignore storage restrictions
  }
}

export function consumePendingRoomCreate(): CreateRoomOptions | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_CREATE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_CREATE_KEY);
    return JSON.parse(raw) as CreateRoomOptions;
  } catch {
    return null;
  }
}

export function saveStoredNickname(nickname: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, nickname.trim());
  } catch {
    // Ignore storage restrictions
  }
}

export function loadStoredNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(PROFILE_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}