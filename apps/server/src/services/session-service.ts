import { randomInt, randomUUID } from "node:crypto";
import type { RandomSource } from "@kadi/game-engine";
import {
  INVITE_CODE_ALPHABET,
  INVITE_CODE_LENGTH,
  type RoomMetadata
} from "@kadi/shared";

/**
 * Authoritative Node.js CSPRNG adapter using `crypto.randomInt()` (zero modulo bias).
 */
export function createNodeCryptoRandomSource(): RandomSource {
  return {
    int(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
        throw new RangeError(
          `maxExclusive must be a positive integer, received ${maxExclusive}.`
        );
      }
      if (maxExclusive === 1) {
        return 0;
      }
      return randomInt(0, maxExclusive);
    }
  };
}

export function generatePlayerId(): string {
  return `plr_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

export function generateServerActionId(prefix: string): string {
  return `srv_${prefix}_${randomUUID().replaceAll("-", "").slice(0, 10)}`;
}

export interface RegisteredRoomEntry {
  readonly roomId: string;
  readonly inviteCode: string;
  readonly metadata: RoomMetadata;
}

/**
 * In-memory registry mapping collision-free 6-character invite codes to active Colyseus rooms.
 */
export class InviteRegistry {
  private readonly codeToEntry = new Map<string, RegisteredRoomEntry>();
  private readonly roomIdToCode = new Map<string, string>();

  public allocateCode(): string {
    for (let attempt = 0; attempt < 64; attempt += 1) {
      let code = "";
      for (let i = 0; i < INVITE_CODE_LENGTH; i += 1) {
        code += INVITE_CODE_ALPHABET[randomInt(0, INVITE_CODE_ALPHABET.length)]!;
      }
      if (!this.codeToEntry.has(code)) {
        return code;
      }
    }
    throw new Error("Failed to allocate unique room invite code.");
  }

  public register(roomId: string, inviteCode: string, metadata: RoomMetadata): void {
    const normalized = inviteCode.trim().toUpperCase();
    this.codeToEntry.set(normalized, {
      roomId,
      inviteCode: normalized,
      metadata
    });
    this.roomIdToCode.set(roomId, normalized);
  }

  public updateMetadata(roomId: string, metadata: RoomMetadata): void {
    const code = this.roomIdToCode.get(roomId);
    if (!code) return;
    this.codeToEntry.set(code, {
      roomId,
      inviteCode: code,
      metadata
    });
  }

  public unregister(roomId: string): void {
    const code = this.roomIdToCode.get(roomId);
    if (code) {
      this.codeToEntry.delete(code);
      this.roomIdToCode.delete(roomId);
    }
  }

  public resolve(inviteCode: string): RegisteredRoomEntry | null {
    return this.codeToEntry.get(inviteCode.trim().toUpperCase()) ?? null;
  }

  public listPublicLobbyRooms(): readonly RegisteredRoomEntry[] {
    const results: RegisteredRoomEntry[] = [];
    for (const entry of this.codeToEntry.values()) {
      if (
        entry.metadata.visibility === "PUBLIC" &&
        entry.metadata.lifecycle === "LOBBY" &&
        entry.metadata.playerCount < entry.metadata.maxPlayers
      ) {
        results.push(entry);
      }
    }
    return results;
  }

  public size(): number {
    return this.codeToEntry.size;
  }
}

export const inviteRegistry = new InviteRegistry();