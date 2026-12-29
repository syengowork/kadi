import {
  type GameAction,
  type GameModePresetId,
  type InternalGameState,
  type RulesConfig,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS,
  applyAction,
  createGame,
  getCurrentPlayer,
  resolveRulesConfig,
  updatePlayerConnection
} from "@kadi/game-engine";
import {
  type ActionAckMessage,
  BOT_CHARACTER_SKIN_IDS,
  CLIENT_MESSAGE,
  type ClientPayloadMap,
  type CreateRoomOptions,
  DomainEventSchema,
  type GameEventsMessage,
  type JoinRoomOptions,
  type LobbySeat,
  type LobbyStateMessage,
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS,
  PROTOCOL_VERSION,
  type PlayerReactionMessage,
  RECONNECT_GRACE_SECONDS,
  type RoomErrorCode,
  type RoomLifecyclePhase,
  type RoomMetadata,
  type RoomVisibility,
  SERVER_MESSAGE,
  SHARED_ENGINE_VERSION,
  SHARED_RULESET_VERSION,
  type SessionWelcomeMessage,
  type SharedCharacterSkinId,
  type TurnDeadline,
  type TurnTimeoutMessage
} from "@kadi/shared";
import { type Client, Room } from "colyseus";
import {
  buildValidatedPrivateSync,
  buildValidatedPublicSync,
  syncPublicSchemaState
} from "../adapters/state-projector";
import { PublicGameSchema } from "../schemas/PublicGameSchema";
import {
  SocketRateLimiter,
  guardClientMessage,
  parseCreateRoomOptions,
  parseJoinRoomOptions
} from "../security/auth-guard";
import { computeServerBotAction } from "../services/server-bot";
import {
  createNodeCryptoRandomSource,
  generatePlayerId,
  generateServerActionId,
  inviteRegistry
} from "../services/session-service";

const BOT_NAMES = [
  "Amina (Bot)",
  "Brian (Bot)",
  "Chidi (Bot)",
  "Dora (Bot)",
  "Eli (Bot)"
] as const;

const BOT_SKIN_SET: ReadonlySet<string> = new Set<string>(BOT_CHARACTER_SKIN_IDS);
const CONSENTED_CLOSE_CODE = 4000;
const LEFT_PLAYER_AUTOPLAY_MS = 2_500;
const BOT_THINK_DELAY_MS = 1_050;

interface AuthResult {
  readonly nickname: string;
  readonly skinId: SharedCharacterSkinId;
}

interface InternalSeat {
  playerId: string;
  seatIndex: number;
  nickname: string;
  skinId: SharedCharacterSkinId;
  isHost: boolean;
  isReady: boolean;
  isBot: boolean;
  connectionStatus: "CONNECTED" | "DISCONNECTED" | "LEFT";
  wins: number;
  sessionId: string | null;
}

export class KadiRoom extends Room<{ state: PublicGameSchema; metadata: RoomMetadata }> {
  private readonly cryptoRandom = createNodeCryptoRandomSource();
  private readonly rateLimiter = new SocketRateLimiter();

  private inviteCode = "";
  private visibility: RoomVisibility = "PRIVATE";
  private lifecycle: RoomLifecyclePhase = "LOBBY";
  private preset: GameModePresetId | "CUSTOM" = "NAIROBI_STREET";
  private rules: RulesConfig = GAME_MODE_PRESETS.NAIROBI_STREET.rules;
  private startingPolicy: StartingPlayerPolicy = "RANDOM";
  private turnDurationMs = 25_000;
  private fillWithBots = false;
  private hostHasJoined = false;
  private previousStartingPlayerIndex: number | undefined = undefined;

  private readonly seats: InternalSeat[] = [];
  private readonly sessionToPlayerId = new Map<string, string>();
  private readonly playerIdToClient = new Map<string, Client>();
  private readonly consentedLeaves = new Set<string>();

  private gameState: InternalGameState | null = null;
  private turnDeadline: TurnDeadline | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;

  public override onCreate(rawOptions: unknown): void {
    const options: CreateRoomOptions = parseCreateRoomOptions(rawOptions);

    this.maxClients = options.maxPlayers;
    this.visibility = options.visibility;
    this.preset = options.rules ? "CUSTOM" : options.preset;
    this.rules = resolveRulesConfig({
      ...GAME_MODE_PRESETS[options.preset].rules,
      ...options.rules
    });
    this.startingPolicy = options.startingPolicy;
    this.turnDurationMs = options.turnDurationMs;
    this.fillWithBots = options.fillWithBots;
    this.inviteCode = inviteRegistry.allocateCode();

    this.setState(new PublicGameSchema());
    this.syncRoomMetadata(true);
    this.registerMessageHandlers();
  }

  public override onAuth(_client: Client, rawOptions: unknown): AuthResult {
    const joinOptions: JoinRoomOptions = parseJoinRoomOptions(rawOptions);

    if (this.lifecycle !== "LOBBY") {
      throw new Error("Match has already started. Use a reconnection token to rejoin.");
    }

    const humanSeatCount = this.seats.filter(
      (s) => !s.isBot && s.connectionStatus !== "LEFT"
    ).length;
    if (humanSeatCount >= this.maxClients) {
      throw new Error("Room is full.");
    }

    const providedCode = joinOptions.inviteCode?.trim().toUpperCase();
    if (
      this.visibility === "PRIVATE" &&
      this.hostHasJoined &&
      providedCode !== this.inviteCode
    ) {
      throw new Error("Invalid room invite code.");
    }

    return {
      nickname: joinOptions.nickname,
      skinId: joinOptions.skinId
    };
  }

