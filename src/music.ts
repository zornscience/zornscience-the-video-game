// Looping music tracks on the sound effects' AudioContext. A track is fetched
// only when it is wanted with the sound on, so a muted player never downloads
// it. Web Audio loops sample-accurately, which an <audio loop> element does not.

export interface LoopTrack {
  url: string;
  /** Where the loop begins and ends, in seconds of the file as encoded. */
  loopStart: number;
  loopEnd: number;
  /**
   * The first sample louder than ONSET_LEVEL, in seconds of the encoded file.
   * Some decoders keep the encoder's lead-in silence and some trim it; finding
   * the same sample in the decoded buffer lines the loop points up either way.
   */
  onset: number;
  /** Playback gain, 0 to 1, under the synthesized effects. */
  volume: number;
}

const ONSET_LEVEL = 0.01;

/** The loop points in a decoded buffer, moved by however much lead-in the decoder kept or trimmed. */
export function loopPoints(track: LoopTrack, data: Float32Array, sampleRate: number): { start: number; end: number } {
  let first = 0;
  while (first < data.length && Math.abs(data[first]!) <= ONSET_LEVEL) first++;
  const shift = first < data.length ? Math.max(-0.2, Math.min(0.2, first / sampleRate - track.onset)) : 0;
  const duration = data.length / sampleRate;
  const end = Math.min(track.loopEnd + shift, duration);
  return { start: Math.max(0, Math.min(track.loopStart + shift, end - 0.5)), end };
}

interface Playing {
  track: LoopTrack;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class Music {
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private wanted: LoopTrack | null = null;
  private playing: Playing | null = null;
  private fadeOut = 1;

  /** `context` returns the running AudioContext, or null while the sound is off or not yet allowed. */
  constructor(private readonly context: () => AudioContext | null) {}

  /** The track that should be playing now, or null for silence. Changing it fades the old one out over `fade` seconds. */
  want(track: LoopTrack | null, fade = 1): void {
    this.wanted = track;
    this.fadeOut = fade;
    this.sync();
  }

  get current(): LoopTrack | null {
    return this.playing?.track ?? null;
  }

  /** The loop as the playing source has it, in seconds of the decoded buffer (for the browser check). */
  get loop(): [number, number] | null {
    const p = this.playing;
    return p ? [p.source.loopStart, p.source.loopEnd] : null;
  }

  /** Call whenever the sound or the context changes: starts the wanted track if it can, stops one that is no longer wanted. */
  sync(): void {
    const ctx = this.context();
    if (this.playing && (this.playing.track !== this.wanted || !ctx)) this.stop(ctx ? this.fadeOut : 0);
    if (!ctx || !this.wanted || this.playing) return;
    const track = this.wanted;
    void this.load(ctx, track.url).then((buffer) => {
      // Still wanted, still allowed, and nothing started meanwhile?
      if (!buffer || this.wanted !== track || this.playing || this.context() !== ctx) return;
      this.start(ctx, track, buffer);
    });
  }

  private load(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    let pending = this.buffers.get(url);
    if (!pending) {
      pending = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
        .then((bytes) => ctx.decodeAudioData(bytes))
        .catch(() => {
          this.buffers.delete(url); // try again next time it is wanted
          return null;
        });
      this.buffers.set(url, pending);
    }
    return pending;
  }

  private start(ctx: AudioContext, track: LoopTrack, buffer: AudioBuffer): void {
    try {
      const { start, end } = loopPoints(track, buffer.getChannelData(0), buffer.sampleRate);
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = end;
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(track.volume, ctx.currentTime + 0.05);
      source.connect(gain).connect(ctx.destination);
      source.start();
      this.playing = { track, source, gain };
    } catch {
      this.playing = null; // no music; the game goes on
    }
  }

  private stop(fade: number): void {
    const playing = this.playing;
    this.playing = null;
    if (!playing) return;
    try {
      const ctx = playing.source.context;
      const now = ctx.currentTime;
      playing.gain.gain.cancelScheduledValues(now);
      playing.gain.gain.setValueAtTime(playing.gain.gain.value, now);
      playing.gain.gain.linearRampToValueAtTime(0, now + Math.max(0.01, fade));
      playing.source.stop(now + Math.max(0.01, fade) + 0.05);
    } catch {
      // Already stopped.
    }
  }
}

/** "After School Alchemy", the title screen's theme: an 8 s lead-in, then a 41.3 s loop. */
export const TITLE_THEME_TIMING = {
  loopStart: 8.027392,
  loopEnd: 49.312381,
  onset: 472 / 44100,
} as const;
