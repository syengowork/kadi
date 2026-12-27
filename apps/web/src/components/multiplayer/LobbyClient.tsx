"use client";

import {
  type GameModePresetId,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS
} from "@kadi/game-engine";
import {
  CreateRoomOptionsSchema,
  NicknameSchema,
  type RoomVisibility
} from "@kadi/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore
} from "react";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import type { ArenaPlayerCount } from "@/components/table/PreMatchSetupModal";
import { useArenaPreferences } from "@/hooks/useArenaPreferences";
import { usePublicLobbyRooms } from "@/hooks/usePublicLobbyRooms";
import { audioDirector } from "@/lib/audio-director";
import { storePendingRoomCreate } from "@/lib/colyseus-client";
import { DEFAULT_TURN_DURATION_MS } from "./lobby/constants";
import { CreateTablePanel } from "./lobby/CreateTablePanel";
import { JoinCodePanel } from "./lobby/JoinCodePanel";
import {
  extractRoomUrlCode,
  parseInviteInput,
  persistLobbyNickname,
  readLobbyIntentClient,
  readLobbyIntentServer,
  readStoredNicknameClient,
  readStoredNicknameServer,
  subscribeLocationSearch,
  subscribeStoredNickname
} from "./lobby/lobby-utils";
import { LobbyNetworkBanner } from "./lobby/LobbyFeedback";
import { LobbyHeader } from "./lobby/LobbyHeader";
import { LobbyModeTabs } from "./lobby/LobbyModeTabs";
import { PlayerIdentityPill } from "./lobby/PlayerIdentityPill";
import { PublicRoomsPanel } from "./lobby/PublicRoomsPanel";
import type {
  CreateTableConfig,
  LobbyFeedbackState,
  LobbyTab
} from "./lobby/types";
import { ResumeRoomBanner } from "./ResumeRoomBanner";

