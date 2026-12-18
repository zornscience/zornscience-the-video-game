import { describe, expect, it, onTestFinished } from 'vitest';
import { ROUTE_ALL, ROUTE_ZERO, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { AUTO_TAIL, Game, OUTRO_LOCKOUT, PANEL_HOLD, SCENES, STAGE_CARD_SECONDS, autoPanelSeconds, formatTime } from '../src/game';
import { LEVEL } from '../src/level';
import { LEVELS, soloEntry } from '../src/levels';
import { OBJECTIVES } from '../src/objectives';
import { NO_INPUT, createState, type SimInput } from '../src/sim';
import { BEST_KEY, OLD_BEST_KEYS, type StorageLike } from '../src/storage';
import { STRINGS } from '../src/strings';
import { TUNE, frames } from '../src/tunables';
import { blockedStorage, memoryStorage, readScene, rig, tuned, vent } from './helpers';

const sceneFrames = (id: 'intro' | 'outro'): number => SCENES[id].reduce((n, p) => n + frames(p.seconds), 0);
const HOLD = frames(PANEL_HOLD);
const PRESS: SimInput = { dir: 0, jumpHeld: true, jumpPressed: true };
const HELD: SimInput = { dir: 0, jumpHeld: true, jumpPressed: false };

function newGame(intro = false, storage: StorageLike | null = memoryStorage()): Game {
  return new Game(LEVELS, TUNE, storage, { intro });
}

/** Let the bot play until the level is cleared. Returns the game on the step the exit was crossed. */
function clearWith(route: BotRoute, game = newGame()): Game {
  const mem = newBotMemory();
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
    game.step(botStep(game.sim, mem, LEVEL, TUNE, route));
  }
  expect(game.phase).toBe('outro');
  return game;
}

/** Let the exit scene run until its Skip control and fresh presses are accepted. */
function passLockout(game: Game): void {
  for (let i = 0; i <= frames(OUTRO_LOCKOUT); i++) game.step(NO_INPUT);
}

