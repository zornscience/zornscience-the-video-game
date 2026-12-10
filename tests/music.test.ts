import { describe, expect, it } from 'vitest';
import { loopPoints } from '../src/music';
import { BOSS_THEME, CHEM_THEME, DASH_THEME, ENDING_THEME, OPENING_THEME, LAB_THEME, LEVEL_TRACKS, TITLE_THEME, levelMusicFor } from '../src/tracks';
import { LEVELS } from '../src/levels';

const track = TITLE_THEME;
const TITLE_THEME_TIMING = TITLE_THEME;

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

describe('level music', () => {
  it('the Levels 1-2 loop is the 46.3 s measured from its track', () => {
    expect(LAB_THEME.loopEnd - LAB_THEME.loopStart).toBeCloseTo(46.344, 3);
  });

  it('the Levels 3-5 loop is the 49.6 s measured from its track', () => {
    expect(CHEM_THEME.loopEnd - CHEM_THEME.loopStart).toBeCloseTo(49.641, 3);
  });

  it('the Levels 6-8 loop is the 44.1 s measured from its track', () => {
    expect(DASH_THEME.loopEnd - DASH_THEME.loopStart).toBeCloseTo(44.114, 3);
  });

  it('the Level 9 loop is the 34.9 s measured from its track', () => {
    expect(BOSS_THEME.loopEnd - BOSS_THEME.loopStart).toBeCloseTo(34.897, 3);
  });

  it('Levels 1-2, 3-5 and 6-8 each share a track, Level 9 has its own; no list entry past the last level', () => {
    expect(LEVEL_TRACKS.slice(0, 9)).toEqual([LAB_THEME, LAB_THEME, CHEM_THEME, CHEM_THEME, CHEM_THEME, DASH_THEME, DASH_THEME, DASH_THEME, BOSS_THEME]);
    expect(LEVEL_TRACKS.length).toBeLessThanOrEqual(LEVELS.length);
  });

  it('plays on the objective card and in play, and fades for scenes, end cards and the late rush', () => {
    expect(levelMusicFor(0, 'stage', null, false)).toBe(LAB_THEME);
    expect(levelMusicFor(2, 'play', null, false)).toBe(CHEM_THEME);
    for (const phase of ['intro', 'outro', 'results', 'gameover', 'tardy']) expect(levelMusicFor(0, phase, null, false)).toBeNull();
    expect(levelMusicFor(0, 'play', 'scene', false)).toBeNull();
    expect(levelMusicFor(1, 'play', null, true)).toBeNull();
    expect(levelMusicFor(99, 'play', null, false)).toBeNull();
  });

  it('after the last level is won, its exit scene and the final results play the ending theme', () => {
    expect(ENDING_THEME.loopEnd - ENDING_THEME.loopStart).toBeCloseTo(47.992, 3);
    expect(levelMusicFor(8, 'outro', 'basementOutro', false, true)).toBe(ENDING_THEME);
    expect(levelMusicFor(8, 'results', null, false, true)).toBe(ENDING_THEME);
    expect(levelMusicFor(8, 'play', null, false, true)).toBe(BOSS_THEME);
    expect(levelMusicFor(8, 'gameover', null, false, true)).toBeNull();
    expect(levelMusicFor(3, 'results', null, false, false)).toBeNull();
  });

  it('the opening scene plays the opening track once, and no other scene does', () => {
    expect(levelMusicFor(0, 'intro', 'intro', false)).toBe(OPENING_THEME);
    expect(OPENING_THEME.loop).toBe(false);
    expect(levelMusicFor(3, 'intro', 'lunchIntro', false)).toBeNull();
    expect(levelMusicFor(8, 'intro', 'brassAwake', false)).toBeNull();
  });
});