export function LobbyClient() {
  const router = useRouter();
  const { prefs, updatePrefs } = useArenaPreferences();

  const storedNickname = useSyncExternalStore(
    subscribeStoredNickname,
    readStoredNicknameClient,
    readStoredNicknameServer
  );
  const entryMode = useSyncExternalStore(
    subscribeLocationSearch,
    readLobbyIntentClient,
    readLobbyIntentServer
  );

  // Entry mode controls initial tab; room visibility stays an independent host choice
  const [tabOverride, setTabOverride] = useState<LobbyTab | null>(null);
  const activeTab: LobbyTab =
    tabOverride ?? (entryMode === "public" ? "SERVERS" : "HOST");

  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [nicknameDraft, setNicknameDraft] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<RoomVisibility>("PRIVATE");
  const [maxPlayers, setMaxPlayers] = useState<ArenaPlayerCount>(
    () => prefs.playerCount
  );
  const [preset, setPreset] = useState<GameModePresetId>(() => prefs.preset);
  const [startingPolicy, setStartingPolicy] = useState<StartingPlayerPolicy>(
    () => prefs.startingPolicy
  );
  const [turnDurationMs, setTurnDurationMs] = useState<number>(
    DEFAULT_TURN_DURATION_MS
  );
  const [fillWithBots, setFillWithBots] = useState<boolean>(true);
  const [inviteCodeInput, setInviteCodeInput] = useState<string>("");
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [joiningCode, setJoiningCode] = useState<string | null>(null);

  const nicknameInputRef = useRef<HTMLInputElement | null>(null);

  const handlePageShowReset = useCallback(() => {
    setIsNavigating(false);
    setJoiningCode(null);
  }, []);

  const {
    rooms: publicRooms,
    loading: loadingRooms,
    serverStatus,
    networkError,
    serverUrl,
    refresh: refreshRooms
  } = usePublicLobbyRooms({
    pollEnabled: activeTab === "SERVERS",
    onPageShow: handlePageShowReset
  });

  const nickname = nicknameDraft ?? storedNickname;

  const config: CreateTableConfig = {
    visibility,
    maxPlayers,
    preset,
    startingPolicy,
    turnDurationMs,
    fillWithBots
  };

  const feedback: LobbyFeedbackState = {
    formError,
    joinError,
    networkError,
    isNavigating,
    joiningCode
  };

  const playTapSound = () => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
  };

  const validateNicknameOrPrompt = (): string | null => {
    const parsed = NicknameSchema.safeParse(nickname);
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ??
          "Enter a nickname between 2 and 20 characters."
      );
      setProfileOpen(true);
      window.setTimeout(() => nicknameInputRef.current?.focus(), 60);
      return null;
    }
    setFormError(null);
    return parsed.data;
  };

  const handleSaveProfile = () => {
    const cleanName = validateNicknameOrPrompt();
    if (!cleanName) return;
    playTapSound();
    persistLobbyNickname(cleanName);
    setNicknameDraft(cleanName);
    setProfileOpen(false);
  };

  const handleSelectTab = (tab: LobbyTab) => {
    if (tab === activeTab) return;
    playTapSound();
    setTabOverride(tab);
    setJoinError(null);
    if (tab === "SERVERS") {
      void refreshRooms();
    }
  };

  const handleCreateRoom = () => {
    if (feedback.isNavigating) return;
    const cleanName = validateNicknameOrPrompt();
    if (!cleanName) return;

    const parsedOptions = CreateRoomOptionsSchema.safeParse({
      nickname: cleanName,
      skinId: prefs.localSkinId,
      visibility: config.visibility,
      maxPlayers: config.maxPlayers,
      preset: config.preset,
      startingPolicy: config.startingPolicy,
      turnDurationMs: config.turnDurationMs,
      fillWithBots: config.fillWithBots
    });

    if (!parsedOptions.success) {
      setFormError(
        parsedOptions.error.issues[0]?.message ?? "Invalid room configuration."
      );
      return;
    }

    playTapSound();
    setFormError(null);
    setJoinError(null);
    setIsNavigating(true);
    persistLobbyNickname(cleanName);
    storePendingRoomCreate(parsedOptions.data);
    router.push("/room/new");
  };

  const handleJoinCode = (rawInput: string) => {
    if (feedback.isNavigating) return;
    const cleanName = validateNicknameOrPrompt();
    if (!cleanName) return;

    const parsed = parseInviteInput(rawInput);
    if (!parsed.ok) {
      setJoinError(parsed.error);
      return;
    }

    playTapSound();
    setFormError(null);
    setJoinError(null);
    setIsNavigating(true);
    setJoiningCode(parsed.code);
    persistLobbyNickname(cleanName);
    router.push(`/room/${parsed.code}`);
  };

  const handleInviteInputChange = (raw: string) => {
    if (joinError) setJoinError(null);

    const extractedFromUrl = extractRoomUrlCode(raw);
    if (extractedFromUrl !== null) {
      setInviteCodeInput(extractedFromUrl);
      return;
    }

    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      setInviteCodeInput("");
      return;
    }

    if (trimmed.length <= 8 && /^[A-Za-z0-9\s-]*$/.test(trimmed)) {
      setInviteCodeInput(
        trimmed.replace(/[\s-]+/g, "").toUpperCase().slice(0, 6)
      );
      return;
    }

    setJoinError("Paste a 6-character code or a KADI /room/ link.");
  };

  const handlePasteInvite = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
      setJoinError("Clipboard unavailable — paste directly into the slots.");
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      const parsed = parseInviteInput(text);
      if (parsed.ok) {
        playTapSound();
        setInviteCodeInput(parsed.code);
        setJoinError(null);
      } else {
        setJoinError(parsed.error);
      }
    } catch {
      setJoinError("Clipboard denied — tap the slots and paste manually.");
    }
  };

  const handleHostPublicTable = () => {
    playTapSound();
    setVisibility("PUBLIC");
    setTabOverride("HOST");
  };

  const activePresetMeta = GAME_MODE_PRESETS[config.preset];

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#06080D] pt-[max(0.85rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-[#E8E0D1] select-none sm:px-6 md:py-6">
      {/* Nairobi Midnight Lounge Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 48% at 50% 10%, rgba(18, 59, 50, 0.36) 0%, rgba(11, 22, 34, 0.28) 48%, rgba(6, 8, 13, 0.98) 100%)"
        }}
      />
      <div
        aria-hidden="true"
        className="bg-monarch-lattice pointer-events-none fixed inset-0 opacity-55"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
        <LobbyHeader
          serverStatus={serverStatus}
          serverUrl={serverUrl}
          onOpenRules={() => {
            playTapSound();
            setShowRulesModal(true);
          }}
          identitySlot={
            <PlayerIdentityPill
              open={profileOpen}
              nickname={nickname}
              selectedSkinId={prefs.localSkinId}
              formError={feedback.formError}
              reducedMotion={prefs.reducedMotion}
              nicknameInputRef={nicknameInputRef}
              onToggleOpen={() => {
                playTapSound();
                setProfileOpen((v) => !v);
              }}
              onClose={() => setProfileOpen(false)}
              onNicknameChange={(value) => {
                setNicknameDraft(value);
                if (formError) setFormError(null);
              }}
              onSelectSkin={(skinId: CharacterSkinId) => {
                playTapSound();
                updatePrefs({ localSkinId: skinId });
              }}
              onSaveProfile={handleSaveProfile}
            />
          }
        />

        {/* Active Seat 1-Tap Reconnect Banner */}
        <div className="flex justify-center empty:hidden">
          <ResumeRoomBanner />
        </div>

        {/* Top-Level Server Outage Banner (Never Shown for Field Errors) */}
        <LobbyNetworkBanner
          message={feedback.networkError}
          serverStatus={serverStatus}
          loading={loadingRooms}
          onRetry={() => void refreshRooms()}
        />

        {/* Vertically Centered Game Console (Scrolls smoothly on short mobile screens) */}
        <div className="my-auto flex w-full flex-col gap-4 py-1 sm:py-2">
          <LobbyModeTabs
            activeTab={activeTab}
            publicRoomCount={publicRooms.length}
            reducedMotion={prefs.reducedMotion}
            onSelectTab={handleSelectTab}
          />

          <AnimatePresence mode="wait" initial={false}>
            {activeTab === "HOST" && (
              <motion.div
                key="tab-host"
                initial={prefs.reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <CreateTablePanel
                  nickname={nickname}
                  selectedSkinId={prefs.localSkinId}
                  config={config}
                  formError={profileOpen ? null : feedback.formError}
                  isNavigating={feedback.isNavigating}
                  reducedMotion={prefs.reducedMotion}
                  onVisibilityChange={(v) => {
                    playTapSound();
                    setVisibility(v);
                  }}
                  onPresetChange={(nextPreset) => {
                    playTapSound();
                    setPreset(nextPreset);
                    updatePrefs({ preset: nextPreset });
                  }}
                  onMaxPlayersChange={(count) => {
                    playTapSound();
                    setMaxPlayers(count);
                    updatePrefs({ playerCount: count });
                  }}
                  onTurnDurationChange={(ms) => {
                    playTapSound();
                    setTurnDurationMs(ms);
                  }}
                  onStartingPolicyChange={(policy) => {
                    playTapSound();
                    setStartingPolicy(policy);
                    updatePrefs({ startingPolicy: policy });
                  }}
                  onToggleBots={() => {
                    playTapSound();
                    setFillWithBots((v) => !v);
                  }}
                  onInspectRules={() => {
                    playTapSound();
                    setShowRulesModal(true);
                  }}
                  onCreateRoom={handleCreateRoom}
                />
              </motion.div>
            )}

            {activeTab === "CODE" && (
              <motion.div
                key="tab-code"
                initial={prefs.reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="py-2 sm:py-4"
              >
                <JoinCodePanel
                  inviteCodeInput={inviteCodeInput}
                  joinError={feedback.joinError}
                  isNavigating={feedback.isNavigating}
                  reducedMotion={prefs.reducedMotion}
                  onInputChange={handleInviteInputChange}
                  onClearInput={() => {
                    setInviteCodeInput("");
                    setJoinError(null);
                  }}
                  onPasteInvite={() => void handlePasteInvite()}
                  onJoinSubmit={() => handleJoinCode(inviteCodeInput)}
                />
              </motion.div>
            )}

            {activeTab === "SERVERS" && (
              <motion.div
                key="tab-servers"
                initial={prefs.reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <PublicRoomsPanel
                  rooms={publicRooms}
                  loading={loadingRooms}
                  serverStatus={serverStatus}
                  isNavigating={feedback.isNavigating}
                  joiningCode={feedback.joiningCode}
                  reducedMotion={prefs.reducedMotion}
                  onRefresh={() => void refreshRooms()}
                  onJoinRoom={handleJoinCode}
                  onHostPublicTable={handleHostPublicTable}
                />
              </motion.div>
            )}
          </AnimatePresence>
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