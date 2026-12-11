import { describe, expect, it } from 'vitest';
import { plumeRect } from '../src/level';
import { atomCounter, createState, respawnX } from '../src/sim';
import { frames } from '../src/tunables';
import { atBody, floorAtoms, record, rig, run, tuned, vent } from './helpers';

// These tests are about the hit that empties the life bar, so the bar here has
// one segment. The bar itself is covered in health.test.ts.
// Extra lives come every 100 atoms in the game; ten here keeps the rigs short.
const TUNE = tuned({ health: 1, atomsPerLife: 10 });

const count = (log: { event: string }[], event: string): number => log.filter((e) => e.event === event).length;

describe('atoms, score and extra lives', () => {
  const xs = Array.from({ length: 25 }, (_, i) => 120 + i * 40);
  const level = rig({ atoms: floorAtoms(xs) });

  it('each atom is worth 100 points and counts once', () => {
    const state = createState(level, TUNE);
    expect(state).toMatchObject({ score: 0, atomCount: 0, lives: 3 });
    const log = record(state, level, TUNE, 60 * 8, () => ({ dir: 1 }));
    expect(count(log, 'atom')).toBe(25);
    expect(state).toMatchObject({ score: 2500, atomCount: 25 });
    expect(state.atoms.every(Boolean)).toBe(true);
    // Walking back over every spot gives nothing more.
    const back = record(state, level, TUNE, 60 * 8, () => ({ dir: -1 }));
    expect(count(back, 'atom') + count(back, 'extraLife')).toBe(0);
    expect(state).toMatchObject({ score: 2500, atomCount: 25, lives: 5 });
  });

  it('the running count carries in from earlier levels, pays its milestone there and starts again from 0', () => {
    // Entered with 95 of 100 on the counter: the 5th atom here is the extra life.
    const T100 = tuned({ health: 1, atomsPerLife: 100 });
    const state = createState(level, T100, 3, 95);
    const at: number[] = [];
    run(state, level, T100, 60 * 8, () => ({ dir: 1 }), (s) => {
      if (s.events.includes('extraLife')) at.push(s.atomCount);
      return false;
    });
    expect(at).toEqual([5]);
    expect(state).toMatchObject({ atomCount: 25, lives: 4 });
    expect(atomCounter(state, T100)).toBe(20); // 95 + 25 = 120, back to 0 at 100
    // A count from an old or odd save is kept inside the range.
    expect(createState(level, T100, 3, 250).atomBase).toBe(50);
    expect(createState(level, T100, 3, -4).atomBase).toBe(0);
  });

  it('one extra life lands exactly at the 10th and the 20th atom', () => {
    const state = createState(level, TUNE);
    const lives: number[] = [];
    const atCount: number[] = [];
    run(state, level, TUNE, 60 * 8, () => ({ dir: 1 }), (s) => {
      if (s.events.includes('atom')) lives[s.atomCount] = s.lives;
      if (s.events.includes('extraLife')) atCount.push(s.atomCount);
      return false;
    });
    expect(atCount).toEqual([10, 20]);
    expect(lives.slice(1)).toEqual([...Array(9).fill(3), ...Array(10).fill(4), ...Array(6).fill(5)]);
  });

  it('a respawn keeps atoms, points and earned lives, and never pays an atom twice', () => {
    // Ten atoms, then a vent that is active on arrival.
    const trap = rig({ atoms: floorAtoms(xs.slice(0, 10)), vents: [vent(560)] });
    const state = createState(trap, TUNE);
    // Walk into the vent and stand on it until it goes off.
    const first = record(state, trap, TUNE, 60 * 9, (_, s) => ({ dir: s.player.x < 566 ? 1 : 0 }), (s) => s.events.includes('respawn'));
    expect(count(first, 'atom')).toBe(10);
    expect(count(first, 'extraLife')).toBe(1);
    expect(count(first, 'wipeout')).toBe(1);
    expect(state).toMatchObject({ atomCount: 10, score: 1000, lives: 3, wipeouts: 1 }); // 3 + 1 - 1
    expect(state.player.x).toBe(trap.spawn.x);

    // Second pass over the same ten spots.
    const second = record(state, trap, TUNE, 170, () => ({ dir: 1 }));
    expect(state.player.x).toBeGreaterThan(xs[9]!);
    expect(count(second, 'atom') + count(second, 'extraLife')).toBe(0);
    expect(state).toMatchObject({ atomCount: 10, score: 1000, lives: 3 });
  });
});

