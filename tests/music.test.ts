import { describe, expect, it } from 'vitest';
import { TITLE_THEME_TIMING, loopPoints, type LoopTrack } from '../src/music';

const track: LoopTrack = { url: 'x.mp3', ...TITLE_THEME_TIMING, volume: 0.5 };

/** A decoded buffer: `lead` seconds of silence, then sound to the end. */
function buffer(rate: number, seconds: number, lead: number): Float32Array {
  const data = new Float32Array(Math.round(rate * seconds));
  const onset = Math.round((lead + TITLE_THEME_TIMING.onset) * rate);
  for (let i = onset; i < data.length; i++) data[i] = 0.3;
  return data;
}

describe('title theme loop points', () => {
  it('the loop is the 41.3 s measured from the track and ends inside the file', () => {
    expect(track.loopEnd - track.loopStart).toBeCloseTo(41.285, 3);
    const { start, end } = loopPoints(track, buffer(44100, 49.81, 0), 44100);
    expect(start).toBeCloseTo(track.loopStart, 3);
    expect(end).toBeCloseTo(track.loopEnd, 3);
  });

  it('a decoder that keeps the encoder lead-in moves both points by the same amount', () => {
    const lead = 1105 / 44100;
    const { start, end } = loopPoints(track, buffer(48000, 49.81 + lead, lead), 48000);
    expect(start - track.loopStart).toBeCloseTo(lead, 3);
    expect(end - start).toBeCloseTo(track.loopEnd - track.loopStart, 3);
  });

  it('a short or silent buffer never gets a loop past its end', () => {
    const silent = loopPoints(track, new Float32Array(44100 * 20), 44100);
    expect(silent.end).toBeLessThanOrEqual(20);
    expect(silent.start).toBeLessThan(silent.end);
  });
});
