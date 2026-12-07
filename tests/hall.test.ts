import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS, textWidth } from '../src/font';
import { Game, SCENES, formatCountdown } from '../src/game';
import { CART_ATOM_HEIGHT, HALL, HALL_BENCH, HALL_LEDGE, HALL_WORDS } from '../src/hall';
import { BANK, HALL_BACK, wallBanks } from '../src/hallart';
import { ATOM_HOVER, LEVEL, LOCKER, bookCartRect, doorRect, lockerRect, puffRect, riderRect, spillRect, type BookCartDef, type Level, type LockerDoorDef, type Rect, type Solid } from '../src/level';
import { isOlive, lockerBlue } from '../src/pack';
import { LEVELS } from '../src/levels';
import { measureJump } from '../src/measure';
import { NO_INPUT, bellTicks, createState, doorFrames, step, type SimEvent, type SimState } from '../src/sim';
import { BEST_KEY, HALL_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { TUNE, VIEW, frames, type Tunables } from '../src/tunables';
import { FLOOR, atBody, feet, floorAtoms, memoryStorage, record, rig, run, tuned } from './helpers';

const T = VIEW.tile;
const W = TUNE.playerWidth;
const FULL = measureJump(TUNE, Infinity).apex;
const FULL_FRAMES = measureJump(TUNE, Infinity).framesToApex;
const BELL = frames(TUNE.bellTime); // the shared bell, for the test halls
const HALL_BELL_TICKS = bellTicks(HALL, TUNE); // the real hall's: ninety seconds
const RIGHT = { dir: 1 as const };

const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const names = (log: { event: SimEvent }[]): SimEvent[] => log.map((e) => e.event);

function door(x: number, offset = 0): LockerDoorDef {
  return { id: `door-${x}`, x, offset };
}

function cart(xMin: number, xMax: number, startX = xMin, dir: -1 | 1 = 1, rider = false): BookCartDef {
  return { id: `cart-${xMin}`, xMin, xMax, startX, dir, rider };
}

/** A flat test hall with only the listed parts on it. */
function hallRig(parts: Partial<Pick<Level, 'doors' | 'bookCarts' | 'pass' | 'puff' | 'countdown' | 'spills' | 'atoms' | 'exit' | 'checkpoints'>>, solids: Solid[] = []): Level {
  return { ...rig({ solids }), ...parts };
}

/** A test hall with whole lockers on it: each door and the solid body it hangs on. */
function lockerRig(xs: number[], more: Parameters<typeof hallRig>[0] = {}): Level {
  const doors = xs.map((x) => door(x));
  const bodies = xs.map((x): Solid => ({ id: `door-${x}`, kind: 'locker', x, y: FLOOR - LOCKER.h, w: LOCKER.w, h: LOCKER.h }));
  return hallRig({ doors, ...more }, bodies);
}

/** The door stays open for the whole test. */
const OPEN = tuned({ doorSafe: 1 / 60, doorWarn: 1 / 60, doorOpen: 1000 });
/** The door stays shut for the whole test. */
const SHUT = tuned({ doorSafe: 1000 });

/** Put the player down standing still, his left edge at x. */
function stand(state: SimState, x: number, feetY = FLOOR): void {
  const p = state.player;
  p.x = x;
  p.prevX = x;
  p.y = feetY - TUNE.playerHeight;
  p.prevY = p.y;
  p.vx = 0;
  p.vy = 0;
}

describe('locker doors', () => {
  it('cycle shut 1.6 s, rattling 0.7 s, open 0.9 s, and say so each time', () => {
    const level = hallRig({ doors: [door(200)] });
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, frames(6.4)).filter((e) => e.event === 'doorWarn' || e.event === 'doorOpen');
    expect(log).toEqual([
      { tick: 96, event: 'doorWarn' },
      { tick: 138, event: 'doorOpen' },
      { tick: 288, event: 'doorWarn' },
      { tick: 330, event: 'doorOpen' },
    ]);
    expect(doorFrames(TUNE)).toEqual({ safe: 96, warn: 42, active: 54 });
  });

  it('the door swings out beside the locker: standing there while it is shut or rattling is safe, until it opens', () => {
    const level = lockerRig([200]);
    const state = createState(level, TUNE);
    stand(state, 200 + LOCKER.w); // on the floor, right where the door will stand
    const log = record(state, level, TUNE, 137);
    expect(names(log)).not.toContain('hurt');
    expect(state.doors[0]!.phase).toBe('warn');
    step(state, NO_INPUT, level, TUNE);
    expect(state.doors[0]!.phase).toBe('active');
    expect(state.events).toContain('hurt');
    expect(state.hp).toBe(TUNE.health - 1);
  });

  it('the body and the open door are the sizes the sprite pack draws', () => {
    const level = lockerRig([200]);
    expect(lockerRect(level, level.doors[0]!)).toEqual({ x: 200, y: FLOOR - 41, w: 27, h: 41 });
    const r = doorRect(level, TUNE, level.doors[0]!);
    expect(r).toEqual({ x: 227, y: FLOOR - 36, w: 13, h: 36 });
    // Both are lower than he is tall and well inside one jump.
    expect(LOCKER.h).toBeLessThanOrEqual(FULL - 16);
    expect(r.h).toBeLessThan(LOCKER.h);
  });

  it('the body is furniture: it stops a walk, and its cap is a floor', () => {
    const level = lockerRig([200]);
    const state = createState(level, SHUT);
    stand(state, 150);
    const log = record(state, level, SHUT, 90, () => RIGHT);
    expect(state.player.x).toBe(200 - W);
    expect(names(log)).not.toContain('hurt');
    // One held jump from against it puts him on top.
    // He steers right only until he is over the cap: it is narrow, and holding on would carry him across it.
    record(state, level, SHUT, 60, (i, s) => ({ dir: s.player.x < 200 - W + 10 ? 1 : 0, jumpPressed: i === 0, jumpHeld: i < 30 }), (s) => s.player.grounded && feet(s, SHUT) < FLOOR);
    expect(feet(state, SHUT)).toBe(FLOOR - LOCKER.h);
    expect(state.player.grounded).toBe(true);
  });

  it('the open door’s pale top is a floor: he comes down onto it, and drops unhurt when it shuts', () => {
    const level = lockerRig([200]);
    const state = createState(level, TUNE);
    const len = doorFrames(TUNE);
    run(state, level, TUNE, len.safe + len.warn + 2); // open
    stand(state, 200 + LOCKER.w, FLOOR - LOCKER.h); // just off the cap's right end, over the door
    const log = record(state, level, TUNE, 40, () => ({}), (s) => s.player.grounded);
    expect(feet(state, TUNE)).toBe(FLOOR - TUNE.doorHeight);
    expect(names(log)).not.toContain('hurt');
    // He waits there. The door shuts under him and he lands on the floor.
    const after = record(state, level, TUNE, len.active + 30);
    expect(state.doors[0]!.phase).toBe('safe');
    expect(feet(state, TUNE)).toBe(FLOOR);
    expect(names(after)).not.toContain('hurt');
  });

  it('the open door hurts from the side', () => {
    const level = lockerRig([200]);
    const state = createState(level, OPEN);
    run(state, level, OPEN, 3);
    stand(state, 290);
    const log = record(state, level, OPEN, 60, () => ({ dir: -1 }), (s) => s.events.includes('hurt'));
    expect(names(log)).toContain('hurt');
    expect(state.player.x).toBeGreaterThan(200 + LOCKER.w); // he never reached the body
  });

  it('a held jump from a run clears the locker and its open door together', () => {
    const level = lockerRig([320]);
    let cleared = 0;
    for (let jumpAt = 0; jumpAt < 70; jumpAt++) {
      const state = createState(level, OPEN);
      run(state, level, OPEN, 3);
      stand(state, 150);
      const hit = run(state, level, OPEN, 150, (i) => ({ dir: 1, jumpPressed: i === jumpAt, jumpHeld: i >= jumpAt }), (s) => s.events.includes('hurt'));
      // Over it, or onto its cap or its door and off the far side: either way he is past it without a hit.
      if (hit < 0 && state.player.x > 320 + LOCKER.w + OPEN.doorWidth) cleared += 1;
    }
    expect(cleared).toBeGreaterThanOrEqual(12); // a fifth of a second of leeway on when to jump
  });
});

