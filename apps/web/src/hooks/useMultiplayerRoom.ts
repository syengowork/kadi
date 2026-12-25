"use client";

import type { Room } from "@colyseus/sdk";
import type { Card, RequestableRank, Suit } from "@kadi/game-engine";
import {
  CLIENT_MESSAGE,
  type CreateRoomOptions,
  type GameEventsMessage,
  type JoinRoomOptions,
  KADI_ROOM_NAME,
  type LobbyStateMessage,
  type PlayerReactionMessage,
  type PrivateHandSyncMessage,
  type PublicStateSyncMessage,
  RECONNECT_GRACE_SECONDS,
  type ReactionEmoji,
  type ReconnectionTicket,
  SERVER_MESSAGE,
  type SessionWelcomeMessage,
  type SharedCharacterSkinId,
  type TurnDeadline,
  type TurnTimeoutMessage,
  type UpdateRoomConfigPayload,
  parseServerPayload
} from "@kadi/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearReconnectionTicket,
  createColyseusClient,
  resolveInviteCode,
  saveReconnectionTicket
} from "@/lib/colyseus-client";

const ACTIVE_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const DISCONNECT_GRACE_TTL_MS = RECONNECT_GRACE_SECONDS * 1000;
const CONSENTED_CLOSE_CODE = 4000;
const IN_FLIGHT_ACTION_TTL_MS = 2_500;

export type MultiplayerConnectionStatus =
  | "IDLE"
  | "CONNECTING"
  | "CONNECTED"
  | "RECONNECTING"
  | "DISCONNECTED"
  | "ERROR";

export type MultiplayerLiveEvent =
  | { readonly type: "GAME_EVENTS"; readonly payload: GameEventsMessage }
  | { readonly type: "PLAYER_REACTION"; readonly payload: PlayerReactionMessage }
  | { readonly type: "TURN_TIMEOUT"; readonly payload: TurnTimeoutMessage }
  | { readonly type: "ROOM_ERROR"; readonly message: string }
  | { readonly type: "ROUND_RESET"; readonly topDiscard: Card };

export interface UseMultiplayerRoomCallbacks {
  readonly onRoomError?: (message: string) => void;
  readonly onSessionWelcome?: (msg: SessionWelcomeMessage) => void;
}

type TicketBase = Omit<ReconnectionTicket, "expiresAtMs">;

