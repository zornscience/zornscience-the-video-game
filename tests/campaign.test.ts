// Saving the campaign for Continue, the cap on extra lives, and each level's own bell time.
import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory } from '../src/bot';
import { Game } from '../src/game';
import type { AtomDef } from '../src/level';
import { LEVELS } from '../src/levels';
import { NO_INPUT, bellTicks, createState, step } from '../src/sim';
import { CAMPAIGN_KEY, readCampaign, readCampaignState, writeCampaign } from '../src/storage';
import { STRINGS } from '../src/strings';
import { TUNE, frames } from '../src/tunables';

const TUNE100 = TUNE;
import { FLOOR, blockedStorage, memoryStorage, rig } from './helpers';

function botClear(game: Game, pick: 'zero' | 'main' | 'all'): void {
  const mem = newBotMemory();
  const route = ROUTES[game.level.id][pick];
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
  expect(game.phase).toBe('outro');
  for (let i = 0; i < 60 && !game.skipScene(); i++) game.step(NO_INPUT); // Skip works once the exit scene's lockout is over
  expect(game.phase).toBe(game.hasNext ? 'results' : 'ended'); // the last level's ending goes back to the title
}

describe('the extra-life cap', () => {
  const row = (n: number): AtomDef[] => Array.from({ length: n }, (_, i) => ({ id: `a${i}`, kind: 'main', beat: 1, x: 300 + i * 14, y: FLOOR - 20 }));

  it('a milestone below the cap is an extra life; at the cap it is the bonus points instead', () => {
    const TUNE = { ...TUNE100, atomsPerLife: 10 }; // short rig: the game itself uses 100
    const level = rig({});
    level.atoms = row(TUNE.atomsPerLife * 2);
    const state = createState(level, TUNE, TUNE.maxLives - 1);
    const seen: string[] = [];
    for (let i = 0; i < 400; i++) {
      step(state, { dir: 1, jumpHeld: false, jumpPressed: false }, level, TUNE);
      seen.push(...state.events.filter((e) => e === 'extraLife' || e === 'lifeBonus'));
    }
    expect(state.atomCount).toBe(TUNE.atomsPerLife * 2);
    expect(seen).toEqual(['extraLife', 'lifeBonus']);
    expect(state.lives).toBe(TUNE.maxLives);
    expect(state.score).toBe(TUNE.atomsPerLife * 2 * TUNE.atomPoints + TUNE.lifeBonus);
  });

  it('a level is never entered with more than the cap', () => {
    expect(createState(rig({}), TUNE, 40).lives).toBe(TUNE.maxLives);
    expect(TUNE.maxLives).toBeGreaterThan(TUNE.startLives);
  });

  it('the toast names the same bonus as the tunable', () => {
    expect(STRINGS.en.toastLifeBonus).toContain(String(TUNE.lifeBonus));
  });
});