describe('book carts', () => {
  it('roll their lane end to end at a steady 60 px/s and never react to him', () => {
    const level = hallRig({ bookCarts: [cart(400, 560)] });
    const alone = createState(level, TUNE);
    const watched = createState(level, TUNE);
    const xs: number[] = [];
    for (let i = 0; i < 600; i++) {
      step(alone, NO_INPUT, level, TUNE);
      step(watched, { dir: i % 90 < 45 ? 1 : -1, jumpHeld: i % 50 < 20, jumpPressed: i % 50 === 0 }, level, TUNE);
      xs.push(alone.carts[0]!.x);
      expect(watched.carts[0]).toEqual(alone.carts[0]);
    }
    expect(Math.min(...xs)).toBe(400);
    expect(Math.max(...xs)).toBe(560 - TUNE.bookCartWidth);
    expect(xs[59]! - xs[0]!).toBeCloseTo(59, 5);
  });

  it('the top is a floor: he lands on it, stands, and is carried both ways', () => {
    const level = hallRig({ bookCarts: [cart(100, 260, 130, 1)] });
    const state = createState(level, TUNE);
    const top = FLOOR - TUNE.bookCartHeight;
    stand(state, 142, top - 30); // dropped from above its middle
    const log = record(state, level, TUNE, 400, () => ({}), (s) => s.riding === 0);
    expect(state.riding).toBe(0);
    expect(feet(state, TUNE)).toBe(top);
    expect(state.player.grounded).toBe(true);
    expect(names(log)).not.toContain('hurt');
    // Standing still, he keeps his place on the cart through a turn at each end of the lane.
    const offset = state.player.x - state.carts[0]!.x;
    const dirs = new Set<number>();
    const ride = record(state, level, TUNE, 480, () => ({}), (s) => {
      dirs.add(s.carts[0]!.dir);
      expect(s.player.x - s.carts[0]!.x).toBeCloseTo(offset, 6);
      expect(s.riding).toBe(0);
      return false;
    });
    expect([...dirs].sort()).toEqual([-1, 1]);
    expect(names(ride)).not.toContain('hurt');
    expect(state.hp).toBe(TUNE.health);
  });

  it('walking off the end drops him to the floor beside it, unhurt', () => {
    const level = hallRig({ bookCarts: [cart(100, 400, 130, 1)] });
    const state = createState(level, TUNE);
    stand(state, 142, FLOOR - TUNE.bookCartHeight);
    run(state, level, TUNE, 5);
    expect(state.riding).toBe(0);
    const log = record(state, level, TUNE, 200, () => RIGHT, (s) => s.player.grounded && s.riding < 0);
    expect(feet(state, TUNE)).toBe(FLOOR);
    expect(state.player.x).toBeGreaterThanOrEqual(state.carts[0]!.x + TUNE.bookCartWidth);
    expect(names(log)).not.toContain('hurt');
  });

  it('its sides bump: walking into it costs a segment, and so does being rolled into', () => {
    const level = hallRig({ bookCarts: [cart(300, 460, 300, 1)] });
    const walked = createState(level, TUNE);
    expect(run(walked, level, TUNE, 300, () => RIGHT, (s) => s.events.includes('hurt'))).toBeGreaterThan(0);
    expect(walked.hp).toBe(TUNE.health - 1);
    expect(walked.riding).toBe(-1);

    const waiting = createState(level, TUNE);
    stand(waiting, 380);
    expect(run(waiting, level, TUNE, 300, () => ({}), (s) => s.events.includes('hurt'))).toBeGreaterThan(0);
    expect(overlaps({ x: waiting.player.x, y: waiting.player.y, w: W, h: TUNE.playerHeight }, bookCartRect(level, TUNE, waiting.carts[0]!.x))).toBe(true);
  });

  it('a jump from the floor lands on it; a cart is lower than his jump is high', () => {
    expect(TUNE.bookCartHeight).toBeLessThan(FULL - 20);
    const level = hallRig({ bookCarts: [cart(300, 460, 300, 1)] });
    let landed = 0;
    for (let jumpAt = 60; jumpAt < 160; jumpAt++) {
      const state = createState(level, TUNE);
      run(state, level, TUNE, 400, (i) => ({ dir: i < jumpAt + 30 ? 1 : 0, jumpPressed: i === jumpAt, jumpHeld: i >= jumpAt && i < jumpAt + 30 }), (s) => s.riding === 0 || s.events.includes('hurt'));
      if (state.riding === 0 && state.hp === TUNE.health) landed += 1;
    }
    // A window of a quarter of a second or more, not one perfect frame.
    expect(landed).toBeGreaterThanOrEqual(15);
  });

  it('riding one crosses a wet floor that cannot be jumped', () => {
    const level = hallRig({ bookCarts: [cart(300, 560, 300, 1)], spills: [{ id: 'w', x: 352, w: 8 * T }] });
    const state = createState(level, TUNE);
    stand(state, 312, FLOOR - TUNE.bookCartHeight);
    const log = record(state, level, TUNE, 600, () => ({}), (s) => s.carts[0]!.x >= 560 - TUNE.bookCartWidth);
    expect(state.riding).toBe(0);
    expect(state.player.x).toBeGreaterThan(352 + 8 * T);
    expect(names(log)).not.toContain('hurt');
  });
});

describe('the late rush and the riders', () => {
  const level = hallRig({ countdown: true, bookCarts: [cart(300, 460, 300, 1, true), cart(600, 760, 600, 1, false)] });
  const top = FLOOR - TUNE.bookCartHeight;
  const startRush = (state: SimState): void => {
    state.run.started = true;
    state.run.ticks = BELL - frames(TUNE.rushTime) - 1;
    step(state, NO_INPUT, level, TUNE);
  };

  it('the announcement comes with two minutes left, the rush with one, the bell at zero: once each', () => {
    const state = createState(level, TUNE);
    stand(state, 100);
    const log = record(state, level, TUNE, BELL + 600, (i) => ({ dir: i % 120 < 60 ? 1 : -1 }));
    const at = (event: SimEvent): number[] => log.filter((e) => e.event === event).map((e) => state.tick - e.tick);
    expect(log.filter((e) => e.event === 'notice')).toHaveLength(1);
    expect(log.filter((e) => e.event === 'rush')).toHaveLength(1);
    expect(log.filter((e) => e.event === 'bell')).toHaveLength(1);
    // The run clock starts on his first move, one step in.
    const sinceStart = (event: SimEvent): number => state.run.ticks - at(event)[0]!;
    expect(sinceStart('notice')).toBe(frames(TUNE.bellTime - TUNE.noticeTime));
    expect(sinceStart('rush')).toBe(frames(TUNE.bellTime - TUNE.rushTime));
    expect(sinceStart('bell')).toBe(BELL);
    expect(state.mode).toBe('tardy'); // late is not good enough: the level starts over
  });

  it('a level without a countdown has no announcement and no rush', () => {
    const plain = { ...level, countdown: false };
    const state = createState(plain, TUNE);
    const log = record(state, plain, TUNE, BELL + 60, (i) => ({ dir: i % 120 < 60 ? 1 : -1 }));
    expect(names(log)).not.toContain('notice');
    expect(names(log)).not.toContain('rush');
    expect(state.rush).toBe(false);
    expect(state.carts.every((c) => c.rider === 'none')).toBe(true);
  });

  it('riders board only the carts marked for them, and gather for 1.2 s before they can hurt', () => {
    const state = createState(level, TUNE);
    stand(state, 312, top); // standing right where the rider will be
    startRush(state);
    expect(state.rush).toBe(true);
    expect(state.carts.map((c) => c.rider)).toEqual(['gather', 'none']);
    const log = record(state, level, TUNE, frames(TUNE.riderGather) - 2);
    expect(names(log)).not.toContain('hurt');
    expect(state.carts[0]!.rider).toBe('gather');
    const after = record(state, level, TUNE, 4);
    expect(state.carts[0]!.rider).toBe('live');
    expect(names(after)).toContain('hurt');
  });

  it('a live rider is grounded by a landing from above, and then the cart is his to ride', () => {
    // The cart is parked for this one, so the bounce comes back down on it.
    const parked = tuned({ bookCartSpeed: 0 });
    const state = createState(level, parked);
    stand(state, 100);
    startRush(state);
    run(state, level, parked, frames(parked.riderGather) + 1);
    const c = state.carts[0]!;
    expect(c.rider).toBe('live');
    const r = riderRect(level, TUNE, c.x);
    expect(r).toMatchObject({ y: top - TUNE.staticHeight, w: TUNE.staticWidth, h: TUNE.staticHeight });
    // Dropped onto it from above.
    stand(state, r.x, r.y - 20);
    const log = record(state, level, parked, 60, () => ({}), (s) => s.events.includes('stomp') || s.events.includes('hurt'));
    expect(names(log)).toContain('stomp');
    expect(names(log)).not.toContain('hurt');
    expect(c.rider).toBe('grounded');
    expect(state.player.vy).toBeLessThan(0); // he bounces
    // Grounded, it is harmless: he comes down on the cart and rides it.
    const ride = record(state, level, parked, 200, () => ({}), (s) => s.riding === 0);
    expect(state.riding).toBe(0);
    expect(names(ride)).not.toContain('hurt');
    expect(state.hp).toBe(TUNE.health);
  });

  it('a live rider hurts anyone who walks into it on the cart', () => {
    const parked = tuned({ bookCartSpeed: 0 });
    const state = createState(level, parked);
    stand(state, 100);
    startRush(state);
    run(state, level, parked, frames(parked.riderGather) + 1);
    stand(state, state.carts[0]!.x - 14, top); // on the cart’s near end, clear of the rider
    run(state, level, parked, 3);
    expect(state.riding).toBe(0);
    expect(state.hp).toBe(parked.health);
    const log = record(state, level, parked, 60, () => RIGHT, (s) => s.events.includes('hurt'));
    expect(names(log)).toContain('hurt');
    expect(state.carts[0]!.rider).toBe('live');
  });

  it('after a wipeout in the rush the riders are back and live, with no second warning', () => {
    const one = tuned({ health: 1 });
    const state = createState(level, one);
    stand(state, 100);
    startRush(state);
    run(state, level, one, frames(one.riderGather) + 1);
    stand(state, state.carts[0]!.x - W + 2); // into the cart's side
    const log = record(state, level, one, 200, () => ({}), (s) => s.events.includes('respawn'));
    expect(names(log)).toContain('wipeout');
    expect(state.rush).toBe(true);
    expect(state.carts.map((c) => c.rider)).toEqual(['live', 'none']);
  });
});

