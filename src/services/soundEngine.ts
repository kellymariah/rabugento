import type { SoundStyle } from '../types/rabugento';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private activeNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private isPlaying = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Call inside a user click/tap handler so audio is unlocked for later alarms */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.01);
    } catch {
      // Ignore audio unlock errors
    }
  }

  private playSirenCycle(ctx: AudioContext, volume: number): void {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';

    osc1.frequency.setValueAtTime(620, now);
    osc1.frequency.linearRampToValueAtTime(1180, now + 0.45);
    osc1.frequency.linearRampToValueAtTime(620, now + 0.9);

    osc2.frequency.setValueAtTime(310, now);
    osc2.frequency.linearRampToValueAtTime(590, now + 0.45);
    osc2.frequency.linearRampToValueAtTime(310, now + 0.9);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume * 0.42, now + 0.05);
    gain.gain.setValueAtTime(volume * 0.42, now + 0.82);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.92);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.95);
    osc2.stop(now + 0.95);

    this.activeNodes.push(osc1, osc2, gain);
  }

  private playHornCycle(ctx: AudioContext, volume: number): void {
    const now = ctx.currentTime;
    const bursts = [
      { start: 0, dur: 0.22 },
      { start: 0.3, dur: 0.22 },
      { start: 0.6, dur: 0.45 },
    ];

    for (const burst of bursts) {
      const freqs = [370, 466, 554];
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + burst.start);
      gain.gain.linearRampToValueAtTime(volume * 0.32, now + burst.start + 0.02);
      gain.gain.setValueAtTime(volume * 0.32, now + burst.start + burst.dur - 0.03);
      gain.gain.linearRampToValueAtTime(0.001, now + burst.start + burst.dur);
      gain.connect(ctx.destination);
      this.activeNodes.push(gain);

      for (const freq of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + burst.start);
        osc.connect(gain);
        osc.start(now + burst.start);
        osc.stop(now + burst.start + burst.dur + 0.02);
        this.activeNodes.push(osc);
      }
    }
  }

  private playChaosCycle(ctx: AudioContext, volume: number): void {
    const now = ctx.currentTime;
    const notes = [880, 1240, 740, 1390, 980, 1560];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'square' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume * 0.38, start + 0.015);
      gain.gain.linearRampToValueAtTime(0.001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.13);
      this.activeNodes.push(osc, gain);
    });
  }

  private triggerCycle(style: SoundStyle, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.activeNodes = [];
    if (style === 'siren') {
      this.playSirenCycle(ctx, volume);
    } else if (style === 'horn') {
      this.playHornCycle(ctx, volume);
    } else {
      this.playChaosCycle(ctx, volume);
    }
  }

  public startScandal(style: SoundStyle, volume: number): void {
    this.stopScandal();
    this.isPlaying = true;
    const clampedVol = Math.min(1, Math.max(0.15, volume));
    this.triggerCycle(style, clampedVol);

    const intervalMs = style === 'horn' ? 1250 : style === 'chaos' ? 920 : 1020;
    this.loopTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.triggerCycle(style, clampedVol);
    }, intervalMs);
  }

  public stopScandal(): void {
    this.isPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        node.stop?.();
        node.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeNodes = [];
  }

  public previewSound(style: SoundStyle, volume: number): void {
    this.stopScandal();
    const clampedVol = Math.min(1, Math.max(0.15, volume));
    this.triggerCycle(style, clampedVol);
  }
}

export const soundEngine = new SoundEngine();
