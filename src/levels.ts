// The levels in play order, with what the game needs to know around each one:
// its scenes, where its records are kept, and the words on its cards.

import { GALLERIA } from './galleria';
import { HALL } from './hall';
import { LEVEL, type Level } from './level';
import { LUNCH } from './lunch';
import { GYM } from './gym';
import { AUDITORIUM } from './auditorium';
import { FIELDHOUSE } from './fieldhouse';
import { BASEMENT } from './basement';
import { OFFICE } from './office';
import type { ArtSet } from './pack';
import { BEST_KEY, GALLERIA_BEST_KEY, HALL_BEST_KEY, LUNCH_BEST_KEY, OFFICE_BEST_KEY, GYM_BEST_KEY, AUDITORIUM_BEST_KEY, FIELDHOUSE_BEST_KEY, BASEMENT_BEST_KEY } from './storage';
import type { StringKey } from './strings';

export type SceneId = 'intro' | 'outro' | 'hallOutro' | 'galleriaOutro' | 'lunchIntro' | 'lunchOutro' | 'officeIntro' | 'officeOutro' | 'gymIntro' | 'gymOutro' | 'auditoriumIntro' | 'auditoriumOutro' | 'fieldIntro' | 'fieldOutro' | 'basementIntro' | 'brassAwake' | 'basementOutro';

export interface LevelEntry {
  level: Level;
  intro: SceneId | null; // played on arriving here: at the start of a visit, or by Next level. Not on a restart or a replay.
  outro: SceneId; // the handoff scene at the exit
  bestKey: string; // where this course's records are kept on the device
  art: ArtSet; // the sprite sheets it cannot be played without
  text: {
    title: StringKey; // browser tab
    canvas: StringKey; // what the playfield is, for a screen reader
    cleared: StringKey; // heading of the results card
    gold: StringKey; // the stamp for every atom in one run
    goldHint: StringKey; // how to earn the gold stamp
    next: StringKey; // the next objective, on the results card
    gameOver: StringKey;
  };
}

/**
 * The scenes between levels (every arrival scene but the opening, and every
 * exit scene but the last level's) are switched off for now. Each level keeps
 * its scene ids, so setting this back to true restores them all as they were.
 */
export const BETWEEN_LEVEL_SCENES = false;

export const LEVELS: readonly LevelEntry[] = [
  {
    level: LEVEL,
    intro: 'intro',
    outro: 'outro',
    bestKey: BEST_KEY,
    art: 'lab',
    text: {
      title: 'title',
      canvas: 'canvasLabel',
      cleared: 'resultsTitle',
      gold: 'resultsGold',
      goldHint: 'resultsGoldHint',
      next: 'resultsNext',
      gameOver: 'gameOverText',
    },
  },
  {
    level: HALL,
    intro: null,
    outro: 'hallOutro',
    bestKey: HALL_BEST_KEY,
    art: 'hall',
    text: {
      title: 'titleHall',
      canvas: 'canvasLabelHall',
      cleared: 'resultsTitleHall',
      gold: 'resultsGoldHall',
      goldHint: 'resultsGoldHintHall',
      next: 'resultsNextHall',
      gameOver: 'gameOverTextHall',
    },
  },
  {
    level: GALLERIA,
    intro: null,
    outro: 'galleriaOutro',
    bestKey: GALLERIA_BEST_KEY,
    art: 'galleria',
    text: {
      title: 'titleGalleria',
      canvas: 'canvasLabelGalleria',
      cleared: 'resultsTitleGalleria',
      gold: 'resultsGoldGalleria',
      goldHint: 'resultsGoldHintGalleria',
      next: 'resultsNextGalleria',
      gameOver: 'gameOverTextGalleria',
    },
  },
  {
    level: LUNCH,
    intro: 'lunchIntro',
    outro: 'lunchOutro',
    bestKey: LUNCH_BEST_KEY,
    art: 'lunch',
    text: {
      title: 'titleLunch',
      canvas: 'canvasLabelLunch',
      cleared: 'resultsTitleLunch',
      gold: 'resultsGoldLunch',
      goldHint: 'resultsGoldHintLunch',
      next: 'resultsNextLunch',
      gameOver: 'gameOverTextLunch',
    },
  },
  {
    level: OFFICE,
    intro: 'officeIntro',
    outro: 'officeOutro',
    bestKey: OFFICE_BEST_KEY,
    art: 'office',
    text: {
      title: 'titleOffice',
      canvas: 'canvasLabelOffice',
      cleared: 'resultsTitleOffice',
      gold: 'resultsGoldOffice',
      goldHint: 'resultsGoldHintOffice',
      next: 'resultsNextOffice',
      gameOver: 'gameOverTextOffice',
    },
  },
  {
    level: GYM,
    intro: 'gymIntro',
    outro: 'gymOutro',
    bestKey: GYM_BEST_KEY,
    art: 'gym',
    text: {
      title: 'titleGym',
      canvas: 'canvasLabelGym',
      cleared: 'resultsTitleGym',
      gold: 'resultsGoldGym',
      goldHint: 'resultsGoldHintGym',
      next: 'resultsNextGym',
      gameOver: 'gameOverTextGym',
    },
  },
  {
    level: AUDITORIUM,
    intro: 'auditoriumIntro',
    outro: 'auditoriumOutro',
    bestKey: AUDITORIUM_BEST_KEY,
    art: 'auditorium',
    text: {
      title: 'titleAuditorium',
      canvas: 'canvasLabelAuditorium',
      cleared: 'resultsTitleAuditorium',
      gold: 'resultsGoldAuditorium',
      goldHint: 'resultsGoldHintAuditorium',
      next: 'resultsNextAuditorium',
      gameOver: 'gameOverTextAuditorium',
    },
  },
  {
    level: FIELDHOUSE,
    intro: 'fieldIntro',
    outro: 'fieldOutro',
    bestKey: FIELDHOUSE_BEST_KEY,
    art: 'fieldhouse',
    text: {
      title: 'titleFieldhouse',
      canvas: 'canvasLabelFieldhouse',
      cleared: 'resultsTitleFieldhouse',
      gold: 'resultsGoldFieldhouse',
      goldHint: 'resultsGoldHintFieldhouse',
      next: 'resultsNextFieldhouse',
      gameOver: 'gameOverTextFieldhouse',
    },
  },
  {
    level: BASEMENT,
    intro: 'basementIntro',
    outro: 'basementOutro',
    bestKey: BASEMENT_BEST_KEY,
    art: 'basement',
    text: {
      title: 'titleBasement',
      canvas: 'canvasLabelBasement',
      cleared: 'resultsTitleBasement',
      gold: 'resultsGoldBasement',
      goldHint: 'resultsGoldHintBasement',
      next: 'resultsNextBasement',
      gameOver: 'gameOverTextBasement',
    },
  },
];

/** A one-level game around any level, for tests. */
export function soloEntry(level: Level, bestKey = 'zornscience.test.best'): LevelEntry {
  return { ...LEVELS[0]!, level, intro: 'intro', outro: 'outro', bestKey };
}