describe('Express Hall Pass', () => {
  const level = hallRig({ pass: atBody(200), spills: [{ id: 'w', x: 1400, w: 3 * T }], atoms: floorAtoms([120]) });

  it('gives 6 s of a 210 px/s top speed in place of 160, then stops and says so', () => {
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 600, () => RIGHT, (s) => s.events.includes('passEnd'));
    const got = log.find((e) => e.event === 'pass')!;
    const ended = log.find((e) => e.event === 'passEnd')!;
    expect(ended.tick - got.tick).toBe(frames(TUNE.passTime));
    expect(TUNE.passTime).toBe(6);
    expect(state.pass).toEqual({ available: false, timer: 0 });
    // At full speed it covers 210 px in a second, then eases back to the normal run.
    const fast = createState(level, TUNE);
    run(fast, level, TUNE, 600, () => RIGHT, (s) => s.pass.timer > 0);
    run(fast, level, TUNE, 90, () => RIGHT);
    expect(fast.player.vx).toBeCloseTo(TUNE.passSpeed, 6);
    const x0 = fast.player.x;
    run(fast, level, TUNE, 60, () => RIGHT);
    expect(fast.player.x - x0).toBeCloseTo(TUNE.passSpeed, 4);
    run(fast, level, TUNE, 600, () => RIGHT, (s) => s.events.includes('passEnd'));
    run(fast, level, TUNE, 60, () => RIGHT);
    expect(fast.player.vx).toBeCloseTo(TUNE.maxSpeed, 6);
  });

  it('does not protect: a wet floor still costs a segment at speed', () => {
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 900, () => RIGHT, (s) => s.events.includes('hurt'));
    expect(names(log)).toContain('pass');
    expect(state.pass.timer).toBeGreaterThan(0);
    expect(state.hp).toBe(TUNE.health - 1);
    expect(overlaps({ x: state.player.x, y: state.player.y, w: W, h: TUNE.playerHeight }, spillRect(level, TUNE, level.spills[0]!))).toBe(true);
  });

  it('is used up by a wipeout and is not there again after the respawn', () => {
    const one = tuned({ health: 1 });
    const state = createState(level, one);
    const log = record(state, level, one, 1200, () => RIGHT, (s) => s.events.includes('respawn'));
    expect(names(log)).toEqual(expect.arrayContaining(['pass', 'wipeout', 'respawn']));
    expect(names(log)).not.toContain('passEnd'); // it did not run out; it was lost
    expect(state.pass).toEqual({ available: false, timer: 0 });
    const again = record(state, level, one, 200, () => RIGHT);
    expect(names(again)).not.toContain('pass');
    expect(Math.abs(state.player.vx)).toBeLessThanOrEqual(one.maxSpeed + 1e-9);
  });

  it('a level without one never grants it', () => {
    const state = createState(LEVEL, TUNE);
    expect(LEVEL.pass).toBeNull();
    expect(state.pass).toEqual({ available: false, timer: 0 });
  });
});

describe('the bell on a countdown level', () => {
  it('reaching the exit before the bell rings nothing: on time', () => {
    const level = hallRig({ countdown: true, exit: { x: 400, y: FLOOR - 48, w: 32, h: 48 } });
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 600, () => RIGHT, (s) => s.mode === 'cleared');
    expect(state.mode).toBe('cleared');
    expect(names(log)).toContain('clear');
    expect(names(log)).not.toContain('bell');
    expect(state.bellRung).toBe(false);
  });

  it('the bell before the exit makes him tardy: play stops, and nothing moves after it', () => {
    const level = hallRig({ countdown: true, exit: { x: 400, y: FLOOR - 48, w: 32, h: 48 } });
    const state = createState(level, TUNE);
    state.run.started = true;
    state.run.ticks = BELL - 30;
    const log = record(state, level, TUNE, 600, () => RIGHT, (s) => s.mode !== 'play');
    expect(state.mode).toBe('tardy');
    expect(names(log).slice(-2)).toEqual(['bell', 'tardy']);
    expect(state.bellRung).toBe(true);
    expect(state.run.ticks).toBe(BELL);
    const x = state.player.x;
    step(state, RIGHT as never, level, TUNE);
    expect(state.player.x).toBe(x);
    expect(state.events).toEqual([]);
  });

  it('the real hall gives him ninety seconds', () => {
    expect(HALL.bellTime).toBe(90);
    expect(HALL_BELL_TICKS).toBe(frames(90));
  });
});

describe('the Dry-Ice Puff', () => {
  const jar = { x: 300, y: FLOOR - 15 }; // at body height, so walking through it collects it
  const level = hallRig({ puff: jar });
  const charged = (): SimState => {
    const state = createState(level, TUNE);
    stand(state, 300 - W / 2);
    step(state, NO_INPUT, level, TUNE);
    return state;
  };
  /** Jump at step 0, press again at step `again`, hold throughout. Returns the highest his feet got. */
  const twoPresses = (state: SimState, lv: Level, again: number, dir: 0 | 1 = 0): number => {
    let apex = 0;
    run(state, lv, TUNE, 200, (i) => ({ dir, jumpPressed: i === 0 || i === again, jumpHeld: i !== again - 1 }), (st) => {
      apex = Math.max(apex, FLOOR - feet(st, TUNE));
      return st.player.grounded && st.tick > 5;
    });
    return apex;
  };

  it('is one jar: touching it is the pickup, and he then carries one extra jump', () => {
    const state = createState(level, TUNE);
    expect(state.puff).toEqual({ available: true, charged: false });
    stand(state, 300 - W / 2);
    step(state, NO_INPUT, level, TUNE);
    expect(state.events).toContain('puffGet');
    expect(state.puff).toEqual({ available: false, charged: true });
    expect(createState(rig(), TUNE).puff).toEqual({ available: false, charged: false }); // the lab has none
  });

  it('a fresh press in midair is a second full jump, announced once, and then it is spent', () => {
    const state = charged();
    const frame = FULL_FRAMES; // at the top of the first jump
    const log: SimEvent[] = [];
    let apex = 0;
    run(state, level, TUNE, 200, (i) => ({ jumpPressed: i === 0 || i === frame || i === frame + 12, jumpHeld: i !== frame - 1 && i !== frame + 11 }), (st) => {
      log.push(...st.events);
      apex = Math.max(apex, FLOOR - feet(st, TUNE));
      return st.player.grounded && st.tick > 5;
    });
    expect(log.filter((e) => e === 'puff')).toHaveLength(1);
    expect(log.filter((e) => e === 'jump')).toHaveLength(2); // the third press, with nothing left, does nothing
    expect(apex).toBeGreaterThan(FULL * 1.9);
    expect(apex).toBeLessThanOrEqual(FULL * 2);
    expect(state.puff.charged).toBe(false);
  });

  it('without the jar a second press in midair is no second jump', () => {
    const bare = rig();
    const plain = createState(bare, TUNE);
    stand(plain, 100);
    expect(twoPresses(plain, bare, FULL_FRAMES)).toBeLessThanOrEqual(FULL);
    expect(plain.puff.charged).toBe(false);
  });

  it('a running jump and a second one at the top clear an eight-tile wet floor that one jump cannot', () => {
    const wet = hallRig({ puff: jar, spills: [{ id: 'w', x: 400, w: 8 * T }] });
    const cross = (withJar: boolean): { hurt: boolean; x: number } => {
      const state = createState(wet, TUNE);
      stand(state, withJar ? 300 - W / 2 : 330);
      let hurt = false;
      let jumpAt = -1;
      run(state, wet, TUNE, 240, (i, st) => {
        if (jumpAt < 0 && st.player.x + W >= 400 - 2) jumpAt = i;
        return { dir: 1, jumpPressed: i === jumpAt || (jumpAt >= 0 && i === jumpAt + FULL_FRAMES), jumpHeld: jumpAt >= 0 && i !== jumpAt + FULL_FRAMES - 1 };
      }, (st) => {
        hurt ||= st.events.includes('hurt');
        return hurt || (jumpAt >= 0 && st.player.grounded && st.player.x > 420);
      });
      return { hurt, x: state.player.x };
    };
    expect(cross(false).hurt).toBe(true);
    const over = cross(true);
    expect(over.hurt).toBe(false);
    expect(over.x).toBeGreaterThan(400 + 8 * T);
  });

  it('a jump from the ground never spends it', () => {
    const state = charged();
    for (let k = 0; k < 3; k++) {
      run(state, level, TUNE, 90, (i) => ({ jumpPressed: i === 0, jumpHeld: i < 30 }));
      expect(state.player.grounded).toBe(true);
    }
    expect(state.puff.charged).toBe(true);
  });

  it('he keeps an unused one through a wipeout; the jar itself does not come back', () => {
    const one = tuned({ health: 1 });
    const wet = hallRig({ puff: jar, spills: [{ id: 'w', x: 340, w: 64 }] });
    const state = createState(wet, one);
    stand(state, 300 - W / 2);
    const log = record(state, wet, one, 400, () => RIGHT, (st) => st.events.includes('respawn'));
    expect(names(log)).toEqual(expect.arrayContaining(['puffGet', 'wipeout', 'respawn']));
    expect(state.puff).toEqual({ available: false, charged: true });
  });

  it('the top of the view is a ceiling: a second jump from a high shelf stops there', () => {
    const shelf: Solid = { id: 'shelf', kind: 'ledge', x: 250, y: FLOOR - 96, w: 120, h: 8 };
    const high = hallRig({ puff: { x: 300, y: FLOOR - 96 - 15 } }, [shelf]);
    const state = createState(high, TUNE);
    stand(state, 300 - W / 2, FLOOR - 96);
    step(state, NO_INPUT, high, TUNE);
    expect(state.puff.charged).toBe(true);
    let top = Infinity;
    run(state, high, TUNE, 200, (i) => ({ jumpPressed: i === 0 || i === FULL_FRAMES, jumpHeld: i !== FULL_FRAMES - 1 }), (st) => {
      top = Math.min(top, st.player.y);
      return st.player.grounded && st.tick > 5;
    });
    expect(top).toBe(0);
    expect(state.player.grounded).toBe(true);
  });
});

