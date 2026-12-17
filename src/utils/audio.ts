/**
 * Synthesized Web Audio API Holiday Sound Engine.
 * Produces zero-dependency, offline-safe acoustic wheel peg ticks,
 * sleigh bells, gallop cadence, and orchestral chime winner fanfares.
 */
class HolidayAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.72;
  private lastTickTime = 0;

  public configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0.001) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /**
   * Warm wooden/brass clapper peg tick synced to wheel segment boundary crossings.
   */
  public playWheelTick(normalizedSpeed = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Prevent audio flooding when many segments pass rapidly
    if (now - this.lastTickTime < 0.028) return;
    this.lastTickTime = now;

    const masterGain = this.volume * (0.28 + normalizedSpeed * 0.22);

    // Primary resonant wood/brass click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = 680 + normalizedSpeed * 420;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.036);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(masterGain, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.046);

    // Delicate metallic shimmer overtone
    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(2200 + normalizedSpeed * 900, now);
    bellGain.gain.setValueAtTime(masterGain * 0.14, now);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

    bell.connect(bellGain);
    bellGain.connect(ctx.destination);
    bell.start(now);
    bell.stop(now + 0.034);
  }

  /**
   * Subtle velvet launch chord when starting a wheel spin or race.
   */
  public playSpinLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [349.23, 440.0, 523.25, 659.25]; // Fmaj7 ascending sparkle

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(this.volume * 0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  /**
   * Crisp festive sleigh-bell shimmer + soft hoof cadence for the Reindeer Sleigh Race.
   */
  public playSleighBellPulse(intensity = 0.6): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const shimmerFreqs = [2793.83, 3520.0, 4186.01, 4698.63];

    shimmerFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const offset = i * 0.01;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 30, now + offset);

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(this.volume * 0.042 * intensity, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    });

    // Soft rhythmic snow-step pulse
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(115, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.06);
    thumpGain.gain.setValueAtTime(this.volume * 0.12 * intensity, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.08);
  }

  /**
   * Rising harp glissando entering photo finish.
   */
  public playPhotoFinishCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

    scale.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(this.volume * 0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  /**
   * Formal gala Christmas celebration fanfare (chimes + warm brass pad + sparkle).
   */
  public playWinnerFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Festive ascending chime arpeggio: C5 - E5 - G5 - C6 - E6 - G6
    const melody = [
      { freq: 523.25, time: 0.0, dur: 0.55, vol: 0.22 },
      { freq: 659.25, time: 0.1, dur: 0.55, vol: 0.22 },
      { freq: 783.99, time: 0.2, dur: 0.65, vol: 0.24 },
      { freq: 1046.5, time: 0.34, dur: 1.45, vol: 0.28 },
      { freq: 1318.51, time: 0.44, dur: 1.35, vol: 0.19 },
      { freq: 1567.98, time: 0.54, dur: 1.3, vol: 0.15 },
    ];

    melody.forEach((n) => {
      const start = now + n.time;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, start);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(n.freq * 2, start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.28, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(this.volume * n.vol, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + n.dur + 0.04);
      overtone.stop(start + n.dur + 0.04);
    });

    // Warm resonant foundation chord (C4 + G4)
    [261.63, 392.0].forEach((freq) => {
      const start = now + 0.32;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(this.volume * 0.16, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.7);
    });
  }
}

export const holidayAudio = new HolidayAudioEngine();
