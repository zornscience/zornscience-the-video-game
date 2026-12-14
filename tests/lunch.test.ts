import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS } from '../src/font';
import { createGags, stepGags, type GagEvent } from '../src/gags';
import { GALLERIA } from '../src/galleria';
import { Game, SCENES } from '../src/game';
import { HALL } from '../src/hall';
import { ATOM_HOVER, LEVEL, TRAY_RIDER_SINK, captionAt, coffeeRect, plumeRect, spillRect, trayDue, trayLoop, trayRect, trayRiderRect, type BeltDef, type Level, type Rect, type Solid, type TopDef, type TrayDef } from '../src/level';
import { LEVELS } from '../src/levels';
import { BELT, CABINET, CHAIR_W, HIGH_ATOM, LUNCH, LUNCH_BENCH, LUNCH_WORDS, STACK, STEEL, TABLE } from '../src/lunch';
import { STUDENT } from '../src/lunchart';
import { measureJump } from '../src/measure';
import { frameSize } from '../src/pack';
import { NO_INPUT, createState, hazardTouched, step, type SimEvent, type SimState } from '../src/sim';
import { BEST_KEY, GALLERIA_BEST_KEY, HALL_BEST_KEY, LUNCH_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { ToastLane } from '../src/toasts';
import { SIM_HZ, TUNE, VIEW } from '../src/tunables';
import { FLOOR, feet, memoryStorage, record, rig, run, readScene } from './helpers';

const T = VIEW.tile;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FULL = measureJump(TUNE, Infinity).apex;
const PER_STEP = TUNE.beltSpeed / SIM_HZ;
const tile = (x: number): number => x / T;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const within = (x: number, r: { x: number; w: number }): boolean => x >= r.x && x < r.x + r.w;
const crosses = (a: { x: number; w: number }, b: { x: number; w: number }): boolean => a.x < b.x + b.w && a.x + a.w > b.x;
const solid = (id: string): Solid => LUNCH.solids.find((s) => s.id === id)!;
const top = (id: string): TopDef => LUNCH.tops!.find((t) => t.id === id)!;
const belts = LUNCH.belts!;
const trays = LUNCH.trays!;
const tops = LUNCH.tops!;
const furniture = LUNCH.solids.filter((s) => ['bench', 'cabinet', 'stack', 'steel', 'belt'].includes(s.kind));

/** A flat test room with one belt in it, its top `BELT.high` above the floor. */
function beltRig(dir: -1 | 1, more: Solid[] = [], x = 300, w = 600): Level {
  const y = FLOOR - BELT.high;
  const body: Solid = { id: 'B', kind: 'belt', x, y, w, h: BELT.high };
  return { ...rig({ solids: [body, ...more] }), belts: [{ id: 'B', x, w, y, dir }], trays: [] };
}

function put(state: SimState, x: number, feetY: number): void {
  const p = state.player;
  p.x = x;
  p.prevX = x;
  p.y = feetY - H;
  p.prevY = p.y;
  p.vx = 0;
  p.vy = 0;
}

// ---- Tray belts ----------------------------------------------------------------------

describe('tray belts', () => {
  const onBelt = FLOOR - BELT.high;

  it('carries him at the tuned speed while he stands still on it, either way', () => {
    for (const dir of [-1, 1] as const) {
      const level = beltRig(dir);
      const state = createState(level, TUNE);
      put(state, 600, onBelt);
      run(state, level, TUNE, 1); // the first step finds the belt under him
      expect(state.belt).toBe(0);
      const x0 = state.player.x;
      run(state, level, TUNE, SIM_HZ);
      expect(state.player.x - x0).toBeCloseTo(dir * TUNE.beltSpeed);
      expect(state.player.vx).toBe(0); // carried, not running
      expect(feet(state, TUNE)).toBe(onBelt);
    }
  });

  it('walking with it is faster than walking, and walking against it slower, by the belt’s speed', () => {
    const pace = (dir: -1 | 1): number => {
      const level = beltRig(dir, [], 300, 1600);
      const state = createState(level, TUNE);
      put(state, 900, onBelt);
      run(state, level, TUNE, SIM_HZ, () => ({ dir: 1 }));
      const x0 = state.player.x;
      run(state, level, TUNE, 30, () => ({ dir: 1 }));
      return (state.player.x - x0) / 0.5;
    };
    expect(pace(1)).toBeCloseTo(TUNE.maxSpeed + TUNE.beltSpeed);
    expect(pace(-1)).toBeCloseTo(TUNE.maxSpeed - TUNE.beltSpeed);
    expect(TUNE.maxSpeed).toBeGreaterThan(TUNE.beltSpeed * 2); // he always makes headway
  });

  it('a jump leaves it behind: in the air he keeps only his own speed', () => {
    const level = beltRig(-1);
    const state = createState(level, TUNE);
    put(state, 600, onBelt);
    run(state, level, TUNE, 5);
    run(state, level, TUNE, 1, () => ({ jumpPressed: true, jumpHeld: true }));
    expect(state.belt).toBe(-1);
    const x0 = state.player.x;
    const airborne = run(state, level, TUNE, 120, () => ({ jumpHeld: true }), (s) => s.player.grounded);
    expect(airborne).toBeGreaterThan(30);
    expect(state.player.x).toBe(x0); // straight up and straight down
    expect(state.belt).toBe(0); // and it has him again
  });

  it('sets him down at its end: he is carried until more of him is off it than on it', () => {
    const level = beltRig(1, [{ id: 'ST', kind: 'steel', x: 900, y: FLOOR - STEEL.h, w: STEEL.w, h: STEEL.h }]);
    const state = createState(level, TUNE);
    put(state, 800, onBelt);
    run(state, level, TUNE, 400);
    expect(state.belt).toBe(-1);
    const centre = state.player.x + W / 2;
    expect(centre).toBeGreaterThanOrEqual(900);
    expect(centre).toBeLessThan(900 + PER_STEP);
    expect(feet(state, TUNE)).toBe(onBelt); // the counter is level with the belt
  });

  it('stops at whatever solid stands in the way, and never pushes him into it', () => {
    const wall: Solid = { id: 'wall', kind: 'cabinet', x: 900, y: FLOOR - 96, w: 40, h: 96 };
    const level = beltRig(1, [wall]);
    const state = createState(level, TUNE);
    put(state, 800, onBelt);
    run(state, level, TUNE, 400);
    expect(state.player.x + W).toBe(wall.x);
    expect(state.belt).toBe(0);
  });

  it('carries nobody who is not standing on it: beside it on the floor nothing moves him', () => {
    const level = beltRig(1);
    const state = createState(level, TUNE);
    put(state, 200, FLOOR);
    run(state, level, TUNE, 60);
    expect(state.player.x).toBe(200);
    expect(state.belt).toBe(-1);
  });

  it('a wipeout or a new attempt never starts with a belt under him', () => {
    expect(createState(LUNCH, TUNE).belt).toBe(-1);
  });

  it('the lab, the hall and the galleria have no belts, trays or table tops', () => {
    for (const level of [LEVEL, HALL, GALLERIA]) {
      expect(level.belts ?? []).toHaveLength(0);
      expect(level.trays ?? []).toHaveLength(0);
      expect(level.tops ?? []).toHaveLength(0);
    }
  });
});

// ---- Trays ---------------------------------------------------------------------------

describe('trays', () => {
  const belt: BeltDef = { id: 'B', x: 300, w: 240, y: FLOOR - BELT.high, dir: -1 };
  const tray: TrayDef = { id: 't', belt: 0, offset: 0, rider: false };
  const { ride, period } = trayLoop(belt, TUNE);

  it('a loop is the trip along the belt and then the tuned time away', () => {
    expect(ride).toBe(Math.round(((belt.w + TUNE.trayWidth) / TUNE.beltSpeed) * SIM_HZ));
    expect(period - ride).toBe(Math.round(TUNE.trayAway * SIM_HZ));
  });

  it('comes out of the upstream end a sliver at a time, crosses at belt speed, and goes in at the other end', () => {
    expect(trayRect(belt, TUNE, tray, 0)).toBeNull(); // not a pixel of it is out yet
    const early = trayRect(belt, TUNE, tray, 10)!;
    expect(early.x + early.w).toBe(belt.x + belt.w);
    expect(early.w).toBeCloseTo(10 * PER_STEP);
    const whole = trayRect(belt, TUNE, tray, 60)!;
    expect(whole).toMatchObject({ w: TUNE.trayWidth, h: TUNE.trayHeight, y: belt.y - TUNE.trayHeight });
    expect(trayRect(belt, TUNE, tray, 61)!.x - whole.x).toBeCloseTo(-PER_STEP);
    const late = trayRect(belt, TUNE, tray, ride - 10)!;
    expect(late.x).toBe(belt.x);
    expect(late.w).toBeCloseTo(10 * PER_STEP);
    expect(trayRect(belt, TUNE, tray, ride)).toBeNull();
  });

  it('is never drawn or felt past either end of its belt', () => {
    for (const dir of [-1, 1] as const) {
      for (let t = 0; t < period; t++) {
        const r = trayRect({ ...belt, dir }, TUNE, tray, t);
        if (!r) continue;
        expect(r.x).toBeGreaterThanOrEqual(belt.x);
        expect(r.x + r.w).toBeLessThanOrEqual(belt.x + belt.w);
        expect(r.w).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('on a belt running the other way it starts from the other end', () => {
    const early = trayRect({ ...belt, dir: 1 }, TUNE, tray, 10)!;
    expect(early.x).toBe(belt.x);
  });

  it('is a function of the clock alone: the same every loop, and an offset starts it part-way round', () => {
    for (const t of [0, 17, 60, ride - 1, ride, period - 1]) {
      expect(trayRect(belt, TUNE, tray, t + period)).toEqual(trayRect(belt, TUNE, tray, t));
      expect(trayRect(belt, TUNE, { ...tray, offset: 1 }, t)).toEqual(trayRect(belt, TUNE, tray, t + SIM_HZ));
    }
  });

  it('the hatch lamp has a second’s notice: steps until the next tray count down to nothing while it is away', () => {
    expect(trayDue(belt, TUNE, tray, 0)).toBe(0);
    expect(trayDue(belt, TUNE, tray, ride - 1)).toBe(0);
    expect(trayDue(belt, TUNE, tray, ride)).toBe(period - ride);
    expect(trayDue(belt, TUNE, tray, period - 1)).toBe(1);
    expect(TUNE.trayAway).toBeGreaterThanOrEqual(1); // so the lamp is lit for its full second every time
  });

  /** The rider's box on `b` at step t, or null. */
  const riderAt = (b: BeltDef, t: number): Rect | null => {
    const r = trayRect(b, TUNE, tray, t);
    return r ? trayRiderRect(b, r, TUNE) : null;
  };

  it('a Staticling rides the middle of its tray, sunk a little into it, and is whole once its tray is', () => {
    const whole = trayRect(belt, TUNE, tray, 60)!;
    const rider = trayRiderRect(belt, whole, TUNE)!;
    expect(rider).toMatchObject({ w: TUNE.staticWidth, h: TUNE.staticHeight - TRAY_RIDER_SINK, y: whole.y + TRAY_RIDER_SINK - TUNE.staticHeight });
    expect(rider.x + rider.w / 2).toBeCloseTo(whole.x + whole.w / 2);
  });

  it('the rider comes out and goes in with its tray: at every step its box is the part of its body over the belt', () => {
    const inset = (TUNE.trayWidth - TUNE.staticWidth) / 2;
    for (const dir of [-1, 1] as const) {
      const b: BeltDef = { ...belt, dir };
      let partly = 0;
      for (let t = 0; t < period; t++) {
        // Where its whole body is by the clock, on the belt or not.
        const gone = PER_STEP * t;
        const body = (dir < 0 ? b.x + b.w - gone : b.x - TUNE.trayWidth + gone) + inset;
        const x0 = Math.max(b.x, body);
        const x1 = Math.min(b.x + b.w, body + TUNE.staticWidth);
        const rider = riderAt(b, t);
        if (t >= ride || x1 - x0 < 1) {
          expect(rider, `dir ${dir}, step ${t}`).toBeNull();
          continue;
        }
        expect(rider!.x, `dir ${dir}, step ${t}`).toBeCloseTo(x0);
        expect(rider!.w, `dir ${dir}, step ${t}`).toBeCloseTo(x1 - x0);
        if (rider!.w < TUNE.staticWidth - 0.01) partly += 1;
      }
      // Coming out and going in, it is there in part for as long as its body takes to cross the belt's end.
      expect(partly).toBeGreaterThanOrEqual(2 * (TUNE.staticWidth / PER_STEP - 2));
    }
  });

  it('the first and the last step its rider is there to see are steps it hurts; the step before and the step after, nothing is there', () => {
    const level: Level = { ...beltRig(-1, [], 300, 240), trays: [{ ...tray, rider: true }] };
    const shown = Array.from({ length: period }, (_, t) => t).filter((t) => riderAt(belt, t) !== null);
    const first = shown[0]!;
    const last = shown[shown.length - 1]!;
    expect(shown).toHaveLength(last - first + 1); // no step in between without it
    // A body at the rider's height and well above the tray, across the end of the belt it is passing.
    const probeAt = (endX: number): Rect => ({ x: endX - 14, y: belt.y - TUNE.trayHeight - TUNE.staticHeight + TRAY_RIDER_SINK, w: 28, h: 6 });
    const touch = (t: number, endX: number): Rect | null => {
      const state = createState(level, TUNE);
      state.tick = t;
      return hazardTouched(state, level, TUNE, probeAt(endX));
    };
    const hatch = belt.x + belt.w; // it runs against him: out at the far end, in at the near one
    for (const [t, endX] of [[first, hatch], [last, belt.x]] as const) {
      const sliver = riderAt(belt, t)!;
      expect(sliver.w).toBeGreaterThanOrEqual(1);
      expect(sliver.w).toBeLessThan(1 + PER_STEP);
      expect(touch(t, endX), `step ${t}`).toEqual(sliver);
    }
    expect(touch(first - 1, hatch)).toBeNull();
    expect(touch(last + 1, belt.x)).toBeNull();
    // The tray itself was already out a few steps earlier, and stays a few later: lower down, it hurts for longer.
    expect(trayRect(belt, TUNE, tray, first - 1)).not.toBeNull();
    expect(trayRect(belt, TUNE, tray, last + 1)).not.toBeNull();
  });

  /** A belt against him with one tray, and him walking into it. */
  function meet(rider: boolean, jump: boolean): { hurt: number; state: SimState } {
    const level: Level = { ...beltRig(-1, [], 300, 240), trays: [{ ...tray, rider }] };
    const state = createState(level, TUNE);
    put(state, 320, FLOOR - BELT.high);
    const log = record(state, level, TUNE, 240, (_, s) => {
      const r = trayRect(belt, TUNE, tray, s.tick);
      const near = r !== null && r.x - (s.player.x + W) < 22 && r.x + r.w > s.player.x;
      return { dir: 1, jumpPressed: jump && near && s.player.grounded, jumpHeld: jump };
    });
    return { hurt: log.filter((e) => e.event === 'hurt').length, state };
  }

  it('touching one costs a box of the life bar; a jump clears it', () => {
    const hit = meet(false, false);
    expect(hit.hurt).toBe(1);
    expect(hit.state.hp).toBe(TUNE.health - 1);
    const clear = meet(false, true);
    expect(clear.hurt).toBe(0);
    expect(clear.state.hp).toBe(TUNE.health);
  });

  it('with a rider it is taller, and a held jump still clears it', () => {
    expect(meet(true, false).hurt).toBe(1);
    expect(meet(true, true).hurt).toBe(0);
    expect(FULL).toBeGreaterThan(TUNE.trayHeight + TUNE.staticHeight + 20);
  });

  /** Him dropped from `above` px over the middle of a whole tray, on a belt against him, with the tray `t` steps out. */
  function dropOnto(rider: boolean, above: number, t = 60): { level: Level; state: SimState } {
    const level: Level = { ...beltRig(-1, [], 300, 240), trays: [{ ...tray, rider }] };
    const state = createState(level, TUNE);
    state.tick = t;
    const r = trayRect(belt, TUNE, tray, t)!;
    put(state, r.x + (r.w - W) / 2, r.y - above);
    return { level, state };
  }

  it('he can land on a tray and ride it: its top holds him and it carries him along the belt at the belt’s speed', () => {
    const { level, state } = dropOnto(false, 12);
    const log = record(state, level, TUNE, 30);
    expect(log.filter((e) => e.event === 'hurt')).toHaveLength(0);
    expect(state.tray).toBe(0);
    expect(state.belt).toBe(-1); // on the tray, not the belt under it
    const r = trayRect(belt, TUNE, tray, state.tick)!;
    expect(feet(state, TUNE)).toBeCloseTo(r.y);
    expect(state.player.x + W > r.x && state.player.x < r.x + r.w).toBe(true);
    const x0 = state.player.x;
    run(state, level, TUNE, 30);
    expect(state.player.x - x0).toBeCloseTo(-30 * PER_STEP); // the tray's own pace, the belt's way
    expect(state.tray).toBe(0);
    expect(state.hp).toBe(TUNE.health);
  });

  it('a fall fast enough to cross the tray’s top and the belt’s in one step lands on the tray, unhurt (review, PR 62)', () => {
    const { level, state } = dropOnto(false, 0.3);
    state.player.vy = TUNE.maxFallSpeed; // a long fall: this step carries his feet past both tops
    const r = trayRect(belt, TUNE, tray, state.tick + 1)!;
    expect(feet(state, TUNE) + TUNE.maxFallSpeed / SIM_HZ).toBeGreaterThan(r.y + TUNE.trayHeight);
    const log = record(state, level, TUNE, 1);
    expect(log.filter((e) => e.event === 'hurt')).toHaveLength(0);
    expect(state.tray).toBe(0);
    expect(feet(state, TUNE)).toBeCloseTo(r.y);
    expect(state.hp).toBe(TUNE.health);
  });

  it('riding a tray to the end of its belt, he steps down onto the belt as the tray goes in, unhurt', () => {
    const { level, state } = dropOnto(false, 12);
    const log = record(state, level, TUNE, period);
    expect(log.filter((e) => e.event === 'hurt' || e.event === 'wipeout')).toHaveLength(0);
    expect(state.tray).toBe(-1);
  });

  it('coming down on a tray’s rider stomps it: he bounces, it lies flat and harmless, and he can then ride the tray', () => {
    const { level, state } = dropOnto(true, 24);
    // After the bounce the tray has moved on under him: he steers back over its middle, as a player would.
    const follow = (_: unknown, s: SimState): { dir: -1 | 0 | 1 } => {
      const r = trayRect(belt, TUNE, tray, s.tick);
      if (!r || s.player.grounded) return { dir: 0 };
      const gap = r.x + r.w / 2 - (s.player.x + W / 2);
      return { dir: gap < -2 ? -1 : gap > 2 ? 1 : 0 };
    };
    const log = record(state, level, TUNE, 90, follow);
    expect(log.filter((e) => e.event === 'stomp')).toHaveLength(1);
    expect(log.filter((e) => e.event === 'hurt')).toHaveLength(0);
    expect(state.trayStomps[0]).toBeGreaterThan(60);
    expect(state.tray).toBe(0);
    expect(state.hp).toBe(TUNE.health);
    // Flat on its tray, it hurts nobody, even standing right in it.
    const r = trayRect(belt, TUNE, tray, state.tick)!;
    expect(hazardTouched(state, level, TUNE, { x: r.x, y: r.y - 10, w: r.w, h: 10 })).toBeNull();
  });

  it('a stomped rider is back, whole, when its tray next comes out of the hatch', () => {
    const { level, state } = dropOnto(true, 24);
    run(state, level, TUNE, 30);
    expect(state.trayStomps[0]).toBeGreaterThanOrEqual(0);
    const probe = (t: number): Rect | null => {
      state.tick = t;
      const r = trayRect(belt, TUNE, tray, t);
      return r ? hazardTouched(state, level, TUNE, { x: r.x, y: r.y - 10, w: r.w, h: 4 }) : null;
    };
    expect(probe(ride - 30)).toBeNull(); // still flat on this trip
    expect(probe(period + 60)).not.toBeNull(); // next trip: it is up again
  });

  it('walking into a tray from the belt still hurts: only its top can be stood on', () => {
    expect(meet(false, false).hurt).toBe(1);
  });

  it('is low: it never reaches him on a steel counter beside its belt, or on the floor', () => {
    const level: Level = { ...beltRig(-1, [{ id: 'ST', kind: 'steel', x: 540, y: FLOOR - STEEL.h, w: STEEL.w, h: STEEL.h }], 300, 240), trays: [tray] };
    const state = createState(level, TUNE);
    put(state, 560, FLOOR - STEEL.h);
    const log = record(state, level, TUNE, period * 2);
    expect(log.filter((e) => e.event === 'hurt')).toHaveLength(0);
    expect(state.player.x).toBe(560);
  });
});

// ---- Table tops ----------------------------------------------------------------------

describe('table tops', () => {
  const table: TopDef = { id: 'RT', kind: 'round', x: 300, y: FLOOR - TABLE.high, w: 60, h: TABLE.thick };
  const level: Level = { ...rig(), tops: [table] };

  it('he walks past in front of a table: the aisle is never blocked', () => {
    const state = createState(level, TUNE);
    put(state, 200, FLOOR);
    let low = FLOOR;
    run(state, level, TUNE, 180, () => ({ dir: 1 }), (s) => {
      low = Math.min(low, feet(s, TUNE));
      return false;
    });
    expect(state.player.x).toBeGreaterThan(table.x + table.w + 100);
    expect(low).toBe(FLOOR);
  });

  it('a jump from the aisle comes up through it and lands on it', () => {
    const state = createState(level, TUNE);
    put(state, 320, FLOOR);
    run(state, level, TUNE, 1, () => ({ jumpPressed: true, jumpHeld: true }));
    run(state, level, TUNE, 120, () => ({ jumpHeld: true }), (s) => s.player.grounded);
    expect(feet(state, TUNE)).toBe(table.y);
    expect(FULL).toBeGreaterThan(TABLE.high + 20); // with room to spare
  });

  it('walking off its end sets him back down in the aisle', () => {
    const state = createState(level, TUNE);
    put(state, 330, table.y);
    run(state, level, TUNE, 2);
    expect(state.player.grounded).toBe(true);
    run(state, level, TUNE, 90, () => ({ dir: 1 }));
    expect(feet(state, TUNE)).toBe(FLOOR);
    expect(state.player.x).toBeGreaterThan(table.x + table.w);
  });

  it('is higher than a Staticling: one under the table and him on top of it never meet', () => {
    expect(TABLE.high).toBeGreaterThan(TUNE.staticHeight + 8);
    const under: Level = { ...level, staticlings: [{ id: 'Z', y: FLOOR, xMin: 290, xMax: 370, startX: 320, dir: 1 }] };
    const state = createState(under, TUNE);
    put(state, 320, table.y);
    const log = record(state, under, TUNE, 600);
    expect(log.filter((e) => e.event === 'hurt' || e.event === 'stomp')).toHaveLength(0);
  });
});

// ---- The layout ----------------------------------------------------------------------

describe('Level 4 layout', () => {
  const L = LUNCH;
  const floorStatics = L.staticlings.filter((z) => z.y === L.floorY);
  const patrol = (z: (typeof L.staticlings)[number]): { x: number; w: number } => ({ x: z.xMin, w: z.xMax - z.xMin });

  it('is one room a screen high on the 16 px grid: eight beats, no countdown, no lifts', () => {
    expect(L).toMatchObject({ id: 'lunch', name: 'Lunch Rush', height: VIEW.height, top: 0, floorY: 14 * T, countdown: false, bell: false });
    expect(tile(L.width)).toBe(392);
    expect(L.beats).toHaveLength(9);
    expect(L.beats[0]).toBe(0);
    expect(L.beats[8]).toBe(L.width);
    for (let i = 1; i < L.beats.length; i++) expect(L.beats[i]!).toBeGreaterThan(L.beats[i - 1]!);
    expect(L.lifts).toHaveLength(0);
    expect(L.ledges).toHaveLength(0);
  });

  it('what he stands on is the size of its picture in the sprite pack', () => {
    const half = (id: Parameters<typeof frameSize>[0]): { w: number; h: number } => ({ w: frameSize(id).w / 2, h: frameSize(id).h / 2 });
    expect(TABLE.round.w).toBe(half('table-round').w);
    expect(TABLE.long.w).toBe(half('table-long').w);
    expect(TABLE.high + TABLE.drop).toBe(half('table-round').h);
    expect(half('table-long').h).toBe(half('table-round').h);
    expect(LUNCH_BENCH).toEqual(half('lunch-bench'));
    expect(CABINET).toEqual(half('serve-cabinet'));
    expect(STEEL).toEqual(half('steel-counter'));
    expect([BELT.left, BELT.mid, BELT.right]).toEqual([half('belt-left').w, half('belt-mid').w, half('belt-right').w]);
    expect(BELT.high + BELT.rail).toBe(half('belt-mid').h);
    expect(STACK.w + 2 * STACK.inset).toBe(half('chair-stack').w);
    expect(half('chair-stack').h - STACK.h).toBeLessThanOrEqual(1);
    expect(half('tray').w - TUNE.trayWidth).toBe(2); // the tray hurts a pixel inside its picture at each end
    expect(half('tray').h).toBe(TUNE.trayHeight);
  });

  it('every piece of furniture stands on the floor, and no two overlap', () => {
    for (const s of furniture) expect(s.y + s.h, s.id).toBe(L.floorY);
    for (const t of tops) expect(t, t.id).toMatchObject({ y: L.floorY - TABLE.high, h: TABLE.thick, w: TABLE[t.kind as 'round' | 'long'].w - 2 * TABLE[t.kind as 'round' | 'long'].inset });
    const all = [...furniture, ...tops].sort((a, b) => a.x - b.x);
    for (let i = 1; i < all.length; i++) expect(all[i]!.x, `${all[i - 1]!.id} ${all[i]!.id}`).toBeGreaterThanOrEqual(all[i - 1]!.x + all[i - 1]!.w);
    expect(furniture.filter((s) => s.kind === 'bench').map((s) => [s.w, s.h])).toEqual(Array(4).fill([LUNCH_BENCH.w, LUNCH_BENCH.h]));
    expect(furniture.filter((s) => s.kind === 'stack').map((s) => [s.w, s.h])).toEqual(Array(3).fill([STACK.w, STACK.h]));
    expect(furniture.filter((s) => s.kind === 'cabinet').map((s) => [s.w, s.h])).toEqual(Array(2).fill([CABINET.w, CABINET.h]));
  });

  it('everything that must be jumped is jumpable: nothing solid stands taller than a held jump less a margin', () => {
    for (const s of furniture) expect(L.floorY - s.y, s.id).toBeLessThanOrEqual(FULL - 16);
    expect(STACK.h).toBeGreaterThan(measureJump(TUNE, 1).apex + 8); // a tap does not clear the chair stack: it takes a held jump, as its hint says
    // The serving counter is climbed from the bench before it.
    const step = solid('LB3');
    expect(solid('SC1').x - (step.x + step.w)).toBeLessThan(2 * T);
  });

  it('opens with safe practice furniture before teaching the first cart alone', () => {
    const firstHazard = Math.min(...L.staticlings.map((z) => z.xMin), ...L.vents.map((v) => v.x), ...L.spills.map((s) => s.x), ...L.bookCarts.map((c) => c.xMin), ...belts.map((b) => b.x));
    expect(firstHazard).toBe(L.bookCarts[0]!.xMin);
    expect(firstHazard - (top('RT1').x + top('RT1').w)).toBeGreaterThan(6 * T);
    expect(L.bookCarts[0]!.xMax + W).toBeLessThan(L.staticlings[0]!.xMin);
    expect(top('RT1').x).toBeLessThan(L.beats[1]!);
    expect(solid('LB1').x + solid('LB1').w).toBeLessThan(top('RT1').x);
    const gold = L.atoms.find((a) => a.kind === 'bonus')!;
    expect(within(gold.x, top('RT1'))).toBe(true);
  });

  it('ten tables in three groups; patrols in the gaps between them (and a cart in front of one) turn them into islands to cross on top', () => {
    expect(tops.map((t) => t.id)).toEqual(['RT1', 'LT1', 'RT2', 'LT2', 'RT3', 'RT4', 'LT3', 'RT5', 'LT4', 'RT6']);
    const cartLanes = L.bookCarts.map((c) => ({ x: c.xMin, w: c.xMax - c.xMin }));
    // A Staticling never walks under a table any more: that is where the students hide. It walks the gap
    // between two, and both are islands; a cart still rolls past in front of one.
    for (const z of floorStatics) for (const t of tops) expect(crosses(patrol(z), t), `${z.id} ${t.id}`).toBe(false);
    const beside = (lane: { x: number; w: number }, t: TopDef): boolean => crosses({ x: lane.x - 8, w: lane.w + 16 }, t);
    const islands = tops.filter((t) => cartLanes.some((lane) => crosses(lane, t)) || floorStatics.map(patrol).some((lane) => beside(lane, t)));
    expect(islands.map((t) => t.id)).toEqual(['RT2', 'LT2', 'RT4', 'LT3', 'RT5', 'LT4', 'RT6']);
    // From one top to the next in a group is a jump he can make: under five tiles of air, level.
    for (const [a, b] of [['LT1', 'RT2'], ['RT2', 'LT2'], ['RT3', 'RT4'], ['RT4', 'LT3'], ['LT3', 'RT5'], ['LT4', 'RT6']] as const) {
      const gap = top(b).x - (top(a).x + top(a).w);
      expect(gap, `${a} ${b}`).toBeGreaterThan(W);
      expect(gap, `${a} ${b}`).toBeLessThan(5 * T);
    }
  });

  it('the second cart pressures the aisle while the table above it stays safe', () => {
    const cart = L.bookCarts[1]!;
    const table = top('RT4');
    expect(cart.xMin).toBeLessThan(table.x);
    expect(cart.xMax).toBeGreaterThan(table.x + table.w);
    const nextPatrol = floorStatics.find((z) => z.xMin >= cart.xMax)!;
    expect(nextPatrol.xMin - cart.xMax).toBeGreaterThanOrEqual(2 * W);

    const x = table.x + (table.w - W) / 2;
    const waitOn = (feetY: number) => {
      const state = createState(L, TUNE);
      put(state, x, feetY);
      return record(state, L, TUNE, 240).map((e) => e.event);
    };

    expect(waitOn(L.floorY)).toContain('hurt');
    expect(waitOn(table.y)).not.toContain('hurt');
  });

  it('five belts in two lines, end to end with the steel counters between them, and one stretch of floor', () => {
    expect(belts.map((b) => [b.id, b.dir])).toEqual([['B1', 1], ['B2', -1], ['B3', -1], ['B4', 1], ['B5', -1]]);
    for (const b of belts) {
      expect(solid(b.id)).toMatchObject({ kind: 'belt', x: b.x, w: b.w, y: b.y, h: BELT.high });
      expect(b.y).toBe(L.floorY - BELT.high);
      expect((b.w - BELT.left - BELT.right) % BELT.mid).toBe(0);
    }
    const end = (id: string): number => solid(id).x + solid(id).w;
    for (const [a, b] of [['B1', 'ST1'], ['ST1', 'B2'], ['B2', 'ST2'], ['B3', 'ST3'], ['ST3', 'B4'], ['B5', 'ST4']] as const) expect(solid(b).x, `${a} ${b}`).toBe(end(a));
    expect(solid('B5').x - end('B4')).toBe(3 * T); // the gap: bare floor, wide enough to stand and wait on
    expect(STEEL.h).toBe(BELT.high); // a counter is level with the belts beside it
    expect(belts[2]!.w).toBeGreaterThan(belts[1]!.w); // the second line's opposing belt is the long one
    // The first belt met runs with him. Nothing is painted on the floor before a line: the belts carry their own arrows.
    expect(belts[0]!.dir).toBe(1);
    expect(L.lunch).not.toHaveProperty('arrows');
  });

  it('a tray rides every belt that runs against him and no belt that runs with him; only the last has a rider', () => {
    expect(trays.map((t) => [belts[t.belt]!.id, t.rider])).toEqual([['B2', false], ['B3', false], ['B3', false], ['B5', true]]);
    for (const t of trays) expect(belts[t.belt]!.dir).toBe(-1);
    for (const b of belts.filter((o) => o.dir < 0)) expect(trays.some((t) => belts[t.belt] === b)).toBe(true);
    // Two trays on one belt are never out at the same end at once: there is always a way through.
    const [first, second] = trays.filter((t) => belts[t.belt]!.id === 'B3');
    const b3 = belts[2]!;
    const { period } = trayLoop(b3, TUNE);
    for (let t = 0; t < period; t++) {
      const a = trayRect(b3, TUNE, first!, t);
      const b = trayRect(b3, TUNE, second!, t);
      if (a && b) expect(Math.abs(a.x - b.x), `tick ${t}`).toBeGreaterThan(TUNE.trayWidth + 3 * W);
    }
  });

  it('no atom floats over a belt that runs against him: there the tray has his attention', () => {
    for (const a of L.atoms) for (const b of belts.filter((o) => o.dir < 0)) expect(within(a.x, b), a.id).toBe(false);
  });

  it('46 atoms: 32 on the main route a short hop over what he walks on, and 14 gold over the tables and the belt gap', () => {
    const main = L.atoms.filter((a) => a.kind === 'main');
    const bonus = L.atoms.filter((a) => a.kind === 'bonus');
    expect([L.atoms.length, main.length, bonus.length]).toEqual([46, 32, 14]);
    expect(main.map((a) => a.id)).toEqual(main.map((_, i) => `a${i + 1}`));
    expect(bonus.map((a) => a.id)).toEqual(bonus.map((_, i) => `b${i + 1}`));
    for (const a of main) {
      const under = furniture.find((s) => within(a.x, s));
      expect(a.y, a.id).toBe((under ? under.y : L.floorY) - ATOM_HOVER);
      expect(tops.some((t) => within(a.x, t)) && under !== undefined, a.id).toBe(false);
    }
    const gapAtom = bonus.filter((a) => !tops.some((t) => within(a.x, t)));
    expect(gapAtom).toHaveLength(1);
    expect(gapAtom[0]!.x).toBeGreaterThan(solid('B4').x + solid('B4').w);
    expect(gapAtom[0]!.x).toBeLessThan(solid('B5').x);
    expect(gapAtom[0]!.y).toBe(L.floorY - BELT.high - HIGH_ATOM);
    for (const a of bonus.filter((o) => o !== gapAtom[0])) {
      const t = tops.find((o) => within(a.x, o))!;
      expect([ATOM_HOVER, HIGH_ATOM], a.id).toContain(t.y - a.y);
      expect(a.x - t.x, a.id).toBeGreaterThanOrEqual(6); // over the top, not past its rim
      expect(t.x + t.w - a.x, a.id).toBeGreaterThanOrEqual(6);
    }
  });

  it('a high gold atom takes a held jump from the table under it, and no jump from the aisle reaches it', () => {
    expect(HIGH_ATOM).toBeLessThan(FULL + H - 8); // from the top it is under: inside the jump
    expect(HIGH_ATOM).toBeGreaterThan(measureJump(TUNE, 1).apex + H + 8); // and over a tap
    expect(TABLE.high + HIGH_ATOM - 8).toBeGreaterThan(FULL + H); // from the floor: out of reach
    const high = L.atoms.filter((a) => tops.some((t) => within(a.x, t) && t.y - a.y === HIGH_ATOM));
    expect(high.map((a) => a.id)).toEqual(['b4', 'b7', 'b8', 'b9', 'b10', 'b14']);
  });

  it('a main atom in the aisle under a table has no Staticling walking under that table', () => {
    const aisle = L.atoms.filter((a) => a.kind === 'main' && a.y === L.floorY - ATOM_HOVER && tops.some((t) => within(a.x, t)));
    expect(aisle.map((a) => tile(a.x))).toEqual([84.5, 219]);
    for (const a of aisle) {
      const t = tops.find((o) => within(a.x, o))!;
      expect(floorStatics.some((z) => crosses(patrol(z), t)), a.id).toBe(false);
    }
  });

  it('every atom is labelled with the beat it is in', () => {
    for (const a of L.atoms) {
      expect(a.x, a.id).toBeGreaterThanOrEqual(L.beats[a.beat - 1]!);
      expect(a.x, a.id).toBeLessThan(L.beats[a.beat]!);
    }
    expect(new Set(L.atoms.map((a) => a.beat)).size).toBe(8);
  });

  it('eight Staticlings: seven on the aisle floor clear of all furniture, one on the far half of the serving counter', () => {
    expect(L.staticlings).toHaveLength(8);
    expect(floorStatics).toHaveLength(7);
    for (const z of floorStatics) {
      for (const s of furniture) expect(crosses(patrol(z), s), `${z.id} ${s.id}`).toBe(false);
      expect(z.startX).toBeGreaterThanOrEqual(z.xMin);
      expect(z.startX + TUNE.staticWidth).toBeLessThanOrEqual(z.xMax);
      expect(z.xMax - z.xMin).toBeGreaterThanOrEqual(4 * T);
    }
    const onCounter = L.staticlings.find((z) => z.y !== L.floorY)!;
    const far = solid('SC2');
    expect(onCounter.y).toBe(far.y);
    expect(onCounter.xMin).toBeGreaterThanOrEqual(far.x);
    expect(onCounter.xMax).toBeLessThanOrEqual(far.x + far.w);
    expect(solid('SC2').x).toBe(solid('SC1').x + CABINET.w); // one counter, two cabinets long
  });

  it('five steam grilles in the floor, each plume over the top of a jump and clear of every waiting spot, check-in and pickup', () => {
    expect(L.vents).toHaveLength(5);
    const waits = L.vents.filter((v) => v.waitZone).map((v) => v.waitZone!);
    expect(waits).toHaveLength(3); // one before each group
    for (const v of L.vents) {
      const plume = plumeRect(L, v);
      expect(plume.h).toBeGreaterThan(FULL);
      for (const z of waits) expect(crosses(plume, z), v.id).toBe(false);
      for (const c of L.checkpoints) expect(within(c.spawnX + W / 2, { x: plume.x - T, w: plume.w + 2 * T }), v.id).toBe(false);
      for (const a of L.atoms) expect(overlaps(plume, { x: a.x - 6, y: a.y - 6, w: 12, h: 12 }), `${v.id} ${a.id}`).toBe(false);
      for (const s of [...furniture, ...tops]) expect(crosses(plume, s), `${v.id} ${s.id}`).toBe(false);
    }
    // Between two grilles of a pair there is room to stand.
    for (const [a, b] of [[0, 1], [3, 4]] as const) expect(L.vents[b]!.x - (L.vents[a]!.x + L.vents[a]!.w)).toBeGreaterThanOrEqual(2 * T);
  });

  it('spills lie on open floor, never under a table or furniture, and has to be jumped', () => {
    expect(L.spills).toHaveLength(2);
    for (const s of L.spills) {
      const r = spillRect(L, TUNE, s);
      const pictures = tops.map((t) => ({ x: t.x - 8, w: t.w + 16 }));
      for (const t of [...pictures, ...furniture]) expect(crosses(r, t), s.id).toBe(false);
      expect(floorStatics.some((z) => crosses(patrol(z), r)), s.id).toBe(false);
      for (const v of L.vents) expect(crosses(r, v), `${s.id} ${v.id}`).toBe(false);
    }
  });

  it('students hide under the tables that nothing walks or rolls past, and nothing else in the aisle stands behind furniture', () => {
    const d = L.lunch!;
    expect(d.hiding.length).toBeGreaterThanOrEqual(6);
    const lanes = [...floorStatics.map(patrol), ...L.bookCarts.map((c) => ({ x: c.xMin, w: c.xMax - c.xMin }))];
    for (const k of d.hiding) {
      const box = { x: k.x - STUDENT.w / 2, w: STUDENT.w };
      // Under a table top, clear of every patrol, cart lane, spill and grille.
      expect(tops.some((t) => box.x >= t.x - 8 && box.x + box.w <= t.x + t.w + 8), `${k.x}`).toBe(true);
      for (const lane of lanes) expect(crosses(box, lane), `${tile(k.x)}`).toBe(false);
      for (const m of L.spills) expect(crosses(box, spillRect(L, TUNE, m))).toBe(false);
      for (const v of L.vents) expect(crosses(box, v)).toBe(false);
    }
    // The chairs against the far wall are never behind something in the aisle.
    for (const c of d.chairs) {
      const r = { x: c.x, w: CHAIR_W };
      for (const s of furniture) expect(crosses(r, { x: s.x - 6, w: s.w + 12 }), `chair ${tile(c.x)} ${s.id}`).toBe(false);
      for (const t of tops) expect(crosses(r, { x: t.x - 12, w: t.w + 24 }), `chair ${tile(c.x)} ${t.id}`).toBe(false);
      for (const m of L.spills) expect(crosses(r, m), `chair ${tile(c.x)} ${m.id}`).toBe(false);
      for (const cart of L.bookCarts) expect(crosses(r, { x: cart.xMin, w: cart.xMax - cart.xMin }), `chair ${tile(c.x)}`).toBe(false);
      for (const cp of L.checkpoints) expect(crosses(r, { x: cp.x - 8, w: 32 }), `chair ${tile(c.x)}`).toBe(false);
    }
  });

  it('three Staticlings start a food fight: a meatball or a cube of jello, lobbed at him as he comes, that a jump clears', () => {
    const throwers = L.staticlings.filter((z) => z.throws);
    expect(throwers.map((z) => [z.id, z.throws])).toEqual([['Z2', 'meatball'], ['Z3', 'jello'], ['Z8', 'meatball']]);
    for (const z of throwers) {
      // Stand him still where the food is thrown at: it reaches him, and splats where it lands.
      const state = createState(L, TUNE);
      put(state, z.xMin - 110, z.y);
      let hurt = false;
      let splat = false;
      for (let i = 0; i < 240 && !hurt; i++) {
        step(state, NO_INPUT, L, TUNE);
        hurt ||= state.events.includes('hurt') || state.events.includes('shield');
        splat ||= state.staticlings.some((st) => st.splat !== null);
      }
      expect(hurt || splat, z.id).toBe(true);
    }
  });

  it('no grille or spill is where a walk off the end of furniture sets him down', () => {
    const g = (2 * TUNE.jumpHeight) / TUNE.timeToApex ** 2;
    for (const s of [...furniture, ...tops]) {
      const fall = Math.sqrt((2 * (L.floorY - s.y)) / g);
      const zone = { x: s.x + s.w, w: TUNE.maxSpeed * fall + W + 4 };
      for (const v of L.vents) expect(crosses(zone, v), `${s.id} ${v.id}`).toBe(false);
      for (const m of L.spills) expect(crosses(zone, spillRect(L, TUNE, m)), `${s.id} ${m.id}`).toBe(false);
    }
  });

  it('the floor between the last two belts is safe to wait on', () => {
    const gap = { x: solid('B4').x + solid('B4').w, w: 3 * T };
    for (const v of L.vents) expect(crosses(gap, v)).toBe(false);
    for (const m of L.spills) expect(crosses(gap, spillRect(L, TUNE, m))).toBe(false);
    for (const z of L.staticlings) expect(crosses(gap, patrol(z))).toBe(false);
  });

  it('two check-ins on open floor: before the serving line, and after the first tray return', () => {
    expect(L.checkpoints.map((c) => tile(c.x))).toEqual([103, 208]);
    expect(L.checkpoint).toEqual(L.checkpoints[0]);
    expect(L.checkpoints[0]!.x).toBeLessThan(solid('SC1').x);
    expect(L.checkpoints[1]!.x).toBeGreaterThan(solid('ST2').x + STEEL.w);
    expect(L.checkpoints[1]!.x).toBeLessThan(top('RT3').x);
    for (const c of L.checkpoints) {
      const stand = { x: c.x - T, w: 4 * T };
      for (const s of [...furniture, ...tops, ...L.vents, ...L.spills.map((m) => spillRect(L, TUNE, m)), ...L.staticlings.map(patrol)]) expect(crosses(stand, s)).toBe(false);
    }
  });

  it('Coffee floats over the steel counter between the first two belts, the last still place before the first tray', () => {
    const c = L.coffee!;
    const counter = solid('ST1');
    expect(within(c.x, counter)).toBe(true);
    expect(c.y).toBe(counter.y - ATOM_HOVER);
    expect(counter.x).toBe(solid('B1').x + solid('B1').w);
    for (const a of L.atoms) expect(overlaps(coffeeRect(c), { x: a.x - 6, y: a.y - 6, w: 12, h: 12 }), a.id).toBe(false);
    expect(L.goggles.length).toBeGreaterThan(0);
  });

  it('the service door is on the floor at the far end, past the last hazard', () => {
    expect(L.exit).toMatchObject({ y: L.floorY - 5 * T, w: 3 * T, h: 5 * T });
    expect(L.exit.x + L.exit.w).toBeLessThanOrEqual(L.width);
    const lastHazard = Math.max(...L.staticlings.map((z) => z.xMax), ...L.vents.map((v) => v.x + v.w), ...belts.map((b) => b.x + b.w));
    expect(L.exit.x - lastHazard).toBeGreaterThanOrEqual(12 * T);
    expect(L.spawn).toEqual({ x: 3 * T, y: L.floorY });
  });

  it('the scenery is only scenery: no tray return hangs on the wall; a TRAY RETURN sign is over each line of belts', () => {
    const d = L.lunch!;
    expect(d.signs).toHaveLength(2);
    expect(d.signs[0]!).toBeGreaterThan(belts[0]!.x);
    expect(d.signs[0]!).toBeLessThan(belts[1]!.x + belts[1]!.w);
    expect(d.signs[1]!).toBeGreaterThan(belts[2]!.x);
    expect(d.signs[1]!).toBeLessThan(belts[4]!.x + belts[4]!.w);
    expect(d.menus).toHaveLength(1);
    expect(d.shutters).toHaveLength(2);
    // No mural or menu sits behind a gold atom that has to be seen against it.
    const muralW = frameSize('caf-mural').w / 2;
    const highGold = L.atoms.filter((a) => a.kind === 'bonus' && a.y < L.floorY - 120);
    for (const a of highGold) for (const m of d.murals) expect(a.x >= m - 8 && a.x <= m + muralW + 8, a.id).toBe(false);
  });
});

// ---- Captions and words --------------------------------------------------------------

describe('Level 4 captions and words', () => {
  const keys = Object.keys(STRINGS.en) as StringKey[];
  const used = LUNCH.captions.map((c) => c.keys);
  const startOf = (key: StringKey): number => LUNCH.captions.find((c) => c.keys === key)!.from;

  it('cover the whole cafeteria without gaps, each said once', () => {
    for (let i = 1; i < LUNCH.captions.length; i++) expect(LUNCH.captions[i]!.from).toBe(LUNCH.captions[i - 1]!.to);
    expect(LUNCH.captions[0]!.from).toBe(-Infinity);
    expect(LUNCH.captions[LUNCH.captions.length - 1]!.to).toBe(Infinity);
    expect(new Set(used).size).toBe(used.length);
    expect(used).toHaveLength(23);
    for (const c of LUNCH.captions) expect(c.touch).toBe(c.keys); // nothing here names a key or a button
  });

  it('exist in both languages and fit the caption lane', () => {
    const scenes = [...SCENES.lunchIntro, ...SCENES.lunchOutro].map((p) => p.caption);
    for (const key of [...used, 'toastBelt' as const, ...scenes]) expect(keys).toContain(key);
    for (const lang of ['en', 'es'] as const) {
      for (const key of [...used, 'toastBelt' as const, ...scenes]) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('each new thing is named at least six tiles before he reaches it', () => {
    const lead: [StringKey, number][] = [
      ['hintLunchTable', top('RT1').x],
      ['hintIslands', top('LT1').x],
      ['hintStack', solid('CS1').x],
      ['hintServe', solid('SC1').x],
      ['hintDishSteam', LUNCH.vents[0]!.x],
      ['hintBeltWith', belts[0]!.x],
      ['hintSteamAgain', LUNCH.vents[2]!.x],
      ['hintLastSteam', LUNCH.vents[3]!.x],
      ['hintServiceExit', LUNCH.exit.x],
    ];
    for (const [key, x] of lead) expect(x - startOf(key), key).toBeGreaterThanOrEqual(6 * T);
  });

  it('the belt that runs against him and its tray are named while he is still on the steel counter before them', () => {
    const counter = solid('ST1');
    expect(startOf('hintTrayAhead')).toBeLessThanOrEqual(counter.x); // from the counter's first pixel
    expect(startOf('hintTrayAhead')).toBeGreaterThan(counter.x - T);
    // What to do about the tray, and what warns of it, are both said on the counter and again on the belt.
    for (const key of ['hintTrayAhead', 'hintBeltAgainst'] as const) {
      expect(STRINGS.en[key], key).toMatch(/tray/);
      expect(STRINGS.en[key], key).toMatch(/jump/i);
      expect(STRINGS.en[key], key).toMatch(/lamp/);
      expect(STRINGS.es[key], key).toMatch(/charola/);
      expect(STRINGS.es[key], key).toMatch(/s[aá]lta/i);
      expect(STRINGS.es[key], key).toMatch(/luz/);
    }
    expect(STRINGS.en.hintTrayAhead).toMatch(/runs against you/);
    expect(startOf('hintBeltAgainst')).toBeLessThanOrEqual(belts[1]!.x + T);
    // The long belt and the rider are each named from the floor or the counter before them.
    expect(startOf('hintRush')).toBeLessThan(belts[2]!.x);
    expect(startOf('hintTrayRider')).toBeLessThan(belts[4]!.x);
    // The rider's hint is up for the whole of the floor between the belts, where he can stop and read it.
    expect(startOf('hintTrayRider')).toBeLessThanOrEqual(belts[3]!.x + belts[3]!.w + W / 2);
    expect(startOf('hintTrayRider')).toBeGreaterThan(belts[3]!.x + belts[3]!.w - T);
    expect(STRINGS.en.hintTrayRider).toMatch(/Staticling/);
  });

  it('the first tray’s warning takes the caption lane from the first-ride line: on the counter, and on the belt from the Coffee’s too', () => {
    const counter = solid('ST1');
    const against = belts[1]!;
    // Wherever his middle is over the counter, and then over the belt that runs against him.
    for (let x = counter.x; x < counter.x + counter.w; x += 1) {
      const c = captionAt(LUNCH, x, counter.y)!;
      expect(c.keys, `x ${x}`).toBe('hintTrayAhead');
      expect(c.takesOver, `x ${x}`).toContain('toastBelt');
    }
    for (let x = against.x + 2; x < against.x + against.w - 2; x += 1) {
      const c = captionAt(LUNCH, x, against.y)!;
      expect(c.keys, `x ${x}`).toBe('hintBeltAgainst');
      expect(c.takesOver, `x ${x}`).toEqual(expect.arrayContaining(['toastBelt', 'toastCoffee']));
    }
    // The first belt keeps its own line: the first ride is confirmed while he is on it.
    for (let x = belts[0]!.x; x < belts[0]!.x + belts[0]!.w - W / 2; x += 4) expect(captionAt(LUNCH, x, belts[0]!.y)!.takesOver, `x ${x}`).toBeUndefined();

    // In the lane itself: the first-ride line is showing, he reaches the counter, and the lane is free for the hint.
    const lane = new ToastLane<StringKey>(4000);
    lane.push({ key: 'toastBelt', rank: 3 }, 0);
    expect(lane.current(900)).toBe('toastBelt');
    lane.giveWay(captionAt(LUNCH, counter.x, counter.y)!.takesOver!, 900);
    expect(lane.current(900)).toBeNull();
  });

  it('held Right from the first belt, the warning is up before the first tray can reach him, whatever the tray’s clock', () => {
    const counter = solid('ST1');
    const against = belts[1]!;
    const { period } = trayLoop(against, TUNE);
    let least = Infinity;
    for (let phase = 0; phase < period; phase += 7) {
      const state = createState(LUNCH, TUNE);
      state.tick = phase;
      state.player.x = belts[0]!.x + 4;
      state.player.y = belts[0]!.y - H;
      let warnedAt = -1;
      let hurtAt = -1;
      for (let i = 0; i < 600 && hurtAt < 0 && state.player.x < against.x + against.w; i++) {
        step(state, { ...NO_INPUT, dir: 1 }, LUNCH, TUNE);
        const key = captionAt(LUNCH, state.player.x + W / 2, state.player.y + H)?.keys;
        if (warnedAt < 0 && (key === 'hintTrayAhead' || key === 'hintBeltAgainst')) warnedAt = i;
        if (state.events.includes('hurt')) hurtAt = i;
      }
      expect(warnedAt, `phase ${phase}`).toBeGreaterThanOrEqual(0);
      expect(state.player.x + W / 2 - counter.x, `phase ${phase}`).toBeGreaterThan(0); // he got as far as the counter
      if (hurtAt >= 0) least = Math.min(least, hurtAt - warnedAt);
    }
    // At worst, the run across the counter from the step his middle is over it: the tray never leaves its belt.
    // That is under half a second. The hint is there to be read by a player who stops; the lamp and the tray
    // in plain view are what a player who does not stop has to go on.
    expect(least).toBeGreaterThanOrEqual(Math.floor(((counter.w - W / 2) / TUNE.maxSpeed) * SIM_HZ));
    expect(least).toBeLessThan(SIM_HZ);
  });

  it('the hints say what is true of the level: belts carry only while he stands, steam gives no warning, counters are still', () => {
    expect(STRINGS.en.hintBeltWith).toMatch(/only while you stand/);
    expect(STRINGS.en.toastBelt).toMatch(/only while you stand/);
    expect(STRINGS.en.hintDishSteam).toMatch(/no warning/i);
    expect(STRINGS.en.hintTrayPast).toMatch(/do not move/);
    expect(STRINGS.en.hintLunchCheckpoint2).not.toMatch(/is full|refill/i); // a check-in does not touch the life bar
    expect(STRINGS.en.resultsGoldHintLunch).toContain(String(LUNCH.atoms.length));
    expect(STRINGS.es.resultsGoldHintLunch).toContain(String(LUNCH.atoms.length));
  });

  it('the words painted in the cafeteria stay inside the pixel font, in both languages', () => {
    const words = [...LUNCH_WORDS.special, ...LUNCH_WORDS.trayReturn, ...LUNCH_WORDS.service];
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
    expect(LUNCH_WORDS.special).toHaveLength(2);
    expect(LUNCH_WORDS.trayReturn).toHaveLength(2);
    expect(LUNCH_WORDS.service).toHaveLength(2);
  });

  it('its page title, results and Game Over have their own lines, and the galleria now points to it', () => {
    const entry = LEVELS[3]!;
    expect(entry.level).toBe(LUNCH);
    expect(entry.art).toBe('lunch');
    expect(entry.intro).toBe('lunchIntro');
    expect(entry.outro).toBe('lunchOutro');
    expect(entry.bestKey).toBe(LUNCH_BEST_KEY);
    for (const key of Object.values(entry.text)) expect(keys).toContain(key);
    expect(new Set(Object.values(entry.text)).size).toBe(Object.values(entry.text).length);
    for (const other of LEVELS.slice(0, 3)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(STRINGS.en.resultsNextGalleria).toMatch(/cafeteria/i);
    expect(STRINGS.en.resultsNextGalleria).not.toMatch(/not built/i);
    expect(STRINGS.en.resultsNextLunch).toMatch(/office/i);
    expect(STRINGS.en.resultsNextLunch).not.toMatch(/not built/i);
  });

  it('two scenes: three panels on the way in, two on the way out', () => {
    expect(SCENES.lunchIntro.map((p) => p.caption)).toEqual(['lunchIntro1', 'lunchIntro2', 'lunchIntro3']);
    expect(SCENES.lunchOutro.map((p) => p.caption)).toEqual(['lunchOutro1', 'lunchOutro2']);
    for (const p of [...SCENES.lunchIntro, ...SCENES.lunchOutro]) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
  });
});

// ---- Scripted clears -----------------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
  gags: GagEvent[];
  longestWait: number;
  rode: Set<number>; // belts
  stoodOn: Set<string>; // table tops
}

function play(route: BotRoute): Clear {
  const state = createState(LUNCH, TUNE);
  const mem = newBotMemory();
  const g = createGags(LUNCH, 1);
  const out: Clear = { state, events: [], gags: [], longestWait: 0, rode: new Set(), stoodOn: new Set() };
  let still = 0;
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    const input = botStep(state, mem, LUNCH, TUNE, route);
    still = input.dir === 0 && state.belt < 0 ? still + 1 : 0;
    out.longestWait = Math.max(out.longestWait, still);
    step(state, input, LUNCH, TUNE);
    for (const event of state.events) out.events.push({ tick: state.tick, event, atoms: state.atomCount });
    out.gags.push(...stepGags(g, state, LUNCH, TUNE, state.events));
    if (state.belt >= 0) out.rode.add(state.belt);
    const p = state.player;
    if (p.grounded) {
      const on = tops.find((t) => p.y + H === t.y && p.x + W > t.x && p.x < t.x + t.w);
      if (on) out.stoodOn.add(on.id);
    }
  }
  return out;
}

describe('scripted clears of the cafeteria', () => {
  const R = ROUTES.lunch;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: the exit works with nothing collected, and the Coffee is taken', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, lives: 3, wipeouts: 0 });
    expect(only(zero, 'atom')).toHaveLength(0);
    expect(only(zero, 'coffee')).toHaveLength(1);
  });

  it('main route, no Coffee: 32 atoms, none of them gold', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 32, lives: 3, wipeouts: 0 });
    expect(main.state.coffee.available).toBe(true);
    expect(only(main, 'extraLife')).toEqual([]); // one level alone never reaches the 100 atoms of an extra life
    expect(LUNCH.atoms.filter((_, i) => main.state.atoms[i]).every((a) => a.kind === 'main')).toBe(true);
    expect(LUNCH.atoms.filter((a) => a.kind === 'main').every((a) => main.state.atoms[LUNCH.atoms.indexOf(a)])).toBe(true);
  });

  it('all 46: every table top and the jump between the belts', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 46, lives: 3, wipeouts: 0 });
    expect(all.state.atoms.every(Boolean)).toBe(true);
    expect(only(all, 'extraLife')).toEqual([]); // one level alone never reaches the 100 atoms of an extra life
    expect([...all.stoodOn].sort()).toEqual(tops.map((t) => t.id).sort());
  });

  it('atoms are the whole score: 0, 3,200 and 4,600 points, and grounding a Staticling adds nothing', () => {
    expect([zero, main, all].map((c) => c.state.score)).toEqual([0, 3200, 4600]);
    expect(only(main, 'stomp').length + only(all, 'stomp').length).toBeGreaterThan(0);
  });

  it('none of them took a hit', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'wipeout')).toHaveLength(0);
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
    }
  });

  it('each rides all five belts, passes both check-ins, and hears no bell', () => {
    for (const c of [zero, main, all]) {
      expect([...c.rode].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(only(c, 'checkpoint')).toHaveLength(2);
      expect(only(c, 'bell')).toHaveLength(0);
      expect(only(c, 'rush')).toHaveLength(0);
      expect(c.events[c.events.length - 1]!.event).toBe('clear');
    }
  });

  it('the first ride on a belt is confirmed once', () => {
    for (const c of [zero, main, all]) expect(c.gags.filter((e) => e === 'gagBelt')).toHaveLength(1);
  });

  it('a practised run takes under a minute, and no wait is longer than one tray’s loop on the long belt', () => {
    const loop = trayLoop(belts[2]!, TUNE).period;
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / 60).toBeGreaterThan(35);
      expect(c.state.run.ticks / 60).toBeLessThan(60);
      expect(c.longestWait).toBeLessThan(loop);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(R.all);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });
});