// ---- The real hall -------------------------------------------------------------

const furniture = HALL.solids.filter((s) => s.kind !== 'floor' && s.kind !== 'wall');
const floorFurniture = furniture.filter((s) => s.kind !== 'ledge');
const tile = (x: number): number => x / T;

describe('Level 2 layout', () => {
  it('is a hall on the 16 px grid, about nine tenths as long as the lab, with eight beats', () => {
    expect(HALL.id).toBe('hall');
    expect(HALL.countdown).toBe(true);
    expect(HALL.width % T).toBe(0);
    expect(HALL.floorY).toBe(LEVEL.floorY);
    expect(tile(HALL.width)).toBe(446);
    expect(HALL.beats).toHaveLength(9);
    for (let i = 1; i < HALL.beats.length; i++) expect(HALL.beats[i]!).toBeGreaterThan(HALL.beats[i - 1]!);
    // Everything starts on a tile line. The pack's bench sits one pixel in, and it and the lockers keep the pack's own widths.
    for (const s of furniture) {
      expect((s.x - (s.kind === 'bench' ? HALL_BENCH.inset : 0)) % T, s.id).toBe(0);
      if (s.kind === 'bench') expect([s.w, s.h], s.id).toEqual([HALL_BENCH.w, HALL_BENCH.h]);
      else if (s.kind === 'locker') expect([s.w, s.h], s.id).toEqual([LOCKER.w, LOCKER.h]);
      else expect(s.w % T, s.id).toBe(0);
      if (s.kind === 'ledge') expect(s.h, s.id).toBe(HALL_LEDGE);
    }
  });

  it('has 35 uniquely named atoms: 27 on the main route and 8 on detours, each in its beat', () => {
    expect(new Set(HALL.atoms.map((a) => a.id)).size).toBe(35);
    expect(HALL.atoms.filter((a) => a.kind === 'main')).toHaveLength(27);
    expect(HALL.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(8);
    for (const a of HALL.atoms) {
      expect(a.x, a.id).toBeGreaterThanOrEqual(HALL.beats[a.beat - 1]!);
      expect(a.x, a.id).toBeLessThan(HALL.beats[a.beat]!);
    }
    expect(STRINGS.en.resultsGoldHintHall).toContain('35');
    expect(STRINGS.es.resultsGoldHintHall).toContain('35');
  });

  it('every main-route atom floats a short hop above the floor', () => {
    for (const a of HALL.atoms.filter((x) => x.kind === 'main')) expect(HALL.floorY - a.y, a.id).toBe(ATOM_HOVER);
  });

  it('the two atoms over cart lanes are out of reach from the floor and in reach from a cart’s top', () => {
    const high = HALL.atoms.filter((a) => HALL.floorY - a.y === CART_ATOM_HEIGHT);
    expect(high.map((a) => a.id)).toEqual(['b3', 'b6']);
    const headAtApex = FULL + TUNE.playerHeight; // px above whatever he jumped from
    for (const a of high) {
      expect(headAtApex, a.id).toBeLessThan(CART_ATOM_HEIGHT - TUNE.atomHalf);
      expect(TUNE.bookCartHeight + headAtApex, a.id).toBeGreaterThan(CART_ATOM_HEIGHT - TUNE.atomHalf + 8);
      const lane = HALL.bookCarts.find((c) => a.x > c.xMin && a.x < c.xMax);
      expect(lane, a.id).toBeDefined();
      // Nothing else to jump from is near enough to reach it.
      for (const s of furniture) expect(Math.abs(s.x + s.w / 2 - a.x), `${a.id} ${s.id}`).toBeGreaterThan(s.w / 2 + 4 * T);
    }
  });

  it('opens on safe floor, brings back the Staticling he knows, then adds the new threats one at a time: a door, a cart, a wet floor', () => {
    const firstDoor = Math.min(...HALL.doors.map((d) => d.x));
    const firstCart = Math.min(...HALL.bookCarts.map((c) => c.xMin));
    const firstSpill = Math.min(...HALL.spills.map((sp) => sp.x));
    const firstStatic = Math.min(...HALL.staticlings.map((z) => z.xMin));
    expect(firstStatic).toBeGreaterThanOrEqual(28 * T); // nothing hurts for the first 28 tiles
    expect(firstStatic).toBeLessThan(HALL.beats[1]!);
    expect(HALL.staticlings.filter((z) => z.xMin < HALL.beats[1]!)).toHaveLength(1);
    expect(firstDoor).toBeGreaterThanOrEqual(HALL.beats[1]!);
    expect(firstDoor).toBeLessThan(firstCart);
    expect(firstCart).toBeLessThan(firstSpill);
    expect(HALL.doors[0]!.x).toBe(firstDoor);
    expect(HALL.bookCarts[0]!.xMin).toBe(firstCart);
    expect(HALL.spills[0]!.x).toBe(firstSpill);
    expect(HALL.vents).toHaveLength(0);
    expect(HALL.projectors).toHaveLength(0);
    expect(HALL.burners).toHaveLength(0);
    expect(HALL.goggles).toBeNull(); // the life bar is the only protection here
  });

  it('the first locker stands alone on open floor and starts shut, so the whole cycle is seen', () => {
    const d = HALL.doors[0]!;
    expect(d.offset).toBe(0);
    for (const other of HALL.doors.slice(1)) expect(other.x - d.x).toBeGreaterThanOrEqual(12 * T);
    for (const s of floorFurniture.filter((f) => f.id !== d.id)) expect(s.x + s.w <= d.x - 8 * T || s.x >= d.x + 8 * T, s.id).toBe(true);
  });

  it('every locker is a solid body with its door beside it, on open floor with room to stand on both sides', () => {
    expect(HALL.doors).toHaveLength(13);
    for (const d of HALL.doors) {
      const body = HALL.solids.find((s) => s.id === d.id)!;
      expect(body.kind, d.id).toBe('locker');
      expect({ x: body.x, y: body.y, w: body.w, h: body.h }, d.id).toEqual(lockerRect(HALL, d));
      const r = doorRect(HALL, TUNE, d);
      expect(r.x, d.id).toBe(body.x + body.w);
      const reach: Rect = { x: body.x - W - 4, y: 0, w: body.w + r.w + 2 * (W + 4), h: HALL.floorY };
      for (const s of furniture.filter((f) => f.id !== d.id)) expect(overlaps(reach, s), `${d.id} ${s.id}`).toBe(false);
      for (const sp of HALL.spills) expect(overlaps(reach, spillRect(HALL, TUNE, sp)), `${d.id} ${sp.id}`).toBe(false);
    }
  });

  it('no atom on the floor sits where coming off a locker, or jumping onto one, would collect it by accident', () => {
    for (const d of HALL.doors) {
      const r = doorRect(HALL, TUNE, d);
      for (const a of HALL.atoms.filter((x) => x.y > HALL.floorY - LOCKER.h - ATOM_HOVER)) {
        expect(a.x < d.x - 2 * T || a.x > r.x + r.w + 4 * T, `${d.id} ${a.id}`).toBe(true);
      }
    }
  });

  it('the three lockers of the row are evenly spaced and open one after another', () => {
    const [, d2, d3, d4] = HALL.doors;
    expect(d3!.x - d2!.x).toBe(8 * T);
    expect(d4!.x - d3!.x).toBe(8 * T);
    const len = doorFrames(TUNE);
    const cycle = len.safe + len.warn + len.active;
    // Watch two cycles and note the step on which each of the three opens.
    const state = createState(HALL, TUNE);
    const openAt = [-1, -1, -1];
    for (let i = 0; i < cycle * 2; i++) {
      step(state, NO_INPUT, HALL, TUNE);
      [1, 2, 3].forEach((k, n) => {
        if (state.doors[k]!.phase === 'active' && state.doors[k]!.t === 0 && openAt[n]! < 0) openAt[n] = i;
      });
    }
    expect((openAt[1]! - openAt[0]! + cycle) % cycle).toBe(48); // 0.8 s
    expect((openAt[2]! - openAt[1]! + cycle) % cycle).toBe(48);
  });

  it('a later pair of doors is out of step, with room to stop between them', () => {
    const [d5, d6] = [HALL.doors[4]!, HALL.doors[5]!];
    expect(d6.x - d5.x).toBeGreaterThanOrEqual(6 * T);
    expect(d6.x - d5.x).toBeLessThanOrEqual(8 * T);
    expect(d5.offset).not.toBe(d6.offset);
    const reach = LOCKER.w + TUNE.doorWidth;
    const between: Rect = { x: d5.x + reach, y: 0, w: d6.x - d5.x - reach, h: HALL.floorY };
    expect(between.w).toBeGreaterThanOrEqual(W * 4);
    for (const s of furniture) expect(overlaps(between, s), s.id).toBe(false);
  });

  it('nothing stands in a cart lane, and no lane holds a door or a Staticling', () => {
    for (const c of HALL.bookCarts) {
      const lane: Rect = { x: c.xMin, y: HALL.floorY - 4 * T, w: c.xMax - c.xMin, h: 4 * T };
      for (const s of floorFurniture) expect(overlaps(lane, s), `${c.id} ${s.id}`).toBe(false);
      for (const d of HALL.doors) expect(overlaps(lane, doorRect(HALL, TUNE, d)), `${c.id} ${d.id}`).toBe(false);
      for (const z of HALL.staticlings) expect(z.xMax <= c.xMin || z.xMin >= c.xMax, `${c.id} ${z.id}`).toBe(true);
      expect(c.startX).toBeGreaterThanOrEqual(c.xMin);
      expect(c.startX + TUNE.bookCartWidth).toBeLessThanOrEqual(c.xMax);
      expect(c.xMax - c.xMin).toBeGreaterThanOrEqual(TUNE.bookCartWidth * 4);
    }
    expect(HALL.bookCarts.map((c) => c.rider)).toEqual([true, true, true, true]); // every cart has a rider in the late rush
  });

  const wide = HALL.spills.filter((sp) => sp.w >= 8 * T);
  const narrow = HALL.spills.filter((sp) => sp.w < 8 * T);

  it('there are eight wet floors, left to right: six that one jump clears and two that none does, even with the Hall Pass', () => {
    expect(HALL.spills).toHaveLength(8);
    for (let i = 1; i < HALL.spills.length; i++) expect(HALL.spills[i]!.x, HALL.spills[i]!.id).toBeGreaterThan(HALL.spills[i - 1]!.x);
    expect(wide.map((sp) => sp.id)).toEqual(['W2', 'W3']);
    const air = measureJump(TUNE, Infinity).airFrames / 60;
    // The widest strip a jump clears: the distance covered in the air, less his own width.
    const reach = (speed: number): number => speed * air - W;
    for (const sp of narrow) {
      expect(spillRect(HALL, TUNE, sp).w, sp.id).toBeLessThan(reach(TUNE.maxSpeed) - T);
      expect(sp.w, sp.id).toBeLessThanOrEqual(4 * T);
    }
    for (const sp of wide) {
      const strip = spillRect(HALL, TUNE, sp).w;
      expect(strip, sp.id).toBeGreaterThan(reach(TUNE.maxSpeed) + 2 * T);
      expect(strip, sp.id).toBeGreaterThan(reach(TUNE.passSpeed));
      // And the pass has always run out before either: six seconds from its doorway do not reach them.
      expect(HALL.pass!.x + TUNE.passSpeed * TUNE.passTime, sp.id).toBeLessThan(sp.x - 8 * T);
    }
  });

  it('each wide wet floor lies inside a cart lane, with dry floor under the cart at both ends; so does the one narrow one that shares a lane', () => {
    const inLane = HALL.spills.filter((sp) => HALL.bookCarts.some((c) => c.xMin < sp.x + sp.w && c.xMax > sp.x));
    expect(inLane.map((sp) => sp.id)).toEqual(['W2', 'W6', 'W3']);
    for (const sp of inLane) {
      const lane = HALL.bookCarts.find((c) => c.xMin < sp.x && c.xMax > sp.x + sp.w);
      expect(lane, sp.id).toBeDefined();
      expect(lane!.xMin + TUNE.bookCartWidth, sp.id).toBeLessThanOrEqual(sp.x);
      expect(lane!.xMax - TUNE.bookCartWidth, sp.id).toBeGreaterThanOrEqual(sp.x + sp.w);
    }
  });

  it('each wide wet floor also has a second way over: shelves, or a wait on furniture for the cart', () => {
    const [w2, w3] = wide;
    // Over the first: two shelves above it, reached from the trophy case before it.
    const shelves = furniture.filter((s) => s.kind === 'ledge' && s.x < w2!.x + w2!.w + 4 * T && s.x + s.w > w2!.x);
    expect(shelves.length).toBe(2);
    expect(furniture.some((s) => s.kind === 'case' && s.x + s.w <= w2!.x && s.x + s.w >= w2!.x - 4 * T)).toBe(true);
    // Before the last: a bin beside the lane to wait on.
    expect(furniture.some((s) => s.kind === 'bin' && s.x + s.w <= w3!.x && s.x + s.w >= w3!.x - 4 * T)).toBe(true);
  });

  it('a narrow wet floor has dry floor before it for a run-up and after it for the landing, and a sign behind it', () => {
    for (const sp of narrow) {
      const strip = spillRect(HALL, TUNE, sp);
      for (const side of [{ x: strip.x - 2 * T, w: 2 * T }, { x: strip.x + strip.w, w: 2 * T }]) {
        const r: Rect = { x: side.x, y: 0, w: side.w, h: HALL.floorY };
        for (const s of floorFurniture) expect(overlaps(r, s), `${sp.id} ${s.id}`).toBe(false);
        for (const d of HALL.doors) expect(overlaps(r, doorRect(HALL, TUNE, d)), `${sp.id} ${d.id}`).toBe(false);
        for (const other of HALL.spills.filter((o) => o.id !== sp.id)) expect(overlaps(r, spillRect(HALL, TUNE, other)), `${sp.id} ${other.id}`).toBe(false);
      }
    }
    expect(HALL.hall!.wetSigns).toHaveLength(HALL.spills.length);
    HALL.spills.forEach((sp, i) => {
      const sign = HALL.hall!.wetSigns[i]!;
      expect(sign, sp.id).toBeLessThan(sp.x);
      expect(sp.x - sign, sp.id).toBeLessThanOrEqual(2 * T);
    });
  });

  it('ten Staticlings: eight on open floor, never under a shelf, so they can always be jumped; two on the gold-atom shelves', () => {
    expect(HALL.staticlings).toHaveLength(10);
    for (let i = 1; i < HALL.staticlings.length; i++) expect(HALL.staticlings[i]!.xMin).toBeGreaterThan(HALL.staticlings[i - 1]!.xMin);
    const onFloor = HALL.staticlings.filter((z) => z.y === HALL.floorY);
    expect(onFloor).toHaveLength(8);
    for (const z of onFloor) {
      const beat: Rect = { x: z.xMin, y: 0, w: z.xMax - z.xMin, h: HALL.floorY };
      for (const s of furniture) expect(overlaps(beat, s), `${z.id} ${s.id}`).toBe(false);
      for (const d of HALL.doors) expect(overlaps(beat, doorRect(HALL, TUNE, d)), `${z.id} ${d.id}`).toBe(false);
      for (const sp of HALL.spills) expect(overlaps(beat, spillRect(HALL, TUNE, sp)), `${z.id} ${sp.id}`).toBe(false);
      expect(z.xMax - z.xMin).toBeGreaterThanOrEqual(5 * T);
    }
    // The other two walk a whole shelf each: a detour's shelf, never one of the pair that is a way over a wet floor.
    for (const z of HALL.staticlings.filter((x) => x.y !== HALL.floorY)) {
      const shelf = furniture.find((s) => s.kind === 'ledge' && s.y === z.y && s.x === z.xMin && s.x + s.w === z.xMax);
      expect(shelf, z.id).toBeDefined();
      expect(shelf!.w, z.id).toBeGreaterThanOrEqual(6 * T);
      expect(HALL.atoms.some((a) => a.kind === 'bonus' && a.x > shelf!.x && a.x < shelf!.x + shelf!.w), z.id).toBe(true);
      for (const sp of wide) expect(shelf!.x + shelf!.w <= sp.x || shelf!.x >= sp.x + sp.w, z.id).toBe(true);
    }
  });

  it('no floor atom hangs over a Staticling’s stretch or a narrow wet floor, where the jump over it would collect it', () => {
    // The scripted zero-atom clear, further down, is the proof that a run with no atoms can still be made.
    const low = HALL.atoms.filter((a) => HALL.floorY - a.y === ATOM_HOVER);
    for (const z of HALL.staticlings.filter((x) => x.y === HALL.floorY)) {
      for (const a of low) expect(a.x < z.xMin - T || a.x > z.xMax + T, `${z.id} ${a.id}`).toBe(true);
    }
    for (const sp of narrow) {
      for (const a of low) expect(a.x < sp.x - T || a.x > sp.x + sp.w + 2 * T, `${sp.id} ${a.id}`).toBe(true);
    }
  });

  it('the Hall Pass heads a long hall: clear floor to get up to speed, then hurdles one jump each, with room between them', () => {
    const p = HALL.pass!;
    expect(HALL.floorY - p.y).toBe(ATOM_HOVER);
    const end = HALL.checkpoint.spawnX + 4 * T;
    const hall: Rect = { x: p.x, y: 0, w: end - p.x, h: HALL.floorY };
    // Six seconds at pass speed end just before the check-in.
    const covered = TUNE.passSpeed * TUNE.passTime;
    expect(p.x + covered).toBeGreaterThan(HALL.checkpoint.x - 6 * T);
    expect(p.x + covered).toBeLessThan(HALL.checkpoint.x + 6 * T);
    // No furniture and no cart anywhere in it: nothing to climb, nothing to wait for but one locker door.
    for (const c of HALL.bookCarts) expect(c.xMax <= hall.x || c.xMin >= hall.x + hall.w, c.id).toBe(true);
    for (const s of furniture.filter((f) => f.kind !== 'locker')) expect(overlaps(hall, s), s.id).toBe(false);
    // What is in it, left to right: each a single jump, the first a second and a half's run from the pass.
    const hurdles: { id: string; x: number; end: number }[] = [
      ...HALL.spills.filter((sp) => overlaps(hall, spillRect(HALL, TUNE, sp))).map((sp) => ({ id: sp.id, x: sp.x, end: sp.x + sp.w })),
      ...HALL.staticlings.filter((z) => z.xMax > hall.x && z.xMin < end).map((z) => ({ id: z.id, x: z.xMin, end: z.xMax })),
      ...HALL.doors.filter((d) => d.x > hall.x && d.x < end).map((d) => ({ id: d.id, x: d.x, end: doorRect(HALL, TUNE, d).x + TUNE.doorWidth })),
    ].sort((a, b) => a.x - b.x);
    expect(hurdles.map((h) => h.id)).toEqual(['W4', 'W5', 'Z6', 'W7', 'D11']);
    expect(hurdles[0]!.x - p.x).toBeGreaterThanOrEqual(TUNE.passSpeed * 1.4);
    for (let i = 1; i < hurdles.length; i++) expect(hurdles[i]!.x - hurdles[i - 1]!.end, hurdles[i]!.id).toBeGreaterThanOrEqual(5 * T);
    for (const sp of HALL.spills.filter((s) => overlaps(hall, spillRect(HALL, TUNE, s)))) expect(sp.w, sp.id).toBeLessThanOrEqual(3 * T);
    // The last of them is behind him before the check-in's own clear floor starts.
    expect(hurdles[hurdles.length - 1]!.end).toBeLessThan(HALL.checkpoint.x - 8 * T);
  });

  it('one check-in near the middle puts him back on clear floor', () => {
    expect(HALL.checkpoints).toHaveLength(1);
    const share = HALL.checkpoint.x / HALL.width;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.6);
    const reach: Rect = { x: HALL.checkpoint.spawnX - 3 * T, y: 0, w: 8 * T, h: HALL.floorY };
    for (const d of HALL.doors) expect(overlaps(reach, doorRect(HALL, TUNE, d)), d.id).toBe(false);
    for (const sp of HALL.spills) expect(overlaps(reach, spillRect(HALL, TUNE, sp)), sp.id).toBe(false);
    for (const c of HALL.bookCarts) expect(c.xMax <= reach.x || c.xMin >= reach.x + reach.w, c.id).toBe(true);
    for (const s of furniture) expect(overlaps(reach, s), s.id).toBe(false);
  });

  it('Coffee waits in a doorway before the final crossing', () => {
    const c = HALL.coffee!;
    const last = HALL.bookCarts[HALL.bookCarts.length - 1]!;
    expect(c.x).toBeLessThan(last.xMin);
    expect(last.xMin - c.x).toBeLessThan(20 * T);
    expect(HALL.hall!.recesses.some((r) => c.x > r.x && c.x < r.x + r.w)).toBe(true);
    expect(HALL.hall!.recesses.some((r) => HALL.pass!.x > r.x && HALL.pass!.x < r.x + r.w)).toBe(true);
  });

  it('the exit is past the last thing that hurts, with clear floor in front of it', () => {
    const e = HALL.exit;
    const before: Rect = { x: e.x - 4 * T, y: 0, w: 4 * T + e.w, h: HALL.floorY };
    for (const d of HALL.doors) expect(doorRect(HALL, TUNE, d).x + TUNE.doorWidth, d.id).toBeLessThan(before.x);
    for (const sp of HALL.spills) expect(sp.x + sp.w).toBeLessThan(before.x);
    for (const c of HALL.bookCarts) expect(c.xMax).toBeLessThan(before.x);
    for (const z of HALL.staticlings) expect(z.xMax).toBeLessThan(before.x);
    expect(e.x + e.w).toBeLessThanOrEqual(HALL.width);
  });

  it('no jump between pieces of furniture is asked for that he cannot make', () => {
    // No climb on the floor route is over three tiles, and each shelf is one full jump above what leads to it.
    for (const s of floorFurniture) expect(HALL.floorY - s.y, s.id).toBeLessThanOrEqual(3 * T);
    for (const s of furniture.filter((x) => x.kind === 'ledge')) {
      const below = floorFurniture.filter((f) => f.x + f.w <= s.x + s.w && f.x + f.w >= s.x - 6 * T);
      const other = furniture.filter((f) => f.kind === 'ledge' && f.id !== s.id && f.x + f.w <= s.x && f.x + f.w >= s.x - 4 * T && f.y <= s.y);
      const from = [...below, ...other];
      expect(from.length, s.id).toBeGreaterThan(0);
      expect(Math.min(...from.map((f) => f.y - s.y)), s.id).toBeLessThanOrEqual(FULL - 16);
      // Room to walk underneath.
      expect(HALL.floorY - (s.y + s.h), s.id).toBeGreaterThanOrEqual(TUNE.playerHeight + 4);
    }
  });
});