describe('wipeouts, reserves and Game Over', () => {
  // A vent under the entrance: standing still is a wipeout every cycle.
  const level = rig({ vents: [vent(48)] });

  it('starts with three extra lives; each wipeout spends exactly one', () => {
    const state = createState(level, TUNE);
    const seen: number[] = [];
    run(state, level, TUNE, 60 * 20, () => ({}), (s) => {
      if (s.events.includes('wipeout')) seen.push(s.lives);
      return s.mode === 'gameover';
    });
    expect(seen).toEqual([2, 1, 0, 0]);
  });

  it('three respawns, then Game Over on the fourth wipeout', () => {
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 60 * 20, () => ({}), (s) => s.mode === 'gameover');
    const order = log.filter((e) => ['wipeout', 'respawn', 'gameover'].includes(e.event)).map((e) => e.event);
    expect(order).toEqual(['wipeout', 'respawn', 'wipeout', 'respawn', 'wipeout', 'respawn', 'wipeout', 'gameover']);
    expect(state).toMatchObject({ mode: 'gameover', lives: 0, wipeouts: 4 });
    // Nothing moves after Game Over.
    const tick = state.tick;
    run(state, level, TUNE, 120, () => ({ dir: 1, jumpPressed: true, jumpHeld: true }));
    expect(state.tick).toBe(tick);
  });

  it('control returns 0.5 s after a wipeout, inside the 0.65 s target', () => {
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 600, () => ({}), (s) => s.events.includes('respawn'));
    const wipe = log.find((e) => e.event === 'wipeout')!.tick;
    const back = log.find((e) => e.event === 'respawn')!.tick;
    expect(back - wipe).toBe(frames(TUNE.respawnDelay));
    expect((back - wipe) / 60).toBeLessThanOrEqual(0.65);
    expect(state.mode).toBe('play');
  });

  it('the clock keeps counting through the wipeout pause', () => {
    const state = createState(level, TUNE);
    run(state, level, TUNE, 1, () => ({ dir: -1 })); // first input starts the clock
    run(state, level, TUNE, 600, () => ({}), (s) => s.events.includes('respawn'));
    expect(state.run.ticks).toBe(state.tick);
  });

  it('a jump pressed during the pause is dropped; a held direction still works', () => {
    const far = rig({ vents: [vent(300, 0.75)] });
    const state = createState(far, TUNE);
    const hitAt = run(state, far, TUNE, 600, () => ({ dir: 1 }), (s) => s.mode === 'hit');
    expect(hitAt).toBeGreaterThan(0);
    // Mash Jump through the pause, keep Right held, and keep Jump held after.
    const log = record(state, far, TUNE, frames(TUNE.respawnDelay) + 20, (i) => ({
      dir: 1,
      jumpPressed: i < frames(TUNE.respawnDelay) && i % 5 === 0,
      jumpHeld: true,
    }));
    expect(log.some((e) => e.event === 'respawn')).toBe(true);
    expect(log.some((e) => e.event === 'jump')).toBe(false);
    expect(state.player.grounded).toBe(true);
    expect(state.player.x).toBeGreaterThan(far.spawn.x + 20);
    expect(state.player.vx).toBe(TUNE.maxSpeed);
  });
});

