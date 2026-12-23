/**
 * Lightweight cozy lofi / desi-arcade background music generator
 * built purely with the Web Audio API (zero external MP3 files).
 *
 * Uses a warm D-major pentatonic (Bhupali-inspired) pluck melody,
 * soft low bass pulse, and brushed tick percussion at ~96 BPM.
 */
class BgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;

  private started = false;
  private userMuted = false;
  private adPaused = false;
  private readonly baseVolume = 0.14;

  // ~96 BPM eighth-note step duration (ms)
  private readonly stepMs = 156;

  // D major pentatonic (Bhupali) frequencies for soft marimba/pluck melody
  // 0 = rest
  private readonly melodyA = [
    293.66, 0, 369.99, 440.0, 0, 493.88, 440.0, 369.99,
    329.63, 0, 369.99, 293.66, 0, 293.66, 329.63, 0,
  ];
  private readonly melodyB = [
    440.0, 0, 493.88, 587.33, 0, 493.88, 440.0, 369.99,
    329.63, 0, 440.0, 369.99, 0, 329.63, 293.66, 0,
  ];

  // Warm bass notes (Hz) anchored on beats
  private readonly bassLine = [
    146.83, 0, 0, 0, 146.83, 0, 164.81, 0,
    110.0, 0, 0, 0, 123.47, 0, 146.83, 0,
  ];

  public isMuted(): boolean {
    return this.userMuted;
  }

  public setMuted(muted: boolean): void {
    this.userMuted = muted;
    this.applyVolume(0.18);
    if (!muted && this.started && !this.adPaused && this.stepTimer === null) {
      this.startScheduler();
    }
  }

  public setPausedForAd(paused: boolean): void {
    this.adPaused = paused;
    this.applyVolume(paused ? 0.12 : 0.25);
    if (paused) {
      this.stopScheduler();
    } else if (this.started && !this.userMuted && this.stepTimer === null) {
      this.startScheduler();
    }
  }

  /** Call inside a user gesture handler (pointerdown / keydown / click). */
  public unlockAndStart(): void {
    if (typeof window === 'undefined') return;
    this.started = true;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.targetVolume(), this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      this.applyVolume(0.25);

      if (!this.userMuted && !this.adPaused && this.stepTimer === null) {
        this.startScheduler();
      }
    } catch {
      // Ignore audio initialization failures gracefully.
    }
  }

  public stop(): void {
    this.stopScheduler();
  }

  private targetVolume(): number {
    return this.userMuted || this.adPaused ? 0.0001 : this.baseVolume;
  }

  private applyVolume(fadeSeconds: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const gainParam = this.masterGain.gain;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(Math.max(0.0001, gainParam.value), now);
    gainParam.linearRampToValueAtTime(this.targetVolume(), now + fadeSeconds);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.05);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private startScheduler(): void {
    this.stopScheduler();
    this.stepTimer = window.setInterval(() => {
      if (this.userMuted || this.adPaused || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      this.playStep(this.stepIndex);
      this.stepIndex = (this.stepIndex + 1) % 32;
    }, this.stepMs);
  }

  private stopScheduler(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private playStep(step: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const phraseStep = step % 16;
    const usePhraseB = step >= 16;

    // 1. Soft marimba/pluck melody
    const melodyNote = (usePhraseB ? this.melodyB : this.melodyA)[phraseStep];
    if (melodyNote > 0) {
      this.playPluck(now, melodyNote, 0.24, 0.42);
    }

    // 2. Subtle warm bass pulse
    const bassNote = this.bassLine[phraseStep];
    if (bassNote > 0) {
      this.playBass(now, bassNote, 0.34, 0.36);
    }

    // 3. Gentle brushed tick beat (soft tabla/shaker pocket)
    if (phraseStep % 2 === 0) {
      this.playSoftTick(now, phraseStep % 4 === 0 ? 0.09 : 0.055, phraseStep % 4 === 0 ? 1800 : 3200);
    } else if (phraseStep === 7 || phraseStep === 15) {
      this.playSoftTick(now, 0.045, 2600);
    }
  }

  private playPluck(time: number, freq: number, duration: number, level: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, time);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1650, time);
    filter.frequency.exponentialRampToValueAtTime(650, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    harmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    harmonic.start(time);
    osc.stop(time + duration + 0.03);
    harmonic.stop(time + duration + 0.03);
  }

  private playBass(time: number, freq: number, duration: number, level: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private playSoftTick(time: number, level: number, filterFreq: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, time);
    filter.Q.setValueAtTime(2.2, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.038);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start(time);
    source.stop(time + 0.045);
  }
}

export const bgm = new BgmEngine();