describe('the Dry-Ice Puff in the hall', () => {
  it('floats in the doorway after the check-in, a short hop up, ahead of the first wide wet floor', () => {
    const jar = HALL.puff!;
    expect(jar.y).toBe(HALL.floorY - ATOM_HOVER);
    expect(HALL.hall!.recesses.some((r) => jar.x > r.x && jar.x < r.x + r.w)).toBe(true);
    expect(jar.x).toBeGreaterThan(HALL.checkpoints[0]!.x);
    const wide = HALL.spills.filter((sp) => sp.w >= 8 * T);
    expect(Math.min(...wide.map((sp) => sp.x))).toBeGreaterThan(jar.x + 6 * T);
    // Walking under it does not take it, and nothing else is in reach of the same hop.
    expect(puffRect(jar).y + puffRect(jar).h).toBeLessThan(HALL.floorY - TUNE.playerHeight);
    for (const a of HALL.atoms) expect(Math.abs(a.x - jar.x), a.id).toBeGreaterThan(2 * T);
  });

  it('with it, the gold atom over a cart lane can be had from the floor instead of from the cart’s top', () => {
    const b6 = HALL.atoms.findIndex((a) => a.id === 'b6');
    const reach = (puff: boolean): boolean => {
      const state = createState(HALL, TUNE);
      state.puff.charged = puff;
      state.carts.forEach((c, i) => (c.x = HALL.bookCarts[i]!.xMax - TUNE.bookCartWidth)); // the carts are at the far ends of their lanes
      const p = state.player;
      p.x = HALL.atoms[b6]!.x - W / 2;
      p.prevX = p.x;
      run(state, HALL, TUNE, 90, (i) => ({ jumpPressed: i === 0 || i === FULL_FRAMES, jumpHeld: i !== FULL_FRAMES - 1 }));
      return state.atoms[b6]!;
    };
    expect(reach(false)).toBe(false);
    expect(reach(true)).toBe(true);
  });

  it('the scripted routes neither need it nor spend it', () => {
    for (const route of Object.values(ROUTES.hall)) {
      const c = play(route);
      expect(c.events.filter((e) => e.event === 'puff')).toHaveLength(0);
    }
  });
});