describe('halfway checkpoint', () => {
  // vent, checkpoint, atom, vent
  const level = rig({
    vents: [vent(240, 1.1), vent(700, 1.6)],
    checkpointX: 420,
    atoms: floorAtoms([330, 560]),
  });

  it('before the checkpoint a wipeout returns to the entrance', () => {
    const state = createState(level, TUNE);
    run(state, level, TUNE, 600, () => ({ dir: 1 }), (s) => s.events.includes('respawn'));
    expect(state.checkpoint).toBe(false);
    expect(state.player.x).toBe(level.spawn.x);
    expect(respawnX(state, level)).toBe(level.spawn.x);
  });

  it('after it, a wipeout returns to the checkpoint, and the stamp happens once', () => {
    const state = createState(level, TUNE);
    state.vents[0] = { phase: 'safe', t: 0 }; // let the first vent pass this time
    const log = record(state, level, TUNE, 900, () => ({ dir: 1 }), (s) => s.events.includes('respawn'));
    expect(count(log, 'checkpoint')).toBe(1);
    expect(state.checkpoint).toBe(true);
    expect(state.wipeouts).toBe(1);
    expect(state.player.x).toBe(level.checkpoint.spawnX);
    expect(state.atoms).toEqual([true, true]);

    // Walk back past the checkpoint line and forward again: no second stamp.
    const again = record(state, level, TUNE, 200, (i) => ({ dir: i < 100 ? -1 : 1 }));
    expect(count(again, 'checkpoint')).toBe(0);
    expect(state.checkpoint).toBe(true);
  });

  it('an atom missed before the checkpoint can still be fetched by walking back', () => {
    const state = createState(level, TUNE);
    state.vents[0] = { phase: 'safe', t: 0 };
    // Hop over the first atom on the way out.
    state.player.x = 430;
    run(state, level, TUNE, 1, () => ({ dir: 1 }));
    expect(state.checkpoint).toBe(true);
    expect(state.atoms).toEqual([false, false]);
    run(state, level, TUNE, 120, () => ({ dir: -1 }), (s) => s.events.includes('atom'));
    expect(state.atoms).toEqual([true, false]);
    expect(state.score).toBe(100);
    expect(state.checkpoint).toBe(true);
  });
});

describe('Safety Goggles', () => {
  // The vent stays on for a long time so the recovery window can be measured.
  const tune = tuned({ health: 1, ventSafe: 0.5, ventWarn: 0.5, ventActive: 20 });
  const level = rig({ goggles: atBody(140), vents: [vent(300)] });
  const plume = plumeRect(level, level.vents[0]!);
  const intoPlume = (_: number, s: { player: { x: number } }) => ({ dir: s.player.x < plume.x + 4 ? (1 as const) : (0 as const) });

  it('are picked up by touch and worn until a hit', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 60, () => ({ dir: 1 }));
    expect(count(log, 'goggles')).toBe(1);
    expect(state.goggles).toEqual({ available: [false], worn: true });
  });

  it('absorb one hit without spending a life, then protect for the recovery window', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 600, intoPlume, (s) => s.mode === 'hit');
    const shield = log.find((e) => e.event === 'shield')!;
    const wipe = log.find((e) => e.event === 'wipeout')!;
    expect(count(log, 'shield')).toBe(1);
    // Standing in the plume the whole time: the next hit is the first step after the window.
    expect(wipe.tick - shield.tick).toBe(frames(tune.goggleRecovery) + 1);
    expect(state.lives).toBe(2);
    expect(state.wipeouts).toBe(1);
  });

  it('at the moment of the absorbed hit nothing else changes', () => {
    const state = createState(level, tune);
    run(state, level, tune, 600, intoPlume, (s) => s.events.includes('shield'));
    expect(state).toMatchObject({ mode: 'play', lives: 3, wipeouts: 0, shieldTimer: frames(tune.goggleRecovery) });
    expect(state.goggles.worn).toBe(false);
  });

  it('the pickup is back after a wipeout', () => {
    const state = createState(level, tune);
    run(state, level, tune, 900, intoPlume, (s) => s.events.includes('respawn'));
    expect(state.goggles).toEqual({ available: [true], worn: false });
    expect(state.shieldTimer).toBe(0);
  });
});