// ---- The run across four levels ------------------------------------------------------

function botClear(game: Game, pick: 'zero' | 'main' | 'all'): void {
  const mem = newBotMemory();
  const route = ROUTES[game.level.id][pick];
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
  expect(game.phase).toBe('outro');
  game.skipScene();
  if (game.phase === 'outro') readScene(game);
  expect(game.phase).toBe('results');
}

describe('the campaign up to the cafeteria', () => {
  it('lab, hall, galleria, cafeteria, each with its own records (the office follows; see office.test.ts)', () => {
    expect(LEVELS.slice(0, 4).map((e) => e.level.id)).toEqual(['lab', 'hall', 'galleria', 'lunch']);
    expect(LEVELS.slice(0, 4).map((e) => e.bestKey)).toEqual([BEST_KEY, HALL_BEST_KEY, GALLERIA_BEST_KEY, LUNCH_BEST_KEY]);
    expect(new Set(LEVELS.map((e) => e.bestKey)).size).toBe(LEVELS.length);
    expect(Object.keys(ROUTES)).toEqual(expect.arrayContaining(['lab', 'hall', 'galleria', 'lunch']));
  });

  it('Next level carries the extra lives and the score from the galleria into the cafeteria, and on to the office', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 2 });
    botClear(game, 'all');
    expect(game.campaign).toEqual({ banked: 4100, carry: 3, atoms: 41 });
    expect(game.hasNext).toBe(true);

    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('lunch');
    expect(game.phase).toBe('play'); // scenes are off in this run
    expect(game.sim).toEqual(createState(LUNCH, TUNE, 3, 41));
    expect(game.shownScore).toBe(4100);
    expect(game.hasNext).toBe(true);

    botClear(game, 'all');
    // Entered with 41 on the running count: 41 + 46 = 87, still short of an extra life.
    expect(game.result).toMatchObject({ score: 4600, atoms: 46, total: 46, gold: true, livesLeft: 3, onTime: null, spareTicks: null, campaignScore: 4100 + 4600 });
    expect(game.campaign).toEqual({ banked: 8700, carry: 3, atoms: 87 });
    expect(JSON.parse(storage.data.get(LUNCH_BEST_KEY)!)).toMatchObject({ score: 4600, atoms: 46 });
    expect(JSON.parse(storage.data.get(GALLERIA_BEST_KEY)!)).toMatchObject({ score: 4100, atoms: 41 });
  });

  it('arriving from the galleria plays the cafeteria’s scene before the first step, and Skip starts the level', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 2 });
    expect(game.phase).toBe('play'); // the galleria has no arrival scene
    botClear(game, 'zero');
    expect(game.nextLevel()).toBe(true);
    expect(game.phase).toBe('intro');
    expect(game.scene).toMatchObject({ id: 'lunchIntro', panel: 0 });
    for (let i = 0; i < 120; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.sim.tick).toBe(0); // nothing moves in the level while the scene is up
    expect(game.sim).toEqual(createState(LUNCH, TUNE, game.campaign.carry, game.campaign.atoms));
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('play');
    expect(game.scene).toBeNull();
  });

  it('the scene waits on each panel until the player turns the page', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 3 });
    expect(game.scene).toMatchObject({ id: 'lunchIntro' });
    const total = SCENES.lunchIntro.reduce((sum, p) => sum + p.seconds, 0);
    for (let i = 0; i < total * SIM_HZ * 2; i++) game.step(NO_INPUT);
    expect(game.scene).toMatchObject({ id: 'lunchIntro', panel: 0 });
    readScene(game);
    expect(game.phase).toBe('play');
  });

  it('Restart, Retry and Replay never replay it, and with scenes off it is never shown', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 3 });
    game.skipScene();
    game.newAttempt();
    expect(game.phase).toBe('play');
    expect(game.scene).toBeNull();
    botClear(game, 'zero');
    game.newAttempt(); // Replay
    expect(game.phase).toBe('play');
    expect(game.scene).toBeNull();

    const quiet = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 3 });
    expect(quiet.level.id).toBe('lunch');
    expect(quiet.phase).toBe('play');
    expect(quiet.sim).toEqual(createState(LUNCH, TUNE));
    expect(quiet.shownScore).toBe(0);
  });

  it('a wipeout past the second check-in restarts there, on the floor before the second group of tables', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 3 });
    const mem = newBotMemory();
    for (let i = 0; i < 60 * 90 && game.sim.checkpointAt < 1; i++) game.step(botStep(game.sim, mem, LUNCH, TUNE, ROUTES.lunch.zero));
    expect(game.sim.checkpointAt).toBe(1);
    expect(game.sim.hp).toBe(TUNE.health);
    game.sim.hp = 1;
    const v = LUNCH.vents[2]!;
    for (let i = 0; i < 60 * 10 && game.sim.wipeouts === 0; i++) {
      if (game.sim.mode === 'play') {
        const p = game.sim.player;
        p.x = v.x + v.w / 2 - W / 2;
        p.prevX = p.x;
        p.y = LUNCH.floorY - H;
        p.prevY = p.y;
        p.vy = 0;
      }
      game.step(NO_INPUT);
    }
    expect(game.sim.wipeouts).toBe(1);
    for (let i = 0; i < 60 * 5 && game.sim.mode !== 'play'; i++) game.step(NO_INPUT);
    expect(game.sim.player.x).toBe(LUNCH.checkpoints[1]!.spawnX);
    expect(game.sim.player.y + H).toBe(LUNCH.floorY);
    expect(game.sim.belt).toBe(-1);
    expect(game.sim.hp).toBe(TUNE.health);
  });
});
