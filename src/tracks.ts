// The game's music, and which track plays where. Loop points were measured from
// each file (see src/assets/audio/README.md); keep them in step if a file is re-encoded.

import type { LoopTrack } from './music';
import titleThemeUrl from './assets/audio/title-theme.mp3';
import labThemeUrl from './assets/audio/lab-theme.mp3';
import chemThemeUrl from './assets/audio/chem-theme.mp3';
import dashThemeUrl from './assets/audio/dash-theme.mp3';
import bossThemeUrl from './assets/audio/boss-theme.mp3';

/** "After School Alchemy": an 8 s lead-in, then a 41.3 s loop. */
export const TITLE_THEME: LoopTrack = {
  url: titleThemeUrl,
  loopStart: 8.027392,
  loopEnd: 49.312381,
  onset: 472 / 44100,
  volume: 0.5,
};

/** "The Lab Coat Hustle", Levels 1 and 2: a 7.3 s lead-in, then a 46.3 s loop. Quieter than the title, under the effects. */
export const LAB_THEME: LoopTrack = {
  url: labThemeUrl,
  loopStart: 7.30551,
  loopEnd: 53.649501,
  onset: 608 / 44100,
  volume: 0.35,
};

/** "Chemistry Class Calamity", Levels 3 to 5: a 10.8 s lead-in, then a 49.6 s loop. */
export const CHEM_THEME: LoopTrack = {
  url: chemThemeUrl,
  loopStart: 10.752789,
  loopEnd: 60.393787,
  onset: 1432 / 44100,
  volume: 0.35,
};

/** "Lab Coat Dash", Levels 6 to 8: a 20.7 s lead-in, then a 44.1 s loop. */
export const DASH_THEME: LoopTrack = {
  url: dashThemeUrl,
  loopStart: 20.728209,
  loopEnd: 64.8422,
  onset: 762 / 44100,
  volume: 0.35,
};

/** "March of the Clockwork Statue", Level 9 and the Brassman: a 17.3 s lead-in, then a 34.9 s loop. */
export const BOSS_THEME: LoopTrack = {
  url: bossThemeUrl,
  loopStart: 17.313673,
  loopEnd: 52.21068,
  onset: 697 / 44100,
  volume: 0.35,
};

/** Each level's track by its place in LEVELS (Level 1 first), or null for none yet. */
export const LEVEL_TRACKS: readonly (LoopTrack | null)[] = [
  LAB_THEME, LAB_THEME,
  CHEM_THEME, CHEM_THEME, CHEM_THEME,
  DASH_THEME, DASH_THEME, DASH_THEME,
  BOSS_THEME,
];

/**
 * What a level plays: its track on the objective card and in play, nothing in the
 * scenes, on the results, Game Over and tardy cards, or once the hall's late rush
 * starts (the rush has its own bass line).
 */
export function levelMusicFor(levelIndex: number, phase: string, inScene: boolean, rush: boolean): LoopTrack | null {
  const on = !inScene && (phase === 'stage' || (phase === 'play' && !rush));
  return on ? (LEVEL_TRACKS[levelIndex] ?? null) : null;
}
