// Sound effects: short recorded samples where a real sound sells the joke
// (the bell, a coffee slurp, a food splat), and tiny synthesized beeps for the
// rest. Nothing is created or fetched until the player turns sound on, so the
// game starts silent and works if audio is blocked. A sample that is missing
// or fails to load falls back to its synthesized beep.

import type { GameEvent } from './game';

/** What a recorded sample is played for: a game event, or a menu press. */
export type SampleCue = GameEvent | 'menu';

/**
 * One recorded sample: its file in public/sfx/ and its volume (0 to 1).
 * Files are peak-normalized; volumes bring each one to about the loudness of
 * the synthesized beeps (the bell, the Brassman and a hit a little louder).
 */
interface SampleDef {
  file: string;
  vol: number;
  /** Playback speed (1 = as recorded). Faster is higher and shorter, so one file can make a second, different sound. */
  rate?: number;
  /** Seconds of the file to play, from its start. The whole file when absent. */
  dur?: number;
}

/**
 * The samples, by cue. Files live in public/sfx/ and are listed with their
 * Pixabay sources in public/sfx/CREDITS.md. Events not listed here keep the
 * synthesized beep. Several cues may share one file.
 */
export const SAMPLES: Partial<Record<SampleCue, SampleDef>> = {
  bell: { file: 'bell.mp3', vol: 0.65 },
  notice: { file: 'chime.mp3', vol: 0.15 },
  coffee: { file: 'sip.mp3', vol: 0.5 },
  protein: { file: 'bite.mp3', vol: 0.48 },
  ventActive: { file: 'hiss.mp3', vol: 0.23 },
  burnerActive: { file: 'burner.mp3', vol: 0.33 },
  splat: { file: 'splat.mp3', vol: 0.34 },
  ballBounce: { file: 'bounce.mp3', vol: 0.6 },
  ballLaunch: { file: 'bounce.mp3', vol: 0.85 },
  flatLand: { file: 'crash.mp3', vol: 0.28 },
  projCharge: { file: 'cart.mp3', vol: 0.2 },
  cartCue: { file: 'cart.mp3', vol: 0.18 },
  jetActive: { file: 'paper.mp3', vol: 0.81 },
  kick: { file: 'crash.mp3', vol: 0.4 },
  brassCrash: { file: 'crash.mp3', vol: 0.3 },
  brassPunch: { file: 'whoosh.mp3', vol: 0.3 },
  // Landing on a Staticling (Nick, Dec 11: a new sound, on every stomp). A quick, sped-up crackle of
  // static under a synth "pop" (see play()): the electric blob shorting out. Short and high, so it is
  // not mistaken for the slower ceiling-tile buzz that warns of a drop.
  stomp: { file: 'buzz.mp3', vol: 0.32, rate: 1.9, dur: 0.16 },
  doorOpen: { file: 'door.mp3', vol: 0.23 },
  dropCue: { file: 'buzz.mp3', vol: 0.2 },
  hurt: { file: 'ouch.mp3', vol: 0.22 },
  taskStep: { file: 'click.mp3', vol: 0.89 },
  taskDone: { file: 'unlock.mp3', vol: 0.21 },
  taskReset: { file: 'wrong.mp3', vol: 0.09 },
  brassWake: { file: 'wake.mp3', vol: 0.9 },
  capsuleDrop: { file: 'portal.mp3', vol: 0.06 },
  panel: { file: 'whoosh.mp3', vol: 0.13 },
  gagRide: { file: 'boing.mp3', vol: 0.34 },
  gagLift: { file: 'boing.mp3', vol: 0.34 },
  gagBelt: { file: 'boing.mp3', vol: 0.34 },
  menu: { file: 'menu.mp3', vol: 0.1 },
};

type AudioCtor = typeof AudioContext;

/**
 * Tell Safari (iOS 17 and later) how the game's sound should behave. Web Audio is "ambient" there by default, so
 * the iPhone's silent switch mutes it: a player with the switch on heard nothing with the game's sound on (Dec 20
 * audit). While the sound is on in the game it plays as "playback", like a video, which sounds through the switch
 * (and pauses the player's own music, as a video would); with the sound off it goes back to "ambient", so a muted
 * game never interrupts anything. Other browsers have no audioSession and skip this.
 */
function audioSession(type: 'playback' | 'ambient'): void {
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== type) session.type = type;
  } catch {
    // Not settable here: the default stays.
  }
}

export class Sfx {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private samples = new Map<string, AudioBuffer>();
  private loading = false;
  muted = true;
  effectsMuted = false;
  /** Called when the sound is turned on or off and when the system suspends or resumes it (music.ts listens). */
  onChange: () => void = () => {};

  /** The context to play through, or null while the sound is off. It may still be waiting for a press to resume. */
  get context(): AudioContext | null {
    return this.muted ? null : this.ctx;
  }