describe('the campaign save', () => {
  it('a clear saves the next level, the banked score and the lives carried', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    expect(storage.data.has(CAMPAIGN_KEY)).toBe(false);
    botClear(game, 'main');
    expect(readCampaign(storage, LEVELS.length)).toEqual({ level: 1, banked: game.campaign.banked, carry: game.campaign.carry, atoms: 25, rev: 1, order: 2 });
  });

  it('the running atom count is saved, and Continue picks it up; an older save without it starts at 0', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 2, banked: 6700, carry: 3, atoms: 67 });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    expect(game.sim.atomBase).toBe(67);
    expect(game.campaign.atoms).toBe(67);
    storage.setItem(CAMPAIGN_KEY, JSON.stringify({ level: 2, banked: 6700, carry: 3, rev: 4 }));
    expect(readCampaign(storage, LEVELS.length)).toEqual({ level: 2, banked: 6700, carry: 3, atoms: 0, rev: 4, order: 2 });
  });

  it('Continue starts the saved level with the saved score and lives, and its arrival scene', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 3, banked: 12345, carry: 6 });
    const save = readCampaign(storage, LEVELS.length)!;
    const game = new Game(LEVELS, TUNE, storage, { intro: true, saveCampaign: true });
    game.resumeCampaign(save);
    expect(game.level.id).toBe('lunch');
    expect(game.phase).toBe('intro');
    expect(game.shownScore).toBe(12345);
    expect(game.sim.lives).toBe(6);
    expect(game.standalone).toBe(false);
    game.skipScene();
    expect(game.phase).toBe('play');
    // Restart keeps the place in the campaign.
    game.newAttempt();
    expect(game.sim.lives).toBe(6);
    expect(game.shownScore).toBe(12345);
  });

  it('a saved carry over the cap is brought down to it', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false });
    game.resumeCampaign({ level: 2, banked: 0, carry: 30 });
    expect(game.sim.lives).toBe(TUNE.maxLives);
  });

  it('a stand-alone replay and a tester launch save nothing', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    botClear(game, 'zero');
    const saved = storage.data.get(CAMPAIGN_KEY);
    game.newAttempt(); // Replay from the results card
    botClear(game, 'all');
    expect(storage.data.get(CAMPAIGN_KEY)).toBe(saved);

    const tester = memoryStorage();
    const direct = new Game(LEVELS, TUNE, tester, { intro: false, start: 1 });
    botClear(direct, 'zero');
    expect(tester.data.has(CAMPAIGN_KEY)).toBe(false);
  });

  it('clearing the last level ends the save: there is nothing left to continue', () => {
    const storage = memoryStorage();
    const last = LEVELS.length - 1;
    writeCampaign(storage, { level: last, banked: 100, carry: 3 });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    botClear(game, 'zero');
    expect(readCampaign(storage, LEVELS.length)).toBeNull();
    expect(JSON.parse(storage.data.get(CAMPAIGN_KEY)!)).toEqual({ done: true, rev: 2 });
  });

  it('an older tab cannot roll the save back', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 1, banked: 0, carry: 3 });
    // Two tabs both Continue at Stage 2.
    const a = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    const b = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    a.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    b.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    botClear(a, 'zero');
    expect(a.nextLevel()).toBe(true);
    botClear(a, 'zero');
    expect(readCampaign(storage, LEVELS.length)!.level).toBe(3);
    botClear(b, 'zero'); // B is behind: its clear of Stage 2 is not saved
    expect(readCampaign(storage, LEVELS.length)!.level).toBe(3);
    expect(b.nextLevel()).toBe(true);
    botClear(b, 'zero'); // nor anything after it
    expect(readCampaign(storage, LEVELS.length)!.level).toBe(3);
    // A, still current, goes on saving.
    expect(a.nextLevel()).toBe(true);
    botClear(a, 'zero');
    expect(readCampaign(storage, LEVELS.length)!.level).toBe(4);
  });

  it('New Game sets the old save aside at once, then saves its own', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 4, banked: 9000, carry: 7 });
    const fresh = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    expect(fresh.newCampaign(readCampaignState(storage, LEVELS.length))).toBe(true);
    expect(readCampaign(storage, LEVELS.length)).toBeNull(); // a reload now offers no Continue
    botClear(fresh, 'zero');
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 1, banked: fresh.campaign.banked });
  });

  it('starting from a stale title revision cannot discard a newer checkpoint', () => {
    const storage = memoryStorage();
    const shown = readCampaignState(storage, LEVELS.length);
    writeCampaign(storage, { level: 4, banked: 9000, carry: 7 });
    const fresh = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    expect(fresh.newCampaign(shown)).toBe(false);
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 4, banked: 9000, carry: 7 });
  });

  it('a save from before revisions still continues and saves', () => {
    const storage = memoryStorage();
    storage.data.set(CAMPAIGN_KEY, JSON.stringify({ level: 1, banked: 50, carry: 3 }));
    const save = readCampaign(storage, LEVELS.length)!;
    expect(save.rev).toBe(0);
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(save);
    botClear(game, 'zero');
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 2, rev: 1 });
  });

  it('a damaged or impossible save is ignored, and blocked storage is harmless', () => {
    const storage = memoryStorage();
    for (const raw of ['{', 'null', '[]', '{"done":true,"rev":4}', '{"level":0,"banked":0,"carry":3}', `{"level":${LEVELS.length},"banked":0,"carry":3}`, '{"level":2,"banked":-1,"carry":3}', '{"level":2,"banked":0,"carry":1.5}', '{"level":"2","banked":0,"carry":3}']) {
      storage.data.set(CAMPAIGN_KEY, raw);
      expect(readCampaign(storage, LEVELS.length), raw).toBeNull();
    }
    expect(readCampaign(blockedStorage(), LEVELS.length)).toBeNull();
    expect(() => writeCampaign(blockedStorage(), { level: 1, banked: 0, carry: 3 })).not.toThrow();
    expect(readCampaign(null, LEVELS.length)).toBeNull();
  });
});

