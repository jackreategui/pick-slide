/**
 * Zero-dependency Web Audio API synthesizer for tactile carousel & roulette sounds.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastTickTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Plays a crisp mechanical roulette / card-pass tick.
   * @param speedNormalized 0 (slowest) to 1 (fastest)
   */
  public playTick(speedNormalized = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 26) return;
    this.lastTickTime = nowMs;

    const t = ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1, speedNormalized));

    // Primary tonal body (marimba/mechanical click)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    const baseFreq = 520 + clampedSpeed * 380;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, t + 0.032);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400 + clampedSpeed * 900, t);
    filter.Q.setValueAtTime(1.8, t);

    const volume = 0.14 + (1 - clampedSpeed) * 0.06;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + 0.042);

    // Subtle crisp transient snap
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'sine';
    snapOsc.frequency.setValueAtTime(1900 + clampedSpeed * 600, t);
    snapOsc.frequency.exponentialRampToValueAtTime(700, t + 0.012);

    snapGain.gain.setValueAtTime(0.055, t);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);

    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(t);
    snapOsc.stop(t + 0.016);
  }

  /**
   * Subtle launch sound when starting the spin.
   */
  public playStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.16);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /**
   * Celebratory warm chord + shimmer when landing on the winning image.
   */
  public playWin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    // C5 - E5 - G5 - B5 - D6 uplifting major-9 arpeggio
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];

    notes.forEach((freq, idx) => {
      const start = t + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.13 - idx * 0.012, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.76);
    });
  }

  /**
   * Subtle air pop when expanding or closing the fullscreen 3D card.
   */
  public playZoom(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    if (opening) {
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(540, t + 0.11);
    } else {
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.1);
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }
}

export const soundEngine = new SoundEngine();
