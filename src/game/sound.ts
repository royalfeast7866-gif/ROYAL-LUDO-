class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private hapticsEnabled = true;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setHapticsEnabled(enabled: boolean) {
    this.hapticsEnabled = enabled;
  }

  public isHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  public vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration errors on unsupported browsers
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playDiceRoll() {
    this.vibrate([12, 35, 12]);
    const ticks = [0, 0.06, 0.12, 0.19, 0.27];
    ticks.forEach((delay, idx) => {
      this.tone(240 + idx * 35 + (idx % 2) * 40, 0.045, 'square', 0.045, delay);
    });
  }

  public playDiceLand(value: number) {
    this.vibrate(value === 6 ? [22, 30, 32] : 16);
    this.tone(value === 6 ? 523.25 : 392, 0.11, 'triangle', 0.14, 0);
    if (value === 6) {
      this.tone(659.25, 0.14, 'triangle', 0.12, 0.06);
    }
  }

  public playHop(stepIdx: number) {
    this.vibrate(10);
    const base = 330 + Math.min(stepIdx, 6) * 28;
    this.tone(base, 0.065, 'sine', 0.12, 0);
  }

  public playDeploy() {
    this.vibrate(20);
    this.tone(440, 0.09, 'triangle', 0.12, 0);
    this.tone(587.33, 0.13, 'triangle', 0.13, 0.055);
  }

  public playCapture() {
    this.vibrate([35, 30, 55]);
    this.tone(180, 0.18, 'sawtooth', 0.14, 0);
    this.tone(130, 0.22, 'triangle', 0.16, 0.06);
    this.tone(523.25, 0.14, 'sine', 0.1, 0.11);
  }

  public playHomeFinish() {
    this.vibrate([24, 30, 40]);
    this.tone(523.25, 0.14, 'triangle', 0.13, 0);
    this.tone(659.25, 0.14, 'triangle', 0.13, 0.08);
    this.tone(783.99, 0.24, 'triangle', 0.15, 0.16);
  }

  public playVictory() {
    this.vibrate([40, 40, 60, 40, 90]);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.28, 'triangle', 0.15, i * 0.11);
    });
  }

  public playLadderClimb() {
    this.vibrate([15, 25, 18, 25, 28]);
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.tone(n, 0.11, 'triangle', 0.12, i * 0.065);
    });
  }

  public playSnakeSlide() {
    this.vibrate([40, 25, 45]);
    const notes = [520, 410, 310, 210];
    notes.forEach((n, i) => {
      this.tone(n, 0.12, 'sawtooth', 0.075, i * 0.07);
    });
  }

  public playChatPing() {
    this.tone(660, 0.08, 'sine', 0.07, 0);
  }
}

export const soundEngine = new SoundEngine();