  public override onJoin(client: Client): void {
    const auth = (client.auth ?? {
      nickname: "Player",
      skinId: "nairobi_gold"
    }) as AuthResult;

    const existingPlayerId = this.sessionToPlayerId.get(client.sessionId);
    if (existingPlayerId !== undefined) {
      this.handleRejoinedClient(client, existingPlayerId);
      return;
    }

    // If bots currently occupy open slots, displace the last bot so the human takes its seat
    const lastBotIdx = this.findLastBotIndex();
    if (lastBotIdx !== -1 && this.seats.length >= this.maxClients) {
      this.seats.splice(lastBotIdx, 1);
    }

    const playerId = generatePlayerId();
    const isHost = !this.seats.some((s) => !s.isBot && s.isHost);
    if (isHost) {
      this.hostHasJoined = true;
    }

    const seat: InternalSeat = {
      playerId,
      seatIndex: this.seats.length,
      nickname: auth.nickname,
      skinId: auth.skinId,
      isHost,
      isReady: isHost,
      isBot: false,
      connectionStatus: "CONNECTED",
      wins: 0,
      sessionId: client.sessionId
    };

    // Place human seats cleanly ahead of bot seats in lobby ordering
    const firstBotIdx = this.seats.findIndex((s) => s.isBot);
    if (firstBotIdx === -1) {
      this.seats.push(seat);
    } else {
      this.seats.splice(firstBotIdx, 0, seat);
    }

    this.sessionToPlayerId.set(client.sessionId, playerId);
    this.playerIdToClient.set(playerId, client);

    this.reconcileLobbyBotSeats();
    this.dedupeBotSkinsAgainstHumans();
    this.sendSessionWelcome(client, playerId);
    this.syncRoomMetadata(false);
    this.broadcastLobbyState();
  }

  public override async onLeave(client: Client, code?: number): Promise<void> {
    const playerId = this.sessionToPlayerId.get(client.sessionId);
    if (!playerId) {
      return;
    }

    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) {
      return;
    }

    const consented =
      code === CONSENTED_CLOSE_CODE || this.consentedLeaves.delete(playerId);

    this.playerIdToClient.delete(playerId);

    // LOBBY: consented leave removes seat immediately; accidental drop/app-switch gets 60s grace
    if (this.lifecycle === "LOBBY") {
      if (consented) {
        this.removeLobbySeat(playerId, client.sessionId);
        return;
      }

      seat.connectionStatus = "DISCONNECTED";
      this.syncRoomMetadata(false);
      this.broadcastLobbyState();

      try {
        const reconnectedClient = await this.allowReconnection(
          client,
          RECONNECT_GRACE_SECONDS
        );
        if (this.getLifecycle() === "CLOSED") return;
        this.sessionToPlayerId.delete(client.sessionId);
        this.sessionToPlayerId.set(reconnectedClient.sessionId, playerId);
        seat.sessionId = reconnectedClient.sessionId;
        this.handleRejoinedClient(reconnectedClient, playerId);
      } catch {
        const phase = this.getLifecycle();
        if (phase === "CLOSED") return;
        if (phase === "LOBBY") {
          this.removeLobbySeat(playerId, client.sessionId);
        } else {
          this.finalizeSeatDeparture(seat, client.sessionId);
        }
      }
      return;
    }

    // Active match or Round Over
    if (consented) {
      if (this.gameState !== null) {
        this.gameState = updatePlayerConnection(this.gameState, playerId, false);
        this.broadcastPublicSync();
      }
      this.finalizeSeatDeparture(seat, client.sessionId);
      return;
    }

    seat.connectionStatus = "DISCONNECTED";
    if (this.gameState !== null) {
      this.gameState = updatePlayerConnection(this.gameState, playerId, false);
    }

    // Pause turn & bot clocks when zero humans are actively connected (e.g. phone call / app switch)
    if (!this.hasAnyConnectedHuman()) {
      this.clearTimers();
      this.turnDeadline = null;
    }

    if (this.gameState !== null) {
      this.broadcastPublicSync();
    }
    this.broadcastLobbyState();

