import type { DomainEvent } from "@kadi/game-engine";

export type SoundEffectName =
  | "card-flick"
  | "card-land"
  | "card-draw"
  | "deck-reshuffle"
  | "intro-tick"
  | "intro-reveal"
  | "combo-sequence"
  | "bomb-impact"
  | "bomb-block"
  | "jump"
  | "kickback"
  | "request-lock"
  | "kadi-declaration"
  | "victory"
  | "error";

/**
 * Procedural Web Audio synthesizer for KADI — zero external audio dependencies.
 * Unlocks safely on first user gesture and respects mute, volume, and haptics settings.
 */
export class AudioDirector {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.65;
  private hapticsEnabled = true;

  public unlock(): void {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (this.ctx === null) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled || typeof navigator === "undefined") return;
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null;
    this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return null;
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    const scaledPeak = gainPeak * this.volume;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + Math.min(0.015, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(
    durationSec: number,
    filterFreq: number,
    gainPeak: number,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    const scaled = gainPeak * this.volume;
    gain.gain.setValueAtTime(scaled, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  public play(effect: SoundEffectName, comboCount = 1): void {
    switch (effect) {
      case "card-flick":
        this.playNoiseBurst(0.055, 2100, 0.16);
        this.playTone(540, 720, 0.05, "triangle", 0.08);
        break;

      case "card-land":
        this.playNoiseBurst(0.065, 650, 0.22);
        this.playTone(170, 72, 0.08, "sine", 0.18);
        this.vibrate(12);
        break;

      case "card-draw":
        this.playNoiseBurst(0.075, 1500, 0.15);
        this.playTone(320, 460, 0.07, "triangle", 0.07);
        break;

      case "deck-reshuffle": {
        for (let i = 0; i < 6; i += 1) {
          this.playNoiseBurst(0.032, 1650 + i * 190, 0.14, i * 0.042);
        }
        this.playTone(440, 660, 0.14, "triangle", 0.09, 0.2);
        this.vibrate([10, 25, 10]);
        break;
      }

      case "intro-tick":
        this.playTone(620 + (comboCount % 4) * 55, 760, 0.045, "triangle", 0.08);
        break;

      case "intro-reveal":
        this.playTone(440, 440, 0.22, "triangle", 0.13, 0);
        this.playTone(554.37, 554.37, 0.24, "triangle", 0.14, 0.06);
        this.playTone(659.25, 659.25, 0.34, "sine", 0.16, 0.12);
        this.vibrate([14, 24, 18]);
        break;

      case "combo-sequence": {
        const steps = Math.min(5, Math.max(2, comboCount));
        const baseNotes = [392, 466.16, 523.25, 622.25, 783.99];
        for (let i = 0; i < steps; i += 1) {
          const delay = i * 0.085;
          this.playNoiseBurst(0.05, 820 + i * 240, 0.2, delay);
          this.playTone(
            baseNotes[i] ?? 587.33,
            (baseNotes[i] ?? 587.33) * 1.04,
            0.13,
            "triangle",
            0.14,
            delay
          );
        }
        this.vibrate([12, 40, 16]);
        break;
      }

      case "bomb-impact":
        this.playTone(135, 36, 0.34, "sawtooth", 0.26);
        this.playTone(92, 28, 0.42, "sine", 0.34);
        this.playNoiseBurst(0.24, 340, 0.3, 0.02);
        this.vibrate([30, 35, 45]);
        break;

      case "bomb-block":
        this.playTone(523.25, 1046.5, 0.22, "triangle", 0.18);
        this.playTone(783.99, 1567.98, 0.28, "sine", 0.15, 0.05);
        this.playNoiseBurst(0.11, 3200, 0.14, 0.03);
        this.vibrate(20);
        break;

      case "request-lock":
        this.playTone(440, 659.25, 0.18, "triangle", 0.15);
        this.playTone(659.25, 987.77, 0.22, "sine", 0.14, 0.07);
        this.vibrate(18);
        break;

      case "jump":
        this.playTone(340, 880, 0.16, "sine", 0.15);
        this.playTone(510, 1180, 0.14, "triangle", 0.11, 0.05);
        break;

      case "kickback":
        this.playTone(640, 260, 0.14, "triangle", 0.15);
        this.playTone(260, 720, 0.16, "triangle", 0.15, 0.11);
        break;

      case "kadi-declaration":
        this.playTone(440, 440, 0.45, "triangle", 0.16, 0);
        this.playTone(554.37, 554.37, 0.45, "triangle", 0.15, 0.05);
        this.playTone(659.25, 659.25, 0.55, "sine", 0.18, 0.1);
        this.playTone(880, 880, 0.65, "sine", 0.16, 0.15);
        this.vibrate([22, 30, 35]);
        break;

      case "victory": {
        const fanfare = [523.25, 659.25, 783.99, 1046.5];
        fanfare.forEach((freq, idx) => {
          this.playTone(freq, freq, 0.42, "triangle", 0.17, idx * 0.11);
        });
        this.playTone(1046.5, 1046.5, 0.8, "sine", 0.18, 0.44);
        this.vibrate([25, 45, 25, 45, 60]);
        break;
      }

      case "error":
        this.playTone(210, 145, 0.14, "sawtooth", 0.12);
        break;
    }
  }

  public playFromEvents(events: readonly DomainEvent[]): void {
    for (const evt of events) {
      switch (evt.type) {
        case "CARDS_PLAYED":
          if (evt.cards.length > 1) {
            this.play("combo-sequence", evt.cards.length);
          } else {
            this.play("card-land");
          }
          break;
        case "CARDS_DRAWN":
          if (evt.count > 0) {
            this.play("card-draw");
          }
          break;
        case "DECK_RESHUFFLED":
          this.play("deck-reshuffle");
          break;
        case "BOMB_APPLIED":
          this.play("bomb-impact");
          break;
        case "BOMB_BLOCKED":
          this.play("bomb-block");
          break;
        case "BOMB_REDIRECTED":
          this.play(evt.method === "KICKBACK" ? "kickback" : "jump");
          break;
        case "REQUEST_COUNTERED":
          this.play("bomb-block");
          break;
        case "SUIT_CHANGED":
          if (evt.requestedRank) {
            this.play("request-lock");
          }
          break;
        case "PLAYERS_SKIPPED":
          this.play("jump");
          break;
        case "DIRECTION_REVERSED":
          this.play("kickback");
          break;
        case "KADI_DECLARED":
          this.play("kadi-declaration");
          break;
        case "ROUND_WON":
          this.play("victory");
          break;
        default:
          break;
      }
    }
  }
}

export const audioDirector = new AudioDirector();