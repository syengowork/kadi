"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PUBLIC_ROOMS_POLL_MS } from "@/components/multiplayer/lobby/constants";
import { buildServerOfflineMessage } from "@/components/multiplayer/lobby/lobby-utils";
import type { ServerHealthState } from "@/components/multiplayer/lobby/types";
import {
  type ResolvedInviteRoom,
  fetchPublicLobbyRooms,
  getKadiServerHttpUrl
} from "@/lib/colyseus-client";

export interface UsePublicLobbyRoomsOptions {
  /** Enables periodic background polling while the SERVERS tab & page are visible. */
  readonly pollEnabled?: boolean;
  readonly pollIntervalMs?: number;
  /** Fired on browser bfcache `pageshow` restoration so navigation locks reset cleanly. */
  readonly onPageShow?: () => void;
}

export interface UsePublicLobbyRoomsResult {
  readonly rooms: readonly ResolvedInviteRoom[];
  readonly loading: boolean;
  readonly serverStatus: ServerHealthState;
  readonly networkError: string | null;
  readonly serverUrl: string;
  readonly refresh: () => Promise<void>;
  readonly clearNetworkError: () => void;
}

/**
 * Single source of truth for multiplayer directory health and public table polling:
 * - Initial availability check on mount
 * - Manual refresh
 * - Periodic 10s polling only while `pollEnabled` is true & document is visible
 * - Stale-request sequence guard & bfcache `pageshow` recovery
 */
export function usePublicLobbyRooms({
  pollEnabled = false,
  pollIntervalMs = PUBLIC_ROOMS_POLL_MS,
  onPageShow
}: UsePublicLobbyRoomsOptions = {}): UsePublicLobbyRoomsResult {
  const [rooms, setRooms] = useState<readonly ResolvedInviteRoom[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [serverStatus, setServerStatus] =
    useState<ServerHealthState>("CHECKING");
  const [networkError, setNetworkError] = useState<string | null>(null);

  const mountedRef = useRef<boolean>(true);
  const requestSeqRef = useRef<number>(0);
  const onPageShowRef = useRef(onPageShow);
  const serverUrl = getKadiServerHttpUrl();

  useEffect(() => {
    onPageShowRef.current = onPageShow;
  }, [onPageShow]);

  const executeFetch = useCallback((): Promise<void> => {
    requestSeqRef.current += 1;
    const reqId = requestSeqRef.current;

    return fetchPublicLobbyRooms()
      .then((list) => {
        if (!mountedRef.current || requestSeqRef.current !== reqId) return;
        setRooms(list);
        setServerStatus("ONLINE");
        setNetworkError(null);
      })
      .catch(() => {
        if (!mountedRef.current || requestSeqRef.current !== reqId) return;
        setServerStatus("OFFLINE");
        setNetworkError(buildServerOfflineMessage(serverUrl));
      })
      .finally(() => {
        if (mountedRef.current && requestSeqRef.current === reqId) {
          setLoading(false);
        }
      });
  }, [serverUrl]);

  const refresh = useCallback((): Promise<void> => {
    setLoading(true);
    return executeFetch();
  }, [executeFetch]);

  const clearNetworkError = useCallback(() => {
    setNetworkError(null);
  }, []);

  // Initial mount fetch + bfcache pageshow listener
  useEffect(() => {
    mountedRef.current = true;
    void executeFetch();

    const handlePageShow = () => {
      onPageShowRef.current?.();
      void executeFetch();
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [executeFetch]);

  // Periodic polling + visibility refresh (runs only while SERVERS tab is active)
  useEffect(() => {
    if (!pollEnabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void executeFetch();
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void executeFetch();
      }
    }, pollIntervalMs);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [executeFetch, pollEnabled, pollIntervalMs]);

  return {
    rooms,
    loading,
    serverStatus,
    networkError,
    serverUrl,
    refresh,
    clearNetworkError
  };
}