describe('the hall’s walls', () => {
  const banks = wallBanks(HALL);
  const overlapX = (a: { x: number; w: number }, b: { x: number; w: number }): boolean => a.x < b.x + b.w && a.x + a.w > b.x;

  it('have banks of wall lockers along most of their length', () => {
    expect(banks.length).toBeGreaterThan(20);
    const covered = banks.reduce((n, b) => n + b.w, 0);
    expect(covered / HALL.width).toBeGreaterThan(0.3);
  });

  it('never put a bank behind a locker in play, so its body and its door stand against bare wall', () => {
    for (const door of HALL.doors) {
      const zone = { x: door.x - 8, w: LOCKER.w + TUNE.doorWidth + 16 };
      expect(banks.some((b) => overlapX(b, zone)), door.id).toBe(false);
    }
  });

  it('keep the banks clear of the classroom doorways and the galleria doors', () => {
    for (const r of HALL.hall!.recesses) expect(banks.some((b) => overlapX(b, r))).toBe(false);
    expect(banks.some((b) => overlapX(b, HALL.exit))).toBe(false);
  });

  it('stand the banks at the foot of the wall, lower than a classroom door and inside the level', () => {
    for (const b of banks) {
      expect(b.y + b.h).toBe(HALL.floorY - HALL_BACK);
      expect(b.h).toBe(BANK.h + BANK.plinth);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(HALL.width);
    }
  });

  it('fit the school’s name, in letters twice the usual size, in the space kept for it', () => {
    expect(textWidth(HALL_WORDS.banner, 2)).toBeLessThanOrEqual(HALL.hall!.banner.w);
  });
});

describe('the pack’s lockers, tinted blue', () => {
  it('olive paint becomes blue and keeps its shading', () => {
    const light = lockerBlue(127, 117, 62);
    const dark = lockerBlue(76, 70, 38);
    for (const [r, g, b] of [light, dark]) {
      expect(b).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(g);
    }
    expect(light[2]).toBeGreaterThan(dark[2]);
  });

  it('the cream caps, steel handles, cardboard boxes and orange rattle marks are left as painted', () => {
    for (const rgb of [[241, 221, 186], [190, 190, 190], [205, 160, 110], [222, 150, 30], [20, 16, 14]] as const) {
      expect(lockerBlue(rgb[0], rgb[1], rgb[2])).toEqual([...rgb]);
    }
    expect(isOlive(45, 0.5, 0.5)).toBe(true);
    expect(isOlive(45, 0.5, 0.9)).toBe(false);
    expect(isOlive(30, 0.4, 0.6)).toBe(false);
  });
});

