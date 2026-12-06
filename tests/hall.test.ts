import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS } from '../src/font';
import { Game, SCENES, formatCountdown } from '../src/game';
import { CART_ATOM_HEIGHT, HALL, HALL_WORDS } from '../src/hall';
import { ATOM_HOVER, LEVEL, bookCartRect, doorRect, riderRect, spillRect, type BookCartDef, type Level, type LockerDoorDef, type Rect } from '../src/level';
import { LEVELS } from '../src/levels';
import { measureJump } from '../src/measure';
import { NO_INPUT, createState, doorFrames, step, type SimEvent, type SimState } from '../src/sim';
import { BEST_KEY, HALL_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { TUNE, VIEW, frames } from '../src/tunables';
import { FLOOR, atBody, feet, floorAtoms, memoryStorage, record, rig, run, tuned } from './helpers';

const T = VIEW.tile;
const W = TUNE.playerWidth;
const FULL = measureJump(TUNE, Infinity).apex;
const BELL = frames(TUNE.bellTime);
const RIGHT = { dir: 1 as const };

const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const names = (log: { event: SimEvent }[]): SimEvent[] => log.map((e) => e.event);

function door(x: number, offset = 0): LockerDoorDef {
  return { id: `door-${x}`, x, offset, waitZone: null };
}

function cart(xMin: number, xMax: number, startX = xMin, dir: -1 | 1 = 1, rider = false): BookCartDef {
  return { id: `cart-${xMin}`, xMin, xMax, startX, dir, rider };
}

/** A flat test hall with only the listed parts on it. */
function hallRig(parts: Partial<Pick<Level, 'doors' | 'bookCarts' | 'pass' | 'countdown' | 'spills' | 'atoms' | 'exit'>>): Level {
  return { ...rig(), ...parts };
}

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

  it('only the open door hurts: standing in its place while it is shut or rattling is safe', () => {
    const level = hallRig({ doors: [door(200)] });
    const state = createState(level, TUNE);
    stand(state, 196);
    const log = record(state, level, TUNE, 137);
    expect(names(log)).not.toContain('hurt');
    expect(state.doors[0]!.phase).toBe('warn');
    step(state, NO_INPUT, level, TUNE);
    expect(state.doors[0]!.phase).toBe('active');
    expect(state.events).toContain('hurt');
    expect(state.hp).toBe(TUNE.health - 1);
  });

  it('the open door is the whole rectangle from the floor to over his head', () => {
    const level = hallRig({ doors: [door(200)] });
    const r = doorRect(level, TUNE, level.doors[0]!);
    expect(r).toEqual({ x: 200, y: FLOOR - 64, w: 14, h: 64 });
    expect(r.h).toBeGreaterThan(TUNE.playerHeight);
  });

  it('no jump at a run gets over an open door: it has to be waited out', () => {
    // The door stays open for the whole test. Every run-up and every moment to jump is tried.
    const always = tuned({ doorSafe: 1 / 60, doorWarn: 1 / 60, doorOpen: 1000 });
    const level = hallRig({ doors: [door(320)] });
    let crossed = 0;
    for (let start = 150; start < 160; start += 3) {
      for (let jumpAt = 0; jumpAt < 70; jumpAt++) {
        const state = createState(level, always);
        stand(state, start);
        const hit = run(state, level, always, 150, (i) => ({ dir: 1, jumpPressed: i === jumpAt, jumpHeld: i >= jumpAt }), (s) => s.events.includes('hurt'));
        if (hit < 0) crossed += 1;
      }
    }
    expect(crossed).toBe(0);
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
    expect(state.mode).toBe('play'); // the hall stays open after the bell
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
    stand(state, state.carts[0]!.x - 10, top); // on the cart’s near end, clear of the rider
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

  it('after the bell the exit still clears the level: late, but present', () => {
    const level = hallRig({ countdown: true, exit: { x: 400, y: FLOOR - 48, w: 32, h: 48 } });
    const state = createState(level, TUNE);
    state.run.started = true;
    state.run.ticks = BELL - 30;
    const log = record(state, level, TUNE, 600, () => RIGHT, (s) => s.mode === 'cleared');
    expect(state.mode).toBe('cleared');
    expect(log.filter((e) => e.event === 'bell')).toHaveLength(1);
    expect(state.bellRung).toBe(true);
    expect(state.run.ticks).toBeGreaterThan(BELL);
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
    for (const s of furniture) {
      expect(s.x % T, s.id).toBe(0);
      expect(s.w % T, s.id).toBe(0);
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

  it('threats are introduced one at a time: a door, a cart, a wet floor, then a Staticling', () => {
    const firstDoor = HALL.doors[0]!.x;
    const firstCart = HALL.bookCarts[0]!.xMin;
    const firstSpill = HALL.spills[0]!.x;
    const firstStatic = HALL.staticlings[0]!.xMin;
    expect(firstDoor).toBeGreaterThanOrEqual(HALL.beats[1]!); // beat 1 has nothing that hurts
    expect(firstDoor).toBeLessThan(firstCart);
    expect(firstCart).toBeLessThan(firstSpill);
    expect(firstSpill).toBeLessThan(firstStatic);
    expect(HALL.vents).toHaveLength(0);
    expect(HALL.projectors).toHaveLength(0);
    expect(HALL.burners).toHaveLength(0);
    expect(HALL.goggles).toBeNull(); // the life bar is the only protection here
  });

  it('the first door stands alone on open floor with a marked place to wait and watch', () => {
    const d = HALL.doors[0]!;
    expect(d.waitZone).not.toBeNull();
    expect(d.offset).toBe(0); // shut as he arrives, so the whole cycle is seen
    const z = d.waitZone!;
    expect(z.x + z.w).toBeLessThanOrEqual(d.x - T);
    expect(d.x - (z.x + z.w)).toBeLessThanOrEqual(3 * T);
    for (const other of HALL.doors.slice(1)) expect(other.x - d.x).toBeGreaterThanOrEqual(12 * T);
    for (const s of floorFurniture) expect(s.x + s.w <= d.x - 8 * T || s.x >= d.x + 8 * T, s.id).toBe(true);
    expect(HALL.doors.slice(1).every((x) => x.waitZone === null)).toBe(true);
  });

  it('every door hangs inside one locker, on open floor, with room to stand on both sides', () => {
    for (const d of HALL.doors) {
      const r = doorRect(HALL, TUNE, d);
      expect(Math.floor(r.x / T), d.id).toBe(Math.floor((r.x + r.w - 1) / T));
      const reach: Rect = { x: r.x - 2 * T, y: 0, w: r.w + 4 * T, h: HALL.floorY };
      for (const s of furniture) expect(overlaps(reach, s), `${d.id} ${s.id}`).toBe(false);
      for (const sp of HALL.spills) expect(overlaps(reach, spillRect(HALL, TUNE, sp)), `${d.id} ${sp.id}`).toBe(false);
    }
  });

  it('the three doors of the wave open in step with a run: go as the first shuts and keep going', () => {
    const [, d2, d3, d4] = HALL.doors;
    const len = doorFrames(TUNE);
    const cycle = len.safe + len.warn + len.active;
    const runTime = (a: LockerDoorDef, b: LockerDoorDef): number => Math.round(((b.x - a.x) / TUNE.maxSpeed) * 60);
    // Watch a full cycle and note the step on which each of the three shuts.
    const state = createState(HALL, TUNE);
    const shutAt = [-1, -1, -1];
    let was = [1, 2, 3].map((i) => state.doors[i]!.phase);
    for (let i = 0; i < cycle * 2; i++) {
      step(state, NO_INPUT, HALL, TUNE);
      const now = [1, 2, 3].map((k) => state.doors[k]!.phase);
      now.forEach((phase, k) => {
        if (phase === 'safe' && was[k] !== 'safe' && shutAt[k]! < 0) shutAt[k] = i;
      });
      was = now;
    }
    expect((shutAt[1]! - shutAt[0]! + cycle) % cycle).toBe(runTime(d2!, d3!));
    expect((shutAt[2]! - shutAt[1]! + cycle) % cycle).toBe(runTime(d3!, d4!));
    // He needs each door shut for as long as his body takes to pass it.
    const passing = Math.ceil(((TUNE.doorWidth + W) / TUNE.maxSpeed) * 60);
    expect(len.safe + len.warn).toBeGreaterThan(passing * 4);
  });

  it('a later pair of doors is out of step, with room to stop between them', () => {
    const [d5, d6] = [HALL.doors[4]!, HALL.doors[5]!];
    expect(d6.x - d5.x).toBeGreaterThanOrEqual(6 * T);
    expect(d6.x - d5.x).toBeLessThanOrEqual(8 * T);
    expect(d5.offset).not.toBe(d6.offset);
    const between: Rect = { x: d5.x + TUNE.doorWidth, y: 0, w: d6.x - d5.x - TUNE.doorWidth, h: HALL.floorY };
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
    expect(HALL.bookCarts.map((c) => c.rider)).toEqual([false, false, true, true]);
  });

  it('the first wet floor can be jumped; the other two cannot, even with the Hall Pass', () => {
    const [w1, w2, w3] = HALL.spills;
    const air = measureJump(TUNE, Infinity).airFrames / 60;
    // The widest strip a jump clears: the distance covered in the air, less his own width.
    const reach = (speed: number): number => speed * air - W;
    expect(spillRect(HALL, TUNE, w1!).w).toBeLessThan(reach(TUNE.maxSpeed) - T);
    for (const wide of [w2!, w3!]) {
      const strip = spillRect(HALL, TUNE, wide).w;
      expect(strip, wide.id).toBeGreaterThan(reach(TUNE.maxSpeed) + 2 * T);
      expect(strip, wide.id).toBeGreaterThan(reach(TUNE.passSpeed));
      // And the pass has always run out before either: six seconds from its doorway do not reach them.
      expect(HALL.pass!.x + TUNE.passSpeed * TUNE.passTime, wide.id).toBeLessThan(wide.x - 8 * T);
    }
  });

  it('each wide wet floor lies inside a cart lane, with dry floor under the cart at both ends', () => {
    for (const sp of HALL.spills.slice(1)) {
      const lane = HALL.bookCarts.find((c) => c.xMin < sp.x && c.xMax > sp.x + sp.w);
      expect(lane, sp.id).toBeDefined();
      expect(lane!.xMin + TUNE.bookCartWidth, sp.id).toBeLessThanOrEqual(sp.x);
      expect(lane!.xMax - TUNE.bookCartWidth, sp.id).toBeGreaterThanOrEqual(sp.x + sp.w);
    }
  });

  it('each wide wet floor also has a second way over: shelves, or a wait on furniture for the cart', () => {
    const [, w2, w3] = HALL.spills;
    // Over the first: two shelves above it, reached from the trophy case before it.
    const shelves = furniture.filter((s) => s.kind === 'ledge' && s.x < w2!.x + w2!.w + 4 * T && s.x + s.w > w2!.x);
    expect(shelves.length).toBe(2);
    expect(furniture.some((s) => s.kind === 'case' && s.x + s.w <= w2!.x && s.x + s.w >= w2!.x - 4 * T)).toBe(true);
    // Before the last: a bin beside the lane to wait on.
    expect(furniture.some((s) => s.kind === 'bin' && s.x + s.w <= w3!.x && s.x + s.w >= w3!.x - 4 * T)).toBe(true);
  });

  it('Staticlings are on open floor, never under a shelf, so they can always be jumped', () => {
    for (const z of HALL.staticlings) {
      expect(z.y, z.id).toBe(HALL.floorY);
      const beat: Rect = { x: z.xMin, y: 0, w: z.xMax - z.xMin, h: HALL.floorY };
      for (const s of furniture) expect(overlaps(beat, s), `${z.id} ${s.id}`).toBe(false);
      expect(z.xMax - z.xMin).toBeGreaterThanOrEqual(5 * T);
    }
  });

  it('the Hall Pass heads a long clear hall: nothing that hurts until past the check-in', () => {
    const p = HALL.pass!;
    expect(HALL.floorY - p.y).toBe(ATOM_HOVER);
    const clear: Rect = { x: p.x, y: 0, w: HALL.checkpoint.spawnX + 4 * T - p.x, h: HALL.floorY };
    // Six seconds at pass speed end just before the check-in.
    const covered = TUNE.passSpeed * TUNE.passTime;
    expect(p.x + covered).toBeGreaterThan(HALL.checkpoint.x - 6 * T);
    expect(p.x + covered).toBeLessThan(HALL.checkpoint.x + 6 * T);
    for (const d of HALL.doors) expect(overlaps(clear, doorRect(HALL, TUNE, d)), d.id).toBe(false);
    for (const sp of HALL.spills) expect(overlaps(clear, spillRect(HALL, TUNE, sp)), sp.id).toBe(false);
    for (const c of HALL.bookCarts) expect(c.xMax <= clear.x || c.xMin >= clear.x + clear.w, c.id).toBe(true);
    for (const z of HALL.staticlings) expect(z.xMax <= clear.x || z.xMin >= clear.x + clear.w, z.id).toBe(true);
    for (const s of furniture) expect(overlaps(clear, s), s.id).toBe(false);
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
      for (const key of ['toastPass', 'toastPassEnd', 'toastNotice', 'toastRush', 'toastBellLate', 'toastRide'] as const) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('each new thing is named at least six tiles before he reaches it', () => {
    const startOf = (key: StringKey): number => HALL.captions.find((c) => c.keys === key)!.from;
    const lead: [StringKey, number][] = [
      ['hintDoor', HALL.doors[0]!.x],
      ['hintDoorWave', HALL.doors[1]!.x],
      ['hintCart', HALL.bookCarts[0]!.xMin],
      ['hintWet', HALL.spills[0]!.x],
      ['hintPass', HALL.pass!.x],
      ['hintRide', HALL.spills[1]!.x],
      ['hintStatic', HALL.staticlings[0]!.xMin],
      ['hintDoorPair', HALL.doors[4]!.x],
      ['hintCartAgain', HALL.bookCarts[2]!.xMin],
      ['hintHallCoffee', HALL.coffee!.x],
      ['hintFinal', HALL.bookCarts[3]!.xMin],
    ];
    for (const [key, x] of lead) expect(x - startOf(key), key).toBeGreaterThanOrEqual(6 * T);
  });

  it('the cart hints change their wording once the riders are aboard, and only those do', () => {
    const rush = HALL.captions.filter((c) => c.rush);
    expect(rush.map((c) => c.rush)).toEqual(['hintCartRider', 'hintFinalRider']);
    for (const c of rush) {
      const lane = HALL.bookCarts.find((k) => k.rider && k.xMin < c.to && k.xMax > c.from);
      expect(lane, c.keys).toBeDefined();
    }
    expect(LEVEL.captions.some((c) => c.rush)).toBe(false);
  });

  it('the bell caption for a late player matches the plan’s cue in both languages', () => {
    expect(STRINGS.en.toastBellLate.startsWith(STRINGS.en.toastBell)).toBe(true);
    expect(STRINGS.es.toastBellLate.startsWith(STRINGS.es.toastBell)).toBe(true);
    expect(STRINGS.en.toastPass.startsWith('AERODYNAMIC. PROBABLY.')).toBe(true);
    expect(STRINGS.en.toastRush.startsWith('[MUSIC]')).toBe(true);
    expect(STRINGS.en.toastNotice.startsWith('[ANNOUNCEMENT]')).toBe(true);
  });

  it('the words on the hall’s walls stay inside the pixel font, accents included', () => {
    const words = [HALL_WORDS.banner, HALL_WORDS.team, ...HALL_WORDS.motto, ...HALL_WORDS.signs];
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

function play(route: BotRoute, startTicks = 0): Clear {
  const state = createState(HALL, TUNE);
  state.run.ticks = startTicks;
  const mem = newBotMemory();
  const events: Clear['events'] = [];
  let still = 0;
  let longestWait = 0;
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    const input = botStep(state, mem, HALL, TUNE, route);
    still = input.dir === 0 && state.riding < 0 ? still + 1 : 0;
    longestWait = Math.max(longestWait, still);
    step(state, input, HALL, TUNE);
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

  it('each passes the check-in once and is on time: no announcement, no rush, no bell', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'checkpoint')).toHaveLength(1);
      expect(only(c, 'bell')).toHaveLength(0);
      expect(only(c, 'notice')).toHaveLength(0);
      expect(only(c, 'rush')).toHaveLength(0);
      expect(c.state.bellRung).toBe(false);
      expect(c.events[c.events.length - 1]!.event).toBe('clear');
    }
  });

  it('a practised run takes under a minute of the three, and no wait is longer than two door cycles', () => {
    const len = doorFrames(TUNE);
    const cycle = len.safe + len.warn + len.active;
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / 60).toBeGreaterThan(40);
      expect(c.state.run.ticks / 60).toBeLessThan(60);
      expect(c.longestWait).toBeLessThan(cycle * 2);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(R.all);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });

  describe('with the late rush on from the first step', () => {
    // The clock is set to five seconds before the one-minute mark, so the riders board as he sets off.
    const from = BELL - frames(TUNE.rushTime) - 300;
    const late = { zero: play(R.zero, from), main: play(R.main, from), all: play(R.all, from) };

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
      expect(only(late.all, 'stomp').length).toBe(2); // both rider carts are used on the full route
    });

    it('they finish inside the last minute: the rush was really in play, and the bell had not rung', () => {
      for (const c of Object.values(late)) {
        expect(c.state.run.ticks).toBeGreaterThan(BELL - frames(TUNE.rushTime));
        expect(c.state.run.ticks).toBeLessThan(BELL);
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
  it('there are two levels in order, each with its own records', () => {
    expect(LEVELS.map((e) => e.level.id)).toEqual(['lab', 'hall']);
    expect(LEVELS.map((e) => e.bestKey)).toEqual([BEST_KEY, HALL_BEST_KEY]);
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
    expect(game.hasNext).toBe(false);
    expect(game.nextLevel()).toBe(false);

    botClear(game, 'main');
    // 27 atoms: two more extra lives on top of the seven carried in.
    expect(game.result).toMatchObject({ score: 2700, atoms: 27, total: 35, gold: false, livesLeft: 9, onTime: true, campaignScore: 6700 });
    expect(game.result!.spareTicks).toBe(BELL - game.result!.timeTicks);
    expect(game.result!.spareTicks!).toBeGreaterThan(frames(120));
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
    expect(new Game(LEVELS, TUNE, null, { intro: false, start: 9 }).level.id).toBe('hall');
    expect(new Game(LEVELS, TUNE, null, { intro: false, start: -2 }).level.id).toBe('lab');
  });

  it('a late arrival is still a clear: stamped late, with how late, and recorded', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 1 });
    game.sim.run.ticks = BELL - 600; // ten seconds left as he sets off
    const mem = newBotMemory();
    const events: string[] = [];
    for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
      game.step(botStep(game.sim, mem, HALL, TUNE, ROUTES.hall.main));
      events.push(...game.events);
    }
    expect(game.phase).toBe('outro');
    expect(events.filter((e) => e === 'bell')).toHaveLength(1);
    expect(game.bellAtExit).toBe(false); // it rang in the hall, at its time, not at the door
    expect(game.sceneCaption()).toEqual({ key: 'hallOutro1', bell: false });
    expect(game.result).toMatchObject({ onTime: false, atoms: 27, score: 2700 });
    expect(game.result!.spareTicks!).toBeLessThan(0);
    expect(game.result!.spareTicks).toBe(BELL - game.result!.timeTicks);
    expect(game.clearsRecorded).toBe(1);
    expect(JSON.parse(storage.data.get(HALL_BEST_KEY)!)).toMatchObject({ atoms: 27 });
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

  it('the countdown shows whole seconds: 3:00 at the start, 0:00 at and after the bell', () => {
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