describe('more than one pair of Safety Goggles', () => {
  const tune = tuned({ health: 1, ventSafe: 0.5, ventWarn: 0.5, ventActive: 20 });

  it('a spare pair is left where it is while he wears one, and taken once the first pair is lost', () => {
    const level = rig({ goggles: [atBody(140), atBody(200)], vents: [vent(300)] });
    const plume = plumeRect(level, level.vents[0]!);
    const state = createState(level, tune);
    run(state, level, tune, 120, (_, s) => ({ dir: s.player.x < 230 ? 1 : 0 }));
    expect(state.goggles).toEqual({ available: [false, true], worn: true }); // walked through the spare: still there
    // Into the plume: the first pair takes the hit. Back to the spare, and it goes on.
    run(state, level, tune, 600, (_, s) => ({ dir: s.player.x < plume.x + 4 ? 1 : 0 }), (s) => s.events.includes('shield'));
    expect(state.goggles.worn).toBe(false);
    const back = record(state, level, tune, 240, (_, s) => ({ dir: s.player.x > 190 ? -1 : 0 }), (s) => s.events.includes('goggles'));
    expect(count(back, 'goggles')).toBe(1);
    expect(state.goggles).toEqual({ available: [false, false], worn: true });
  });
});

describe('protein bar', () => {
  const tune = tuned({ health: 3, ventSafe: 0.5, ventWarn: 0.5, ventActive: 20 });
  const level = rig({ proteins: [atBody(140)], vents: [vent(300)] });

  it('is left where it is while the life bar is full', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 60, () => ({ dir: 1 }));
    expect(count(log, 'protein')).toBe(0);
    expect(state.proteins).toEqual([true]);
  });

  it('refills the bar after a hit, once, and is gone until a respawn', () => {
    const state = createState(level, tune);
    state.hp = 1;
    const log = record(state, level, tune, 60, () => ({ dir: 1 }));
    expect(count(log, 'protein')).toBe(1);
    expect(state.hp).toBe(3);
    expect(state.proteins).toEqual([false]);
    state.hp = 1;
    const again = record(state, level, tune, 120, (i) => ({ dir: i < 60 ? -1 : 1 }));
    expect(count(again, 'protein')).toBe(0);
    expect(state.hp).toBe(1);
  });

  it('is back after a wipeout, like the goggles', () => {
    const one = tuned({ health: 1, ventSafe: 0.5, ventWarn: 0.5, ventActive: 20 });
    const state = createState(level, one);
    state.proteins = [false];
    const plume = plumeRect(level, level.vents[0]!);
    run(state, level, one, 900, (_, s) => ({ dir: s.player.x < plume.x + 4 ? 1 : 0 }), (s) => s.events.includes('respawn'));
    expect(state.proteins).toEqual([true]);
  });
});

