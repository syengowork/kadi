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
  const subscribersRef = useRef<Set<(event: MultiplayerLiveEvent) => void>>(
    new Set()
  );

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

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

  const attachRoomListeners = useCallback(
    (room: Room) => {
      roomRef.current = room;

      room.onMessage(SERVER_MESSAGE.SESSION_WELCOME, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.SESSION_WELCOME, raw);
        if (!parsed.success) return;
        const data = parsed.data;
        setWelcome(data);
        syncClockOffset(data.serverNowMs);

        saveReconnectionTicket({
          roomId: data.roomId,
          inviteCode: data.inviteCode,
          playerId: data.playerId,
          reconnectionToken: room.reconnectionToken || data.reconnectionToken,
          expiresAtMs: Date.now() + (RECONNECT_GRACE_SECONDS + 30) * 1000
        });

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
        if (parsed.data.status === "REJECTED") {
          callbacksRef.current.onRoomError?.(parsed.data.errorMessage);
          emitLiveEvent({
            type: "ROOM_ERROR",
            message: parsed.data.errorMessage
          });
        } else {
          setTurnDeadline(parsed.data.turnDeadline);
          syncClockOffset(parsed.data.serverNowMs);
        }
      });

      room.onMessage(SERVER_MESSAGE.GAME_EVENTS, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.GAME_EVENTS, raw);
        if (!parsed.success) return;
        setTurnDeadline(parsed.data.turnDeadline);
        syncClockOffset(parsed.data.serverNowMs);
        emitLiveEvent({ type: "GAME_EVENTS", payload: parsed.data });
      });

      room.onMessage(SERVER_MESSAGE.TURN_TIMEOUT, (raw: unknown) => {
        const parsed = parseServerPayload(SERVER_MESSAGE.TURN_TIMEOUT, raw);
        if (!parsed.success) return;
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
        callbacksRef.current.onRoomError?.(parsed.data.message);
        emitLiveEvent({ type: "ROOM_ERROR", message: parsed.data.message });
      });

      room.onDrop(() => {
        setStatus("RECONNECTING");
      });

      room.onReconnect(() => {
        setStatus("CONNECTED");
        setConnectionError(null);
        room.send(CLIENT_MESSAGE.SYNC_REQUEST, {});
      });

      room.onLeave(() => {
        if (roomRef.current === room) {
          roomRef.current = null;
          setStatus("DISCONNECTED");
        }
      });

      room.onError((_code: number, message?: string) => {
        const msg = message ?? "Connection error.";
        callbacksRef.current.onRoomError?.(msg);
        emitLiveEvent({ type: "ROOM_ERROR", message: msg });
      });

      setStatus("CONNECTED");
      setConnectionError(null);
    },
    [emitLiveEvent, syncClockOffset]
  );

  const disconnectCurrent = useCallback(async (consented: boolean) => {
    const existing = roomRef.current;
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
      await disconnectCurrent(true);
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
      await disconnectCurrent(true);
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
      await disconnectCurrent(true);
      setStatus("RECONNECTING");
      setConnectionError(null);
      try {
        const client = createColyseusClient();
        const room = await client.reconnect(ticket.reconnectionToken);
        attachRoomListeners(room);
        room.send(CLIENT_MESSAGE.SYNC_REQUEST, {});
        return true;
      } catch {
        clearReconnectionTicket(ticket.inviteCode);
        setStatus("IDLE");
        return false;
      }
    },
    [attachRoomListeners, disconnectCurrent]
  );

  const leaveRoom = useCallback(async () => {
    const code = welcome?.inviteCode ?? lobbyState?.inviteCode;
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

  useEffect(() => {
    return () => {
      const room = roomRef.current;
      roomRef.current = null;
      if (room) {
        void room.leave(false).catch(() => {});
      }
    };
  }, []);

  const nextActionId = (prefix: string) => {
    actionSeqRef.current += 1;
    return `mp_${prefix}_${Date.now().toString(36)}_${actionSeqRef.current}`;
  };

  const playCards = useCallback(
    (cardIds: readonly string[], declareKadi?: boolean) => {
      const room = roomRef.current;
      const rev = publicSync?.publicView.revision;
      if (!room || rev === undefined) return;
      room.send(CLIENT_MESSAGE.PLAY_CARDS, {
        actionId: nextActionId("play"),
        expectedRevision: rev,
        cardIds: [...cardIds],
        declareKadi
      });
    },
    [publicSync?.publicView.revision]
  );

  const drawCard = useCallback(() => {
    const room = roomRef.current;
    const rev = publicSync?.publicView.revision;
    if (!room || rev === undefined) return;
    room.send(CLIENT_MESSAGE.DRAW_CARD, {
      actionId: nextActionId("draw"),
      expectedRevision: rev
    });
  }, [publicSync?.publicView.revision]);

  const chooseSuit = useCallback(
    (suit: Suit, rank: RequestableRank | null = null) => {
      const room = roomRef.current;
      const rev = publicSync?.publicView.revision;
      if (!room || rev === undefined) return;
      room.send(CLIENT_MESSAGE.CHOOSE_SUIT, {
        actionId: nextActionId("suit"),
        expectedRevision: rev,
        suit,
        rank
      });
    },
    [publicSync?.publicView.revision]
  );

  const declareKadi = useCallback(() => {
    const room = roomRef.current;
    const rev = publicSync?.publicView.revision;
    if (!room || rev === undefined) return;
    room.send(CLIENT_MESSAGE.DECLARE_KADI, {
      actionId: nextActionId("kadi"),
      expectedRevision: rev
    });
  }, [publicSync?.publicView.revision]);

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
      lastKnownRevision: publicSync?.publicView.revision
    });
  }, [publicSync?.publicView.revision]);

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