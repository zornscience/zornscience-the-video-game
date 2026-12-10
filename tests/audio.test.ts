import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