describe('stage cards', () => {
  const showFor = frames(STAGE_CARD_SECONDS);

  it('a stage without an objective freezes the whole level and ignores controls for the full card duration', () => {
    // Every stage has had an objective since the gym's hoops (Dec 18): take the gym's away for this test.
    const start = LEVELS.findIndex((e) => e.level.id === 'gym');
    const saved = OBJECTIVES.gym;
    delete OBJECTIVES.gym;
    onTestFinished(() => {
      OBJECTIVES.gym = saved;
    });
    const game = new Game(LEVELS, TUNE, null, { intro: false, start, stageCards: true });
    expect(game.goal).toBeNull();
    const before = structuredClone(game.sim);
    const move: SimInput = { ...PRESS, dir: 1 };
    for (let i = 0; i < showFor - 1; i++) game.step(move);
    expect(game.phase).toBe('stage');
    expect(game.skipScene()).toBe(false);
    expect(game.sim).toEqual(before);
    game.step(move);
    expect(game.phase).toBe('play');
    expect(game.sim).toEqual(before);
    game.step(move);
    expect(game.sim.player.x).toBeGreaterThan(before.player.x);
  });

  it('a stage with an objective shows it and waits, however long, for a fresh press after a short hold', () => {
    const game = new Game(LEVELS, TUNE, null, { intro: false, start: 1, stageCards: true });
    expect(game.goal).toBe('goalBell');
    const before = structuredClone(game.sim);
    // A held direction does nothing, nor does a minute of waiting.
    for (let i = 0; i < 60 * 60; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.phase).toBe('stage');
    expect(game.sim).toEqual(before);
    game.step(NO_INPUT);
    game.step(PRESS);
    expect(game.phase).toBe('play');
    expect(game.sim).toEqual(before); // the press is used up: no jump, and the bell clock has not started
    expect(game.sim.run.started).toBe(false);
  });

  it('an objective card ignores a press, or a tap, in its first moments', () => {
    const game = new Game(LEVELS, TUNE, null, { intro: false, start: 0, stageCards: true });
    expect(game.goal).toBe('goalHdmi');
    game.step(PRESS);
    expect(game.phase).toBe('stage');
    expect(game.dismissStageCard()).toBe(false);
    for (let i = 0; i < HOLD; i++) game.step(NO_INPUT);
    expect(game.dismissStageCard()).toBe(true);
    expect(game.phase).toBe('play');
    expect(game.dismissStageCard()).toBe(false);
  });

  it('every stage with a challenge or a bell has an objective, in both languages', () => {
    for (const entry of LEVELS) {
      const key = OBJECTIVES[entry.level.id];
      if (entry.level.task || entry.level.jam || entry.level.countdown) expect(key, entry.level.id).toBeDefined();
      if (key) for (const lang of ['en', 'es'] as const) expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(20);
    }
  });

  it('an objective card with switches to find names where every one is, in both languages', () => {
    for (const entry of LEVELS) {
      const key = OBJECTIVES[entry.level.id];
      const wheres = (entry.level.task?.targets ?? []).flatMap((t) => (t.where ? [t.where] : []));
      if (!key || wheres.length === 0) continue;
      for (const lang of ['en', 'es'] as const) {
        for (const w of wheres) expect(STRINGS[lang][key], `${lang} ${key} names ${w}`).toContain(STRINGS[lang][w]);
      }
    }
    expect(LEVELS.some((e) => e.level.task?.targets.some((t) => t.where))).toBe(true);
  });

  it('shows after arrival scenes and between stages, while a replay starts straight away', () => {
    const game = new Game(LEVELS, TUNE, null, { intro: true, stageCards: true });
    for (const entry of LEVELS) {
      expect(game.entry).toBe(entry);
      if (entry.intro) {
        expect(game.scene?.id).toBe(entry.intro);
        expect(game.skipScene()).toBe(true);
      }
      expect(game.phase).toBe('stage');
      if (game.goal) {
        for (let i = 0; i <= HOLD; i++) game.step(NO_INPUT);
        game.step(PRESS);
      } else {
        for (let i = 0; i < showFor; i++) game.step(NO_INPUT);
      }
      expect(game.phase).toBe('play');
      // The office door is locked until the jam is cleared.
      if (game.level.jam) game.sim.latch = game.level.jam.hits;
      // So is every door with a challenge in front of it, until it is done.
      if (game.level.task) game.sim.task.done = true;
      // The basement has no door: taking the capsule ends it.
      if (game.sim.brass) game.sim.brass.capsule = 'carried';
      const { x, y, w, h } = game.level.exit;
      Object.assign(game.sim.player, { x: x + w / 2, y: y + h - TUNE.playerHeight });
      game.step(NO_INPUT);
      expect(game.phase).toBe('outro');
      passLockout(game);
      expect(game.skipScene()).toBe(true);
      if (game.hasNext) expect(game.nextLevel()).toBe(true);
    }
    game.newAttempt();
    expect(game.phase).toBe('play');
    game.restartCampaign();
    expect(game.levelIndex).toBe(0);
    expect(game.phase).toBe('stage');
  });
});