describe('Level 2 captions and words', () => {
  const keys = Object.keys(STRINGS.en) as StringKey[];
  const used = HALL.captions.flatMap((c) => [c.keys, c.touch, ...(c.rush ? [c.rush] : [])]);

  it('cover the whole hall without gaps', () => {
    for (let i = 1; i < HALL.captions.length; i++) expect(HALL.captions[i]!.from).toBe(HALL.captions[i - 1]!.to);
    expect(HALL.captions[0]!.from).toBe(-Infinity);
    expect(HALL.captions[HALL.captions.length - 1]!.to).toBe(Infinity);
  });

  it('exist in both languages and fit the caption lane', () => {
    for (const key of [...used, ...SCENES.hallOutro.map((p) => p.caption)]) expect(keys).toContain(key);
    for (const lang of ['en', 'es'] as const) {
      for (const key of used) expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
      for (const key of ['toastPass', 'toastPassEnd', 'toastPuffGet', 'toastPuff', 'toastNotice', 'toastRush', 'toastBellLate', 'toastRide'] as const) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('each new thing is named at least six tiles before he reaches it', () => {
    const wideSpills = HALL.spills.filter((sp) => sp.w >= 8 * T);
    const startOf = (key: StringKey): number => HALL.captions.find((c) => c.keys === key)!.from;
    const lead: [StringKey, number][] = [
      ['hintDoor', HALL.doors[0]!.x],
      ['hintDoorWave', HALL.doors[1]!.x],
      ['hintCart', HALL.bookCarts[0]!.xMin],
      ['hintWet', HALL.spills[0]!.x],
      ['hintPass', HALL.pass!.x],
      ['hintRide', wideSpills[0]!.x],
      ['hintHallStatic', HALL.staticlings[0]!.xMin],
      ['hintStraight', HALL.spills[1]!.x],
      ['hintLockerStatic', HALL.doors.find((d) => d.id === 'D12')!.x],
      ['hintDoorPair', HALL.doors[4]!.x],
      ['hintCartAgain', HALL.bookCarts[2]!.xMin],
      ['hintHallCoffee', HALL.coffee!.x],
      ['hintFinal', HALL.bookCarts[3]!.xMin],
    ];
    for (const [key, x] of lead) expect(x - startOf(key), key).toBeGreaterThanOrEqual(6 * T);
  });

  it('the cart hints change their wording once the riders are aboard, and only those do', () => {
    const rush = HALL.captions.filter((c) => c.rush);
    expect(rush.map((c) => c.rush)).toEqual(['hintCartRider', 'hintRideRider', 'hintCartRider', 'hintFinalRider']);
    expect(rush).toHaveLength(HALL.bookCarts.length); // one for each cart, all of which carry a rider
    for (const c of rush) {
      const lane = HALL.bookCarts.find((k) => k.rider && k.xMin < c.to && k.xMax > c.from);
      expect(lane, c.keys).toBeDefined();
    }
    expect(LEVEL.captions.some((c) => c.rush)).toBe(false);
  });

  it('the Hall Pass message carries the jump cue: at pass speed the first wet floor comes before the message would give way to the hint', () => {
    const spill = HALL.spills.filter((sp) => sp.x > HALL.pass!.x).sort((a, b) => a.x - b.x)[0]!;
    const seconds = (spill.x - HALL.pass!.x) / TUNE.passSpeed;
    expect(seconds).toBeLessThan(2); // far less than a message's time in the lane
    expect(STRINGS.en.toastPass).toMatch(/Jump the wet floors/);
    expect(STRINGS.es.toastPass).toMatch(/Salta los charcos/);
  });

  it('the bell caption for a late player matches the plan’s cue in both languages', () => {
    expect(STRINGS.en.toastBellLate.startsWith(STRINGS.en.toastBell)).toBe(true);
    expect(STRINGS.es.toastBellLate.startsWith(STRINGS.es.toastBell)).toBe(true);
    expect(STRINGS.en.toastPass.startsWith('AERODYNAMIC. PROBABLY.')).toBe(true);
    expect(STRINGS.en.toastRush.startsWith('[MUSIC]')).toBe(true);
    expect(STRINGS.en.toastNotice.startsWith('[ANNOUNCEMENT]')).toBe(true);
  });

  it('the words on the hall’s walls stay inside the pixel font, accents included', () => {
    const plate = (['en', 'es'] as const).flatMap((lang) => [STRINGS[lang].championTop, STRINGS[lang].championBottom]); // under the Cardboard Champion
    const words = [HALL_WORDS.banner, HALL_WORDS.team, ...HALL_WORDS.motto, ...HALL_WORDS.signs, ...plate];
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
    expect(HALL_WORDS.signs).toHaveLength(2); // English and Spanish
  });
});

// ---- Scripted clears ---------------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
  longestWait: number;
}

function play(route: BotRoute, startTicks = 0, tune: Tunables = TUNE): Clear {
  const state = createState(HALL, tune);
  state.run.ticks = startTicks;
  const mem = newBotMemory();
  const events: Clear['events'] = [];
  let still = 0;
  let longestWait = 0;
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    const input = botStep(state, mem, HALL, tune, route);
    still = input.dir === 0 && state.riding < 0 ? still + 1 : 0;
    longestWait = Math.max(longestWait, still);
    step(state, input, HALL, tune);
    for (const event of state.events) events.push({ tick: state.tick, event, atoms: state.atomCount });
  }
  return { state, events, longestWait };
}

describe('scripted clears of the hall', () => {
  const R = ROUTES.hall;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: the exit works with nothing collected; the Hall Pass and Coffee are both taken', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, score: 0, lives: 3, wipeouts: 0 });
    expect(only(zero, 'atom')).toHaveLength(0);
    expect(only(zero, 'pass')).toHaveLength(1);
    expect(only(zero, 'passEnd')).toHaveLength(1);
    expect(only(zero, 'coffee')).toHaveLength(1);
  });

  it('main route, no pickups: 27 atoms, 2,700 points, two extra lives', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 27, score: 2700, lives: 5, wipeouts: 0 });
    expect(main.state.coffee.available).toBe(true);
    expect(main.state.pass.available).toBe(true);
    expect(only(main, 'extraLife').map((e) => e.atoms)).toEqual([10, 20]);
    expect(HALL.atoms.filter((_, i) => main.state.atoms[i]).every((a) => a.kind === 'main')).toBe(true);
  });

  it('all 35: the shelves and both cart-top atoms, 3,500 points, three extra lives', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 35, score: 3500, lives: 6, wipeouts: 0 });
    expect(all.state.atoms.every(Boolean)).toBe(true);
    expect(only(all, 'extraLife').map((e) => e.atoms)).toEqual([10, 20, 30]);
  });

  it('none of them took a hit, and every one rode a cart', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'wipeout')).toHaveLength(0);
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
    }
  });

  it('each passes the check-in once and is on time: no rush, no bell, and the two-minute announcement at most', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'checkpoint')).toHaveLength(1);
      expect(only(c, 'bell')).toHaveLength(0);
      expect(only(c, 'notice').length).toBeLessThanOrEqual(1);
      expect(only(c, 'rush')).toHaveLength(0);
      expect(c.state.bellRung).toBe(false);
      expect(c.events[c.events.length - 1]!.event).toBe('clear');
    }
  });

  it('a practised run takes about a minute of the ninety seconds, and no wait is longer than two door cycles', () => {
    const len = doorFrames(TUNE);
    const cycle = len.safe + len.warn + len.active;
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / 60).toBeGreaterThan(45);
      expect(c.state.run.ticks / 60).toBeLessThan(75);
      expect(c.longestWait).toBeLessThan(cycle * 2);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(R.all);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });

  describe('with the late rush on from the first step', () => {
    // The rush is made to start 70 s before the bell, and the clock is set five seconds before that, so the riders board as he sets off.
    const early = tuned({ rushTime: 70 });
    const from = HALL_BELL_TICKS - frames(early.rushTime) - 300;
    const late = { zero: play(R.zero, from, early), main: play(R.main, from, early), all: play(R.all, from, early) };

    it('all three routes still clear, with the same atoms and still without a hit', () => {
      expect(late.zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, wipeouts: 0, hp: TUNE.health });
      expect(late.main.state).toMatchObject({ mode: 'cleared', atomCount: 27, wipeouts: 0, hp: TUNE.health });
      expect(late.all.state).toMatchObject({ mode: 'cleared', atomCount: 35, wipeouts: 0, hp: TUNE.health });
      for (const c of Object.values(late)) {
        expect(only(c, 'hurt')).toHaveLength(0);
        expect(only(c, 'rush')).toHaveLength(1);
        expect(c.state.rush).toBe(true);
      }
    });

    it('a rider is in the way of the cart he needs, and gets landed on', () => {
      for (const c of Object.values(late)) expect(only(c, 'stomp').length).toBeGreaterThanOrEqual(1);
      // The first wide puddle needs its cart. Coffee can bypass the last rider,
      // so verify that crossing with the route that leaves the mug alone.
      for (const [id, clear] of [['K2', late.zero], ['K4', late.main]] as const) {
        const index = HALL.bookCarts.findIndex((cart) => cart.id === id);
        expect(clear.state.carts[index]!.rider, id).toBe('grounded');
      }
    });

    it('they finish with the rush in play, and before the bell', () => {
      for (const c of Object.values(late)) {
        expect(c.state.run.ticks).toBeGreaterThan(HALL_BELL_TICKS - frames(early.rushTime));
        expect(c.state.run.ticks).toBeLessThan(HALL_BELL_TICKS);
        expect(c.state.bellRung).toBe(false);
      }
    });
  });
});

// ---- The run across two levels -----------------------------------------------------

function botClear(game: Game, pick: 'zero' | 'main' | 'all'): void {
  const mem = newBotMemory();
  const route = ROUTES[game.level.id][pick];
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
  expect(game.phase).toBe('outro');
  game.skipScene() || finishScene(game);
  expect(game.phase).toBe('results');
}

function finishScene(game: Game): void {
  for (let i = 0; i < 60 * 30 && game.phase === 'outro'; i++) game.step(NO_INPUT);
}

