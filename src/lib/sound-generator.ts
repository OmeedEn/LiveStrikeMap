// LiveStrikeMap - Tactical Sound Generator
// Programmatic Web Audio API sound alerts with 5 severity tiers.
// No audio files required -- all sounds are synthesized in real-time.

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SeverityTier = "critical" | "high" | "medium" | "low" | "info";

/** Ordered from most severe to least severe. */
export const SEVERITY_ORDER: SeverityTier[] = [
  "critical",
  "high",
  "medium",
  "low",
  "info",
];

/** Human-readable labels for each tier. */
export const SEVERITY_LABELS: Record<SeverityTier, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};

// ---------------------------------------------------------------------------
// TacticalSoundGenerator
// ---------------------------------------------------------------------------

export class TacticalSoundGenerator {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private _volume = 0.5;
  private _muted = true; // Muted by default
  private cooldowns: Map<SeverityTier, number> = new Map();

  /** Cooldown period per severity tier in milliseconds. */
  private static readonly COOLDOWN_MS = 10_000;

  // -------------------------------------------------------------------------
  // Initialization
  // -------------------------------------------------------------------------

  /**
   * Lazily initialise the AudioContext. Must be called from a user gesture
   * (click/tap) the first time to satisfy browser autoplay policies.
   */
  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === "closed") {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._muted ? 0 : this._volume;
      this.masterGain.connect(this.ctx.destination);
    }

    // Resume if suspended (browser autoplay policy)
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    return this.ctx;
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  get volume(): number {
    return this._volume;
  }

  set volume(v: number) {
    this._volume = Math.max(0, Math.min(1, v));
    if (this.masterGain) {
      this.masterGain.gain.value = this._muted ? 0 : this._volume;
    }
  }

  get muted(): boolean {
    return this._muted;
  }

  set muted(m: boolean) {
    this._muted = m;
    if (this.masterGain) {
      this.masterGain.gain.value = m ? 0 : this._volume;
    }
  }

  /** Toggle mute state and return the new state. */
  toggleMute(): boolean {
    this.muted = !this._muted;
    return this._muted;
  }

  /**
   * Play the sound for the given severity tier.
   * Returns `true` if the sound was played, `false` if on cooldown or muted.
   */
  play(tier: SeverityTier): boolean {
    if (this._muted) return false;

    // Check cooldown
    const now = Date.now();
    const lastPlayed = this.cooldowns.get(tier) ?? 0;
    if (now - lastPlayed < TacticalSoundGenerator.COOLDOWN_MS) {
      return false;
    }

    this.cooldowns.set(tier, now);

    const ctx = this.ensureContext();

    switch (tier) {
      case "critical":
        this.playCritical(ctx);
        break;
      case "high":
        this.playHigh(ctx);
        break;
      case "medium":
        this.playMedium(ctx);
        break;
      case "low":
        this.playLow(ctx);
        break;
      case "info":
        this.playInfo(ctx);
        break;
    }

    return true;
  }

  /**
   * Force-play a sound for testing (bypasses cooldown, ignores mute).
   */
  testPlay(tier: SeverityTier): void {
    const ctx = this.ensureContext();

    // Temporarily ensure master gain is audible for test
    if (this.masterGain) {
      const prevGain = this.masterGain.gain.value;
      this.masterGain.gain.value = this._volume || 0.5;

      switch (tier) {
        case "critical":
          this.playCritical(ctx);
          break;
        case "high":
          this.playHigh(ctx);
          break;
        case "medium":
          this.playMedium(ctx);
          break;
        case "low":
          this.playLow(ctx);
          break;
        case "info":
          this.playInfo(ctx);
          break;
      }

      // Restore original gain after sound finishes (max sound duration ~1s)
      setTimeout(() => {
        if (this.masterGain) {
          this.masterGain.gain.value = prevGain;
        }
      }, 1200);
    }
  }

  /** Dispose of the audio context. */
  dispose(): void {
    if (this.ctx && this.ctx.state !== "closed") {
      this.ctx.close();
    }
    this.ctx = null;
    this.masterGain = null;
    this.cooldowns.clear();
  }

  // -------------------------------------------------------------------------
  // Sound synthesis helpers
  // -------------------------------------------------------------------------

  /**
   * Create an oscillator connected through a gain envelope to the master bus.
   * Returns both nodes so the caller can schedule parameters.
   */
  private createTone(
    ctx: AudioContext,
    type: OscillatorType,
    frequency: number,
    startTime: number,
    duration: number,
    attackMs = 10,
    releaseMs = 30
  ): { osc: OscillatorNode; gain: GainNode } {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.value = frequency;

    // Smooth envelope: attack -> sustain -> release
    const attackSec = attackMs / 1000;
    const releaseSec = releaseMs / 1000;

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(1, startTime + attackSec);
    gain.gain.setValueAtTime(1, startTime + duration - releaseSec);
    gain.gain.linearRampToValueAtTime(0, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(startTime);
    osc.stop(startTime + duration);

    return { osc, gain };
  }

  // -------------------------------------------------------------------------
  // Severity-specific sound patterns
  // -------------------------------------------------------------------------

  /**
   * CRITICAL: Alternating 880/660Hz siren, 3 cycles, 150ms each.
   * Total duration: ~900ms
   */
  private playCritical(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const cycleDuration = 0.15; // 150ms

    for (let i = 0; i < 3; i++) {
      const offset = i * cycleDuration * 2;
      // High tone
      this.createTone(ctx, "sawtooth", 880, now + offset, cycleDuration, 5, 15);
      // Low tone
      this.createTone(
        ctx,
        "sawtooth",
        660,
        now + offset + cycleDuration,
        cycleDuration,
        5,
        15
      );
    }
  }

  /**
   * HIGH: Ascending triple beep (440 -> 660 -> 880Hz), 100ms each.
   * Total duration: ~400ms
   */
  private playHigh(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const toneDuration = 0.1; // 100ms
    const gap = 0.03; // 30ms gap between beeps

    const frequencies = [440, 660, 880];
    frequencies.forEach((freq, i) => {
      const offset = i * (toneDuration + gap);
      this.createTone(ctx, "square", freq, now + offset, toneDuration, 5, 20);
    });
  }

  /**
   * MEDIUM: Double tone (440Hz + 660Hz), 200ms each.
   * Total duration: ~500ms
   */
  private playMedium(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const toneDuration = 0.2; // 200ms
    const gap = 0.1; // 100ms gap

    this.createTone(ctx, "triangle", 440, now, toneDuration, 10, 30);
    this.createTone(
      ctx,
      "triangle",
      660,
      now + toneDuration + gap,
      toneDuration,
      10,
      30
    );
  }

  /**
   * LOW: Single chime (880Hz sine wave), 300ms, gentle decay.
   * Total duration: ~300ms
   */
  private playLow(ctx: AudioContext): void {
    const now = ctx.currentTime;
    this.createTone(ctx, "sine", 880, now, 0.3, 10, 150);
  }

  /**
   * INFO: Subtle tick (1200Hz), 50ms, very short.
   * Total duration: ~50ms
   */
  private playInfo(ctx: AudioContext): void {
    const now = ctx.currentTime;
    this.createTone(ctx, "sine", 1200, now, 0.05, 3, 20);
  }
}

// ---------------------------------------------------------------------------
// Singleton instance
// ---------------------------------------------------------------------------

let instance: TacticalSoundGenerator | null = null;

/**
 * Get the singleton TacticalSoundGenerator instance.
 * Safe to call on the server -- returns a no-op instance that will
 * initialise the AudioContext lazily on first play.
 */
export function getSoundGenerator(): TacticalSoundGenerator {
  if (!instance) {
    instance = new TacticalSoundGenerator();
  }
  return instance;
}