describe('Game Over and the save (Nick, Dec 20: GAME OVER, then the title; Dec 21: no Continue)', () => {
  const outOfLives = (game: Game): void => {
    game.sim.mode = 'gameover'; // the sim's own last wipeout is covered in rules.test.ts
    game.step(NO_INPUT);
    expect(game.phase).toBe('gameover');
  };

  it('clears the campaign save, so the title offers only New Game (Nick, Dec 21: no Continue after Game Over)', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 2, banked: 6700, carry: 0, atoms: 40 });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    outOfLives(game);
    expect(readCampaign(storage, LEVELS.length)).toBeNull();
    game.resetForTitle();
    expect(game.newCampaign(readCampaignState(storage, LEVELS.length))).toBe(true);
    expect(game.levelIndex).toBe(0);
    expect(game.shownScore).toBe(0);
  });

  it('keeps Replay Stages unlocks when the save is cleared', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    botClear(game, 'main');
    expect(game.nextLevel()).toBe(true);
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 1 });
    outOfLives(game);
    expect(readCampaign(storage, LEVELS.length)).toBeNull();
    expect(game.completedLevels()).toContain(0);
  });

  it('a stand-alone replay or a tester launch leaves the save alone', () => {
    const tester = memoryStorage();
    writeCampaign(tester, { level: 4, banked: 100, carry: 2 });
    const before = tester.data.get(CAMPAIGN_KEY);
    const launch = new Game(LEVELS, TUNE, tester, { intro: false, start: 3, saveCampaign: false });
    outOfLives(launch);
    expect(tester.data.get(CAMPAIGN_KEY)).toBe(before);

    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    botClear(game, 'main');
    const saved = storage.data.get(CAMPAIGN_KEY);
    game.newAttempt(); // Replay from the results card
    outOfLives(game);
    expect(storage.data.get(CAMPAIGN_KEY)).toBe(saved);
  });

  it('after a Game Over, a New Game from the title skips the opening it has already played this visit (Nick, Dec 20)', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: true, saveCampaign: true });
    expect(game.phase).toBe('intro'); // the opening plays on the first New Game
    game.skipScene();
    outOfLives(game);
    game.resetForTitle(); // the GAME OVER screen goes back to the title
    expect(game.newCampaign(readCampaignState(storage, LEVELS.length))).toBe(true);
    expect(game.levelIndex).toBe(0);
    expect(game.scene).toBeNull();
    expect(game.phase).not.toBe('intro');
  });

  it('a save that cannot be overwritten (storage full) is removed instead', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 2, banked: 6700, carry: 0 });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    const set = storage.setItem.bind(storage);
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    outOfLives(game);
    storage.setItem = set;
    expect(readCampaign(storage, LEVELS.length)).toBeNull();
  });

  it('after the storage-full fallback, a stale tab cannot clear a new game\'s checkpoint (review on PR 132)', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 2, banked: 6700, carry: 0 });
    const first = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    const second = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    first.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    second.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    const set = storage.setItem.bind(storage);
    let full = true;
    storage.setItem = (key, value) => {
      if (full) { full = false; throw new Error('QuotaExceededError'); } // the first write fails, then space is freed
      set(key, value);
    };
    outOfLives(first);
    storage.setItem = set;
    expect(readCampaign(storage, LEVELS.length)).toBeNull();
    first.resetForTitle();
    expect(first.newCampaign(readCampaignState(storage, LEVELS.length))).toBe(true);
    botClear(first, 'main'); // a fresh checkpoint at Level 2
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 1 });
    outOfLives(second); // the other tab still holds the old revision
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 1 });
  });

  it('a stale tab does not clear a newer save at Game Over', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 2, banked: 6700, carry: 0 });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    writeCampaign(storage, { level: 5, banked: 20000, carry: 4 }); // another tab went on
    outOfLives(game);
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 5, banked: 20000 });
  });
});