/** Lose every life where he stands, by putting him in the first wet floor. */
function loseAll(game: Game): void {
  for (let i = 0; i < 60 * 120 && game.phase === 'play'; i++) {
    if (game.sim.mode === 'play' && game.sim.shieldTimer === 0) {
      const sp = game.level.spills[0]!;
      const p = game.sim.player;
      p.x = sp.x + sp.w / 2;
      p.prevX = p.x;
      p.y = game.level.floorY - TUNE.playerHeight;
      p.prevY = p.y;
      p.vy = 0;
    }
    game.step(NO_INPUT);
  }
  expect(game.phase).toBe('gameover');
}

describe('the campaign across levels', () => {
  it('the lab and the hall come first, in order, each with its own records', () => {
    expect(LEVELS.slice(0, 2).map((e) => e.level.id)).toEqual(['lab', 'hall']);
    expect(LEVELS.slice(0, 2).map((e) => e.bestKey)).toEqual([BEST_KEY, HALL_BEST_KEY]);
    expect(BEST_KEY).not.toBe(HALL_BEST_KEY);
    expect(LEVELS[1]!.intro).toBeNull();
    expect(SCENES.hallOutro.length).toBeGreaterThanOrEqual(2);
  });

  it('Next level carries the extra lives and the score from the lab into the hall, once', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false });
    expect(game.hasNext).toBe(true);
    expect(game.nextLevel()).toBe(false); // not before the level is cleared
    botClear(game, 'all');
    expect(game.result).toMatchObject({ score: 4000, atoms: 40, livesLeft: 7, onTime: null, spareTicks: null, campaignScore: 4000 });
    expect(game.campaign).toEqual({ banked: 4000, carry: 7 });

    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('hall');
    expect(game.phase).toBe('play'); // no opening scene for the hall
    expect(game.scene).toBeNull();
    expect(game.result).toBeNull();
    expect(game.sim).toEqual(createState(HALL, TUNE, 7));
    expect(game.shownScore).toBe(4000);
    expect(game.hasNext).toBe(true); // the galleria is next
    expect(game.nextLevel()).toBe(false); // but not before the hall is cleared

    botClear(game, 'main');
    // 27 atoms: two more extra lives on top of the seven carried in.
    expect(game.result).toMatchObject({ score: 2700, atoms: 27, total: 35, gold: false, livesLeft: 9, onTime: true, campaignScore: 6700 });
    expect(game.result!.spareTicks).toBe(HALL_BELL_TICKS - game.result!.timeTicks);
    expect(game.result!.spareTicks!).toBeGreaterThan(frames(15)); // about a minute of the ninety seconds used
    expect(game.campaign).toEqual({ banked: 6700, carry: 9 });
    // Each level's records are its own.
    expect(JSON.parse(storage.data.get(BEST_KEY)!)).toMatchObject({ score: 4000, atoms: 40 });
    expect(JSON.parse(storage.data.get(HALL_BEST_KEY)!)).toMatchObject({ score: 2700, atoms: 27 });
  });

  it('Replay after a clear is a stand-alone run: three extra lives, its own score, nothing added to the campaign', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false });
    botClear(game, 'all');
    game.newAttempt();
    expect(game.standalone).toBe(true);
    expect(game.level.id).toBe('lab');
    expect(game.sim.lives).toBe(TUNE.startLives);
    expect(game.shownScore).toBe(0);
    botClear(game, 'main');
    expect(game.result).toMatchObject({ score: 2500, livesLeft: 5, campaignScore: null });
    expect(game.campaign).toEqual({ banked: 4000, carry: 7 }); // still the first clear's
    // Going on from the replay uses the campaign's lives and score, not the replay's.
    expect(game.nextLevel()).toBe(true);
    expect(game.standalone).toBe(false);
    expect(game.sim.lives).toBe(7);
    expect(game.shownScore).toBe(4000);
  });

  it('Restart during the hall goes back to its entrance with the lives it was entered with', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false });
    botClear(game, 'all');
    game.nextLevel();
    const mem = newBotMemory();
    for (let i = 0; i < 600; i++) game.step(botStep(game.sim, mem, HALL, TUNE, ROUTES.hall.main));
    expect(game.sim.atomCount).toBeGreaterThan(0);
    game.sim.lives = 2; // as if some had been lost on the way
    game.newAttempt();
    expect(game.level.id).toBe('hall');
    expect(game.standalone).toBe(false);
    expect(game.sim).toEqual(createState(HALL, TUNE, 7));
    expect(game.shownScore).toBe(4000);
    expect(game.campaign).toEqual({ banked: 4000, carry: 7 });
  });

  it('Game Over in the hall, then Retry: the hall again with three extra lives, the lab’s score kept', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false });
    botClear(game, 'zero');
    expect(game.campaign).toEqual({ banked: 0, carry: 3 });
    game.nextLevel();
    game.sim.score = 300; // some points picked up before it all goes wrong
    loseAll(game);
    expect(game.result).toBeNull();
    game.newAttempt();
    expect(game.level.id).toBe('hall');
    expect(game.phase).toBe('play');
    expect(game.standalone).toBe(false);
    expect(game.sim).toEqual(createState(HALL, TUNE, TUNE.startLives));
    expect(game.shownScore).toBe(0);
    // A Restart after that keeps the three, not the lives of the first entry.
    game.newAttempt();
    expect(game.sim.lives).toBe(TUNE.startLives);
  });

  it('a Game Over with many lives carried in still gives exactly three on Retry', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false });
    botClear(game, 'all');
    game.nextLevel();
    expect(game.sim.lives).toBe(7);
    loseAll(game);
    game.newAttempt();
    expect(game.sim.lives).toBe(TUNE.startLives);
    expect(game.shownScore).toBe(4000);
  });

  it('Back to Level 1 starts a new campaign with nothing banked and no opening scene', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true });
    expect(game.phase).toBe('intro');
    game.skipScene();
    botClear(game, 'all');
    game.nextLevel();
    botClear(game, 'main');
    const attempts = game.attempt;
    game.restartCampaign();
    expect(game.level.id).toBe('lab');
    expect(game.phase).toBe('play');
    expect(game.scene).toBeNull();
    expect(game.attempt).toBe(attempts + 1);
    expect(game.campaign).toEqual({ banked: 0, carry: TUNE.startLives });
    expect(game.standalone).toBe(false);
    expect(game.sim).toEqual(createState(LEVEL, TUNE));
    expect(game.shownScore).toBe(0);
  });

  it('starting at the hall directly: no scene, three extra lives, an empty campaign', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 1 });
    expect(game.level.id).toBe('hall');
    expect(game.phase).toBe('play');
    expect(game.sim).toEqual(createState(HALL, TUNE));
    expect(game.shownScore).toBe(0);
    // An index outside the list is brought inside it.
    expect(new Game(LEVELS, TUNE, null, { intro: false, start: 9 }).level.id).toBe(LEVELS[LEVELS.length - 1]!.level.id);
    expect(new Game(LEVELS, TUNE, null, { intro: false, start: -2 }).level.id).toBe('lab');
  });

  it('a late arrival is tardy: the card comes up, nothing is recorded, and the hall starts over with the lives it began with', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 1 });
    const lives = game.entryLives;
    game.sim.run.ticks = HALL_BELL_TICKS - 600; // ten seconds left as he sets off
    const mem = newBotMemory();
    const events: string[] = [];
    for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
      game.step(botStep(game.sim, mem, HALL, TUNE, ROUTES.hall.main));
      events.push(...game.events);
    }
    expect(game.phase).toBe('tardy');
    expect(events.filter((e) => e === 'bell')).toHaveLength(1);
    expect(events).toContain('tardy');
    expect(game.result).toBeNull();
    expect(game.clearsRecorded).toBe(0);
    expect(storage.data.get(HALL_BEST_KEY)).toBeUndefined();
    const attempt = game.attempt;
    game.newAttempt();
    expect(game.phase).toBe('play');
    expect(game.attempt).toBe(attempt + 1);
    expect(game.level.id).toBe('hall');
    expect(game.sim).toEqual(createState(HALL, TUNE, lives));
    expect(game.standalone).toBe(false);
  });

  it('the hall’s exit scene runs 3 to 8 seconds, then results', () => {
    const total = SCENES.hallOutro.reduce((n, p) => n + frames(p.seconds), 0);
    expect(total / 60).toBeGreaterThanOrEqual(3);
    expect(total / 60).toBeLessThanOrEqual(8);
    const game = new Game(LEVELS, TUNE, null, { intro: false, start: 1 });
    const mem = newBotMemory();
    for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, HALL, TUNE, ROUTES.hall.zero));
    expect(game.scene).toMatchObject({ id: 'hallOutro', panel: 0 });
    for (let i = 0; i < total - 1; i++) game.step(NO_INPUT);
    expect(game.phase).toBe('outro');
    game.step(NO_INPUT);
    expect(game.phase).toBe('results');
  });

  it('the countdown shows whole seconds: 1:30 at the start of the hall, 0:00 at and after the bell', () => {
    expect(formatCountdown(HALL_BELL_TICKS)).toBe('1:30');
    expect(formatCountdown(BELL)).toBe('3:00');
    expect(formatCountdown(BELL - 1)).toBe('3:00');
    expect(formatCountdown(BELL - 60)).toBe('2:59');
    expect(formatCountdown(3600)).toBe('1:00');
    expect(formatCountdown(61)).toBe('0:02');
    expect(formatCountdown(1)).toBe('0:01');
    expect(formatCountdown(0)).toBe('0:00');
    expect(formatCountdown(-500)).toBe('0:00');
  });
});