    try {
      const reconnectedClient = await this.allowReconnection(
        client,
        RECONNECT_GRACE_SECONDS
      );
      if (this.getLifecycle() === "CLOSED") {
        return;
      }
      this.sessionToPlayerId.delete(client.sessionId);
      this.sessionToPlayerId.set(reconnectedClient.sessionId, playerId);
      seat.sessionId = reconnectedClient.sessionId;
      this.handleRejoinedClient(reconnectedClient, playerId);
    } catch {
      if (this.getLifecycle() === "CLOSED") {
        return;
      }
      this.finalizeSeatDeparture(seat, client.sessionId);
    }
  }

  public override onDispose(): void {
    this.lifecycle = "CLOSED";
    this.clearTimers();
    this.sessionToPlayerId.clear();
    this.playerIdToClient.clear();
    this.consentedLeaves.clear();
    inviteRegistry.unregister(this.roomId);
  }

  // ---------------------------------------------------------------------------
  // Message Handler Registration
  // ---------------------------------------------------------------------------
  private registerMessageHandlers(): void {
    this.onMessage(CLIENT_MESSAGE.PLAY_CARDS, (client, raw) => {
      this.handleGameplayMessage(
        client,
        CLIENT_MESSAGE.PLAY_CARDS,
        raw,
        (playerId, data) => ({
          type: "PLAY_CARDS",
          actionId: data.actionId,
          expectedRevision: data.expectedRevision,
          playerId,
          cardIds: data.cardIds,
          declareKadi: data.declareKadi
        })
      );
    });

    this.onMessage(CLIENT_MESSAGE.DRAW_CARD, (client, raw) => {
      this.handleGameplayMessage(
        client,
        CLIENT_MESSAGE.DRAW_CARD,
        raw,
        (playerId, data) => ({
          type: "DRAW_CARD",
          actionId: data.actionId,
          expectedRevision: data.expectedRevision,
          playerId
        })
      );
    });

    this.onMessage(CLIENT_MESSAGE.CHOOSE_SUIT, (client, raw) => {
      this.handleGameplayMessage(
        client,
        CLIENT_MESSAGE.CHOOSE_SUIT,
        raw,
        (playerId, data) => ({
          type: "CHOOSE_SUIT",
          actionId: data.actionId,
          expectedRevision: data.expectedRevision,
          playerId,
          suit: data.suit,
          rank: data.rank ?? null
        })
      );
    });

    this.onMessage(CLIENT_MESSAGE.DECLARE_KADI, (client, raw) => {
      this.handleGameplayMessage(
        client,
        CLIENT_MESSAGE.DECLARE_KADI,
        raw,
        (playerId, data) => ({
          type: "DECLARE_KADI",
          actionId: data.actionId,
          expectedRevision: data.expectedRevision,
          playerId
        })
      );
    });

    this.onMessage(CLIENT_MESSAGE.UPDATE_PROFILE, (client, raw) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat) return;
      if (!this.rateLimiter.allow(`${client.sessionId}:profile`, 8, 10_000)) {
        this.sendRoomError(client, "RATE_LIMITED", "Too many profile changes — slow down.");
        return;
      }
      const parsed = guardClientMessage(CLIENT_MESSAGE.UPDATE_PROFILE, raw);
      if (!parsed.ok) {
        this.sendRoomError(client, parsed.error.code, parsed.error.message);
        return;
      }

      let nicknameChanged = false;
      if (parsed.data.nickname !== undefined && parsed.data.nickname !== seat.nickname) {
        seat.nickname = parsed.data.nickname;
        nicknameChanged = true;
      }
      if (parsed.data.skinId !== undefined) {
        seat.skinId = parsed.data.skinId;
        if (this.lifecycle === "LOBBY" || this.lifecycle === "ROUND_OVER") {
          this.dedupeBotSkinsAgainstHumans();
        }
      }

      // Keep active match public player views synced if a player edits their name mid-match
      if (nicknameChanged && this.gameState !== null) {
        this.gameState = {
          ...this.gameState,
          players: this.gameState.players.map((p) =>
            p.id === seat.playerId ? { ...p, nickname: seat.nickname } : p
          )
        };
        this.broadcastPublicSync();
      }

      this.syncRoomMetadata(false);
      this.broadcastLobbyState();
    });

    this.onMessage(CLIENT_MESSAGE.SET_READY, (client, raw) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat || this.lifecycle !== "LOBBY") return;
      const parsed = guardClientMessage(CLIENT_MESSAGE.SET_READY, raw);
      if (!parsed.ok) {
        this.sendRoomError(client, parsed.error.code, parsed.error.message);
        return;
      }
      seat.isReady = parsed.data.ready;
      this.broadcastLobbyState();
    });

    this.onMessage(CLIENT_MESSAGE.UPDATE_ROOM_CONFIG, (client, raw) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat) return;
      if (!seat.isHost) {
        this.sendRoomError(client, "HOST_ONLY", "Only the room host may change rules.");
        return;
      }
      if (this.lifecycle !== "LOBBY" && this.lifecycle !== "ROUND_OVER") {
        this.sendRoomError(
          client,
          "MATCH_ALREADY_STARTED",
          "Cannot change room rules while a round is in progress."
        );
        return;
      }

      const parsed = guardClientMessage(CLIENT_MESSAGE.UPDATE_ROOM_CONFIG, raw);
      if (!parsed.ok) {
        this.sendRoomError(client, parsed.error.code, parsed.error.message);
        return;
      }

      const cfg = parsed.data;
      if (cfg.maxPlayers !== undefined) {
        const activeHumanCount = this.seats.filter(
          (s) => !s.isBot && s.connectionStatus !== "LEFT"
        ).length;
        this.maxClients = Math.min(
          MAX_ROOM_PLAYERS,
          Math.max(MIN_ROOM_PLAYERS, activeHumanCount, cfg.maxPlayers)
        );
      }
      if (cfg.preset !== undefined && cfg.preset !== "CUSTOM") {
        this.preset = cfg.preset;
        this.rules = resolveRulesConfig({
          ...GAME_MODE_PRESETS[cfg.preset].rules,
          ...cfg.rules
        });
      } else if (cfg.rules !== undefined) {
        this.preset = "CUSTOM";
        this.rules = resolveRulesConfig({ ...this.rules, ...cfg.rules });
      }
      if (cfg.startingPolicy !== undefined) this.startingPolicy = cfg.startingPolicy;
      if (cfg.turnDurationMs !== undefined) this.turnDurationMs = cfg.turnDurationMs;
      if (cfg.fillWithBots !== undefined) this.fillWithBots = cfg.fillWithBots;

      if (this.lifecycle === "LOBBY") {
        this.reconcileLobbyBotSeats();
        this.dedupeBotSkinsAgainstHumans();
      }

      this.syncRoomMetadata(false);
      this.broadcastLobbyState();
    });

    this.onMessage(CLIENT_MESSAGE.START_MATCH, (client, raw) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat) return;
      if (!seat.isHost) {
        this.sendRoomError(client, "HOST_ONLY", "Only the room host may start the match.");
        return;
      }
      const parsed = guardClientMessage(CLIENT_MESSAGE.START_MATCH, raw ?? {});
      if (!parsed.ok) {
        this.sendRoomError(client, parsed.error.code, parsed.error.message);
        return;
      }
      if (this.lifecycle !== "LOBBY") {
        this.sendRoomError(client, "MATCH_ALREADY_STARTED", "Match already started.");
        return;
      }
      this.startRound(client);
    });

    this.onMessage(CLIENT_MESSAGE.REQUEST_REMATCH, (client, raw) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat) return;
      if (!seat.isHost) {
        this.sendRoomError(client, "HOST_ONLY", "Only the room host may deal a rematch.");
        return;
      }
      const parsed = guardClientMessage(CLIENT_MESSAGE.REQUEST_REMATCH, raw ?? {});
      if (!parsed.ok) {
        this.sendRoomError(client, parsed.error.code, parsed.error.message);
        return;
      }
      if (this.lifecycle !== "ROUND_OVER") {
        this.sendRoomError(client, "MATCH_ALREADY_STARTED", "Current round is still active.");
        return;
      }
      this.startRound(client);
    });

    this.onMessage(CLIENT_MESSAGE.LEAVE_SEAT, (client) => {
      const playerId = this.sessionToPlayerId.get(client.sessionId);
      if (playerId) {
        this.consentedLeaves.add(playerId);
      }
      client.leave(CONSENTED_CLOSE_CODE);
    });

    this.onMessage(CLIENT_MESSAGE.SEND_REACTION, (client, raw) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat) return;
      if (!this.rateLimiter.allow(`${client.sessionId}:react`, 4, 5_000)) {
        this.sendRoomError(client, "RATE_LIMITED", "Too many reactions — slow down.");
        return;
      }
      const parsed = guardClientMessage(CLIENT_MESSAGE.SEND_REACTION, raw);
      if (!parsed.ok) {
        this.sendRoomError(client, parsed.error.code, parsed.error.message);
        return;
      }
      const reactionMsg: PlayerReactionMessage = {
        playerId: seat.playerId,
        emoji: parsed.data.emoji,
        sentAtMs: Date.now()
      };
      this.broadcast(SERVER_MESSAGE.PLAYER_REACTION, reactionMsg);
    });

    this.onMessage(CLIENT_MESSAGE.SYNC_REQUEST, (client) => {
      const seat = this.resolveSeatForClient(client);
      if (!seat) return;
      this.sendFullResyncToClient(client, seat.playerId);
    });
  }

  // ---------------------------------------------------------------------------
  // Live Lobby Bot Seat Reconciliation (Strictly Standard Bot Skins Only)
  // ---------------------------------------------------------------------------
  private findLastBotIndex(): number {
    for (let i = this.seats.length - 1; i >= 0; i -= 1) {
      if (this.seats[i]?.isBot) return i;
    }
    return -1;
  }

  /**
   * Keeps bot character seats synced live inside the lobby whenever `fillWithBots`
   * is enabled and at least one live human is seated, preserving existing bots'
   * identities/wins and trimming cleanly when real friends join or `maxPlayers` shrinks.
   */
  private reconcileLobbyBotSeats(): void {
    const targetSeats = Math.max(
      MIN_ROOM_PLAYERS,
      Math.min(MAX_ROOM_PLAYERS, this.maxClients)
    );

    if (!this.fillWithBots || !this.hasAnyLiveHuman()) {
      for (let i = this.seats.length - 1; i >= 0; i -= 1) {
        if (this.seats[i]?.isBot) {
          this.seats.splice(i, 1);
        }
      }
      this.reindexSeats();
      return;
    }

    // Trim excess bots if total seats exceed maxPlayers
    while (this.seats.length > targetSeats) {
      const botIdx = this.findLastBotIndex();
      if (botIdx === -1) break;
      this.seats.splice(botIdx, 1);
    }

    // Fill open spaces with distinct standard bot skins (never personal signature skins)
    let cursor = 0;
    while (this.seats.length < targetSeats) {
      const usedNames = new Set(this.seats.map((s) => s.nickname));
      const usedSkins = new Set(this.seats.map((s) => s.skinId));

      const nickname =
        BOT_NAMES.find((name) => !usedNames.has(name)) ??
        `Bot #${this.seats.length + 1}`;
      const skin =
        BOT_CHARACTER_SKIN_IDS.find((id) => !usedSkins.has(id)) ??
        BOT_CHARACTER_SKIN_IDS[
          (this.seats.length + cursor) % BOT_CHARACTER_SKIN_IDS.length
        ]!;

      this.seats.push({
        playerId: generatePlayerId(),
        seatIndex: this.seats.length,
        nickname,
        skinId: skin,
        isHost: false,
        isReady: true,
        isBot: true,
        connectionStatus: "CONNECTED",
        wins: 0,
        sessionId: null
      });
      cursor += 1;
    }

    this.reindexSeats();
  }

  /**
   * Reassigns any bot whose skin collides with a human player (or falls outside the
   * standard bot pool) whenever an unused standard skin is available.
   */
  private dedupeBotSkinsAgainstHumans(): void {
    const humanSkins = new Set(
      this.seats.filter((s) => !s.isBot).map((s) => s.skinId)
    );
    const takenSkins = new Set<SharedCharacterSkinId>(humanSkins);

    for (const seat of this.seats) {
      if (!seat.isBot) continue;
      if (!BOT_SKIN_SET.has(seat.skinId) || takenSkins.has(seat.skinId)) {
        const freeSkin =
          BOT_CHARACTER_SKIN_IDS.find((id) => !takenSkins.has(id)) ??
          BOT_CHARACTER_SKIN_IDS[seat.seatIndex % BOT_CHARACTER_SKIN_IDS.length]!;
        seat.skinId = freeSkin;
      }
      takenSkins.add(seat.skinId);
    }
  }

  // ---------------------------------------------------------------------------
  // Authoritative Round Start & Action Execution
  // ---------------------------------------------------------------------------
  private startRound(requestingClient: Client): void {
    // Strip permanently departed humans before dealing a fresh round
    for (let i = this.seats.length - 1; i >= 0; i -= 1) {
      if (this.seats[i]?.connectionStatus === "LEFT") {
        this.seats.splice(i, 1);
      }
    }

    const activeHumans = this.seats.filter(
      (s) => !s.isBot && s.connectionStatus === "CONNECTED"
    );
    if (activeHumans.length === 0) {
      this.sendRoomError(
        requestingClient,
        "NOT_ENOUGH_PLAYERS",
        "No connected players available to start the round."
      );
      return;
    }

    this.reconcileLobbyBotSeats();
    this.dedupeBotSkinsAgainstHumans();

    if (!this.fillWithBots && activeHumans.length < MIN_ROOM_PLAYERS) {
      this.sendRoomError(
        requestingClient,
        "NOT_ENOUGH_PLAYERS",
        `Need at least ${MIN_ROOM_PLAYERS} players (or enable Fill With Bots) to deal.`
      );
      return;
    }

    if (this.seats.length < MIN_ROOM_PLAYERS) {
      this.sendRoomError(
        requestingClient,
        "NOT_ENOUGH_PLAYERS",
        `Need at least ${MIN_ROOM_PLAYERS} seated players to start.`
      );
      return;
    }

    this.reindexSeats();
    this.clearTimers();

    let freshState = createGame({
      players: this.seats.map((s) => ({ id: s.playerId, nickname: s.nickname })),
      random: this.cryptoRandom,
      startingPlayerPolicy: this.startingPolicy,
      startingPlayerIndex: 0,
      previousStartingPlayerIndex: this.previousStartingPlayerIndex,
      rules: this.rules
    });

    // Reflect any human seat currently inside its 60s reconnection grace window
    for (const seat of this.seats) {
      if (!seat.isBot && seat.connectionStatus !== "CONNECTED") {
        freshState = updatePlayerConnection(freshState, seat.playerId, false);
      }
    }

    this.previousStartingPlayerIndex = freshState.currentPlayerIndex;
    this.gameState = freshState;
    this.lifecycle = "IN_PROGRESS";

    void this.lock().catch(() => {});

    this.armTurnDeadline();
    this.syncRoomMetadata(false);
    this.broadcastLobbyState();
    this.broadcastPublicSync();
    this.sendPrivateHandsToAllHumans();
    this.scheduleBotTurnIfNeeded();
  }

  private handleGameplayMessage<
    K extends
      | typeof CLIENT_MESSAGE.PLAY_CARDS
      | typeof CLIENT_MESSAGE.DRAW_CARD
      | typeof CLIENT_MESSAGE.CHOOSE_SUIT
      | typeof CLIENT_MESSAGE.DECLARE_KADI
  >(
    client: Client,
    type: K,
    raw: unknown,
    toAction: (playerId: string, data: ClientPayloadMap[K]) => GameAction
  ): void {
    const seat = this.resolveSeatForClient(client);
    if (!seat) return;

    if (!this.rateLimiter.allow(`${client.sessionId}:act`, 12, 2_000)) {
      this.sendRoomError(client, "RATE_LIMITED", "Too many actions sent too quickly.");
      return;
    }

    const parsed = guardClientMessage(type, raw);
    if (!parsed.ok) {
      this.sendRoomError(client, parsed.error.code, parsed.error.message);
      return;
    }

    if (this.gameState === null || this.lifecycle !== "IN_PROGRESS") {
      const ack: ActionAckMessage = {
        status: "REJECTED",
        actionId: parsed.data.actionId,
        currentRevision: this.gameState?.revision ?? 0,
        errorCode: "INVALID_PHASE",
        errorMessage: "No active round is currently in progress.",
        idempotentReplay: false
      };
      client.send(SERVER_MESSAGE.ACTION_ACK, ack);
      return;
    }

    const action = toAction(seat.playerId, parsed.data);
    this.commitAuthoritativeAction(action, client);
  }

  private commitAuthoritativeAction(
    action: GameAction,
    submittingClient: Client | null
  ): void {
    if (this.gameState === null || this.lifecycle !== "IN_PROGRESS") return;

    const result = applyAction(this.gameState, action, {
      random: this.cryptoRandom
    });

    const nowMs = Date.now();

    if (!result.ok) {
      if (submittingClient) {
        const rejectAck: ActionAckMessage = {
          status: "REJECTED",
          actionId: action.actionId,
          currentRevision: this.gameState.revision,
          errorCode: result.code,
          errorMessage: result.message,
          idempotentReplay: result.idempotentReplay
        };
        submittingClient.send(SERVER_MESSAGE.ACTION_ACK, rejectAck);
      }
      return;
    }

    this.gameState = result.state;
    const wireEvents = DomainEventSchema.array().parse(result.events);

    if (result.idempotentReplay) {
      if (submittingClient) {
        const replayAck: ActionAckMessage = {
          status: "ACCEPTED",
          actionId: action.actionId,
          committedRevision: result.committedRevision,
          idempotentReplay: true,
          events: wireEvents,
          turnDeadline: this.turnDeadline,
          serverNowMs: nowMs
        };
        submittingClient.send(SERVER_MESSAGE.ACTION_ACK, replayAck);
      }
      return;
    }

    if (result.state.phase === "ROUND_OVER") {
      this.lifecycle = "ROUND_OVER";
      this.clearTimers();
      this.turnDeadline = null;
      if (result.state.winnerId !== null) {
        const winnerSeat = this.seats.find((s) => s.playerId === result.state.winnerId);
        if (winnerSeat) {
          winnerSeat.wins += 1;
        }
      }
    } else {
      this.armTurnDeadline();
    }

    this.syncRoomMetadata(false);

    if (submittingClient) {
      const acceptAck: ActionAckMessage = {
        status: "ACCEPTED",
        actionId: action.actionId,
        committedRevision: result.committedRevision,
        idempotentReplay: false,
        events: wireEvents,
        turnDeadline: this.turnDeadline,
        serverNowMs: nowMs
      };
      submittingClient.send(SERVER_MESSAGE.ACTION_ACK, acceptAck);
    }

    const eventsMsg: GameEventsMessage = {
      committedRevision: result.committedRevision,
      actorPlayerId: action.playerId,
      events: wireEvents,
      turnDeadline: this.turnDeadline,
      serverNowMs: nowMs
    };
    this.broadcast(SERVER_MESSAGE.GAME_EVENTS, eventsMsg);
    this.broadcastPublicSync();
    this.sendPrivateHandsToAllHumans();

    if (this.lifecycle === "ROUND_OVER") {
      this.broadcastLobbyState();
    } else {
      this.scheduleBotTurnIfNeeded();
    }
  }

  // ---------------------------------------------------------------------------
  // Server-Authoritative Turn Deadlines & Bot Scheduler
  // ---------------------------------------------------------------------------
  private armTurnDeadline(): void {
    if (this.turnTimer !== null) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }

    if (
      this.gameState === null ||
      this.gameState.phase === "ROUND_OVER" ||
      this.lifecycle !== "IN_PROGRESS" ||
      !this.hasAnyConnectedHuman()
    ) {
      this.turnDeadline = null;
      return;
    }

    const activePlayerId =
      this.gameState.phase === "CHOOSING_SUIT" && this.gameState.pendingSuitChoice !== null
        ? this.gameState.pendingSuitChoice.playerId
        : getCurrentPlayer(this.gameState).id;

    const activeSeat = this.seats.find((s) => s.playerId === activePlayerId);
    const effectiveTimeoutMs =
      activeSeat?.connectionStatus === "LEFT"
        ? LEFT_PLAYER_AUTOPLAY_MS
        : this.turnDurationMs;

    const nowMs = Date.now();
    const expectedRevision = this.gameState.revision;

    this.turnDeadline = {
      turnPlayerId: activePlayerId,
      revision: expectedRevision,
      startedAtMs: nowMs,
      deadlineAtMs: nowMs + effectiveTimeoutMs,
      durationMs: this.turnDurationMs
    };

    this.turnTimer = setTimeout(() => {
      this.handleTurnTimeout(activePlayerId, expectedRevision);
    }, effectiveTimeoutMs);
  }

  private handleTurnTimeout(expectedPlayerId: string, expectedRevision: number): void {
    this.turnTimer = null;

    if (
      this.gameState === null ||
      this.lifecycle !== "IN_PROGRESS" ||
      this.gameState.revision !== expectedRevision ||
      !this.hasAnyConnectedHuman()
    ) {
      return;
    }

    // Cancel any queued bot move before committing an authoritative timeout action
    if (this.botTimer !== null) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }

    const autoAction: GameAction =
      this.gameState.phase === "CHOOSING_SUIT" &&
      this.gameState.pendingSuitChoice?.playerId === expectedPlayerId
        ? {
            type: "CHOOSE_SUIT",
            actionId: generateServerActionId("timeout_suit"),
            expectedRevision,
            playerId: expectedPlayerId,
            suit: this.gameState.activeSuit,
            rank: null
          }
        : {
            type: "DRAW_CARD",
            actionId: generateServerActionId("timeout_draw"),
            expectedRevision,
            playerId: expectedPlayerId
          };

    const prevRevision = this.gameState.revision;
    this.commitAuthoritativeAction(autoAction, null);

    if (this.gameState !== null && this.gameState.revision > prevRevision) {
      const timeoutMsg: TurnTimeoutMessage = {
        playerId: expectedPlayerId,
        committedRevision: this.gameState.revision,
        autoAction: autoAction.type === "CHOOSE_SUIT" ? "CHOOSE_SUIT" : "DRAW_CARD",
        serverNowMs: Date.now()
      };
      this.broadcast(SERVER_MESSAGE.TURN_TIMEOUT, timeoutMsg);
    }
  }

  private scheduleBotTurnIfNeeded(): void {
    if (this.botTimer !== null) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }

    if (
      this.gameState === null ||
      this.lifecycle !== "IN_PROGRESS" ||
      !this.hasAnyConnectedHuman()
    ) {
      return;
    }

    const botIds = new Set(this.seats.filter((s) => s.isBot).map((s) => s.playerId));
    if (botIds.size === 0) return;

    const botAction = computeServerBotAction(this.gameState, botIds);
    if (!botAction) return;

    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (this.lifecycle !== "IN_PROGRESS" || !this.hasAnyConnectedHuman()) {
        return;
      }
      this.commitAuthoritativeAction(botAction, null);
    }, BOT_THINK_DELAY_MS);
  }

  // ---------------------------------------------------------------------------
  // Reconnection, Departure, Sync & Room Helpers
  // ---------------------------------------------------------------------------
  private handleRejoinedClient(client: Client, playerId: string): void {
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return;

    seat.connectionStatus = "CONNECTED";
    seat.sessionId = client.sessionId;
    this.playerIdToClient.set(playerId, client);

    if (this.gameState !== null) {
      this.gameState = updatePlayerConnection(this.gameState, playerId, true);
    }

    // Resume turn & bot timers cleanly if the match was paused while all humans were away
    if (
      this.lifecycle === "IN_PROGRESS" &&
      this.gameState !== null &&
      this.gameState.phase !== "ROUND_OVER" &&
      this.turnTimer === null
    ) {
      this.armTurnDeadline();
      this.scheduleBotTurnIfNeeded();
    }

    this.sendSessionWelcome(client, playerId);
    this.syncRoomMetadata(false);
    this.broadcastLobbyState();
    if (this.gameState !== null) {
      this.broadcastPublicSync();
      client.send(
        SERVER_MESSAGE.PRIVATE_HAND_SYNC,
        buildValidatedPrivateSync(this.gameState, playerId)
      );
    }
  }

  private finalizeSeatDeparture(seat: InternalSeat, sessionId: string): void {
    seat.connectionStatus = "LEFT";
    seat.sessionId = null;
    this.sessionToPlayerId.delete(sessionId);
    this.rateLimiter.clearPrefix(sessionId);

    this.transferHostIfNeeded(seat);
    this.syncRoomMetadata(false);
    this.broadcastLobbyState();

    if (!this.hasAnyConnectedHuman()) {
      this.clearTimers();
      this.turnDeadline = null;
      return;
    }

    if (
      this.lifecycle === "IN_PROGRESS" &&
      this.turnDeadline?.turnPlayerId === seat.playerId
    ) {
      this.armTurnDeadline();
    }
  }

  private removeLobbySeat(playerId: string, sessionId: string): void {
    const idx = this.seats.findIndex((s) => s.playerId === playerId);
    if (idx !== -1) {
      const removed = this.seats.splice(idx, 1)[0];
      if (removed) {
        this.transferHostIfNeeded(removed);
      }
      this.reconcileLobbyBotSeats();
      this.dedupeBotSkinsAgainstHumans();
    }
    this.sessionToPlayerId.delete(sessionId);
    this.rateLimiter.clearPrefix(sessionId);
    this.syncRoomMetadata(false);
    this.broadcastLobbyState();
  }

  private transferHostIfNeeded(departedSeat: InternalSeat): void {
    if (!departedSeat.isHost) return;
    departedSeat.isHost = false;

    const nextHost =
      this.seats.find(
        (s) =>
          !s.isBot &&
          s.playerId !== departedSeat.playerId &&
          s.connectionStatus === "CONNECTED"
      ) ??
      this.seats.find(
        (s) =>
          !s.isBot &&
          s.playerId !== departedSeat.playerId &&
          s.connectionStatus === "DISCONNECTED"
      );

    if (nextHost) {
      nextHost.isHost = true;
      nextHost.isReady = true;
    }
  }

  private getLifecycle(): RoomLifecyclePhase {
    return this.lifecycle;
  }

  private hasAnyLiveHuman(): boolean {
    return this.seats.some((s) => !s.isBot && s.connectionStatus !== "LEFT");
  }

  private hasAnyConnectedHuman(): boolean {
    return this.seats.some((s) => !s.isBot && s.connectionStatus === "CONNECTED");
  }

  private sendSessionWelcome(client: Client, playerId: string): void {
    const msg: SessionWelcomeMessage = {
      protocolVersion: PROTOCOL_VERSION,
      engineVersion: SHARED_ENGINE_VERSION,
      rulesetVersion: SHARED_RULESET_VERSION,
      roomId: this.roomId,
      inviteCode: this.inviteCode,
      playerId,
      sessionId: client.sessionId,
      reconnectionToken:
        client.reconnectionToken || `${this.roomId}:${client.sessionId}`,
      serverNowMs: Date.now()
    };
    client.send(SERVER_MESSAGE.SESSION_WELCOME, msg);
  }

  private sendFullResyncToClient(client: Client, playerId: string): void {
    client.send(SERVER_MESSAGE.LOBBY_STATE, this.buildLobbyStateMessage());
    if (this.gameState !== null) {
      client.send(
        SERVER_MESSAGE.PUBLIC_STATE_SYNC,
        buildValidatedPublicSync(this.gameState, this.turnDeadline)
      );
      client.send(
        SERVER_MESSAGE.PRIVATE_HAND_SYNC,
        buildValidatedPrivateSync(this.gameState, playerId)
      );
    }
  }

  private buildLobbyStateMessage(): LobbyStateMessage {
    const host = this.seats.find((s) => s.isHost) ?? this.seats[0];
    const seats: LobbySeat[] = this.seats.map((s) => ({
      playerId: s.playerId,
      seatIndex: s.seatIndex,
      nickname: s.nickname,
      skinId: s.skinId,
      isHost: s.isHost,
      isReady: s.isReady,
      isBot: s.isBot,
      connectionStatus: s.connectionStatus,
      wins: s.wins
    }));

    return {
      roomId: this.roomId,
      inviteCode: this.inviteCode,
      lifecycle: this.lifecycle,
      visibility: this.visibility,
      hostPlayerId: host?.playerId ?? "",
      maxPlayers: this.maxClients,
      preset: this.preset,
      rules: this.rules,
      startingPolicy: this.startingPolicy,
      turnDurationMs: this.turnDurationMs,
      fillWithBots: this.fillWithBots,
      seats,
      serverNowMs: Date.now()
    };
  }

  private broadcastLobbyState(): void {
    this.broadcast(SERVER_MESSAGE.LOBBY_STATE, this.buildLobbyStateMessage());
  }

  private broadcastPublicSync(): void {
    if (this.gameState === null) return;
    const msg = buildValidatedPublicSync(this.gameState, this.turnDeadline);
    this.broadcast(SERVER_MESSAGE.PUBLIC_STATE_SYNC, msg);
  }

  private sendPrivateHandsToAllHumans(): void {
    if (this.gameState === null) return;
    const nowMs = Date.now();
    for (const seat of this.seats) {
      if (seat.isBot) continue;
      const client = this.playerIdToClient.get(seat.playerId);
      if (!client) continue;
      client.send(
        SERVER_MESSAGE.PRIVATE_HAND_SYNC,
        buildValidatedPrivateSync(this.gameState, seat.playerId, nowMs)
      );
    }
  }

  private syncRoomMetadata(initial: boolean): void {
    const host = this.seats.find((s) => s.isHost) ?? this.seats[0];
    // During LOBBY report human seat count so bot-filled public rooms remain open to friends
    const listedPlayerCount =
      this.lifecycle === "LOBBY"
        ? this.seats.filter((s) => !s.isBot && s.connectionStatus !== "LEFT").length
        : this.seats.filter((s) => s.connectionStatus !== "LEFT").length;

    const meta: RoomMetadata = {
      inviteCode: this.inviteCode,
      hostNickname: host?.nickname ?? "Host",
      preset: this.preset,
      visibility: this.visibility,
      lifecycle: this.lifecycle,
      playerCount: listedPlayerCount,
      maxPlayers: this.maxClients,
      startingPolicy: this.startingPolicy,
      protocolVersion: PROTOCOL_VERSION,
      engineVersion: SHARED_ENGINE_VERSION,
      rulesetVersion: SHARED_RULESET_VERSION
    };

    syncPublicSchemaState({
      schema: this.state,
      roomId: this.roomId,
      inviteCode: this.inviteCode,
      lifecycle: this.lifecycle,
      hostPlayerId: host?.playerId ?? "",
      gameState: this.gameState,
      turnDeadline: this.turnDeadline
    });

    if (initial) {
      inviteRegistry.register(this.roomId, this.inviteCode, meta);
    } else {
      inviteRegistry.updateMetadata(this.roomId, meta);
    }

    void this.setMetadata(meta).catch(() => {});
  }

  private resolveSeatForClient(client: Client): InternalSeat | null {
    const playerId = this.sessionToPlayerId.get(client.sessionId);
    if (!playerId) {
      this.sendRoomError(client, "UNAUTHORIZED", "Unrecognized room session.");
      return null;
    }
    const seat = this.seats.find((s) => s.playerId === playerId) ?? null;
    if (!seat) {
      this.sendRoomError(client, "UNAUTHORIZED", "Seat not found for session.");
      return null;
    }
    return seat;
  }

  private sendRoomError(
    client: Client,
    code: RoomErrorCode,
    message: string
  ): void {
    client.send(SERVER_MESSAGE.ROOM_ERROR, { code, message });
  }

  private reindexSeats(): void {
    this.seats.forEach((s, idx) => {
      s.seatIndex = idx;
    });
  }

  private clearTimers(): void {
    if (this.turnTimer !== null) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    if (this.botTimer !== null) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }
}