describe('opening scene', () => {
  it('plays its ten story beats on its own: each panel turns a moment after its animation ends', () => {
    expect(SCENES.intro).toHaveLength(10);
    for (const p of SCENES.intro) {
      expect(p.seconds).toBeLessThanOrEqual(7);
      const chars = Math.max(STRINGS.en[p.caption].length, STRINGS.es[p.caption].length);
      // The last frame holds 0.8 s, unless the caption needs longer: 1 s to find it plus 50 ms per character.
      expect(autoPanelSeconds(p)).toBeCloseTo(Math.max(p.seconds + AUTO_TAIL, 1 + chars * 0.05), 9);
      expect(autoPanelSeconds(p) - p.seconds).toBeLessThanOrEqual(1.5);
    }
    const total = SCENES.intro.reduce((n, p) => n + autoPanelSeconds(p), 0);
    expect(total).toBeGreaterThanOrEqual(50);
    expect(total).toBeLessThanOrEqual(80);
    const game = newGame(true);
    expect(game.phase).toBe('intro');
    // Left alone, each panel stays up for exactly its time, then the next comes on.
    for (let p = 0; p < SCENES.intro.length; p++) {
      const hold = frames(autoPanelSeconds(SCENES.intro[p]!));
      for (let i = 0; i < hold - 1; i++) game.step(NO_INPUT);
      expect(game.scene!.panel).toBe(p);
      game.step(NO_INPUT);
      if (p + 1 < SCENES.intro.length) expect(game.scene!.panel).toBe(p + 1);
    }
    // After the last panel, play starts with nothing pressed.
    expect(game.phase).toBe('play');
  });

  it('presses never turn its pages, fresh or held, Jump or Right: it keeps its own time, and only Skip ends it', () => {
    const game = newGame(true);
    const right: SimInput = { dir: 1, jumpHeld: false, jumpPressed: false };
    const hold = frames(autoPanelSeconds(SCENES.intro[0]!));
    for (let i = 0; i < hold - 1; i++) game.step(i % 3 === 0 ? PRESS : i % 3 === 1 ? right : NO_INPUT);
    expect(game.scene!.panel).toBe(0);
    game.step(PRESS);
    expect(game.scene!.panel).toBe(1); // turned by its clock, on time, not early
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('play');
    expect(game.scene).toBeNull();
  });
  it('nothing in the level moves during the scene', () => {
    const game = newGame(true);
    const before = structuredClone(game.sim);
    for (let i = 0; i < 200; i++) game.step({ dir: i % 2 === 0 ? -1 : 0, jumpHeld: false, jumpPressed: false });
    expect(game.sim).toEqual(before);
  });

  it('a Jump press does not skip it, even when held or repeated; only the Skip button does', () => {
    const game = newGame(true);
    game.step(PRESS);
    expect(game.phase).toBe('intro');
    for (let i = 0; i < 30; i++) game.step(HELD);
    expect(game.phase).toBe('intro');
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('play');
  });

  it('the press that ends it does not also jump, and neither does holding it', () => {
    const game = newGame(true);
    readScene(game, HOLD + 1);
    expect(game.phase).toBe('play');
    for (let i = 0; i < 30; i++) {
      game.step(HELD);
      expect(game.events).not.toContain('jump');
    }
    expect(game.sim.player.grounded).toBe(true);
    expect(game.sim.player.y).toBe(createState(LEVEL, TUNE).player.y);
  });

  it('a Jump that was already held does not skip', () => {
    const game = newGame(true);
    for (let i = 0; i < 120; i++) game.step(HELD);
    expect(game.phase).toBe('intro');
    expect(game.scene!.panel).toBe(0);
  });

  it('watching and skipping start play from the identical state', () => {
    const watched = newGame(true);
    readScene(watched, 90);
    const skipped = newGame(true);
    skipped.skipScene();
    expect(watched.phase).toBe('play');
    expect(skipped.sim).toEqual(watched.sim);
    expect(skipped.sim).toEqual(createState(LEVEL, TUNE));
    expect(skipped.sim.run.ticks).toBe(0);
  });
});

describe('scenes the reader pages through (all but the opening)', () => {
  const right: SimInput = { dir: 1, jumpHeld: false, jumpPressed: false };
  function exitScene(): Game {
    const game = clearWith(ROUTE_ZERO);
    passLockout(game);
    expect(game.scene).toMatchObject({ id: 'outro', panel: 0 });
    return game;
  }

  it('each panel turns on a fresh Jump press, and the last press ends the scene', () => {
    const game = exitScene();
    for (let p = 0; p < SCENES.outro.length; p++) {
      expect(game.scene!.panel).toBe(p);
      for (let i = 0; i < HOLD; i++) game.step(NO_INPUT);
      game.step(PRESS);
      if (p + 1 < SCENES.outro.length) expect(game.events).toContain('panel');
    }
    expect(game.phase).toBe('results');
    expect(game.events).toContain('sceneEnd');
  });

  it('a press while a panel is new does nothing, so mashing cannot flip past a caption unread', () => {
    const game = exitScene();
    for (let i = game.scene!.panelT; i < HOLD; i++) game.step(i % 2 === 0 ? PRESS : NO_INPUT);
    expect(game.scene!.panel).toBe(0);
    game.step(NO_INPUT);
    game.step(PRESS);
    expect(game.scene!.panel).toBe(1);
    game.step(NO_INPUT);
    game.step(PRESS); // straight away on the new panel
    expect(game.scene!.panel).toBe(1);
  });

  it('Right shows the next panel once per press; the Skip button ends it', () => {
    const game = exitScene();
    for (let i = 0; i < HOLD; i++) game.step(NO_INPUT);
    game.step(right);
    expect(game.scene!.panel).toBe(1);
    for (let i = 0; i < 20; i++) game.step(right); // still held: no further advance
    expect(game.scene!.panel).toBe(1);
    for (let i = 0; i < HOLD; i++) game.step(NO_INPUT);
    expect(game.scene!.panel).toBe(1); // Right held across the hold, then let go: still no turn
    game.step(right);
    expect(game.scene!.panel).toBe(2);
    game.skipScene();
    expect(game.phase).toBe('results');
    expect(game.scene).toBeNull();
  });
});

