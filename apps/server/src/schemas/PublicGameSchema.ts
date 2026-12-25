import { Schema, defineTypes } from "@colyseus/schema";

/**
 * Compact Colyseus v5 synchronized room summary.
 * Contains ONLY public metadata (never drawPile, discardPile, or private hands).
 * Full typed game snapshots and per-socket private hands travel over strict Zod messages.
 */
export class PublicGameSchema extends Schema {
  declare roomId: string;
  declare inviteCode: string;
  declare lifecycle: string;
  declare hostPlayerId: string;
  declare revision: number;
  declare phase: string;
  declare currentPlayerId: string;
  declare activeSuit: string;
  declare direction: number;
  declare drawPileCount: number;
  declare discardCount: number;
  declare deckCycle: number;
  declare pendingBombCount: number;
  declare winnerId: string;
  declare turnDeadlineAtMs: number;

  public constructor() {
    super();
    this.roomId = "";
    this.inviteCode = "";
    this.lifecycle = "LOBBY";
    this.hostPlayerId = "";
    this.revision = 0;
    this.phase = "PLAYING";
    this.currentPlayerId = "";
    this.activeSuit = "SPADES";
    this.direction = 1;
    this.drawPileCount = 54;
    this.discardCount = 0;
    this.deckCycle = 1;
    this.pendingBombCount = 0;
    this.winnerId = "";
    this.turnDeadlineAtMs = 0;
  }
}

defineTypes(PublicGameSchema, {
  roomId: "string",
  inviteCode: "string",
  lifecycle: "string",
  hostPlayerId: "string",
  revision: "number",
  phase: "string",
  currentPlayerId: "string",
  activeSuit: "string",
  direction: "number",
  drawPileCount: "number",
  discardCount: "number",
  deckCycle: "number",
  pendingBombCount: "number",
  winnerId: "string",
  turnDeadlineAtMs: "number"
});