// Tiny synthesized sound effects. Nothing is created until the player turns
// sound on, so the game starts silent and works if audio is blocked.

import type { SimEvent } from './sim';

type AudioCtor = typeof AudioContext;

export class Sfx {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  muted = true;

  /** Call from a click or key press so the browser allows audio to start. */
  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      if (!muted && !this.ctx) {
        const Ctor: AudioCtor | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
        if (Ctor) this.ctx = new Ctor();
      }
      if (this.ctx) void (muted ? this.ctx.suspend() : this.ctx.resume());
    } catch {
      this.ctx = null; // Audio unavailable: stay silent, keep playing.
    }
  }

  play(event: SimEvent): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    switch (event) {
      case 'jump':
        this.tone('square', 330, 520, 0.09, 0.05);
        break;
      case 'land':
        this.tone('triangle', 140, 90, 0.05, 0.05);
        break;
      case 'bonk':
        this.tone('square', 180, 120, 0.06, 0.05);
        break;
      case 'ventWarn':
        for (let i = 0; i < 5; i++) this.tone('square', 95, 80, 0.05, 0.05, i * 0.11);
        break;
      case 'ventActive':
        this.burst(0.5, 0.09);
        break;
      case 'hit':
        this.tone('sawtooth', 300, 90, 0.3, 0.07);
        break;
      case 'respawn':
        this.tone('triangle', 440, 660, 0.08, 0.04);
        break;
      case 'clear':
        [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.12, 0.05, i * 0.1));
        break;
    }
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.linearRampToValueAtTime(to, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.linearRampToValueAtTime(0, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private burst(dur: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.noise) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = this.noise;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + dur);
    src.connect(gain).connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + dur);
  }
}
