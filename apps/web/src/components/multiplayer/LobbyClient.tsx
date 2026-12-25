"use client";

import {
  type GameModePresetId,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import {
  CreateRoomOptionsSchema,
  InviteCodeSchema,
  NicknameSchema,
  type RoomVisibility
} from "@kadi/shared";
import {
  ArrowRight,
  BookOpen,
  Bot,
  ClipboardPaste,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  Wifi,
  WifiOff
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import { useArenaPreferences } from "@/hooks/useArenaPreferences";
import { audioDirector } from "@/lib/audio-director";
import {
  type ResolvedInviteRoom,
  fetchPublicLobbyRooms,
  getKadiServerHttpUrl,
  loadStoredNickname,
  saveStoredNickname,
  storePendingRoomCreate
} from "@/lib/colyseus-client";
import { ResumeRoomBanner } from "./ResumeRoomBanner";

const PRESET_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

const SEAT_OPTIONS = [2, 3, 4, 5, 6] as const;
const TURN_CLOCK_OPTIONS = [15_000, 25_000, 45_000] as const;
const STARTING_POLICIES: readonly {
  readonly id: StartingPlayerPolicy;
  readonly label: string;
}[] = [
  { id: "RANDOM", label: "Random" },
  { id: "ROTATE", label: "Rotate" },
  { id: "FIXED", label: "Host" }
];

const PUBLIC_ROOMS_POLL_MS = 10_000;

type ServerHealthState = "CHECKING" | "ONLINE" | "OFFLINE";

function extractInviteCode(raw: string): string {
  const urlMatch = raw.match(/\/room\/([A-Za-z0-9]{6})(?:[/?#\s]|$)/i);
  if (urlMatch?.[1]) {
    return urlMatch[1].toUpperCase();
  }
  return raw
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
}

function formatPresetName(preset: string): string {
  if (preset in GAME_MODE_PRESETS) {
    return GAME_MODE_PRESETS[preset as GameModePresetId].name;
  }
  return preset === "CUSTOM" ? "Custom Rules" : preset;
}

function buildServerOfflineMessage(serverUrl: string): string {
  const isLocal =
    serverUrl.includes("localhost") || serverUrl.includes("127.0.0.1");
  return isLocal
    ? `Multiplayer server offline (${serverUrl}) — start it with \`npm run dev:server\`.`
    : "Multiplayer server is waking up or temporarily unreachable — tap Refresh in a few seconds.";
}

export function LobbyClient() {
  const router = useRouter();
  const { prefs, updatePrefs } = useArenaPreferences();

  const [nickname, setNickname] = useState<string>(() => loadStoredNickname());
  const [visibility, setVisibility] = useState<RoomVisibility>("PRIVATE");
  const [maxPlayers, setMaxPlayers] = useState<number>(() => prefs.playerCount);
  const [preset, setPreset] = useState<GameModePresetId>(() => prefs.preset);
  const [startingPolicy, setStartingPolicy] = useState<StartingPlayerPolicy>(
    () => prefs.startingPolicy
  );
  const [turnDurationMs, setTurnDurationMs] = useState<number>(25_000);
  const [fillWithBots, setFillWithBots] = useState<boolean>(true);

  const [inviteCodeInput, setInviteCodeInput] = useState<string>("");
  const [publicRooms, setPublicRooms] = useState<readonly ResolvedInviteRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(true);
  const [serverStatus, setServerStatus] = useState<ServerHealthState>("CHECKING");
  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const requestSeqRef = useRef<number>(0);

  const serverUrl = getKadiServerHttpUrl();

  const refreshRooms = useCallback(async () => {
    requestSeqRef.current += 1;
    const reqId = requestSeqRef.current;
    setLoadingRooms(true);

    try {
      const list = await fetchPublicLobbyRooms();
      if (requestSeqRef.current !== reqId) return;
      setPublicRooms(list);
      setServerStatus("ONLINE");
      setErrorMsg((prev) =>
        prev?.startsWith("Multiplayer server") ? null : prev
      );
    } catch {
      if (requestSeqRef.current !== reqId) return;
      setServerStatus("OFFLINE");
      setErrorMsg(buildServerOfflineMessage(serverUrl));
    } finally {
      if (requestSeqRef.current === reqId) {
        setLoadingRooms(false);
      }
    }
  }, [serverUrl]);

  // Initial load + background poll every 10s while tab is visible + bfcache navigation reset
  useEffect(() => {
    let active = true;

    const load = () => {
      requestSeqRef.current += 1;
      const reqId = requestSeqRef.current;

      fetchPublicLobbyRooms()
        .then((list) => {
          if (!active || requestSeqRef.current !== reqId) return;
          setPublicRooms(list);
          setServerStatus("ONLINE");
          setErrorMsg((prev) =>
            prev?.startsWith("Multiplayer server") ? null : prev
          );
        })
        .catch(() => {
          if (!active || requestSeqRef.current !== reqId) return;
          setServerStatus("OFFLINE");
          setErrorMsg(buildServerOfflineMessage(serverUrl));
        })
        .finally(() => {
          if (active && requestSeqRef.current === reqId) {
            setLoadingRooms(false);
          }
        });
    };

    const handlePageShow = () => {
      setIsNavigating(false);
      load();
    };

    load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        load();
      }
    }, PUBLIC_ROOMS_POLL_MS);

    window.addEventListener("pageshow", handlePageShow);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [serverUrl]);

  const validateNicknameOrFocus = (): string | null => {
    const parsed = NicknameSchema.safeParse(nickname);
    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ??
          "Enter a nickname between 2 and 20 characters."
      );
      nicknameInputRef.current?.focus();
      return null;
    }
    return parsed.data;
  };

  const handleCreateRoom = () => {
    if (isNavigating) return;
    const cleanName = validateNicknameOrFocus();
    if (!cleanName) return;

    const parsedOptions = CreateRoomOptionsSchema.safeParse({
      nickname: cleanName,
      skinId: prefs.localSkinId,
      visibility,
      maxPlayers,
      preset,
      startingPolicy,
      turnDurationMs,
      fillWithBots
    });

    if (!parsedOptions.success) {
      setErrorMsg(
        parsedOptions.error.issues[0]?.message ?? "Invalid room configuration."
      );
      return;
    }

    setErrorMsg(null);
    setIsNavigating(true);
    saveStoredNickname(cleanName);
    storePendingRoomCreate(parsedOptions.data);
    router.push("/room/new");
  };

  const handleJoinCode = (codeRaw: string) => {
    if (isNavigating) return;
    const cleanName = validateNicknameOrFocus();
    if (!cleanName) return;

    const extracted = extractInviteCode(codeRaw);
    const parsed = InviteCodeSchema.safeParse(extracted);
    if (!parsed.success) {
      setErrorMsg(
        "Enter a valid 6-character invite code (letters A–Z excluding I/O and digits 2–9)."
      );
      return;
    }

    setErrorMsg(null);
    setIsNavigating(true);
    saveStoredNickname(cleanName);
    router.push(`/room/${parsed.data}`);
  };

  const handlePasteInvite = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
      setErrorMsg("Clipboard paste unavailable — type or paste the code directly.");
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      const extracted = extractInviteCode(text);
      if (extracted.length > 0) {
        setInviteCodeInput(extracted);
        setErrorMsg(null);
      } else {
        setErrorMsg("No invite code found in clipboard.");
      }
    } catch {
      setErrorMsg("Clipboard permission denied — paste directly into the box.");
    }
  };

  const botSeatPreviewCount = Math.max(0, maxPlayers - 1);
  const activePresetMeta = GAME_MODE_PRESETS[preset];

  return (
    <main className="min-h-dvh bg-[#06080D] px-4 py-6 text-[#E8E0D1] md:py-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#C49A52]/30 bg-[#12161E]/90 p-5 shadow-xl">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C987]/40 bg-[#C49A52]/15 px-3 py-0.5 text-[10px] font-extrabold tracking-[0.22em] text-[#E6C987]">
                <Sparkles className="h-3 w-3" />
                ONLINE MULTIPLAYER LOUNGE
              </div>

              <span
                title={`Server endpoint: ${serverUrl}`}
                className={[
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold",
                  serverStatus === "ONLINE"
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                    : serverStatus === "OFFLINE"
                      ? "border-rose-400/40 bg-rose-500/15 text-rose-300"
                      : "border-white/15 bg-black/40 text-neutral-400"
                ].join(" ")}
              >
                {serverStatus === "OFFLINE" ? (
                  <WifiOff className="h-3 w-3" />
                ) : (
                  <Wifi className="h-3 w-3" />
                )}
                {serverStatus === "ONLINE"
                  ? "SERVER LIVE"
                  : serverStatus === "OFFLINE"
                    ? "SERVER OFFLINE"
                    : "CHECKING..."}
              </span>
            </div>

            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-white md:text-3xl">
              Play Kadi Live With Friends
            </h1>
            <p className="mt-0.5 text-xs text-neutral-400">
              Create a table to get your 6-character WhatsApp invite link, or paste a friend&apos;s code.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/table"
              className="rounded-xl border border-white/15 bg-black/40 px-4 py-2 text-xs font-bold text-neutral-200 transition hover:border-[#E6C987]"
            >
              Solo Practice (/table)
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs font-semibold text-neutral-400 transition hover:text-white"
            >
              Home
            </Link>
          </div>
        </header>

        {/* Active Seat 1-Tap Reconnect Banner */}
        <div className="flex justify-center empty:hidden">
          <ResumeRoomBanner />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/50 bg-rose-950/70 px-4 py-2.5 text-xs font-semibold text-rose-200"
          >
            <span>{errorMsg}</span>
            {serverStatus === "OFFLINE" && (
              <button
                type="button"
                onClick={() => void refreshRooms()}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-100 hover:bg-rose-500/35"
              >
                <RefreshCw className={`h-3 w-3 ${loadingRooms ? "animate-spin" : ""}`} />
                Retry
              </button>
            )}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Profile + Create Private/Public Table */}
          <section className="flex flex-col gap-4 rounded-3xl border border-[#C49A52]/35 bg-[#12161E]/90 p-5 text-xs shadow-2xl lg:col-span-7">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#E6C987]">
              1. Your Profile &amp; Create Table
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  Nickname
                </span>
                <input
                  ref={nicknameInputRef}
                  type="text"
                  maxLength={20}
                  autoComplete="nickname"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreateRoom();
                  }}
                  placeholder="Enter your name (e.g. Amina)"
                  className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-bold text-white outline-none transition focus:border-[#E6C987]"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  Room Visibility
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={visibility === "PRIVATE"}
                    onClick={() => setVisibility("PRIVATE")}
                    className={[
                      "inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold transition",
                      visibility === "PRIVATE"
                        ? "border-[#E6C987] bg-[#C49A52]/25 text-white"
                        : "border-white/10 bg-black/40 text-neutral-400 hover:border-white/25"
                    ].join(" ")}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Private
                  </button>
                  <button
                    type="button"
                    aria-pressed={visibility === "PUBLIC"}
                    onClick={() => setVisibility("PUBLIC")}
                    className={[
                      "inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold transition",
                      visibility === "PUBLIC"
                        ? "border-[#E6C987] bg-[#C49A52]/25 text-white"
                        : "border-white/10 bg-black/40 text-neutral-400 hover:border-white/25"
                    ].join(" ")}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Public
                  </button>
                </div>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                Character Skin
              </span>
              <div className="mt-1.5">
                <CharacterSelector
                  selectedSkinId={prefs.localSkinId}
                  onSelectSkin={(skinId) => {
                    audioDirector.unlock();
                    audioDirector.play("card-flick");
                    updatePrefs({ localSkinId: skinId });
                  }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  Game Mode Ruleset
                </span>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(true)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#E6C987] hover:underline"
                >
                  <BookOpen className="h-3 w-3" />
                  Inspect {activePresetMeta.name} Rules
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_ORDER.map((id) => {
                  const p = GAME_MODE_PRESETS[id];
                  const active = preset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setPreset(id);
                        updatePrefs({ preset: id });
                      }}
                      className={[
                        "rounded-xl border p-2.5 text-left transition",
                        active
                          ? "border-[#E6C987] bg-[#C49A52]/25 text-white ring-1 ring-[#E6C987]/35"
                          : "border-white/10 bg-black/35 text-neutral-300 hover:border-white/25"
                      ].join(" ")}
                    >
                      <p className="font-bold">{p.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-neutral-400">
                        {p.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-neutral-400">Seats:</span>
                  {SEAT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={maxPlayers === n}
                      onClick={() => {
                        setMaxPlayers(n);
                        updatePrefs({ playerCount: n });
                      }}
                      className={[
                        "rounded-md px-2 py-1 font-bold transition",
                        maxPlayers === n
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {n}P
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-neutral-400">Clock:</span>
                  {TURN_CLOCK_OPTIONS.map((ms) => (
                    <button
                      key={ms}
                      type="button"
                      aria-pressed={turnDurationMs === ms}
                      onClick={() => setTurnDurationMs(ms)}
                      className={[
                        "rounded-md px-2 py-1 font-mono font-bold transition",
                        turnDurationMs === ms
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {ms / 1000}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-neutral-400">First Turn:</span>
                  {STARTING_POLICIES.map((pol) => (
                    <button
                      key={pol.id}
                      type="button"
                      aria-pressed={startingPolicy === pol.id}
                      onClick={() => {
                        setStartingPolicy(pol.id);
                        updatePrefs({ startingPolicy: pol.id });
                      }}
                      className={[
                        "rounded-md px-2 py-1 font-bold transition",
                        startingPolicy === pol.id
                          ? "bg-[#C49A52] text-neutral-950"
                          : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                      ].join(" ")}
                    >
                      {pol.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-pressed={fillWithBots}
                  onClick={() => setFillWithBots((v) => !v)}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono font-bold transition",
                    fillWithBots
                      ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50"
                      : "bg-neutral-800 text-[#E6C987] hover:bg-neutral-700"
                  ].join(" ")}
                >
                  <Bot className="h-3 w-3" />
                  {fillWithBots
                    ? `Fill Bots: ON (${botSeatPreviewCount})`
                    : "Fill Bots: OFF"}
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isNavigating}
              onClick={handleCreateRoom}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-3 text-sm font-black text-neutral-950 shadow-xl transition hover:brightness-110 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {isNavigating ? "Opening Table..." : "Create Online Table"}
            </button>
          </section>

          {/* Right: Join By Code + Public Open Rooms */}
          <section className="flex flex-col gap-5 rounded-3xl border border-white/15 bg-[#12161E]/90 p-5 text-xs shadow-2xl lg:col-span-5">
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#E6C987]">
                2. Join by Invite Code or Link
              </h2>
              <div className="flex gap-2">
                <div className="relative flex flex-1">
                  <input
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={inviteCodeInput}
                    onChange={(e) => {
                      setInviteCodeInput(extractInviteCode(e.target.value));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleJoinCode(inviteCodeInput);
                    }}
                    placeholder="KAD7X9 or paste link"
                    className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pr-10 pl-3.5 font-mono text-base font-black tracking-[0.22em] text-[#E6C987] uppercase outline-none transition placeholder:text-xs placeholder:font-medium placeholder:tracking-normal placeholder:text-neutral-500 focus:border-[#E6C987]"
                  />
                  <button
                    type="button"
                    title="Paste invite code or link"
                    aria-label="Paste invite code or link"
                    onClick={() => void handlePasteInvite()}
                    className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg border border-white/10 bg-neutral-900/90 text-neutral-300 transition hover:border-[#E6C987] hover:text-[#E6C987]"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={isNavigating || inviteCodeInput.length < 6}
                  onClick={() => handleJoinCode(inviteCodeInput)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C49A52] px-4 py-2.5 font-black text-neutral-950 transition hover:bg-[#E6C987] disabled:opacity-40"
                >
                  Join
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[10px] text-neutral-500">
                Tip: Tap Paste or drop a full room URL — we extract the 6-character code automatically.
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-2.5 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-wider text-white">
                  <Users className="h-4 w-4 text-[#E6C987]" />
                  Open Public Tables ({publicRooms.length})
                </h2>
                <button
                  type="button"
                  disabled={loadingRooms}
                  onClick={() => void refreshRooms()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-neutral-300 transition hover:border-[#E6C987] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingRooms ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {publicRooms.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/25 p-6 text-center text-neutral-400">
                  <p className="font-semibold text-neutral-300">
                    {loadingRooms
                      ? "Checking open tables..."
                      : serverStatus === "OFFLINE"
                        ? "Server unreachable"
                        : "No open public tables right now"}
                  </p>
                  <p className="mt-1 text-[11px]">
                    {serverStatus === "OFFLINE"
                      ? "Waiting for multiplayer server connection."
                      : "Create a Public or Private table on the left to start playing!"}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {publicRooms.map((room) => {
                    const isFull = room.metadata.playerCount >= room.metadata.maxPlayers;
                    return (
                      <div
                        key={room.roomId}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5 transition hover:border-[#C49A52]/40"
                      >
                        <div className="min-w-0 leading-tight">
                          <p className="truncate font-bold text-white">
                            {room.metadata.hostNickname}&apos;s Table{" "}
                            <span className="ml-1 font-mono text-[#E6C987]">
                              {room.inviteCode}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[10px] text-neutral-400">
                            {formatPresetName(room.metadata.preset)} ·{" "}
                            {room.metadata.playerCount}/{room.metadata.maxPlayers} seats
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isNavigating || isFull}
                          onClick={() => handleJoinCode(room.inviteCode)}
                          className="shrink-0 rounded-xl bg-[#C49A52]/20 px-3 py-1.5 font-bold text-[#E6C987] transition hover:bg-[#C49A52] hover:text-neutral-950 disabled:opacity-45"
                        >
                          {isFull ? "Full" : "Join"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <DynamicRulesModal
        open={showRulesModal}
        modeLabel={activePresetMeta.name}
        rules={activePresetMeta.rules}
        reducedMotion={prefs.reducedMotion}
        onClose={() => setShowRulesModal(false)}
      />
    </main>
  );
}