describe('Coffee', () => {
  const tune = tuned({ health: 1, ventSafe: 0.5, ventWarn: 0.5, ventActive: 30 });
  const level = rig({ coffee: atBody(140), vents: [vent(300)] });
  const plume = plumeRect(level, level.vents[0]!);
  const intoPlume = (_: number, s: { player: { x: number } }) => ({ dir: s.player.x < plume.x + 4 ? (1 as const) : (0 as const) });
  const COFFEE = frames(TUNE.coffeeTime);

  it('lasts six seconds, to the step', () => {
    expect(COFFEE).toBe(360);
    const state = createState(level, tune);
    const log = record(state, level, tune, 900, () => ({ dir: 0 as const }), () => false);
    expect(count(log, 'coffee')).toBe(0); // standing still at the spawn, the mug is not reached
    const moving = createState(rig({ coffee: atBody(140) }), tune);
    const got = record(moving, rig({ coffee: atBody(140) }), tune, 900, () => ({ dir: 1 }), (s) => s.events.includes('coffeeEnd'));
    const sip = got.find((e) => e.event === 'coffee')!;
    const end = got.find((e) => e.event === 'coffeeEnd')!;
    expect(end.tick - sip.tick).toBe(COFFEE);
  });

  it('does not protect: a plume still empties the bar while it lasts', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 900, intoPlume, (s) => s.mode === 'hit');
    const sip = log.find((e) => e.event === 'coffee')!;
    const wipe = log.find((e) => e.event === 'wipeout')!;
    expect(wipe.tick - sip.tick).toBeLessThan(COFFEE);
    expect(state.wipeouts).toBe(1);
  });

  it('the Safety Goggles still take a hit while it lasts', () => {
    const both = rig({ goggles: atBody(110), coffee: atBody(140), vents: [vent(300)] });
    const state = createState(both, tune);
    const log = record(state, both, tune, 900, intoPlume, (s) => s.events.includes('shield'));
    expect(count(log, 'shield')).toBe(1);
    expect(state.coffee.timer).toBeGreaterThan(0);
    expect(state.lives).toBe(3);
  });

  it('is gone for the rest of the attempt: no second mug after a respawn or on the way back', () => {
    const state = createState(level, tune);
    const first = record(state, level, tune, 900, intoPlume, (s) => s.events.includes('respawn'));
    expect(count(first, 'coffee')).toBe(1);
    expect(state.coffee).toEqual({ available: false, timer: 0 });
    // Over the mug's spot again, right and then left.
    const again = record(state, level, tune, 180, (i) => ({ dir: i < 90 ? 1 : -1 }));
    expect(count(again, 'coffee')).toBe(0);
    expect(state.coffee).toEqual({ available: false, timer: 0 });
  });

  it('a new attempt has the mug again', () => {
    expect(createState(level, tune).coffee).toEqual({ available: true, timer: 0 });
  });
});

describe('tardy bell and exit', () => {
  const tune = tuned({ bellTime: 2 });

  it('the exit clears the level with zero atoms, and rings the bell there', () => {
    const level = rig({ exitX: 200, atoms: floorAtoms([600]) });
    const state = createState(level, tune);
    const log = record(state, level, tune, 300, () => ({ dir: 1 }), (s) => s.mode === 'cleared');
    expect(state).toMatchObject({ mode: 'cleared', atomCount: 0, score: 0 });
    expect(count(log, 'bell')).toBe(1);
    const last = log[log.length - 1]!;
    expect(last).toMatchObject({ event: 'clear' });
    expect(log[log.length - 2]).toMatchObject({ event: 'bell', tick: last.tick });
  });

  it('the clock waits for the first input, then the bell rings once at its time', () => {
    const level = rig({ exitX: 2000 });
    const state = createState(level, tune);
    const idle = record(state, level, tune, 300);
    expect(count(idle, 'bell')).toBe(0);
    expect(state.run.ticks).toBe(0);
    const log = record(state, level, tune, 60 * 20, () => ({ dir: 1 }), (s) => s.mode === 'cleared');
    const bells = log.filter((e) => e.event === 'bell');
    expect(bells).toHaveLength(1);
    expect(bells[0]!.tick - 300).toBe(frames(tune.bellTime));
    expect(state.mode).toBe('cleared'); // the late arrival did not ring it again
  });

  it('a cleared level stops the clock', () => {
    const level = rig({ exitX: 200 });
    const state = createState(level, tune);
    run(state, level, tune, 300, () => ({ dir: 1 }), (s) => s.mode === 'cleared');
    const ticks = state.run.ticks;
    run(state, level, tune, 120, () => ({ dir: 1 }));
    expect(state.run.ticks).toBe(ticks);
  });
});