  /** Call from a click or key press so the browser allows audio to start. */
  setMuted(muted: boolean, click = true): void {
    this.muted = muted;
    audioSession(muted ? 'ambient' : 'playback');
    try {
      if (!muted && !this.ctx) {
        const Ctor: AudioCtor | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
        if (Ctor) {
          this.ctx = new Ctor();
          this.ctx.addEventListener('statechange', () => this.onChange());
        }
      }
      // Before the first press the browser refuses resume(); wake() asks again on the next one.
      if (!muted && !this.effectsMuted) this.loadSamples();
      const ctx = this.ctx;
      if (ctx && muted) void ctx.suspend().catch(() => {});
      else if (ctx) {
        // The confirming click waits for the resume: a click played while the
        // context is still suspended would be lost. Skipped if sound was
        // turned off again in the meantime, or when the sound comes back on
        // by itself at the first press (a setting saved last visit).
        void Promise.resolve(ctx.resume())
          .then(() => {
            if (click && !this.muted && this.ctx === ctx) this.menu();
          })
          .catch(() => {});
      }
    } catch {
      this.ctx = null; // Audio unavailable: stay silent, keep playing.
    }
    this.onChange();
  }

  setEffectsMuted(muted: boolean): void {
    this.effectsMuted = muted;
    if (!muted && !this.muted) this.loadSamples();
  }