describe('clearing the level', () => {
  it('the result and the saved bests are fixed on the step the exit is crossed', () => {
    const storage = memoryStorage();
    const game = clearWith(ROUTE_ALL, newGame(false, storage));
    expect(game.events).toContain('clear');
    expect(game.events).toContain('sceneStart');
    expect(game.clearsRecorded).toBe(1);
    expect(game.result).toMatchObject({ score: 4000, atoms: 40, total: 40, gold: true, wipeouts: 0, livesLeft: 3 });
    expect(game.result!.timeTicks).toBe(game.sim.run.ticks);
    expect(JSON.parse(storage.data.get(BEST_KEY)!)).toEqual({ score: 4000, atoms: 40, timeTicks: game.result!.timeTicks });
  });

  it('the first clear of this course is a new best even with a record saved by the published build', () => {
    const storage = memoryStorage();
    const published = JSON.stringify({ score: 2500, atoms: 25, timeTicks: 1709 }); // 28.48 s on the shorter course
    storage.data.set(OLD_BEST_KEYS[0], published);
    const game = clearWith(ROUTE_ZERO, newGame(false, storage));
    const ticks = game.result!.timeTicks;
    // Nobody crosses 503 tiles at 160 px/s in under 49 s.
    expect(ticks).toBeGreaterThan(Math.floor(((LEVEL.exit.x - LEVEL.spawn.x) / TUNE.maxSpeed) * 60));
    expect(game.outcome).toEqual({ bests: { score: 0, atoms: 0, timeTicks: ticks }, isNew: { score: true, atoms: true, time: true }, persistent: true });
    expect(storage.data.get(OLD_BEST_KEYS[0])).toBe(published);
  });

  it('a zero-atom clear is a clear: no stamp, score 0', () => {
    const game = clearWith(ROUTE_ZERO);
    expect(game.result).toMatchObject({ score: 0, atoms: 0, gold: false, wipeouts: 0, livesLeft: 3 });
  });

  it('the exit scene animates over 3 to 8 seconds, waits for the reader, then results', () => {
    const total = sceneFrames('outro');
    expect(total / 60).toBeGreaterThanOrEqual(3);
    expect(total / 60).toBeLessThanOrEqual(8);
    const game = clearWith(ROUTE_ZERO);
    for (let i = 0; i < total * 4; i++) game.step(NO_INPUT);
    expect(game.phase).toBe('outro');
    expect(game.scene!.panel).toBe(0);
    readScene(game);
    expect(game.phase).toBe('results');
  });

  it('early clear: the bell rings at the exit, and only the first exit caption carries the bell cue', () => {
    const game = clearWith(ROUTE_ZERO);
    expect(game.events).toContain('bell');
    expect(game.bellAtExit).toBe(true);
    expect(game.sceneCaption()).toEqual({ key: 'outro1', bell: true });
    for (let i = 0; i < HOLD + 1; i++) game.step(NO_INPUT);
    game.step(PRESS);
    expect(game.sceneCaption()).toEqual({ key: 'outro2', bell: false });
  });

  it('late clear: a bell that already rang at its time is not announced again at the exit', () => {
    const game = new Game(LEVELS, tuned({ bellTime: 2 }), memoryStorage(), { intro: false });
    const mem = newBotMemory();
    let bells = 0;
    let bellTick = -1;
    for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
      game.step(botStep(game.sim, mem, LEVEL, game.tune, ROUTE_ZERO));
      if (game.events.includes('bell')) {
        bells += 1;
        bellTick = game.sim.run.ticks;
      }
    }
    expect(game.phase).toBe('outro');
    expect(bells).toBe(1);
    expect(bellTick).toBe(frames(2));
    expect(game.events).not.toContain('bell');
    expect(game.bellAtExit).toBe(false);
    expect(game.sceneCaption()).toEqual({ key: 'outro1', bell: false });
  });

  it('neither language\'s first exit caption mentions the bell by itself', () => {
    expect(STRINGS.en.outro1).not.toMatch(/bell/i);
    expect(STRINGS.es.outro1).not.toMatch(/timbre/i);
  });

  it('a new attempt forgets the bell cue', () => {
    const game = clearWith(ROUTE_ZERO);
    passLockout(game);
    expect(game.skipScene()).toBe(true);
    game.newAttempt();
    expect(game.bellAtExit).toBe(false);
    expect(game.sceneCaption()).toBeNull();
  });

  it('watched and skipped exits land in the same state, counted once', () => {
    const watchedStore = memoryStorage();
    const watched = clearWith(ROUTE_ALL, newGame(false, watchedStore));
    readScene(watched, 120);

    const skippedStore = memoryStorage();
    const skipped = clearWith(ROUTE_ALL, newGame(false, skippedStore));
    readScene(skipped);

    const button = clearWith(ROUTE_ALL);
    passLockout(button);
    expect(button.skipScene()).toBe(true);

    for (const game of [watched, skipped, button]) {
      expect(game.phase).toBe('results');
      expect(game.clearsRecorded).toBe(1);
    }
    expect(skipped.result).toEqual(watched.result);
    expect(button.result).toEqual(watched.result);
    expect(skipped.outcome).toEqual(watched.outcome);
    expect(skipped.sim).toEqual(watched.sim);
    expect(skippedStore.data).toEqual(watchedStore.data);
  });

  it('the Skip button is ignored for the first quarter second of the exit scene, then works', () => {
    // The button takes keyboard focus as the scene starts, so a Space meant
    // as a jump at the door would otherwise press it.
    const game = clearWith(ROUTE_ZERO);
    const atExit = [...game.events];
    expect(game.skipScene()).toBe(false);
    expect(game.phase).toBe('outro');
    expect(game.events).toEqual(atExit); // nothing touched
    for (let i = 0; i < frames(OUTRO_LOCKOUT); i++) {
      game.step(NO_INPUT);
      expect(game.skipScene()).toBe(false);
    }
    game.step(NO_INPUT);
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('results');
    expect(game.clearsRecorded).toBe(1);
  });

  it('skipping reports only the scene ending, not the previous step\'s events again', () => {
    const intro = newGame(true);
    expect(intro.events).toEqual(['sceneStart']);
    expect(intro.skipScene()).toBe(true); // the opening has no lockout
    expect(intro.events).toEqual(['sceneEnd']);
    expect(intro.skipScene()).toBe(false); // nothing left to skip

    const game = clearWith(ROUTE_ZERO);
    expect(game.events).toEqual(expect.arrayContaining(['bell', 'clear']));
    passLockout(game);
    game.skipScene();
    expect(game.events).toEqual(['sceneEnd']);
  });

  it('a Jump or Right held across the exit does not skip or advance the scene', () => {
    const game = clearWith(ROUTE_ZERO);
    const held: SimInput = { dir: 1, jumpHeld: true, jumpPressed: false };
    for (let i = 0; i < frames(SCENES.outro[0]!.seconds) - 1; i++) {
      game.step(held);
      expect(game.phase).toBe('outro');
      expect(game.scene!.panel).toBe(0);
    }
  });

  it('a press in the first moments after the exit is ignored', () => {
    const game = clearWith(ROUTE_ZERO);
    for (let i = 0; i < Math.max(frames(OUTRO_LOCKOUT), HOLD); i++) game.step(PRESS);
    expect(game.phase).toBe('outro');
    expect(game.scene!.panel).toBe(0);
    game.step(NO_INPUT);
    game.step(PRESS);
    expect(game.scene!.panel).toBe(1);
  });

  it('the level, the clock and the Coffee countdown are frozen during the exit scene', () => {
    const game = clearWith(ROUTE_ZERO);
    game.sim.coffee.timer = 200; // as if the mug were still working at the door
    const before = structuredClone(game.sim);
    for (let i = 0; i < 100; i++) game.step(NO_INPUT);
    expect(game.phase).toBe('outro');
    expect(game.sim).toEqual(before);
  });

  it('results stay put until a new attempt is asked for', () => {
    const game = clearWith(ROUTE_ZERO);
    game.skipScene();
    const result = { ...game.result! };
    for (let i = 0; i < 300; i++) game.step(PRESS);
    expect(game.phase).toBe('results');
    expect(game.result).toEqual(result);
    expect(game.clearsRecorded).toBe(1);
  });
});

