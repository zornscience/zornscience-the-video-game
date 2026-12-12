import { describe, expect, it } from 'vitest';
import { AUTO_SCENES, Game, SCENES, autoPanelSeconds } from '../src/game';
import { LEVELS } from '../src/levels';
import { NO_INPUT } from '../src/sim';
import { STRINGS } from '../src/strings';
import { TUNE, frames } from '../src/tunables';
import { memoryStorage } from './helpers';

// The ending (Nick, Dec 12): taking the capsule ends Level 9; back in the
// classroom it goes into the device and the portal pulls the Staticlings home;
// then a joke in chemistry class, the class laughs, The End, and the title screen.

/** A game in Level 9 with the capsule just taken: its ending has started. */
function atEnding(): Game {
  const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: LEVELS.length - 1 });
  game.sim.brass!.capsule = 'carried';
  game.step(NO_INPUT);
  return game;
}

describe('the ending', () => {
  it('is six panels, ending1 to ending6, each long enough to watch', () => {
    expect(SCENES.ending.map((p) => p.caption)).toEqual(['ending1', 'ending2', 'ending3', 'ending4', 'ending5', 'ending6']);
    for (const p of SCENES.ending) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
    expect(LEVELS[LEVELS.length - 1]!.outro).toBe('ending');
  });

  it('every caption exists and fits in both languages, and the joke is the same joke in both', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const p of SCENES.ending) expect(STRINGS[lang][p.caption].length, `${lang} ${p.caption}`).toBeLessThanOrEqual(90);
      expect(STRINGS[lang].wordTheEnd.length).toBeGreaterThan(0);
      expect(STRINGS[lang].wordHa.length).toBeGreaterThan(0);
    }
    expect(STRINGS.en.ending5).toMatch(/solutions/);
    expect(STRINGS.es.ending5).toMatch(/soluciones/);
  });

  it('starts the moment he takes the capsule, at panel 0', () => {
    const game = atEnding();
    expect(game.sim.mode).toBe('cleared');
    expect(game.phase).toBe('outro');
    expect(game.scene).toMatchObject({ id: 'ending', panel: 0 });
  });

  it('plays through on its own, ignores presses, and ends back at the title (no results card)', () => {
    expect(AUTO_SCENES.has('ending')).toBe(true);
    const game = atEnding();
    const total = SCENES.ending.reduce((t, p) => t + frames(autoPanelSeconds(p)), 0);
    // A press partway through does not turn the page.
    for (let i = 0; i < 90; i++) game.step(NO_INPUT);
    game.step({ dir: 1, jumpHeld: true, jumpPressed: true });
    expect(game.scene?.panel).toBe(0);
    for (let i = 0; i < total + 10 && game.scene; i++) game.step(NO_INPUT);
    expect(game.scene).toBeNull();
    expect(game.phase).toBe('ended');
  });

  it('Skip goes straight to the end, after the exit lockout', () => {
    const game = atEnding();
    expect(game.skipScene()).toBe(false); // the press that took the capsule cannot skip it
    for (let i = 0; i < 30; i++) game.step(NO_INPUT);
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('ended');
  });

  it('after the ending the game is reset for a New Game: Level 1, nothing banked, the opening first', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: LEVELS.length - 1 });
    game.skipScene(); // the basement's arrival scene
    game.sim.brass!.capsule = 'carried';
    for (let i = 0; i < 600 && game.phase !== 'outro'; i++) game.step(NO_INPUT);
    expect(game.scene?.id).toBe('ending');
    for (let i = 0; i < 30; i++) game.step(NO_INPUT);
    game.skipScene();
    expect(game.phase).toBe('ended');
    game.resetForTitle();
    expect(game.levelIndex).toBe(0);
    expect(game.campaign).toEqual({ banked: 0, carry: TUNE.startLives, atoms: 0 });
    expect(game.scene).toMatchObject({ id: 'intro', panel: 0 });
  });
});
