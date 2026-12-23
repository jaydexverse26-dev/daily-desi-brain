/**
 * Punchy, low-latency synthesized Gen-Z / meme-inspired Web Audio API SFX.
 * Zero external MP3s — 100% procedural synthesis with safe browser unlocking.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.noiseBuffer) {
        const len = Math.floor(this.ctx.sampleRate * 0.45);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    freqEnd?: number,
    lowpassHz?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noiseBurst(
    duration: number,
    volume: number,
    delay: number,
    filterType: BiquadFilterType,
    startHz: number,
    endHz?: number,
    q = 1.4
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(startHz, now);
    filter.Q.setValueAtTime(q, now);
    if (endHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    src.stop(now + duration + 0.03);
  }

  /** Tactile wooden clack/pop for button taps and selections. */
  public playPop(): void {
    this.noiseBurst(0.025, 0.09, 0, 'bandpass', 1600, 950, 2.4);
    this.tone(420, 0.055, 'triangle', 0.09, 0, 260);
  }

  /** Crisp wooden keyboard tile clack. */
  public playKey(): void {
    this.noiseBurst(0.02, 0.075, 0, 'bandpass', 1950, 1200, 3.0);
    this.tone(290, 0.04, 'triangle', 0.07, 0, 175);
  }

  /** Crispy level-up sparkle escalating in pitch with combo (x1 to x5+). */
  public playCorrect(combo = 1): void {
    const semitoneBoost = Math.min(8, Math.max(0, (combo - 1) * 2));
    const ratio = Math.pow(2, semitoneBoost / 12);

    this.tone(523.25 * ratio, 0.12, 'triangle', 0.11, 0);
    this.tone(659.25 * ratio, 0.14, 'triangle', 0.11, 0.055);
    this.tone(783.99 * ratio, 0.18, 'triangle', 0.12, 0.11);
    this.tone(1046.5 * ratio, 0.24, 'sine', 0.085, 0.16);
    // Tiny sparkle shimmer
    this.noiseBurst(0.09, 0.035, 0.12, 'highpass', 4200, 7200, 0.9);
  }

  /** Dramatic descending "sad trombone / fail wah-wah" synth buzz + bass thud. */
  public playWrong(): void {
    // Punchy low bass thud
    this.tone(125, 0.18, 'sine', 0.18, 0, 42);
    // Sad trombone wah-wah notes: D4 -> C#4 -> C4 -> B3 slide
    this.tone(293.66, 0.15, 'sawtooth', 0.065, 0.02, 286, 980);
    this.tone(277.18, 0.15, 'sawtooth', 0.065, 0.18, 270, 920);
    this.tone(261.63, 0.15, 'sawtooth', 0.065, 0.34, 255, 860);
    this.tone(246.94, 0.38, 'sawtooth', 0.072, 0.5, 224, 780);
  }

  /** Magic shimmer whoosh for 50:50 Hint and Revive. */
  public playHint(): void {
    this.noiseBurst(0.32, 0.065, 0, 'bandpass', 520, 4200, 2.2);
    const sparkle = [587.33, 739.99, 880, 1174.66, 1479.98];
    sparkle.forEach((f, i) => {
      this.tone(f, 0.18, 'sine', 0.065, i * 0.045);
    });
  }

  /** Tense clock tick-tock / heartbeat thump during the last 5 seconds. */
  public playTick(urgent = false): void {
    if (urgent) {
      // Heartbeat lub-dub + sharp tick
      this.tone(92, 0.08, 'sine', 0.11, 0, 52);
      this.tone(82, 0.09, 'sine', 0.085, 0.14, 46);
      this.noiseBurst(0.022, 0.06, 0, 'bandpass', 2400, 1800, 3.0);
    } else {
      this.tone(960, 0.03, 'sine', 0.04, 0);
    }
  }

  /** Hype airhorn-style fanfare chord + confetti pop bursts! */
  public playVictory(): void {
    // Quick hype airhorn brassy stabs (two quick hits + sustained triumphant chord)
    const hitTimes = [0, 0.14];
    hitTimes.forEach((t) => {
      this.tone(440, 0.11, 'sawtooth', 0.06, t, undefined, 1900);
      this.tone(444.5, 0.11, 'sawtooth', 0.055, t, undefined, 1900);
      this.tone(554.37, 0.11, 'sawtooth', 0.055, t, undefined, 1900);
    });

    // Big victory chord
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq) => {
      this.tone(freq, 0.48, 'sawtooth', 0.042, 0.28, undefined, 2200);
      this.tone(freq, 0.52, 'triangle', 0.065, 0.28);
    });

    // Celebratory confetti pop crackles
    this.noiseBurst(0.06, 0.1, 0.26, 'bandpass', 1400, 600, 1.2);
    this.noiseBurst(0.05, 0.07, 0.41, 'highpass', 2600, 5200, 0.8);
    this.noiseBurst(0.05, 0.06, 0.56, 'highpass', 3000, 5800, 0.8);
  }

  /** Optional subtle haptic buzz for mobile tactile polish (no-op if unsupported). */
  public haptic(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported vibration APIs gracefully.
    }
  }
}

export const sound = new SoundEngine();