  /** The page went away: hold the sound until wake(). */
  sleep(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      void ctx.suspend().catch(() => {});
    } catch {
      // Nothing to hold.
    }
  }

  /**
   * Bring sound back after the system took it away. iOS suspends (or marks
   * "interrupted") the audio context when the app is switched away or a call
   * comes in, and it stays that way until resumed. Called on the way back to
   * the page and on every press, since some browsers only allow a resume from
   * a press.
   */
  wake(press = false): void {
    if (press && !this.muted && !this.ctx) {
      // The sound was left on last visit: this press is the first the browser lets it start from.
      this.setMuted(false, false);
      return;
    }
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    try {
      void ctx.resume().catch(() => {});
    } catch {
      // Still not allowed: the next press tries again.
    }
  }

  /** Fetch and decode every sample once, in the background. Failures are skipped: those cues keep their beeps. */
  private loadSamples(): void {
    const ctx = this.ctx;
    if (this.loading || !ctx || typeof fetch !== 'function') return;
    this.loading = true;
    const files = new Set(Object.values(SAMPLES).map((d) => d!.file));
    for (const file of files) {
      fetch(new URL(`sfx/${file}`, document.baseURI).href)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          this.samples.set(file, buffer);
        })
        .catch(() => {
          // Missing or undecodable: the synthesized beep stays.
        });
    }
  }

  /** Play a cue's recorded sample. False if it has none or it isn't loaded, so the caller can beep instead. */
  private sample(cue: SampleCue): boolean {
    const def = SAMPLES[cue];
    const ctx = this.ctx;
    const buffer = def ? this.samples.get(def.file) : undefined;
    if (!def || !ctx || !buffer) return false;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    if (def.rate) src.playbackRate.value = def.rate;
    gain.gain.value = def.vol;
    src.connect(gain).connect(ctx.destination);
    // A cut sample stops at its length (in the file's own seconds) and is not cut off with a click.
    if (def.dur) {
      const end = ctx.currentTime + def.dur / (def.rate ?? 1);
      gain.gain.setValueAtTime(def.vol, end - 0.03);
      gain.gain.linearRampToValueAtTime(0, end);
      src.start(0, 0, def.dur);
    } else src.start();
    return true;
  }

  /** A menu or overlay button was pressed. */
  menu(): void {
    if (this.muted || this.effectsMuted || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.sample('menu')) this.tone('square', 880, 880, 0.03, 0.03);
  }

  /** One atom counted on the results card: a blip that climbs as the count goes on. */
  tallyTick(n: number): void {
    if (this.muted || this.effectsMuted || !this.ctx || this.ctx.state !== 'running') return;
    const f = 660 + Math.min(n, 50) * 14;
    this.tone('sine', f, f * 1.25, 0.05, 0.035);
  }

  /** The count is done and the score is stamped. */
  tallyDone(): void {
    if (this.muted || this.effectsMuted || !this.ctx || this.ctx.state !== 'running') return;
    this.tone('square', 523, 523, 0.09, 0.04);
    this.tone('square', 784, 784, 0.16, 0.04, 0.09);
  }

  play(event: GameEvent): void {
    if (this.muted || this.effectsMuted || !this.ctx || this.ctx.state !== 'running') return;
    if (event === 'stomp') {
      // Every stomp, the same sound: a springy pop, with the crackle on top once the sample is loaded.
      this.tone('square', 260, 780, 0.07, 0.05);
      this.tone('triangle', 780, 1240, 0.06, 0.04, 0.05);
      if (!this.sample('stomp')) this.burst(0.08, 0.05);
      return;
    }
    if (this.sample(event)) return;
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
      case 'ventActive':
        this.burst(0.5, 0.09);
        break;
      case 'projWarn':
        this.tone('sawtooth', 110, 240, 0.5, 0.04);
        break;
      case 'projBonk':
        this.tone('square', 120, 60, 0.12, 0.07);
        break;
      case 'atom':
        this.tone('sine', 880, 1320, 0.08, 0.05);
        break;
      case 'extraLife':
      case 'lifeBonus':
        this.tone('square', 659, 659, 0.1, 0.05);
        this.tone('square', 988, 988, 0.16, 0.05, 0.11);
        break;
      case 'checkpoint':
        this.tone('square', 150, 90, 0.07, 0.08);
        break;
      case 'goggles':
        this.tone('triangle', 600, 900, 0.1, 0.05);
        break;
      case 'shield':
        this.tone('triangle', 900, 300, 0.2, 0.06);
        break;
      case 'hurt':
        this.tone('sawtooth', 260, 140, 0.16, 0.07);
        break;
      case 'burnerActive':
        this.burst(0.35, 0.06);
        break;
      case 'doorWarn':
        for (let i = 0; i < 3; i++) this.tone('square', 210, 180, 0.04, 0.04, i * 0.1);
        break;
      case 'doorOpen':
        this.tone('square', 160, 70, 0.1, 0.07);
        break;
      case 'protein':
        this.tone('triangle', 392, 523, 0.08, 0.05);
        this.tone('triangle', 523, 784, 0.12, 0.05, 0.09);
        break;
      case 'dropCue':
        // Crackle in the ceiling tile.
        for (let i = 0; i < 4; i++) this.tone('square', 1400 - i * 120, 900, 0.025, 0.03, i * 0.07);
        break;
      case 'dropLand':
        this.tone('square', 260, 110, 0.08, 0.05);
        break;
      case 'notice':
        this.tone('sine', 784, 784, 0.18, 0.05);
        this.tone('sine', 587, 587, 0.3, 0.05, 0.2);
        break;
      case 'rush':
        [392, 494, 587, 784].forEach((f, i) => this.tone('square', f, f, 0.09, 0.05, i * 0.09));
        break;
      case 'coffee':
        this.tone('sawtooth', 300, 900, 0.25, 0.05);
        break;
      case 'coffeeEnd':
        this.tone('sawtooth', 500, 250, 0.12, 0.04);
        break;
      case 'bell':
        this.tone('sine', 1568, 1568, 0.5, 0.07);
        this.tone('sine', 2093, 2093, 0.4, 0.03);
        break;
      case 'gagScalp':
        this.tone('sine', 1320, 1320, 0.05, 0.04);
        this.tone('sine', 1760, 1760, 0.12, 0.04, 0.08);
        break;
      case 'gagPhysics':
        this.tone('triangle', 2200, 1800, 0.04, 0.03);
        this.tone('triangle', 2000, 1600, 0.04, 0.03, 0.07);
        break;
      case 'gagEyeRoll':
        this.tone('sine', 420, 300, 0.25, 0.03);
        break;
      case 'jetWarn':
        for (let i = 0; i < 3; i++) this.tone('square', 660, 620, 0.06, 0.04, i * 0.16);
        break;
      case 'jetActive':
        this.burst(0.35, 0.07);
        break;
      case 'cartCue':
        for (let i = 0; i < 4; i++) this.tone('square', 220, 200, 0.03, 0.04, i * 0.06);
        break;
      case 'ballWarn':
        // Two rising beeps from the launcher.
        this.tone('square', 520, 560, 0.05, 0.04);
        this.tone('square', 700, 760, 0.05, 0.04, 0.12);
        break;
      case 'ballLaunch':
        this.tone('triangle', 180, 90, 0.08, 0.06);
        break;
      case 'flatDrop':
        // Rope and pulley: a short falling whistle.
        this.tone('triangle', 900, 300, 0.22, 0.03);
        break;
      case 'flatLand':
        this.tone('sawtooth', 110, 60, 0.12, 0.07);
        break;
      case 'ballBounce':
        this.tone('sine', 140, 70, 0.07, 0.07);
        break;
      case 'kick':
        // His heel into brass.
        this.tone('sawtooth', 140, 40, 0.25, 0.09);
        this.burst(0.12, 0.06);
        break;
      case 'brassCrash':
        // Brass into stone.
        this.tone('sawtooth', 120, 40, 0.25, 0.08);
        this.burst(0.12, 0.05);
        break;
      case 'surge':
        // A radiation surge crackles out along the floor: a falling electric zap.
        this.tone('sawtooth', 1100, 180, 0.2, 0.025);
        this.burst(0.1, 0.02);
        break;
      case 'fightChange':
        this.burst(0.25, 0.04);
        break;
      case 'fightStart':
        // FIGHT!: a low brass stab.
        [196, 147].forEach((f, i) => this.tone('sawtooth', f, f, 0.22, 0.07, i * 0.16));
        break;
      case 'capsule':
        // Got it: the last pickup of the game.
        [392, 523, 659, 784].forEach((f, i) => this.tone('sine', f, f, 0.16, 0.05, i * 0.12));
        break;
      case 'jamHit':
        this.tone('square', 200, 120, 0.06, 0.08);
        this.tone('square', 600, 600, 0.06, 0.04, 0.07);
        break;
      case 'jamCleared':
        [392, 523, 659].forEach((f, i) => this.tone('square', f, f, 0.1, 0.05, i * 0.09));
        break;
      case 'wipeout':
        this.tone('sawtooth', 300, 90, 0.3, 0.07);
        break;
      case 'respawn':
        this.tone('triangle', 440, 660, 0.08, 0.04);
        break;
      case 'raceLost':
        // The coach's whistle: a shrill trill, then the same three falling notes as Game Over.
        for (let i = 0; i < 6; i++) this.tone('square', 2100, 2350, 0.05, 0.03, i * 0.055);
        [392, 330, 262].forEach((f, i) => this.tone('square', f, f, 0.18, 0.05, 0.45 + i * 0.18));
        break;
      case 'gameover':
        [392, 330, 262].forEach((f, i) => this.tone('square', f, f, 0.18, 0.05, 0.3 + i * 0.18));
        break;
      // Below: cues that normally play a recorded sample. These beeps stand in
      // when the sample is missing or failed to load.
      case 'splat':
        this.tone('sawtooth', 220, 80, 0.08, 0.05);
        this.burst(0.06, 0.05);
        break;
      case 'projCharge':
        for (let i = 0; i < 3; i++) this.tone('square', 240, 220, 0.03, 0.03, i * 0.07);
        break;
      case 'taskStep':
        this.tone('square', 1200, 1200, 0.03, 0.04);
        break;
      case 'taskDone':
        [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.1, 0.05, i * 0.08));
        break;
      case 'taskReset':
        this.tone('square', 330, 220, 0.2, 0.04);
        break;
      case 'brassWake':
        this.tone('sawtooth', 60, 180, 0.6, 0.06);
        break;
      case 'brassPunch':
        this.tone('sawtooth', 100, 300, 0.18, 0.05);
        break;
      case 'capsuleDrop':
        this.tone('sine', 1200, 600, 0.2, 0.04);
        break;
      case 'panel':
        this.burst(0.12, 0.025);
        break;
      case 'gagRide':
      case 'gagLift':
      case 'gagBelt':
        this.tone('sine', 300, 600, 0.12, 0.03);
        break;
      case 'clear':
        [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.12, 0.05, 0.5 + i * 0.1));
        break;
      default:
        break;
    }
  }

  /** The hall's clock, once a second: a tick, a louder tick-tock in the last thirty seconds, an alarm in the last ten. */
  clockTick(secondsLeft: number): void {
    if (this.muted || this.effectsMuted || !this.ctx || this.ctx.state !== 'running') return;
    if (secondsLeft <= 10) {
      this.tone('square', 1046, 1046, 0.07, 0.07);
      this.tone('square', 1046, 1046, 0.07, 0.07, 0.14);
    } else if (secondsLeft <= 30) {
      this.tone('square', secondsLeft % 2 ? 1400 : 1000, 900, 0.04, 0.06);
    } else {
      this.tone('square', 1500, 1200, 0.02, 0.035);
    }
  }

  // The late-rush music: a quick eight-step bass line, scheduled a little ahead of the clock.
  private nextStep = 0;
  private stepAt = 0;

  /** Call every frame. While `on`, the rush loop plays; otherwise it stops after the note in progress. */
  music(on: boolean): void {
    const ctx = this.ctx;
    if (!on || this.muted || !ctx || ctx.state !== 'running') {
      this.nextStep = 0;
      return;
    }
    const now = ctx.currentTime;
    if (this.nextStep < now) {
      this.nextStep = now + 0.03;
      this.stepAt = 0;
    }
    const line = [196, 196, 233, 196, 262, 196, 233, 294];
    while (this.nextStep < now + 0.2) {
      const f = line[this.stepAt % line.length]!;
      this.tone('triangle', f, f, 0.1, 0.045, this.nextStep - now);
      if (this.stepAt % 4 === 0) this.tone('square', f * 2, f * 2, 0.05, 0.02, this.nextStep - now);
      this.nextStep += 0.14;
      this.stepAt += 1;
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
