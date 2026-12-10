// The game's music, and which track plays where. Loop points were measured from
// each file (see src/assets/audio/README.md); keep them in step if a file is re-encoded.

import type { LoopTrack } from './music';
import titleThemeUrl from './assets/audio/title-theme.mp3';
import labThemeUrl from './assets/audio/lab-theme.mp3';
import chemThemeUrl from './assets/audio/chem-theme.mp3';
import dashThemeUrl from './assets/audio/dash-theme.mp3';
import bossThemeUrl from './assets/audio/boss-theme.mp3';
import endingThemeUrl from './assets/audio/ending-theme.mp3';
import openingThemeUrl from './assets/audio/opening-theme.mp3';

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

/** "Gold Medal Experiment", the ending: a 11.9 s lead-in, then a 48.0 s loop. */
export const ENDING_THEME: LoopTrack = {
  url: endingThemeUrl,
  loopStart: 11.879728,
  loopEnd: 59.871723,
  onset: 680 / 44100,
  volume: 0.4,
};

/**
 * "Safety Goggles Required", the opening scene before Level 1. Played once, not looped:
 * the first 90 s of Nick's 3-minute track, faded over its last 4.5 s. If the scene
 * runs longer it finishes in silence; if it is skipped the music fades with it.
 */
export const OPENING_THEME: LoopTrack = {
  url: openingThemeUrl,
  loopStart: 0,
  loopEnd: 90,
  onset: 0,
  volume: 0.4,
  loop: false,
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
 * starts (the rush has its own bass line). The opening scene has its own music. After the last level is won, its exit
 * scene and the final results card play the ending theme. When the real ending
 * scene is built, this is the one place to move that to.
 */
export function levelMusicFor(levelIndex: number, phase: string, scene: string | null, rush: boolean, lastLevel = false): LoopTrack | null {
  if (scene === 'intro') return OPENING_THEME; // the game's opening scene, before Level 1
  if (lastLevel && (phase === 'outro' || phase === 'results')) return ENDING_THEME;
  const on = scene === null && (phase === 'stage' || (phase === 'play' && !rush));
  return on ? (LEVEL_TRACKS[levelIndex] ?? null) : null;
}
