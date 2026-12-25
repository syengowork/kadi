import {
  type ClientMessageKey,
  type ClientPayloadMap,
  type CreateRoomOptions,
  CreateRoomOptionsSchema,
  type JoinRoomOptions,
  JoinRoomOptionsSchema,
  type RoomErrorMessage,
  parseClientPayload
} from "@kadi/shared";

/**
 * Sliding-window per-socket rate limiter protecting gameplay and social reaction channels.
 */
export class SocketRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  public allow(
    key: string,
    maxEvents: number,
    windowMs: number,
    nowMs: number = Date.now()
  ): boolean {
    const cutoff = nowMs - windowMs;
    const timestamps = this.buckets.get(key) ?? [];
    const recent = timestamps.filter((ts) => ts > cutoff);

    if (recent.length >= maxEvents) {
      this.buckets.set(key, recent);
      return false;
    }

    recent.push(nowMs);
    this.buckets.set(key, recent);
    return true;
  }

  public clearPrefix(prefix: string): void {
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}

export function parseCreateRoomOptions(raw: unknown): CreateRoomOptions {
  const parsed = CreateRoomOptionsSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(
      `Invalid room creation options: ${issue?.path.join(".") ?? "options"} ${issue?.message ?? "invalid"}`
    );
  }
  return parsed.data;
}

export function parseJoinRoomOptions(raw: unknown): JoinRoomOptions {
  const parsed = JoinRoomOptionsSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(
      `Invalid join options: ${issue?.path.join(".") ?? "options"} ${issue?.message ?? "invalid"}`
    );
  }
  return parsed.data;
}

export type PayloadGuardResult<K extends ClientMessageKey> =
  | { readonly ok: true; readonly data: ClientPayloadMap[K] }
  | { readonly ok: false; readonly error: RoomErrorMessage };

export function guardClientMessage<K extends ClientMessageKey>(
  type: K,
  raw: unknown
): PayloadGuardResult<K> {
  const result = parseClientPayload(type, raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    return {
      ok: false,
      error: {
        code: "INVALID_PAYLOAD",
        message: issue
          ? `${issue.path.join(".") || "payload"}: ${issue.message}`
          : "Malformed message payload."
      }
    };
  }
  return { ok: true, data: result.data };
}