describe('the bell time', () => {
  it('is the shared tunable unless a level sets its own', () => {
    const level = rig({});
    expect(bellTicks(level, TUNE)).toBe(frames(TUNE.bellTime));
    level.bellTime = 90;
    expect(bellTicks(level, TUNE)).toBe(frames(90));
  });

  it('a level with its own time rings its bell then', () => {
    const level = rig({});
    level.bell = true;
    level.bellTime = 2;
    const state = createState(level, TUNE);
    step(state, { dir: 1, jumpHeld: false, jumpPressed: false }, level, TUNE);
    let rang = -1;
    for (let i = 1; i < 300 && rang < 0; i++) {
      step(state, NO_INPUT, level, TUNE);
      if (state.events.includes('bell')) rang = state.run.ticks;
    }
    expect(rang).toBe(frames(2));
  });
});

describe('the level registry', () => {
  it('every level has its scenes, a look, bot routes and its own records', async () => {
    const { LOOKS } = await import('../src/looks');
    const { SCENES } = await import('../src/game');
    for (const entry of LEVELS) {
      expect(LOOKS[entry.level.id], entry.level.id).toBeDefined();
      expect(ROUTES[entry.level.id], entry.level.id).toBeDefined();
      expect(SCENES[entry.outro].length).toBeGreaterThan(0);
      if (entry.intro) expect(SCENES[entry.intro].length).toBeGreaterThan(0);
    }
    expect(new Set(LEVELS.map((e) => e.level.id)).size).toBe(LEVELS.length);
    expect(new Set(LEVELS.map((e) => e.bestKey)).size).toBe(LEVELS.length);
  });
});

// Review of PR 83 (Dec 17): the Field House moved before the auditorium. A save from the old order, written after the
// auditorium was cleared, pointed at the Field House (old index 7). It must not replay the auditorium, bank its
// points twice, or skip the Field House.
describe('a campaign saved before the Field House and auditorium swapped places', () => {
  const at = (id: string): number => LEVELS.findIndex((e) => e.level.id === id);

  it('an old save past the auditorium resumes at the Field House, then skips the auditorium for the basement', () => {
    const storage = memoryStorage();
    storage.setItem(CAMPAIGN_KEY, JSON.stringify({ level: 7, banked: 50000, carry: 4, atoms: 12, rev: 9 }));
    const save = readCampaign(storage, LEVELS.length)!;
    expect(save).toMatchObject({ level: at('fieldhouse'), banked: 50000, carry: 4, order: 2, cleared: ['auditorium'] });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(save);
    expect(game.level.id).toBe('fieldhouse');
    expect(game.shownScore).toBe(50000);
    botClear(game, 'main');
    const fieldScore = game.result!.score;
    expect(game.campaign.banked).toBe(50000 + fieldScore); // the auditorium's points are not banked again
    expect(game.hasNext).toBe(true);
    // Saved on: the basement next, nothing left to skip.
    expect(readCampaign(storage, LEVELS.length)).toEqual({ level: at('basement'), banked: 50000 + fieldScore, carry: game.campaign.carry, atoms: game.campaign.atoms, rev: 10, order: 2 });
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('basement');
    expect(game.shownScore).toBe(50000 + fieldScore);
  });

  it('a Continue of that migrated save in a later visit still skips the auditorium', () => {
    const storage = memoryStorage();
    storage.setItem(CAMPAIGN_KEY, JSON.stringify({ level: 7, banked: 50000, carry: 4, rev: 9 }));
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true, betweenScenes: false });
    game.resumeCampaign(readCampaign(storage, LEVELS.length)!);
    expect(game.level.id).toBe('fieldhouse');
    expect(LEVELS[game.nextIndex]!.level.id).toBe('basement');
  });

  it('an old save at the old auditorium (gym just cleared) goes on to the Field House, then the auditorium', () => {
    const storage = memoryStorage();
    storage.setItem(CAMPAIGN_KEY, JSON.stringify({ level: 6, banked: 40000, carry: 3, rev: 2 }));
    const save = readCampaign(storage, LEVELS.length)!;
    expect(save.level).toBe(at('fieldhouse'));
    expect(save.cleared).toBeUndefined();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: true });
    game.resumeCampaign(save);
    expect(LEVELS[game.nextIndex]!.level.id).toBe('auditorium');
  });

  it('a save in the new order is read as written', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 7, banked: 1, carry: 3, order: 2 });
    expect(readCampaign(storage, LEVELS.length)).toMatchObject({ level: 7, order: 2 });
    expect(readCampaign(storage, LEVELS.length)!.cleared).toBeUndefined();
    expect(LEVELS[7]!.level.id).toBe('auditorium');
  });
});