describe('Replay and Retry Level', () => {
  it('Replay after a clear is a separate run from the entrance', () => {
    const game = clearWith(ROUTE_ALL, newGame(false, memoryStorage()));
    game.skipScene();
    game.newAttempt();
    expect(game.phase).toBe('play');
    expect(game.attempt).toBe(2);
    expect(game.result).toBeNull();
    expect(game.sim).toEqual(createState(LEVEL, TUNE));

    // The second run's result is its own; the bests keep the better numbers.
    clearWith(ROUTE_ZERO, game);
    expect(game.clearsRecorded).toBe(2);
    expect(game.result).toMatchObject({ score: 0, atoms: 0, gold: false, livesLeft: 3 });
    expect(game.outcome!.bests).toMatchObject({ score: 4000, atoms: 40 });
    expect(game.outcome!.isNew).toMatchObject({ score: false, atoms: false });
  });

  it('Game Over, then Retry Level resets atoms, score, lives, bonus progress, checkpoint and Coffee', () => {
    const game = newGame();
    const s = game.sim;
    // Deep into an attempt: checkpoint reached, 12 atoms, mug taken, last life.
    for (let i = 0; i < 12; i++) s.atoms[i] = true;
    s.atomCount = 12;
    s.score = 1200;
    s.checkpoint = true;
    s.coffee.available = false;
    s.goggles = { available: s.goggles.available.map(() => false), worn: false };
    s.lives = 0;
    s.hp = 1;
    s.wipeouts = 4;
    // Stand in the first vent until it goes off.
    const v = LEVEL.vents[0]!;
    s.player.x = v.x + 8;
    for (let i = 0; i < 300 && game.phase === 'play'; i++) game.step(NO_INPUT);
    expect(game.phase).toBe('gameover');
    expect(game.events).toContain('gameover');
    expect(game.result).toBeNull();
    expect(game.clearsRecorded).toBe(0);

    game.newAttempt();
    expect(game.phase).toBe('play');
    expect(game.sim).toEqual(createState(LEVEL, TUNE));
    expect(game.sim).toMatchObject({ lives: 3, atomCount: 0, score: 0, checkpoint: false, wipeouts: 0 });
    expect(game.sim.coffee).toEqual({ available: true, timer: 0 });
    expect(game.sim.player.x).toBe(LEVEL.spawn.x);
    expect(game.sim.atoms.some(Boolean)).toBe(false);
  });

  it('with no bonus lives the whole level ends on the fourth wipeout', () => {
    const level = rig({ vents: [vent(48)] });
    const game = new Game([soloEntry(level)], tuned({ health: 1 }), null, { intro: false });
    let respawns = 0;
    for (let i = 0; i < 60 * 20 && game.phase === 'play'; i++) {
      game.step(NO_INPUT);
      if (game.events.includes('respawn')) respawns += 1;
    }
    expect(respawns).toBe(3);
    expect(game.phase).toBe('gameover');
    expect(game.sim.wipeouts).toBe(4);
  });
});

describe('completion without storage', () => {
  for (const [name, storage] of [
    ['no storage at all', null],
    ['storage that throws', blockedStorage()],
  ] as const) {
    it(`${name}: the level still clears and shows results`, () => {
      const game = clearWith(ROUTE_ALL, newGame(false, storage));
      expect(game.result).toMatchObject({ score: 4000, atoms: 40, gold: true });
      expect(game.outcome!.persistent).toBe(false);
      expect(game.outcome!.bests).toMatchObject({ score: 4000, atoms: 40 });
      passLockout(game);
      game.skipScene();
      expect(game.phase).toBe('results');
      // A replay in the same visit still compares against the earlier run.
      game.newAttempt();
      clearWith(ROUTE_ZERO, game);
      expect(game.outcome!.bests).toMatchObject({ score: 4000, atoms: 40 });
      expect(game.outcome!.persistent).toBe(false);
    });
  }
});

describe('time display', () => {
  it('formats ticks as minutes, seconds and tenths', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(59)).toBe('0:00.9');
    expect(formatTime(60 * 61 + 30)).toBe('1:01.5');
    expect(formatTime(60 * 110)).toBe('1:50.0');
  });
});
