import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLES, Sfx, type SampleCue } from '../src/audio';

/** A stand-in AudioContext that counts the sounds started on it. */
class FakeContext {
  static last: FakeContext | null = null;
  state: 'running' | 'suspended' = 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  started = 0;
  decodeFails = false;
  private pending: (() => void)[] = [];
  constructor() {
    FakeContext.last = this;
  }
  /** Music listens for state changes (src/music.ts via Sfx.onChange). */
  addEventListener(): void {}
  /** Resolves only when the test calls settle(), as a real resume can lag the press. */
  resume(): Promise<void> {
    return new Promise((done) => this.pending.push(() => {
      this.state = 'running';
      done();
    }));
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
  settle(): void {
    const all = this.pending;
    this.pending = [];
    for (const f of all) f();
  }
  decodeAudioData(): Promise<AudioBuffer> {
    return this.decodeFails ? Promise.reject(new Error('bad data')) : Promise.resolve({} as AudioBuffer);
  }
  private node() {
    const ctx = this;
    return {
      connect(next: unknown) {
        return next;
      },
      start() {
        ctx.started += 1;
      },
      stop() {},
      frequency: { setValueAtTime() {}, linearRampToValueAtTime() {} },
      gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} },
      playbackRate: { value: 1 },
      type: '',
      buffer: null as unknown,
    };
  }
  createOscillator() {
    return this.node();
  }
  createGain() {
    return this.node();
  }
  createBufferSource() {
    return this.node();
  }
  createBuffer(_c: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const g = globalThis as Record<string, unknown>;

describe('sound effects', () => {
  let fetchStatus = 404;
  beforeEach(() => {
    g.window = { AudioContext: FakeContext };
    g.document = { baseURI: 'http://example.test/game/' };
    g.fetch = () =>
      Promise.resolve({ ok: fetchStatus === 200, status: fetchStatus, arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)) });
    fetchStatus = 404;
  });
  afterEach(() => {
    delete g.window;
    delete g.document;
    delete g.fetch;
  });

  async function soundOn(): Promise<{ sfx: Sfx; ctx: FakeContext }> {
    const sfx = new Sfx();
    sfx.setMuted(false);
    const ctx = FakeContext.last!;
    ctx.settle();
    await flush();
    return { sfx, ctx };
  }

  it('on Safari the sound plays through the silent switch while on, and stops interrupting other apps when off', async () => {
    const session = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession: session });
    try {
      const { sfx } = await soundOn();
      expect(session.type).toBe('playback');
      sfx.setMuted(true);
      expect(session.type).toBe('ambient');
      sfx.setMuted(false);
      expect(session.type).toBe('playback');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a browser without an audio session still turns the sound on', async () => {
    vi.stubGlobal('navigator', {});
    try {
      const { sfx, ctx } = await soundOn();
      expect(sfx.context).toBe(ctx);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('every cue with a sample still makes a sound when its file is missing', async () => {
    const { sfx, ctx } = await soundOn();
    for (const cue of Object.keys(SAMPLES) as SampleCue[]) {
      const before = ctx.started;
      if (cue === 'menu') sfx.menu();
      else sfx.play(cue);
      expect(ctx.started, cue).toBeGreaterThan(before);
    }
  });

  it('every cue still makes a sound when its file will not decode', async () => {
    fetchStatus = 200;
    const sfx = new Sfx();
    sfx.setMuted(false);
    const ctx = FakeContext.last!;
    ctx.decodeFails = true;
    ctx.settle();
    await flush();
    await flush();
    for (const cue of Object.keys(SAMPLES) as SampleCue[]) {
      const before = ctx.started;
      if (cue === 'menu') sfx.menu();
      else sfx.play(cue);
      expect(ctx.started, cue).toBeGreaterThan(before);
    }
  });

  it('every stomp on a Staticling makes the same sound, not just the first (Nick, Dec 11)', async () => {
    fetchStatus = 200; // the crackle sample is loaded
    const sfx = new Sfx();
    sfx.setMuted(false);
    const ctx = FakeContext.last!;
    ctx.settle();
    await flush();
    await flush();
    const per: number[] = [];
    for (let i = 0; i < 4; i++) {
      const before = ctx.started;
      sfx.play('stomp');
      per.push(ctx.started - before);
    }
    expect(per).toEqual([3, 3, 3, 3]); // pop, its rise, and the crackle, every time
    // The first stomp's gag line plays no sound of its own any more, so the first stomp is not louder or different.
    expect(SAMPLES.gagGrounded).toBeUndefined();
    expect(SAMPLES.stomp).toMatchObject({ file: 'buzz.mp3' });
    expect(SAMPLES.stomp!.rate).toBeGreaterThan(1.5); // faster and higher than the drop warning's buzz
    const before = ctx.started;
    sfx.play('gagGrounded');
    expect(ctx.started).toBe(before);
  });

  it('turning sound on clicks once audio has resumed, also on, off, on', async () => {
    const sfx = new Sfx();
    sfx.setMuted(false);
    const ctx = FakeContext.last!;
    ctx.settle();
    await flush();
    expect(ctx.started).toBe(1);
    sfx.setMuted(true);
    sfx.setMuted(false);
    expect(ctx.started).toBe(1); // still resuming: nothing yet
    ctx.settle();
    await flush();
    expect(ctx.started).toBe(2);
  });

  it('no click when a saved sound setting comes back on at the first press', async () => {
    const sfx = new Sfx();
    sfx.muted = false; // main.ts restores 'on' from storage before any press
    sfx.wake(true); // the first press, which may be a jump
    const ctx = FakeContext.last!;
    ctx.settle();
    await flush();
    expect(ctx.state).toBe('running');
    expect(ctx.started).toBe(0);
  });

  it('no click if sound is turned off again before the resume finishes', async () => {
    const sfx = new Sfx();
    sfx.setMuted(false);
    const ctx = FakeContext.last!;
    sfx.setMuted(true);
    ctx.settle();
    await flush();
    expect(ctx.started).toBe(0);
  });
});

describe('sample files', () => {
  const present = new Set(Object.keys(import.meta.glob('../public/sfx/*.mp3', { query: '?url', import: 'default', eager: true })).map((p) => p.split('/').pop()));
  it('every cue in SAMPLES has its file in public/sfx/', () => {
    for (const [cue, def] of Object.entries(SAMPLES)) expect(present.has(def!.file), `${cue}: ${def!.file}`).toBe(true);
  });
  it('every file in public/sfx/ is used by some cue', () => {
    const used = new Set(Object.values(SAMPLES).map((d) => d!.file));
    for (const file of present) expect(used.has(file!), file).toBe(true);
  });
});