export function useMultiplayerRoom(callbacks: UseMultiplayerRoomCallbacks = {}) {
  const [status, setStatus] = useState<MultiplayerConnectionStatus>("IDLE");
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [welcome, setWelcome] = useState<SessionWelcomeMessage | null>(null);
  const [lobbyState, setLobbyState] = useState<LobbyStateMessage | null>(null);
  const [publicSync, setPublicSync] = useState<PublicStateSyncMessage | null>(null);
  const [privateSync, setPrivateSync] = useState<PrivateHandSyncMessage | null>(null);
  const [turnDeadline, setTurnDeadline] = useState<TurnDeadline | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);

  const roomRef = useRef<Room | null>(null);
  const actionSeqRef = useRef<number>(1);
  const callbacksRef = useRef(callbacks);
  const ticketBaseRef = useRef<TicketBase | null>(null);
  const isPermanentLeaveRef = useRef<boolean>(false);
  const publicRevisionRef = useRef<number | undefined>(undefined);
  const inFlightActionRef = useRef<{
    readonly revision: number;
    readonly sentAtMs: number;
  } | null>(null);
  const subscribersRef = useRef<Set<(event: MultiplayerLiveEvent) => void>>(
    new Set()
  );

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  const persistTicketWithTtl = useCallback((ttlMs: number, tokenOverride?: string) => {
    const base = ticketBaseRef.current;
    if (!base || isPermanentLeaveRef.current) return;
    const nextBase: TicketBase = tokenOverride
      ? { ...base, reconnectionToken: tokenOverride }
      : base;
    ticketBaseRef.current = nextBase;
    saveReconnectionTicket({
      ...nextBase,
      expiresAtMs: Date.now() + ttlMs
    });
  }, []);

  const emitLiveEvent = useCallback((event: MultiplayerLiveEvent) => {
    for (const listener of subscribersRef.current) {
      listener(event);
    }
  }, []);

  const subscribeLiveEvents = useCallback(
    (listener: (event: MultiplayerLiveEvent) => void) => {
      subscribersRef.current.add(listener);
      return () => {
        subscribersRef.current.delete(listener);
      };
    },
    []
  );

  const syncClockOffset = useCallback((serverNowMs: number) => {
    setServerClockOffsetMs(serverNowMs - Date.now());
  }, []);

  const advanceRevision = useCallback((nextRevision: number) => {
    if (
      nextRevision === 0 ||
      publicRevisionRef.current === undefined ||
      nextRevision > publicRevisionRef.current
    ) {
      publicRevisionRef.current = nextRevision;
    }
    inFlightActionRef.current = null;
  }, []);

  const claimGameplaySubmission = (rev: number): boolean => {
    const now = Date.now();
    const existing = inFlightActionRef.current;
    if (
      existing !== null &&
      existing.revision === rev &&
      now - existing.sentAtMs < IN_FLIGHT_ACTION_TTL_MS
    ) {
      return false;
    }
    inFlightActionRef.current = { revision: rev, sentAtMs: now };
    return true;
  };

  const attachRoomListeners = useCallback(
    (room: Room) => {
      roomRef.current = room;
      isPermanentLeaveRef.current = false;
      inFlightActionRef.current = null;

      room.onMessage(SERVER_MESSAGE.SESSION_WELCOME, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.SESSION_WELCOME, raw);
        if (!parsed.success) return;
        const data = parsed.data;
        setWelcome(data);
        syncClockOffset(data.serverNowMs);

        ticketBaseRef.current = {
          roomId: data.roomId,
          inviteCode: data.inviteCode,
          playerId: data.playerId,
          reconnectionToken: room.reconnectionToken || data.reconnectionToken
        };
        persistTicketWithTtl(ACTIVE_SESSION_TTL_MS);

        callbacksRef.current.onSessionWelcome?.(data);
      });

      room.onMessage(SERVER_MESSAGE.LOBBY_STATE, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.LOBBY_STATE, raw);
        if (!parsed.success) return;
        setLobbyState(parsed.data);
        syncClockOffset(parsed.data.serverNowMs);
      });

      room.onMessage(SERVER_MESSAGE.PUBLIC_STATE_SYNC, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.PUBLIC_STATE_SYNC, raw);
        if (!parsed.success) return;
        advanceRevision(parsed.data.publicView.revision);
        setPublicSync(parsed.data);
        setTurnDeadline(parsed.data.turnDeadline);
        syncClockOffset(parsed.data.serverNowMs);

        if (parsed.data.publicView.revision === 0) {
          emitLiveEvent({
            type: "ROUND_RESET",
            topDiscard: parsed.data.publicView.topDiscard as unknown as Card
          });
        }
      });

      room.onMessage(SERVER_MESSAGE.PRIVATE_HAND_SYNC, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.PRIVATE_HAND_SYNC, raw);
        if (!parsed.success) return;
        setPrivateSync(parsed.data);
        syncClockOffset(parsed.data.serverNowMs);
      });

      room.onMessage(SERVER_MESSAGE.ACTION_ACK, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.ACTION_ACK, raw);
        if (!parsed.success) return;
        inFlightActionRef.current = null;

        if (parsed.data.status === "REJECTED") {
          if (parsed.data.errorCode === "STALE_REVISION") {
            if (
              publicRevisionRef.current === undefined ||
              parsed.data.currentRevision > publicRevisionRef.current
            ) {
              publicRevisionRef.current = parsed.data.currentRevision;
            }
            room.send(CLIENT_MESSAGE.SYNC_REQUEST, {
              lastKnownRevision: publicRevisionRef.current
            });
            emitLiveEvent({
              type: "ROOM_ERROR",
              message: "Table just updated — synced to latest turn."
            });
            return;
          }

          callbacksRef.current.onRoomError?.(parsed.data.errorMessage);
          emitLiveEvent({
            type: "ROOM_ERROR",
            message: parsed.data.errorMessage
          });
        } else {
          advanceRevision(parsed.data.committedRevision);
          setTurnDeadline(parsed.data.turnDeadline);
          syncClockOffset(parsed.data.serverNowMs);
        }
      });

      room.onMessage(SERVER_MESSAGE.GAME_EVENTS, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.GAME_EVENTS, raw);
        if (!parsed.success) return;
        advanceRevision(parsed.data.committedRevision);
        setTurnDeadline(parsed.data.turnDeadline);
        syncClockOffset(parsed.data.serverNowMs);
        emitLiveEvent({ type: "GAME_EVENTS", payload: parsed.data });
      });

      room.onMessage(SERVER_MESSAGE.TURN_TIMEOUT, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.TURN_TIMEOUT, raw);
        if (!parsed.success) return;
        advanceRevision(parsed.data.committedRevision);
        emitLiveEvent({ type: "TURN_TIMEOUT", payload: parsed.data });
      });

      room.onMessage(SERVER_MESSAGE.PLAYER_REACTION, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.PLAYER_REACTION, raw);
        if (!parsed.success) return;
        emitLiveEvent({ type: "PLAYER_REACTION", payload: parsed.data });
      });

      room.onMessage(SERVER_MESSAGE.ROOM_ERROR, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.ROOM_ERROR, raw);
        if (!parsed.success) return;
        inFlightActionRef.current = null;
        callbacksRef.current.onRoomError?.(parsed.data.message);
        emitLiveEvent({ type: "ROOM_ERROR", message: parsed.data.message });
      });

      room.onDrop(() => {
        inFlightActionRef.current = null;
        persistTicketWithTtl(DISCONNECT_GRACE_TTL_MS, room.reconnectionToken || undefined);
        setStatus("RECONNECTING");
      });

      room.onReconnect(() => {
        inFlightActionRef.current = null;
        persistTicketWithTtl(ACTIVE_SESSION_TTL_MS, room.reconnectionToken || undefined);
        setStatus("CONNECTED");
        setConnectionError(null);
        room.send(CLIENT_MESSAGE.SYNC_REQUEST, {
          lastKnownRevision: publicRevisionRef.current
        });
      });

      room.onLeave((code?: number) => {
        if (roomRef.current === room) {
          roomRef.current = null;
          inFlightActionRef.current = null;
          if (code === CONSENTED_CLOSE_CODE || isPermanentLeaveRef.current) {
            const base = ticketBaseRef.current;
            if (base) {
              clearReconnectionTicket(base.inviteCode);
              ticketBaseRef.current = null;
            }
          } else {
            persistTicketWithTtl(
              DISCONNECT_GRACE_TTL_MS,
              room.reconnectionToken || undefined
            );
          }
          setStatus("DISCONNECTED");
        }
      });

      room.onError((_code: number, message?: string) => {
        inFlightActionRef.current = null;
        const msg = message ?? "Connection error.";
        callbacksRef.current.onRoomError?.(msg);
        emitLiveEvent({ type: "ROOM_ERROR", message: msg });
      });

      setStatus("CONNECTED");
      setConnectionError(null);
    },
    [advanceRevision, emitLiveEvent, persistTicketWithTtl, syncClockOffset]
  );

  const disconnectCurrent = useCallback(async (consented: boolean) => {
    const existing = roomRef.current;
    inFlightActionRef.current = null;
    if (!existing) return;
    roomRef.current = null;
    try {
      await existing.leave(consented);
    } catch {
      // Ignore already-closed sockets
    }
  }, []);

  const createRoom = useCallback(
    async (options: CreateRoomOptions): Promise<boolean> => {
      isPermanentLeaveRef.current = true;
      await disconnectCurrent(true);
      isPermanentLeaveRef.current = false;
      publicRevisionRef.current = undefined;
      setStatus("CONNECTING");
      setConnectionError(null);
      try {
        const client = createColyseusClient();
        const room = await client.create(KADI_ROOM_NAME, options);
        attachRoomListeners(room);
        return true;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not create room. Is the Kadi server running?";
        setConnectionError(msg);
        setStatus("ERROR");
        return false;
      }
    },
    [attachRoomListeners, disconnectCurrent]
  );

  const joinByInviteCode = useCallback(
    async (inviteCode: string, options: JoinRoomOptions): Promise<boolean> => {
      isPermanentLeaveRef.current = true;
      await disconnectCurrent(true);
      isPermanentLeaveRef.current = false;
      publicRevisionRef.current = undefined;
      setStatus("CONNECTING");
      setConnectionError(null);
      try {
        const resolved = await resolveInviteCode(inviteCode);
        const client = createColyseusClient();
        const room = await client.joinById(resolved.roomId, {
          ...options,
          inviteCode: resolved.inviteCode
        });
        attachRoomListeners(room);
        return true;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to join room.";
        setConnectionError(msg);
        setStatus("ERROR");
        return false;
      }
    },
    [attachRoomListeners, disconnectCurrent]
  );

  const reconnectWithTicket = useCallback(
    async (ticket: ReconnectionTicket): Promise<boolean> => {
      isPermanentLeaveRef.current = true;
      await disconnectCurrent(true);
      isPermanentLeaveRef.current = false;
      setStatus("RECONNECTING");
      setConnectionError(null);
      try {
        const client = createColyseusClient();
        const room = await client.reconnect(ticket.reconnectionToken);
        ticketBaseRef.current = {
          roomId: ticket.roomId,
          inviteCode: ticket.inviteCode,
          playerId: ticket.playerId,
          reconnectionToken: room.reconnectionToken || ticket.reconnectionToken
        };
        persistTicketWithTtl(ACTIVE_SESSION_TTL_MS);
        attachRoomListeners(room);
        room.send(CLIENT_MESSAGE.SYNC_REQUEST, {
          lastKnownRevision: publicRevisionRef.current
        });
        return true;
      } catch {
        clearReconnectionTicket(ticket.inviteCode);
        ticketBaseRef.current = null;
        setStatus("IDLE");
        return false;
      }
    },
    [attachRoomListeners, disconnectCurrent, persistTicketWithTtl]
  );

  /**
   * Permanently leaves the room, forfeits the seat, and clears saved reconnection tickets.
   */
  const leaveRoom = useCallback(async () => {
    isPermanentLeaveRef.current = true;
    const code =
      ticketBaseRef.current?.inviteCode ??
      welcome?.inviteCode ??
      lobbyState?.inviteCode;
    ticketBaseRef.current = null;
    if (code) {
      clearReconnectionTicket(code);
    }
    const room = roomRef.current;
    if (room) {
      try {
        room.send(CLIENT_MESSAGE.LEAVE_SEAT, {});
      } catch {
        // Ignore send errors on closing socket
      }
    }
    await disconnectCurrent(true);
    setStatus("DISCONNECTED");
  }, [disconnectCurrent, lobbyState?.inviteCode, welcome?.inviteCode]);

  /**
   * Temporarily steps away without forfeiting the seat.
   * Starts the server's 60-second reconnection grace window so ResumeRoomBanner can restore it.
   */
  const stepAway = useCallback(async () => {
    isPermanentLeaveRef.current = false;
    persistTicketWithTtl(
      DISCONNECT_GRACE_TTL_MS,
      roomRef.current?.reconnectionToken || undefined
    );
    await disconnectCurrent(false);
    setStatus("DISCONNECTED");
  }, [disconnectCurrent, persistTicketWithTtl]);

  // Stamp the 60s grace window if the browser tab refreshes, closes, or navigates away
  useEffect(() => {
    const handlePageHide = () => {
      if (roomRef.current && !isPermanentLeaveRef.current) {
        persistTicketWithTtl(
          DISCONNECT_GRACE_TTL_MS,
          roomRef.current.reconnectionToken || undefined
        );
      }
    };

    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [persistTicketWithTtl]);

  useEffect(() => {
    return () => {
      const room = roomRef.current;
      roomRef.current = null;
      inFlightActionRef.current = null;
      if (room) {
        if (!isPermanentLeaveRef.current) {
          persistTicketWithTtl(
            DISCONNECT_GRACE_TTL_MS,
            room.reconnectionToken || undefined
          );
        }
        void room.leave(false).catch(() => {});
      }
    };
  }, [persistTicketWithTtl]);

  const nextActionId = (prefix: string) => {
    actionSeqRef.current += 1;
    return `mp_${prefix}_${Date.now().toString(36)}_${actionSeqRef.current}`;
  };

  const playCards = useCallback(
    (cardIds: readonly string[], declareKadi?: boolean) => {
      const room = roomRef.current;
      const rev = publicRevisionRef.current;
      if (!room || rev === undefined || !claimGameplaySubmission(rev)) return;
      room.send(CLIENT_MESSAGE.PLAY_CARDS, {
        actionId: nextActionId("play"),
        expectedRevision: rev,
        cardIds: [...cardIds],
        declareKadi
      });
    },
    []
  );

  const drawCard = useCallback(() => {
    const room = roomRef.current;
    const rev = publicRevisionRef.current;
    if (!room || rev === undefined || !claimGameplaySubmission(rev)) return;
    room.send(CLIENT_MESSAGE.DRAW_CARD, {
      actionId: nextActionId("draw"),
      expectedRevision: rev
    });
  }, []);

  const chooseSuit = useCallback(
    (suit: Suit, rank: RequestableRank | null = null) => {
      const room = roomRef.current;
      const rev = publicRevisionRef.current;
      if (!room || rev === undefined || !claimGameplaySubmission(rev)) return;
      room.send(CLIENT_MESSAGE.CHOOSE_SUIT, {
        actionId: nextActionId("suit"),
        expectedRevision: rev,
        suit,
        rank
      });
    },
    []
  );

  const declareKadi = useCallback(() => {
    const room = roomRef.current;
    const rev = publicRevisionRef.current;
    if (!room || rev === undefined || !claimGameplaySubmission(rev)) return;
    room.send(CLIENT_MESSAGE.DECLARE_KADI, {
      actionId: nextActionId("kadi"),
      expectedRevision: rev
    });
  }, []);

  const updateProfile = useCallback(
    (patch: { nickname?: string; skinId?: SharedCharacterSkinId }) => {
      roomRef.current?.send(CLIENT_MESSAGE.UPDATE_PROFILE, patch);
    },
    []
  );

  const setReady = useCallback((ready: boolean) => {
    roomRef.current?.send(CLIENT_MESSAGE.SET_READY, { ready });
  }, []);

  const updateRoomConfig = useCallback((patch: UpdateRoomConfigPayload) => {
    roomRef.current?.send(CLIENT_MESSAGE.UPDATE_ROOM_CONFIG, patch);
  }, []);

  const startMatch = useCallback(() => {
    roomRef.current?.send(CLIENT_MESSAGE.START_MATCH, {});
  }, []);

  const requestRematch = useCallback(() => {
    roomRef.current?.send(CLIENT_MESSAGE.REQUEST_REMATCH, {});
  }, []);

  const sendReaction = useCallback((emoji: ReactionEmoji) => {
    roomRef.current?.send(CLIENT_MESSAGE.SEND_REACTION, { emoji });
  }, []);

  const requestSync = useCallback(() => {
    roomRef.current?.send(CLIENT_MESSAGE.SYNC_REQUEST, {
      lastKnownRevision: publicRevisionRef.current
    });
  }, []);

  return {
    status,
    connectionError,
    welcome,
    lobbyState,
    publicSync,
    privateSync,
    turnDeadline,
    serverClockOffsetMs,
    subscribeLiveEvents,
    createRoom,
    joinByInviteCode,
    reconnectWithTicket,
    leaveRoom,
    stepAway,
    playCards,
    drawCard,
    chooseSuit,
    declareKadi,
    updateProfile,
    setReady,
    updateRoomConfig,
    startMatch,
    requestRematch,
    sendReaction,
    requestSync
  };
}