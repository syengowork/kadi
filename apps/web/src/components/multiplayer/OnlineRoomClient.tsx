"use client";

import type { CreateRoomOptions, SharedCharacterSkinId } from "@kadi/shared";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  RotateCcw,
  Sparkles,
  WifiOff
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import { useArenaPreferences } from "@/hooks/useArenaPreferences";
import { useMultiplayerRoom } from "@/hooks/useMultiplayerRoom";
import { audioDirector } from "@/lib/audio-director";
import {
  consumePendingRoomCreate,
  loadReconnectionTicket,
  loadStoredNickname,
  saveStoredNickname
} from "@/lib/colyseus-client";
import { OnlineKadiArena } from "./OnlineKadiArena";
import { RoomLobbyView } from "./RoomLobbyView";

export function OnlineRoomClient({ code }: { readonly code: string }) {
  const router = useRouter();
  const { prefs, updatePrefs } = useArenaPreferences();

  const normalizedCode = code.trim().toUpperCase();
  const isNewRoomRoute = normalizedCode === "NEW";

  const [nickname, setNickname] = useState<string>(() => loadStoredNickname() || "");
  const [roomErrorToast, setRoomErrorToast] = useState<string | null>(null);
  const [intentionalExit, setIntentionalExit] = useState<boolean>(false);
  const [isJoining, setIsJoining] = useState<boolean>(false);
  const didAutoBootstrapRef = useRef<boolean>(false);
  const pendingCreateRef = useRef<CreateRoomOptions | null>(null);

  const mp = useMultiplayerRoom({
    onRoomError: (msg) => setRoomErrorToast(msg),
    onSessionWelcome: (welcome) => {
      if (typeof window !== "undefined" && window.location.pathname.endsWith("/new")) {
        window.history.replaceState(null, "", `/room/${welcome.inviteCode}`);
      }
    }
  });

  const { createRoom, reconnectWithTicket, updateProfile } = mp;

  useEffect(() => {
    if (didAutoBootstrapRef.current) return;
    didAutoBootstrapRef.current = true;

    if (isNewRoomRoute) {
      const pending = consumePendingRoomCreate();
      if (pending) {
        pendingCreateRef.current = pending;
        void createRoom(pending);
      } else {
        router.replace("/lobby");
      }
      return;
    }

    const ticket = loadReconnectionTicket(normalizedCode);
    if (ticket) {
      void reconnectWithTicket(ticket);
    }
  }, [createRoom, isNewRoomRoute, normalizedCode, reconnectWithTicket, router]);

  const activeCode = mp.welcome?.inviteCode ?? normalizedCode;

  const handleUpdateProfile = useCallback(
    (patch: { nickname?: string; skinId?: SharedCharacterSkinId }) => {
      if (patch.skinId !== undefined) {
        updatePrefs({ localSkinId: patch.skinId });
      }
      if (patch.nickname !== undefined) {
        saveStoredNickname(patch.nickname);
      }
      updateProfile(patch);
    },
    [updatePrefs, updateProfile]
  );

  const handleJoinSubmit = async () => {
    if (isJoining) return;
    const clean = nickname.trim();
    if (clean.length < 2) {
      setRoomErrorToast("Nickname must be at least 2 characters.");
      return;
    }
    setRoomErrorToast(null);
    setIsJoining(true);
    saveStoredNickname(clean);
    const ok = await mp.joinByInviteCode(normalizedCode, {
      nickname: clean,
      skinId: prefs.localSkinId,
      inviteCode: normalizedCode
    });
    if (!ok) {
      setIsJoining(false);
    }
  };

  const handleRetryCreate = () => {
    const opts = pendingCreateRef.current;
    if (opts) {
      setRoomErrorToast(null);
      void createRoom(opts);
    } else {
      router.push("/lobby");
    }
  };

  const handleManualReconnect = async () => {
    const ticket = loadReconnectionTicket(activeCode);
    if (!ticket) {
      setRoomErrorToast(
        "Your 60-second seat hold expired. Return to the lobby to join a new table."
      );
      return;
    }
    setRoomErrorToast(null);
    const ok = await mp.reconnectWithTicket(ticket);
    if (!ok) {
      setRoomErrorToast("Could not restore your previous seat. The room may have closed.");
    }
  };

  const handleStepAway = async () => {
    setIntentionalExit(true);
    await mp.stepAway();
    router.push("/lobby");
  };

  const handleLeave = async () => {
    setIntentionalExit(true);
    await mp.leaveRoom();
    router.push("/lobby");
  };

  // 1. Unexpected Disconnect Recovery Card (1-tap Reconnect while 60s seat hold is active)
  if (!intentionalExit && mp.status === "DISCONNECTED" && mp.welcome !== null) {
    const savedTicket = loadReconnectionTicket(activeCode);
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#06080D] p-4 text-[#E8E0D1]">
        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-amber-400/50 bg-gradient-to-b from-[#151A22] to-[#0B0E14] p-6 text-center text-xs shadow-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/45 bg-amber-500/20 text-amber-300">
            <WifiOff className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-amber-300">
              CONNECTION LOST · TABLE {activeCode}
            </p>
            <h1 className="mt-1 text-xl font-black text-white">
              Disconnected From Table
            </h1>
            <p className="mt-1.5 text-neutral-400">
              Your seat and cards are held for 60 seconds. Tap Reconnect to jump right
              back in.
            </p>
            {roomErrorToast && (
              <p className="mt-2 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-rose-200">
                {roomErrorToast}
              </p>
            )}
          </div>
          <div className="flex w-full gap-2">
            <Link
              href="/lobby"
              className="flex-1 rounded-xl border border-white/15 bg-black/45 py-2.5 text-center font-bold text-neutral-200 hover:border-[#E6C987]"
            >
              Back to Lobby
            </Link>
            {savedTicket && (
              <button
                type="button"
                onClick={() => void handleManualReconnect()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 py-2.5 font-black text-neutral-950 hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reconnect
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  // 2. Live Online Match View
  if (
    mp.welcome !== null &&
    mp.lobbyState !== null &&
    mp.publicSync !== null &&
    mp.privateSync !== null &&
    (mp.lobbyState.lifecycle === "IN_PROGRESS" ||
      mp.lobbyState.lifecycle === "ROUND_OVER")
  ) {
    return (
      <OnlineKadiArena
        connectionStatus={mp.status}
        localPlayerId={mp.welcome.playerId}
        lobbyState={mp.lobbyState}
        publicSync={mp.publicSync}
        privateSync={mp.privateSync}
        turnDeadline={mp.turnDeadline}
        serverClockOffsetMs={mp.serverClockOffsetMs}
        subscribeLiveEvents={mp.subscribeLiveEvents}
        onPlayCards={mp.playCards}
        onDrawCard={mp.drawCard}
        onChooseSuit={mp.chooseSuit}
        onDeclareKadi={mp.declareKadi}
        onSendReaction={mp.sendReaction}
        onUpdateProfile={handleUpdateProfile}
        onRequestRematch={mp.requestRematch}
        onStepAwayRoom={() => void handleStepAway()}
        onLeaveRoom={() => void handleLeave()}
      />
    );
  }

  // 3. Live Pre-Match Room Lobby (Invite Code + Bot Characters + Host Controls)
  if (mp.welcome !== null && mp.lobbyState !== null) {
    return (
      <RoomLobbyView
        lobbyState={mp.lobbyState}
        localPlayerId={mp.welcome.playerId}
        reducedMotion={prefs.reducedMotion}
        errorToast={roomErrorToast}
        onUpdateProfile={handleUpdateProfile}
        onToggleReady={mp.setReady}
        onUpdateConfig={mp.updateRoomConfig}
        onStartMatch={mp.startMatch}
        onLeaveRoom={() => void handleLeave()}
      />
    );
  }

  // 4. Dedicated `/room/new` Error State (never falls through to "Join Table NEW")
  if (isNewRoomRoute && mp.status === "ERROR") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#06080D] p-4 text-[#E8E0D1]">
        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-rose-500/45 bg-gradient-to-b from-[#151A22] to-[#0B0E14] p-6 text-center text-xs shadow-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-500/20 text-rose-300">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-rose-300">
              ROOM CREATION FAILED
            </p>
            <h1 className="mt-1 text-xl font-black text-white">
              Could Not Create Kadi Table
            </h1>
            <p className="mt-2 rounded-xl border border-rose-500/35 bg-rose-950/60 px-3 py-2 text-rose-200">
              {mp.connectionError ?? roomErrorToast ?? "Server did not respond."}
            </p>
          </div>
          <div className="flex w-full gap-2">
            <Link
              href="/lobby"
              className="flex-1 rounded-xl border border-white/15 bg-black/45 py-2.5 text-center font-bold text-neutral-200 hover:border-[#E6C987]"
            >
              Back to Lobby
            </Link>
            <button
              type="button"
              onClick={handleRetryCreate}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2.5 font-black text-neutral-950 hover:brightness-110"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </div>
      </main>
    );
  }

  // 5. Connecting / Creating / Reconnecting Spinner
  if (isNewRoomRoute || mp.status === "CONNECTING" || mp.status === "RECONNECTING") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#06080D] p-6 text-[#E8E0D1]">
        <Loader2 className="h-8 w-8 animate-spin text-[#E6C987]" />
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#E6C987]">
          {isNewRoomRoute
            ? "Creating your Kadi table & invite code..."
            : mp.status === "RECONNECTING"
              ? `Reconnecting to table ${normalizedCode}...`
              : "Connecting to Nairobi Kadi Server..."}
        </p>
      </main>
    );
  }

  // 6. Friend Invite Join Gate (`/room/KAD7X9` opened directly from a shared link)
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#06080D] p-4 text-[#E8E0D1]">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl border border-[#C49A52]/50 bg-gradient-to-b from-[#151A22] to-[#0B0E14] p-6 text-xs shadow-2xl">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C987]/40 bg-[#C49A52]/15 px-3 py-0.5 text-[10px] font-extrabold tracking-[0.22em] text-[#E6C987]">
            <Sparkles className="h-3 w-3" />
            INVITED TO TABLE {normalizedCode}
          </div>
          <h1 className="mt-2 text-2xl font-black text-white">Join Kadi Table</h1>
          <p className="mt-0.5 text-neutral-400">
            Pick your nickname and character skin to take a seat.
          </p>
        </div>

        {(mp.connectionError || roomErrorToast) && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/60 bg-rose-950/75 px-3.5 py-2 text-rose-200"
          >
            {mp.connectionError ?? roomErrorToast}
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            Your Nickname
          </span>
          <input
            type="text"
            maxLength={20}
            autoComplete="nickname"
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              if (roomErrorToast) setRoomErrorToast(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleJoinSubmit();
            }}
            placeholder="e.g. Amina"
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#E6C987]"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            Character Skin
          </span>
          <CharacterSelector
            selectedSkinId={prefs.localSkinId}
            onSelectSkin={(skinId) => {
              audioDirector.unlock();
              audioDirector.play("card-flick");
              updatePrefs({ localSkinId: skinId });
            }}
          />
        </div>

        <button
          type="button"
          disabled={isJoining}
          onClick={() => void handleJoinSubmit()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-3 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110 disabled:opacity-50"
        >
          {isJoining ? "Joining Table..." : `Join Table ${normalizedCode}`}
          <ArrowRight className="h-4 w-4" />
        </button>

        <Link
          href="/lobby"
          className="text-center text-[11px] font-semibold text-neutral-400 hover:text-white"
        >
          Back to Multiplayer Lobby
        </Link>
      </div>
    </main>
  );
}