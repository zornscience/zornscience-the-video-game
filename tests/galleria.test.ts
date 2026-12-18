import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS, textWidth } from '../src/font';
import { createGags, stepGags, type GagEvent } from '../src/gags';
import { FLOORS, GALLERIA, GALLERIA_WORDS, GAL_BENCH, HIGH_ATOM, LIFT_WIDE } from '../src/galleria';
import { GAL_ANCHOR, TEAR_PRESS, TEAR_REST, tearHalf, tearSize, tearTry } from '../src/galleriaart';
import { Game, SCENES } from '../src/game';
import { ATOM_HOVER, LEDGE_CYCLE, LEDGE_SIZE, LEVEL, LIFT_THICKNESS, captionAt, ledgeRect, liftRect, plumeRect, type Level, type LiftDef, type Rect, type Solid, type TimedLedgeDef } from '../src/level';
import { LEVELS } from '../src/levels';
import { measureJump } from '../src/measure';
import { NO_INPUT, createState, ledgeFrames, step, type SimEvent, type SimState } from '../src/sim';
import { BEST_KEY, GALLERIA_BEST_KEY, HALL_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { TUNE, VIEW, frames } from '../src/tunables';
import { FLOOR, feet, floorAtoms, memoryStorage, record, rig, run, readScene } from './helpers';

const T = VIEW.tile;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FULL = measureJump(TUNE, Infinity).apex;
const G = GALLERIA.galleria!.gallery;
const tile = (x: number): number => x / T;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const solid = (id: string): Solid => GALLERIA.solids.find((s) => s.id === id)!;
const furniture = GALLERIA.solids.filter((s) => s.kind === 'bench' || s.kind === 'planter' || s.kind === 'pedestal');
const decks = GALLERIA.solids.filter((s) => s.kind === 'deck');

function lift(x: number, top: number, bottom: number, startsUp = false, id = 'L', pair = 'L'): LiftDef {
  return { id, x, w: 64, top, bottom, startsUp, pair };
}

/** A flat test room with only the listed parts in it. `top` makes it tall. */
function tallRig(parts: Partial<Pick<Level, 'lifts' | 'ledges' | 'checkpoints' | 'vents' | 'atoms' | 'top'>>, solids: Solid[] = []): Level {
  return { ...rig({ solids }), ...parts };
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

// ---- Lifts ---------------------------------------------------------------------------

describe('lifts', () => {
  const travel = Math.ceil(96 / (TUNE.liftSpeed / 60));
  const dwell = frames(TUNE.liftDwell);

  it('waits at a stop, travels to the other at a steady speed, waits, and comes back', () => {
    const level = tallRig({ lifts: [lift(400, FLOOR - 96, FLOOR)] });
    const state = createState(level, TUNE);
    expect(state.lifts[0]).toMatchObject({ y: FLOOR, phase: 'bottom' });
    run(state, level, TUNE, dwell);
    expect(state.lifts[0]!.phase).toBe('up');
    run(state, level, TUNE, 1);
    expect(FLOOR - state.lifts[0]!.y).toBeCloseTo(TUNE.liftSpeed / 60);
    run(state, level, TUNE, travel - 1);
    expect(state.lifts[0]).toMatchObject({ y: FLOOR - 96, phase: 'top' });
    run(state, level, TUNE, dwell + travel);
    expect(state.lifts[0]).toMatchObject({ y: FLOOR, phase: 'bottom' });
  });

  it('a pair on one rope is always in step: as one rises the other descends by the same amount', () => {
    const level = tallRig({ lifts: [lift(400, FLOOR - 96, FLOOR, false, 'A', 'B'), lift(600, FLOOR - 96, FLOOR, true, 'B', 'A')] });
    const state = createState(level, TUNE);
    for (let i = 0; i < (dwell + travel) * 4; i++) {
      step(state, NO_INPUT, level, TUNE);
      expect(state.lifts[0]!.y + state.lifts[1]!.y).toBeCloseTo(2 * FLOOR - 96);
    }
  });

  it('the galleria’s own pairs are still in step after ten minutes: stops at different heights do not let one drift', () => {
    const state = createState(GALLERIA, TUNE);
    const pairs = GALLERIA.lifts.map((l, i) => [i, GALLERIA.lifts.findIndex((o) => o.id === l.pair)] as const);
    for (let i = 0; i < 36000; i++) {
      step(state, NO_INPUT, GALLERIA, TUNE);
      if (i % 7 !== 0 && i < 35000) continue;
      for (const [a, b] of pairs) {
        const la = GALLERIA.lifts[a]!;
        const lb = GALLERIA.lifts[b]!;
        expect(state.lifts[a]!.y - la.top + (state.lifts[b]!.y - lb.top), `${la.id}${lb.id} at step ${i}`).toBeCloseTo(la.bottom - la.top, 6);
      }
    }
  });

  it('level with the floor it is walked onto, and it carries him up to its other stop', () => {
    const level = tallRig({ lifts: [lift(96, FLOOR - 96, FLOOR)] });
    const state = createState(level, TUNE);
    run(state, level, TUNE, 30, () => ({ dir: 1 }), (s) => s.lift === 0);
    expect(state.lift).toBe(0);
    run(state, level, TUNE, dwell + travel + 2);
    expect(state.lifts[0]!.phase).toBe('top');
    expect(feet(state, TUNE)).toBe(FLOOR - 96);
    expect(state.player.grounded).toBe(true);
    // And down again, without leaving its surface on the way.
    for (let i = 0; i < dwell + travel; i++) {
      step(state, NO_INPUT, level, TUNE);
      expect(feet(state, TUNE)).toBeCloseTo(state.lifts[0]!.y);
      expect(state.lift).toBe(0);
    }
    expect(feet(state, TUNE)).toBe(FLOOR);
  });

  it('at its upper stop he walks straight off onto the floor beside it', () => {
    const deck: Solid = { id: 'deck', kind: 'deck', x: 96 + 64, y: FLOOR - 96, w: 160, h: 12 };
    const level = tallRig({ lifts: [lift(96, FLOOR - 96, FLOOR)] }, [deck]);
    const state = createState(level, TUNE);
    put(state, 96 + 20, FLOOR);
    run(state, level, TUNE, dwell + travel + 2);
    expect(feet(state, TUNE)).toBe(FLOOR - 96);
    run(state, level, TUNE, 60, () => ({ dir: 1 }));
    expect(state.lift).toBe(-1);
    expect(state.player.grounded).toBe(true);
    expect(feet(state, TUNE)).toBe(FLOOR - 96);
    expect(state.player.x).toBeGreaterThan(deck.x);
  });

  it('is a floor from above only: a jump from under it passes through and lands on it', () => {
    const def = lift(64 - 20, FLOOR - 48, FLOOR - 48); // it stays put, 48 px up, over where he stands
    const level = tallRig({ lifts: [def] });
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 90, (i) => ({ jumpPressed: i === 0, jumpHeld: i < 30 }), (s) => s.player.grounded && s.tick > 5);
    expect(log.map((e) => e.event)).not.toContain('bonk');
    expect(state.lift).toBe(0);
    expect(feet(state, TUNE)).toBe(FLOOR - 48);
    expect(liftRect(def, state.lifts[0]!.y)).toEqual({ x: def.x, y: FLOOR - 48, w: 64, h: LIFT_THICKNESS });
  });

  it('a rising lift picks him up as it passes his feet; a jump off it leaves it behind', () => {
    const level = tallRig({ lifts: [lift(64 - 20, FLOOR - 96, FLOOR)] });
    const state = createState(level, TUNE);
    run(state, level, TUNE, dwell + 10);
    expect(state.lift).toBe(0);
    expect(feet(state, TUNE)).toBeLessThan(FLOOR);
    run(state, level, TUNE, 1, () => ({ jumpPressed: true, jumpHeld: true }));
    expect(state.lift).toBe(-1);
    expect(state.player.grounded).toBe(false);
  });

  it('the lab and the hall have none, and their view never moves up or down', () => {
    for (const entry of LEVELS.slice(0, 2)) {
      expect(entry.level.lifts).toHaveLength(0);
      expect(entry.level.ledges).toHaveLength(0);
      expect(entry.level.top).toBe(0);
    }
    const state = createState(LEVEL, TUNE);
    run(state, LEVEL, TUNE, 120, (i) => ({ dir: 1, jumpPressed: i % 40 === 0, jumpHeld: true }));
    expect(state.camera.y).toBe(0);
  });
});

// ---- The view in a tall room ------------------------------------------------------------

describe('the view in a tall room', () => {
  const deck: Solid = { id: 'deck', kind: 'deck', x: 0, y: FLOOR - 160, w: 400, h: 12 };
  const level = tallRig({ top: -240 }, [deck]);

  it('settles with his feet on the usual floor line, whatever he stands on', () => {
    const state = createState(level, TUNE);
    expect(state.camera.y).toBe(0);
    put(state, 100, FLOOR - 160);
    run(state, level, TUNE, 120);
    expect(state.camera.y).toBe(-160);
    expect(feet(state, TUNE) - state.camera.y).toBe(FLOOR);
  });

  it('pans up at a steady rate and never lags behind a fall', () => {
    const state = createState(level, TUNE);
    put(state, 100, FLOOR - 160);
    run(state, level, TUNE, 1);
    expect(state.camera.y).toBeCloseTo(-TUNE.cameraRiseSpeed / 60);
    run(state, level, TUNE, 120);
    // Off the end of the deck: the view keeps his feet in frame all the way down.
    run(state, level, TUNE, 240, () => ({ dir: 1 }), (s) => s.player.grounded && feet(s, TUNE) === FLOOR);
    expect(feet(state, TUNE)).toBe(FLOOR);
    run(state, level, TUNE, 30);
    expect(state.camera.y).toBe(0);
  });

  it('a jump keeps clear space over his head, and the view holds until he lands', () => {
    const state = createState(level, TUNE);
    put(state, 500, FLOOR);
    let lowest = Infinity;
    run(state, level, TUNE, 60, (i) => ({ jumpPressed: i === 0, jumpHeld: true }), (s) => {
      lowest = Math.min(lowest, s.player.y - s.camera.y);
      return s.player.grounded && s.tick > 5;
    });
    expect(lowest).toBeGreaterThanOrEqual(0); // his head never leaves the top of the view
    run(state, level, TUNE, 30);
    expect(state.camera.y).toBe(0);
  });

  it('never shows above the roof', () => {
    const high: Solid = { id: 'high', kind: 'deck', x: 0, y: -100, w: 400, h: 12 };
    const tall = tallRig({ top: -240 }, [high]);
    const state = createState(tall, TUNE);
    put(state, 100, -100);
    run(state, tall, TUNE, 240);
    expect(state.camera.y).toBe(-240);
  });

  it('the roof is a ceiling', () => {
    const high: Solid = { id: 'high', kind: 'deck', x: 0, y: -160, w: 400, h: 12 };
    const tall = tallRig({ top: -240 }, [high]);
    const state = createState(tall, TUNE);
    put(state, 100, -160);
    const log = record(state, tall, TUNE, 60, (i) => ({ jumpPressed: i === 0, jumpHeld: true }));
    expect(log.map((e) => e.event)).toContain('bonk');
    expect(state.player.y).toBeGreaterThanOrEqual(-240);
  });
});

// ---- Check-ins off the ground --------------------------------------------------------------

describe('a check-in on a gallery', () => {
  const deck: Solid = { id: 'deck', kind: 'deck', x: 200, y: FLOOR - 160, w: 600, h: 12 };
  const level = tallRig({ top: -240, checkpoints: [{ x: 300, spawnX: 316, surfaceY: FLOOR - 160 }] }, [deck]);

  it('is not set by walking under it', () => {
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 240, () => ({ dir: 1 }));
    expect(state.player.x).toBeGreaterThan(400);
    expect(log.map((e) => e.event)).not.toContain('checkpoint');
    expect(state.checkpointAt).toBe(-1);
  });

  it('is set on its own floor, and a wipeout brings him back up to it', () => {
    const state = createState(level, TUNE);
    put(state, 240, FLOOR - 160);
    const log = record(state, level, TUNE, 120, () => ({ dir: 1 }), (s) => s.checkpointAt === 0);
    expect(log.map((e) => e.event)).toContain('checkpoint');
    state.hp = 1;
    state.mode = 'hit';
    state.hitTimer = 1;
    run(state, level, TUNE, 3);
    expect(state.mode).toBe('play');
    expect(feet(state, TUNE)).toBe(FLOOR - 160);
    expect(state.player.x).toBe(316);
    expect(state.camera.y).toBe(-160);
  });
});

// ---- Ledges that come and go -------------------------------------------------------------------

describe('timed ledges', () => {
  const bleacher: TimedLedgeDef = { id: 'X', kind: 'bleacher', x: 100, y: FLOOR - 40, offset: 0 };
  const champion: TimedLedgeDef = { id: 'C', kind: 'champion', x: 300, y: FLOOR, offset: 0 };

  it('each runs its five phases in order, for the tuned times, and round again', () => {
    for (const def of [bleacher, champion]) {
      const level = tallRig({ ledges: [def] });
      const len = ledgeFrames(def, TUNE);
      expect(len).toHaveLength(LEDGE_CYCLE[def.kind].length);
      const state = createState(level, TUNE);
      expect(state.ledges[0]).toEqual({ phase: 0, t: 0 });
      for (let phase = 0; phase < len.length; phase++) {
        expect(state.ledges[0]!.phase).toBe(phase);
        run(state, level, TUNE, len[phase]!);
      }
      expect(state.ledges[0]).toEqual({ phase: 0, t: 0 });
    }
  });

  it('an offset starts one part-way through its cycle', () => {
    const def = { ...bleacher, offset: TUNE.bleacherCycle[0]! + 0.1 };
    const state = createState(tallRig({ ledges: [def] }), TUNE);
    expect(state.ledges[0]).toEqual({ phase: 1, t: 6 });
  });

  it('a bleacher is there to stand on only while it is out: half its length, then all of it, then half', () => {
    expect(LEDGE_CYCLE.bleacher).toEqual(['retracted', 'cue', 'mid', 'extended', 'closing']);
    expect(ledgeRect(bleacher, 0)).toBeNull();
    expect(ledgeRect(bleacher, 1)).toBeNull(); // the cue is a warning, not a floor
    expect(ledgeRect(bleacher, 2)).toEqual({ x: 101, y: FLOOR - 40, w: LEDGE_SIZE.bleacherMid, h: LIFT_THICKNESS });
    expect(ledgeRect(bleacher, 3)).toEqual({ x: 101, y: FLOOR - 40, w: LEDGE_SIZE.bleacherFull, h: LIFT_THICKNESS });
    expect(ledgeRect(bleacher, 4)).toEqual(ledgeRect(bleacher, 2));
  });

  it('the Cardboard Champion is a ledge only once it has folded flat, until it has dried', () => {
    expect(LEDGE_CYCLE.champion).toEqual(['dry', 'damp', 'flop', 'folded', 'drying']);
    for (const phase of [0, 1, 2]) expect(ledgeRect(champion, phase)).toBeNull();
    const wings = ledgeRect(champion, 3)!;
    expect(wings).toEqual({ x: 300 - 30, y: FLOOR - LEDGE_SIZE.championHigh, w: LEDGE_SIZE.championWide, h: LIFT_THICKNESS });
    expect(ledgeRect(champion, 4)).toEqual(wings);
    // Standing up, it is scenery: he walks straight past it.
    const level = tallRig({ ledges: [champion] });
    const state = createState(level, TUNE);
    put(state, 240, FLOOR);
    const log = record(state, level, TUNE, 60, () => ({ dir: 1 }));
    expect(state.player.x).toBeGreaterThan(340);
    expect(log.map((e) => e.event)).toEqual([]);
  });

  it('the art and the collision agree: each frame’s landing edge is exactly the ledge', () => {
    // From the pack’s manifest: the edge starts one column right of the bleacher’s mount, and the wings are 61 wide, 36 up.
    expect(GAL_ANCHOR.bleacher).toEqual({ x: 11, y: 9 });
    expect(ledgeRect(bleacher, 3)!.x - (bleacher.x - GAL_ANCHOR.bleacher.x)).toBe(12);
    expect(LEDGE_SIZE).toMatchObject({ bleacherMid: 41, bleacherFull: 62, championWide: 61, championHigh: 36 });
    expect(GAL_ANCHOR.champion.y - LEDGE_SIZE.championHigh).toBe(30);
    expect(LIFT_WIDE * T).toBe(64);
    expect(GAL_BENCH).toEqual({ w: 62, h: 24, inset: 1 });
  });

  it('holds him like a floor while it is out, lets him jump up through it, and drops him when it goes', () => {
    const level = tallRig({ ledges: [bleacher] });
    const len = ledgeFrames(bleacher, TUNE);
    const state = createState(level, TUNE);
    put(state, 130, FLOOR);
    run(state, level, TUNE, len[0]! + len[1]! + len[2]!); // now fully out
    expect(state.ledges[0]!.phase).toBe(3);
    const log = record(state, level, TUNE, 60, (i) => ({ jumpPressed: i === 0, jumpHeld: i < 30 }), (s) => s.player.grounded && s.tick > len[0]! + len[1]! + len[2]! + 5);
    expect(log.map((e) => e.event)).not.toContain('bonk');
    expect(state.ledge).toBe(0);
    expect(feet(state, TUNE)).toBe(FLOOR - 40);
    // It closes: the far half goes first, then all of it. He stands on the far half.
    put(state, 101 + LEDGE_SIZE.bleacherMid + 2, FLOOR - 40);
    run(state, level, TUNE, len[3]!, undefined, (s) => s.ledges[0]!.phase === 4);
    run(state, level, TUNE, 40, undefined, (s) => s.player.grounded);
    expect(state.ledge).toBe(-1);
    expect(feet(state, TUNE)).toBe(FLOOR);
    expect(state.hp).toBe(TUNE.health); // a fall costs time, nothing else
  });

  it('never hurts: a ledge closing on him or over him does nothing', () => {
    const level = tallRig({ ledges: [bleacher, champion] });
    const state = createState(level, TUNE);
    put(state, 290, FLOOR);
    const log = record(state, level, TUNE, 60 * 12);
    expect(log.filter((e) => e.event === 'hurt' || e.event === 'wipeout')).toHaveLength(0);
  });
});

// ---- Level 3 layout ---------------------------------------------------------------------------------

describe('Level 3 layout', () => {
  const d = GALLERIA.galleria!;
  /** The top of whatever is under x at or below y: what something there stands on. */
  const surfaceUnder = (x: number, y: number): Solid | undefined =>
    GALLERIA.solids.filter((s) => s.kind !== 'wall' && x >= s.x && x < s.x + s.w && s.y >= y).sort((a, b) => a.y - b.y)[0];

  it('is one tall room on the 16 px grid: a concourse, a gallery ten tiles up, eight beats, no countdown', () => {
    expect(GALLERIA.id).toBe('galleria');
    expect(GALLERIA.name).toBe('The Galleria Has a Second Floor?');
    expect(GALLERIA.countdown).toBe(false);
    expect(GALLERIA.bell).toBe(false);
    expect(GALLERIA.width % T).toBe(0);
    expect(tile(GALLERIA.width)).toBe(346);
    expect(GALLERIA.floorY).toBe(LEVEL.floorY);
    expect(GALLERIA.top).toBe(-240);
    expect(G).toBe(GALLERIA.floorY - FLOORS.gallery * T);
    expect(GALLERIA.beats).toHaveLength(9);
    for (let i = 1; i < GALLERIA.beats.length; i++) expect(GALLERIA.beats[i]!).toBeGreaterThan(GALLERIA.beats[i - 1]!);
    expect(GALLERIA.doors).toHaveLength(0);
    expect(GALLERIA.bookCarts).toHaveLength(0);
    expect(GALLERIA.spills).toHaveLength(0);
  });

  it('has more to time for its length than the hall: ten Staticlings, eleven steam grilles, eight lifts', () => {
    expect(GALLERIA.staticlings).toHaveLength(10);
    expect(GALLERIA.vents).toHaveLength(11);
    const hall = LEVELS[1]!.level;
    const perTile = (level: Level): number =>
      (level.staticlings.length + level.vents.length + level.doors.length + level.bookCarts.length + level.spills.length + level.lifts.length) / tile(level.width);
    expect(perTile(GALLERIA)).toBeGreaterThan(perTile(hall));
  });

  it('benches are the pack’s bench; planters and the pedestal are two tiles high; every piece stands on a floor', () => {
    for (const s of furniture) {
      if (s.kind === 'bench') {
        expect([s.w, s.h], s.id).toEqual([GAL_BENCH.w, GAL_BENCH.h]);
        expect(((s.x - GAL_BENCH.inset) * 2) % T, s.id).toBe(0); // on a tile or half-tile line
      } else {
        expect(s.x % T, s.id).toBe(0);
        expect(s.w % T, s.id).toBe(0);
        expect(s.h, s.id).toBe(2 * T);
      }
      const under = surfaceUnder(s.x + s.w / 2, s.y + s.h);
      expect(under?.y, s.id).toBe(s.y + s.h);
      expect(s.h, s.id).toBeLessThanOrEqual(52); // one jump from the floor it stands on
    }
  });

  it('opens on the concourse with a bench-and-planter detour up to a shelf of gold atoms', () => {
    const first = GALLERIA.lifts[0]!;
    const before = furniture.filter((s) => s.x < GALLERIA.beats[1]!);
    expect(before.map((s) => s.kind)).toEqual(['bench', 'bench', 'planter']);
    for (const s of before) expect(s.y + s.h).toBe(GALLERIA.floorY);
    const shelf = solid('SH1');
    const gold = GALLERIA.atoms.filter((a) => a.kind === 'bonus' && a.x > shelf.x && a.x < shelf.x + shelf.w);
    expect(gold.length).toBeGreaterThanOrEqual(2);
    for (const a of gold) expect(shelf.y - a.y).toBe(ATOM_HOVER);
    // The shelf is one full jump above the planter, and a short gap across.
    const planter = solid('P1');
    expect(planter.y - shelf.y).toBeLessThanOrEqual(52);
    expect(shelf.x - (planter.x + planter.w)).toBeLessThanOrEqual(3 * T);
    // Nothing on the floor route needs it: the whole concourse up to the first lift is one floor.
    expect(decks.filter((k) => k.x < first.x && k.y === G)).toHaveLength(0);
  });

  it('the Brassman’s empty pedestal is on the lower concourse, before the first lift, with the gymnasium beyond it', () => {
    const pedestal = solid(d.pedestal);
    expect(pedestal.kind).toBe('pedestal');
    expect(pedestal.y + pedestal.h).toBe(GALLERIA.floorY);
    expect(pedestal.x).toBeLessThan(GALLERIA.lifts[0]!.x);
    expect(d.gym).toBeGreaterThan(pedestal.x);
    expect(d.gym).toBeLessThan(GALLERIA.lifts[0]!.x);
    // Its plaque fits its face.
    for (const word of GALLERIA_WORDS.plaque) expect(textWidth(word) + 8, word).toBeLessThanOrEqual(pedestal.w);
  });

  it('eight lifts in four rope-linked pairs, each as wide as the pack’s platform, one of each pair starting up', () => {
    expect(GALLERIA.lifts.map((l) => l.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    for (const l of GALLERIA.lifts) {
      expect(l.w, l.id).toBe(64);
      expect(l.x % T, l.id).toBe(0);
      const other = GALLERIA.lifts.find((o) => o.id === l.pair)!;
      expect(other.pair, l.id).toBe(l.id);
      expect(other.startsUp, l.id).toBe(!l.startsUp);
      expect(other.bottom - other.top, l.id).toBe(l.bottom - l.top); // one rope: equal travel
    }
  });

  it('every lift stops level with a floor on each side it serves, and nothing solid is in its shaft', () => {
    for (const l of GALLERIA.lifts) {
      const touching = (y: number): Solid[] => GALLERIA.solids.filter((s) => s.y === y && s.kind !== 'wall' && s.x <= l.x + l.w && s.x + s.w >= l.x);
      expect(touching(l.bottom).length, `${l.id} bottom`).toBeGreaterThan(0);
      const shaft: Rect = { x: l.x, y: l.top, w: l.w, h: l.bottom - l.top };
      for (const s of GALLERIA.solids) if (s.kind !== 'wall' && s.kind !== 'floor') expect(overlaps(s, shaft), `${l.id} ${s.id}`).toBe(false);
    }
    // The first pair is a staircase: A lands him on the block, B takes him from the block to the gallery.
    const [a, b] = GALLERIA.lifts;
    expect(a!.bottom).toBe(GALLERIA.floorY);
    expect(a!.top).toBe(solid('BL').y);
    expect(b!.bottom).toBe(solid('BL').y);
    expect(b!.top).toBe(G);
    expect(solid('GW').x).toBe(b!.x + b!.w);
  });

  it('the wells: both lifts come down to the concourse, and a fall into one lands on a clear floor', () => {
    expect(d.wells).toHaveLength(3);
    for (const [k, well] of d.wells.entries()) {
      const inWell = GALLERIA.lifts.filter((l) => l.x >= well.x && l.x + l.w <= well.x + well.w);
      expect(inWell).toHaveLength(2);
      for (const l of inWell) {
        expect(l.bottom).toBe(GALLERIA.floorY);
        expect(l.top).toBe(G);
      }
      // Stone piers close it off at both ends, so the way on is up. The third opens on to the work yard, which ends at a pier.
      const end = k === 2 ? d.yard!.x + d.yard!.w : well.x + well.w;
      expect(GALLERIA.solids.some((s) => s.kind === 'barrier' && s.x + s.w === well.x && s.y === G)).toBe(true);
      expect(GALLERIA.solids.some((s) => s.kind === 'barrier' && s.x === end && s.y === G)).toBe(true);
      // Nothing down there can hurt.
      for (const v of GALLERIA.vents) expect((v.baseY ?? GALLERIA.floorY) === GALLERIA.floorY && v.x + v.w > well.x && v.x < end, v.id).toBe(false);
      for (const z of GALLERIA.staticlings) expect(z.y === GALLERIA.floorY && z.xMax > well.x && z.xMin < end, z.id).toBe(false);
    }
    // In the first well the way across is lift to lift: a short gap, no landing between.
    const [c, dd] = [GALLERIA.lifts[2]!, GALLERIA.lifts[3]!];
    expect(dd.x - (c.x + c.w)).toBeLessThanOrEqual(4 * T);
    // In the second there is a landing in the middle that stays put.
    const ml = solid('ML');
    expect(ml.y).toBe(G);
    expect(ml.x).toBe(GALLERIA.lifts[4]!.x + 64);
    expect(ml.x + ml.w).toBe(GALLERIA.lifts[5]!.x);
  });

  it('a missed first-well jump can land on the recovery deck and catch the right lift', () => {
    const deck = solid('RW');
    const index = GALLERIA.lifts.findIndex((lift) => lift.id === 'D');
    const lift = GALLERIA.lifts[index]!;
    const state = createState(GALLERIA, TUNE);

    put(state, deck.x + (deck.w - W) / 2, G);
    expect(run(state, GALLERIA, TUNE, 120, undefined, (s) => s.player.grounded && feet(s, TUNE) === deck.y)).toBeGreaterThan(0);
    // The flat deck lets him wait with his leading foot over the lift shaft.
    const log = record(state, GALLERIA, TUNE, 600, (_, s) => ({
      dir: s.player.x < lift.x - W / 2 ? 1 : 0,
    }), (s) => s.lift === index && feet(s, TUNE) === G);
    expect(state.lift).toBe(index);
    expect(feet(state, TUNE)).toBe(G);
    expect(log.map((e) => e.event)).not.toContain('hurt');
  });

  it('steam grilles are set in a floor, each with its plume clear of every waiting spot, check-in and pickup', () => {
    for (const v of GALLERIA.vents) {
      const base = v.baseY ?? GALLERIA.floorY;
      expect(surfaceUnder(v.x + v.w / 2, base)?.y, v.id).toBe(base);
      expect(v.plumeHeight, v.id).toBeGreaterThan(FULL); // waited out, not jumped
      const plume = plumeRect(GALLERIA, v);
      expect(plume.y + plume.h, v.id).toBe(base);
      for (const o of GALLERIA.vents) if (o.waitZone) expect(overlaps(plume, { ...o.waitZone, y: o.waitZone.y - H, h: H }), `${v.id} ${o.id}`).toBe(false);
      for (const c of GALLERIA.checkpoints) expect(c.spawnX + W <= plume.x || c.spawnX >= plume.x + plume.w, v.id).toBe(true);
    }
    // The first one a player meets has a marked waiting spot. So does the three-grille crossing.
    expect(GALLERIA.vents[0]!.waitZone).not.toBeNull();
    expect(GALLERIA.vents.filter((v) => v.waitZone)).toHaveLength(2);
  });

  it('no grille is where a drop from furniture lands: four clear tiles after every piece on the same floor', () => {
    for (const s of furniture) {
      for (const v of GALLERIA.vents) {
        if ((v.baseY ?? GALLERIA.floorY) !== s.y + s.h) continue;
        const gap = v.x - (s.x + s.w);
        expect(gap < 0 || gap >= 4 * T, `${s.id} ${v.id}`).toBe(true);
      }
    }
  });

  it('every Staticling walks one flat surface from end to end of its beat', () => {
    for (const z of GALLERIA.staticlings) {
      const under = surfaceUnder(z.xMin + 1, z.y);
      expect(under?.y, z.id).toBe(z.y);
      expect(z.xMin, z.id).toBeGreaterThanOrEqual(under!.x);
      expect(z.xMax, z.id).toBeLessThanOrEqual(under!.x + under!.w);
      expect(z.xMax - z.xMin, z.id).toBeGreaterThanOrEqual(5 * T);
      // Nothing solid in its way.
      const beat: Rect = { x: z.xMin, y: z.y - TUNE.staticHeight, w: z.xMax - z.xMin, h: TUNE.staticHeight };
      for (const s of GALLERIA.solids) if (s.kind !== 'wall') expect(overlaps(s, beat), `${z.id} ${s.id}`).toBe(false);
    }
    // One of them walks a planter, one each maintenance landing would be too many: one guards the first.
    expect(GALLERIA.staticlings.filter((z) => furniture.some((s) => s.kind === 'planter' && s.y === z.y))).toHaveLength(1);
    expect(GALLERIA.staticlings.filter((z) => z.y === GALLERIA.floorY - FLOORS.upper * T)).toHaveLength(1);
  });

  it('three check-ins, all on the gallery: at the top of the first climb, past the first well, and before the construction zone', () => {
    expect(GALLERIA.checkpoints).toHaveLength(3);
    for (const c of GALLERIA.checkpoints) {
      expect(c.surfaceY).toBe(G);
      expect(surfaceUnder(c.spawnX + W / 2, G)?.y).toBe(G);
      for (const z of GALLERIA.staticlings) expect(z.y === G && c.spawnX + W > z.xMin && c.spawnX < z.xMax, z.id).toBe(false);
    }
    expect(GALLERIA.checkpoints[0]!.x).toBeGreaterThan(GALLERIA.lifts[1]!.x + 64);
    expect(GALLERIA.checkpoints[0]!.x).toBeLessThan(d.wells[0]!.x);
    expect(GALLERIA.checkpoints[1]!.x).toBeGreaterThan(GALLERIA.lifts[3]!.x + 64);
    expect(GALLERIA.checkpoints[1]!.x).toBeLessThan(d.wells[1]!.x);
    expect(GALLERIA.checkpoints[2]!.x).toBeGreaterThan(d.wells[1]!.x + d.wells[1]!.w);
    expect(GALLERIA.checkpoints[2]!.x).toBeLessThan(GALLERIA.task!.pits![0]!.x);
    expect(GALLERIA.checkpoint).toEqual(GALLERIA.checkpoints[0]);
  });

  it('the bleachers: each slides out one jump above a bench, a short hop from an optional landing, over the gallery', () => {
    const bleachers = GALLERIA.ledges.filter((l) => l.kind === 'bleacher');
    expect(bleachers).toHaveLength(2);
    for (const def of bleachers) {
      const out = ledgeRect(def, 3)!;
      const bench = furniture.find((s) => s.kind === 'bench' && s.x < def.x && def.x - (s.x + s.w) <= 2 * T)!;
      expect(bench, def.id).toBeDefined();
      expect(bench.y - out.y, def.id).toBeLessThanOrEqual(52);
      expect(bench.y - out.y, def.id).toBeGreaterThan(H - GAL_BENCH.h); // he walks under it on the gallery
      const landing = decks.find((k) => k.id.startsWith('K') && k.x > out.x && k.x - (out.x + out.w) <= 2 * T)!;
      expect(landing, def.id).toBeDefined();
      expect(out.y - landing.y, def.id).toBeGreaterThan(0);
      expect(out.y - landing.y, def.id).toBeLessThanOrEqual(32);
      // A miss lands on the gallery below: the catch floor.
      for (const x of [out.x, out.x + out.w, landing.x + 1, landing.x + landing.w - 1]) expect(surfaceUnder(x, landing.y + landing.h + 1)?.y, def.id).toBe(G);
      // Three gold atoms on the landing, and nothing the plain route needs.
      const gold = GALLERIA.atoms.filter((a) => a.x > landing.x && a.x < landing.x + landing.w && landing.y - a.y === ATOM_HOVER);
      expect(gold.map((a) => a.kind), def.id).toEqual(['bonus', 'bonus', 'bonus']);
    }
    // They are out of step with each other, so the second is not a repeat of the first.
    expect(bleachers[0]!.offset).not.toBe(bleachers[1]!.offset);
  });

  it('a drywall pallet on the gallery is the step up to one gold atom, out of reach without it', () => {
    expect(GALLERIA.ledges.some((l) => (l.kind as string) === 'champion')).toBe(false); // the Cardboard Champion is gone
    const pallet = solid('PL');
    expect(pallet.kind).toBe('stack');
    expect(pallet.y + pallet.h).toBe(G);
    const gold = GALLERIA.atoms.filter((a) => a.kind === 'bonus' && a.x > pallet.x && a.x < pallet.x + pallet.w);
    expect(gold).toHaveLength(1);
    const up = G - gold[0]!.y;
    expect(up).toBe(HIGH_ATOM);
    expect(up - TUNE.atomHalf).toBeGreaterThan(H + FULL); // out of reach from the gallery
    expect(up - TUNE.atomHalf).toBeLessThan(H + FULL + pallet.h - 8); // in reach from the pallet
    for (const z of GALLERIA.staticlings) expect(z.y === G && z.xMax > pallet.x && z.xMin < pallet.x + pallet.w, z.id).toBe(false);
    for (const v of GALLERIA.vents) expect(v.x + v.w > pallet.x && v.x < pallet.x + pallet.w, v.id).toBe(false);
  });

  it('the pedestal’s gold atom is the same idea without the timing', () => {
    const pedestal = solid(d.pedestal);
    const gold = GALLERIA.atoms.find((a) => a.kind === 'bonus' && a.x > pedestal.x && a.x < pedestal.x + pedestal.w)!;
    const up = GALLERIA.floorY - gold.y;
    expect(up).toBe(HIGH_ATOM);
    expect(up - TUNE.atomHalf).toBeGreaterThan(H + FULL);
    expect(up - TUNE.atomHalf).toBeLessThan(H + FULL + pedestal.h - 8);
  });

  it('Coffee is on the gallery over the waiting spot before three grilles and a lift', () => {
    const coffee = GALLERIA.coffee!;
    expect(G - coffee.y).toBe(ATOM_HOVER);
    const waiting = GALLERIA.vents.find((v) => v.waitZone && coffee.x >= v.waitZone.x && coffee.x <= v.waitZone.x + v.waitZone.w)!;
    expect(waiting).toBeDefined();
    const i = GALLERIA.vents.indexOf(waiting);
    const three = GALLERIA.vents.slice(i, i + 3);
    expect(three.every((v) => v.baseY === G)).toBe(true);
    expect(three[2]!.x - three[0]!.x).toBeLessThanOrEqual(12 * T);
    // At least two distinct intervals keep this from becoming a repeated beat.
    expect(new Set(three.slice(1).map((v, k) => Math.round((v.offset - three[k]!.offset) * 60))).size).toBe(2);
    // Between them there is room to stand clear of both.
    for (let k = 1; k < 3; k++) expect(three[k]!.x - (three[k - 1]!.x + three[k - 1]!.w)).toBeGreaterThanOrEqual(3 * T);
    const lift = GALLERIA.lifts.find((l) => l.x > three[2]!.x)!;
    expect(lift.x - (three[2]!.x + three[2]!.w)).toBeLessThanOrEqual(8 * T);
    expect(lift.x - (three[2]!.x + three[2]!.w)).toBeGreaterThanOrEqual(4 * T); // a readable landing before it
    expect(GALLERIA.goggles).toHaveLength(1);
  });

  it('every atom is labelled with the beat it is in', () => {
    for (const a of GALLERIA.atoms) {
      expect(a.x, a.id).toBeGreaterThanOrEqual(GALLERIA.beats[a.beat - 1]!);
      expect(a.x, a.id).toBeLessThan(GALLERIA.beats[a.beat]!);
    }
  });

  it('a rising lift never steps him up into a deck: a run of seeded random presses that once did ends no step inside a solid', () => {
    // Found by review with random input: after a bonk under a deck he came down across a rising lift
    // within its small step-up, and the step put his head 0.7 px into the deck beside the shaft.
    let r = (499 * 2654435761) % 4294967296;
    const rnd = (): number => (r = (r * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const s = createState(GALLERIA, TUNE);
    let dir: -1 | 0 | 1 = 1;
    let held = false;
    let left = 0;
    for (let t = 0; t < 11000; t++) {
      let pressed = false;
      if (left-- <= 0) {
        const k = rnd();
        dir = k < 0.55 ? 1 : k < 0.8 ? -1 : 0;
        const j = rnd() < 0.5;
        pressed = j && !held;
        held = j;
        left = Math.floor(rnd() * 50) + 3;
      }
      s.hp = 3; // the run is about where he can be put, not what hurts him
      s.lives = 3;
      step(s, { dir, jumpHeld: held, jumpPressed: pressed }, GALLERIA, TUNE);
      const body: Rect = { x: s.player.x, y: s.player.y, w: W, h: H };
      const inside = GALLERIA.solids.find((q) => body.x < q.x + q.w - 1e-6 && body.x + body.w > q.x + 1e-6 && body.y < q.y + q.h - 1e-6 && body.y + body.h > q.y + 1e-6);
      if (inside) throw new Error(`step ${t}: inside ${inside.id} at ${s.player.x.toFixed(1)}, ${s.player.y.toFixed(1)}`);
    }
  });

  it('41 atoms: 31 on the main route, hovering a short hop over a floor, and 10 gold on the detours', () => {
    expect(GALLERIA.atoms.filter((a) => a.kind === 'main')).toHaveLength(31);
    expect(GALLERIA.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(10);
    expect(new Set(GALLERIA.atoms.map((a) => a.id)).size).toBe(41);
    for (const a of GALLERIA.atoms) {
      expect(a.y - TUNE.atomHalf, a.id).toBeGreaterThan(GALLERIA.top);
      if (a.kind !== 'main') continue;
      // Over a floor, a lift's stop, or the block.
      const floors = [...GALLERIA.solids.filter((s) => s.kind !== 'wall' && a.x >= s.x && a.x <= s.x + s.w).map((s) => s.y), ...GALLERIA.lifts.filter((l) => a.x >= l.x && a.x <= l.x + l.w).map((l) => l.top)];
      expect(floors, a.id).toContain(a.y + ATOM_HOVER);
    }
    for (const lang of ['en', 'es'] as const) expect(STRINGS[lang].resultsGoldHintGalleria).toContain('41');
  });

  it('the cafeteria doors are on the gallery at the far end, with the tear beside them', () => {
    const e = GALLERIA.exit;
    expect(e.y + e.h).toBe(G);
    expect(surfaceUnder(e.x + e.w / 2, G)?.y).toBe(G);
    expect(tile(e.x)).toBeGreaterThan(tile(GALLERIA.width) - 10);
    expect(d.tear.x).toBeLessThan(e.x);
    expect(e.x - d.tear.x).toBeLessThan(5 * T);
    expect(d.tear.y).toBeLessThan(G);
    // Signs point the way along the gallery, in both languages.
    expect(d.signs.length).toBeGreaterThanOrEqual(3);
    for (const x of d.signs) expect(d.rails.some((r) => x > r.x && x < r.x + r.w)).toBe(true);
  });
});

// ---- Captions and words -----------------------------------------------------------------------

describe('Level 3 captions and words', () => {
  const keys = Object.keys(STRINGS.en) as StringKey[];
  const used = GALLERIA.captions.map((c) => c.keys);

  it('cover the whole galleria without gaps', () => {
    for (let i = 1; i < GALLERIA.captions.length; i++) expect(GALLERIA.captions[i]!.from).toBe(GALLERIA.captions[i - 1]!.to);
    expect(GALLERIA.captions[0]!.from).toBe(-Infinity);
    expect(GALLERIA.captions[GALLERIA.captions.length - 1]!.to).toBe(Infinity);
    expect(new Set(used).size).toBe(used.length);
  });

  it('exist in both languages and fit the caption lane', () => {
    const toasts = ['toastLift'] as const;
    for (const key of [...used, ...toasts, ...SCENES.galleriaOutro.map((p) => p.caption)]) expect(keys).toContain(key);
    for (const lang of ['en', 'es'] as const) {
      for (const key of [...used, ...toasts]) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('the second check-in’s hint is read before the stamp, and no check-in line promises a refill (Nick, Dec 14)', () => {
    const stop = GALLERIA.checkpoints[1]!;
    const hint = captionAt(GALLERIA, stop.x - 24, G)!;
    expect(hint.keys).toBe('hintGalCheckpoint2');
    expect(hint.from).toBeLessThan(stop.x); // it is read before the stamp, with the bar as it was
    expect(STRINGS.en.hintGalCheckpoint2).not.toMatch(/is full|refilled/i);
    expect(STRINGS.es.hintGalCheckpoint2).not.toMatch(/está llena|rellenada/i);
    for (const lang of ['en', 'es'] as const) {
      for (const [key, text] of Object.entries(STRINGS[lang])) {
        if (/Checkpoint2?$/.test(key)) expect(text, key).not.toMatch(/refill|rellen/i);
      }
    }
  });

  it('down in a well the hint is how to get back up, not the gallery’s hint overhead', () => {
    const wells = GALLERIA.galleria!.wells.slice(0, 2); // the third is the way down to the work yard: its floor has the yard's hint
    const yard = GALLERIA.galleria!.yard!;
    expect(GALLERIA.lowCaptions!.map((c) => [c.from, c.to])).toEqual([...wells.map((w) => [w.x, w.x + w.w]), [yard.x, yard.x + yard.w]]);
    expect(captionAt(GALLERIA, yard.x + yard.w / 2, FLOOR)!.keys).toBe('hintYard');
    expect(captionAt(GALLERIA, yard.x + yard.w / 2, G)!.keys).not.toBe('hintYard');
    for (const w of wells) {
      for (const x of [w.x + 1, w.x + w.w / 2, w.x + w.w - 1]) {
        expect(captionAt(GALLERIA, x, FLOOR)!.keys, `floor at ${x}`).toBe('hintWellFloor');
        expect(captionAt(GALLERIA, x, G)!.keys, `gallery at ${x}`).not.toBe('hintWellFloor');
        expect(captionAt(GALLERIA, x, (FLOOR + G) / 2)!.keys, `riding at ${x}`).not.toBe('hintWellFloor'); // part-way up a lift he is on the route
        // A hop on the well floor must not flip the lane to the gallery's hint and back.
        expect(captionAt(GALLERIA, x, FLOOR - FULL)!.keys, `top of a full jump at ${x}`).toBe('hintWellFloor');
      }
    }
    // The spot the review named: under the second check-in after a missed hop.
    expect(captionAt(GALLERIA, GALLERIA.checkpoints[1]!.x - 24, FLOOR)!.keys).toBe('hintWellFloor');
    // The entry concourse is the route itself.
    expect(captionAt(GALLERIA, 20 * T, FLOOR)!.keys).toBe('hintGalDetour');
    for (const lang of ['en', 'es'] as const) {
      expect(STRINGS[lang].hintWellFloor.length).toBeGreaterThan(0);
      expect(STRINGS[lang].hintWellFloor.length).toBeLessThanOrEqual(90);
    }
    expect(STRINGS.en.hintWellFloor).toMatch(/lifts come down/);
  });

  it('the lab and the hall have no low captions: their hint is the route’s', () => {
    expect(LEVEL.lowCaptions).toBeUndefined();
    expect(captionAt(LEVEL, LEVEL.spawn.x, LEVEL.floorY)).toBe(LEVEL.captions[0]);
  });

  it('the exit scene is two panels: the statue through the doors, then the Staticling at the tear', () => {
    // Where the statue is on each frame is checked on the real canvas by the browser check.
    expect(SCENES.galleriaOutro.map((p) => p.caption)).toEqual(['galleriaOutro1', 'galleriaOutro2']);
  });

  it('the small Staticling reaches the tear: at the top of each try its side is inside the opening, at every size of the tear', () => {
    const cycle = Array.from({ length: 150 }, (_, i) => tearTry(i));
    const pressed = cycle.filter((c) => c.pressed);
    expect(pressed.length).toBeGreaterThan(18); // long enough to see: a third of a second
    for (const c of pressed) expect(c).toMatchObject({ reach: 1, lift: 1 });
    expect(cycle.filter((c) => c.reach === 0 && c.lift === 0).length).toBeGreaterThan(20); // and a rest on the floor between tries
    // It goes there and comes back without a jump in position.
    for (let i = 1; i < cycle.length; i++) {
      expect(Math.abs(cycle[i]!.reach - cycle[i - 1]!.reach), `reach at ${i}`).toBeLessThan(0.08);
      expect(Math.abs(cycle[i]!.lift - cycle[i - 1]!.lift), `lift at ${i}`).toBeLessThan(0.2);
    }
    for (const size of [0, 1, 2]) {
      const edge = -(tearHalf(size) - TEAR_PRESS); // its right side, px from the tear's centre, when pressed
      expect(edge, `size ${size}`).toBeGreaterThan(-tearHalf(size)); // past the opening's left edge
      expect(edge, `size ${size}`).toBeLessThan(tearHalf(size)); // and not out the other side: it does not fit
      expect(-TEAR_REST).toBeLessThan(-tearHalf(size) - 12); // at rest it is clearly beside it
    }
    expect([0, 150, 300, 450].map(tearSize)).toEqual([0, 1, 2, 0]); // one size per try
  });

  it('each new thing is named at least six tiles before he reaches it', () => {
    const startOf = (key: StringKey): number => GALLERIA.captions.find((c) => c.keys === key)!.from;
    const lead: [StringKey, number][] = [
      ['hintPedestal', GALLERIA.solids.find((s) => s.kind === 'pedestal')!.x],
      ['hintSteam', GALLERIA.vents[0]!.x],
      ['hintLift', GALLERIA.lifts[0]!.x],
      ['hintLanding', GALLERIA.ledges[0]!.x],
      ['hintAtrium', GALLERIA.lifts[2]!.x],
      ['hintPallet', solid('PL').x],
      ['hintGalCoffee', GALLERIA.coffee!.x],
      ['hintLastGallery', GALLERIA.ledges[1]!.x],
      ['hintCafeteria', GALLERIA.exit.x],
    ];
    for (const [key, x] of lead) expect(x - startOf(key), key).toBeGreaterThanOrEqual(6 * T);
  });

  it('the steam hint says it gives no warning, and the lift hints say what the rope does', () => {
    expect(STRINGS.en.hintSteam).toMatch(/no warning/i);
    expect(STRINGS.en.hintLift).toMatch(/rope/);
    expect(STRINGS.en.hintAtrium).toMatch(/fall only costs time/i);
  });

  it('the words painted in the galleria stay inside the pixel font, in both languages', () => {
    const words = [...GALLERIA_WORDS.gym, ...GALLERIA_WORDS.cafeteria, ...GALLERIA_WORDS.signs, ...GALLERIA_WORDS.plaque];
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
    expect(GALLERIA_WORDS.gym).toEqual(['GYMNASIUM', 'GIMNASIO']);
    expect(GALLERIA_WORDS.cafeteria).toHaveLength(2);
    expect(GALLERIA_WORDS.signs).toHaveLength(2);
  });

  it('its page title, results and Game Over have their own lines', () => {
    const entry = LEVELS[2]!;
    expect(entry.level).toBe(GALLERIA);
    expect(entry.art).toBe('galleria');
    expect(entry.intro).toBeNull();
    expect(entry.outro).toBe('galleriaOutro');
    for (const key of Object.values(entry.text)) expect(keys).toContain(key);
    expect(STRINGS.en.resultsNextHall).toMatch(/galleria/i);
  });
});

// ---- Scripted clears ----------------------------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
  gags: GagEvent[];
  longestWait: number;
  stoodOn: Set<number>; // ledges
  rode: Set<number>; // lifts
  bubbles: number; // times the pendulum thought started
}

function play(route: BotRoute): Clear {
  const state = createState(GALLERIA, TUNE);
  const mem = newBotMemory();
  const g = createGags(GALLERIA, 1);
  const out: Clear = { state, events: [], gags: [], longestWait: 0, stoodOn: new Set(), rode: new Set(), bubbles: 0 };
  let still = 0;
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    const input = botStep(state, mem, GALLERIA, TUNE, route);
    still = input.dir === 0 && state.lift < 0 ? still + 1 : 0;
    out.longestWait = Math.max(out.longestWait, still);
    step(state, input, GALLERIA, TUNE);
    for (const event of state.events) out.events.push({ tick: state.tick, event, atoms: state.atomCount });
    const before = g.bubble;
    out.gags.push(...stepGags(g, state, GALLERIA, TUNE, state.events));
    if (g.bubble > before) out.bubbles += 1;
    if (state.ledge >= 0) out.stoodOn.add(state.ledge);
    if (state.lift >= 0) out.rode.add(state.lift);
  }
  return out;
}

describe('scripted clears of the galleria', () => {
  const R = ROUTES.galleria;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: the exit works with nothing collected, and the Coffee is taken', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, score: 0, lives: 3, wipeouts: 0 });
    expect(only(zero, 'atom')).toHaveLength(0);
    expect(only(zero, 'coffee')).toHaveLength(1);
  });

  it('main route, no Coffee: 31 atoms, 3,100 points', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 31, score: 3100, lives: 3, wipeouts: 0 });
    expect(main.state.coffee.available).toBe(true);
    expect(only(main, 'extraLife')).toEqual([]); // one level alone never reaches the 100 atoms of an extra life
    expect(GALLERIA.atoms.filter((_, i) => main.state.atoms[i]).every((a) => a.kind === 'main')).toBe(true);
  });

  it('all 41: the shelf, the pedestal, both bleachers and landings, and the pallet: 4,100 points', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 41, score: 4100, lives: 3, wipeouts: 0 });
    expect(all.state.atoms.every(Boolean)).toBe(true);
    expect(only(all, 'extraLife')).toEqual([]); // one level alone never reaches the 100 atoms of an extra life
    expect([...all.stoodOn].sort()).toEqual([0, 1]); // both bleachers
  });

  it('the plain routes never need a ledge that comes and goes', () => {
    expect(zero.stoodOn.size).toBe(0);
    expect(main.stoodOn.size).toBe(0);
  });

  it('none of them took a hit or fell into a well', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'wipeout')).toHaveLength(0);
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
    }
  });

  it('each rides all eight lifts (down to the work yard and back up), passes the check-ins, and hears no bell', () => {
    for (const c of [zero, main, all]) {
      expect([...c.rode].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(only(c, 'checkpoint')).toHaveLength(3);
      expect(only(c, 'bell')).toHaveLength(0);
      expect(only(c, 'rush')).toHaveLength(0);
      expect(c.events[c.events.length - 1]!.event).toBe('clear');
    }
  });

  it('the story beats fire once each: the first lift ride, the Brassman running out the exit, a pendulum thought after the hop', () => {
    for (const c of [zero, main, all]) {
      expect(c.gags.filter((e) => e === 'gagLift')).toHaveLength(1);
      expect(c.gags.filter((e) => e === 'gagBrass')).toHaveLength(1);
      expect(c.bubbles).toBeGreaterThanOrEqual(1); // lift C to lift D
    }
  });

  it('a practised run takes under a minute and a quarter, and no wait is longer than two lift cycles', () => {
    const cycle = 2 * frames(TUNE.liftDwell) + 2 * Math.ceil((FLOORS.gallery * T) / (TUNE.liftSpeed / 60));
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / 60).toBeGreaterThan(40);
      expect(c.state.run.ticks / 60).toBeLessThan(75);
      expect(c.longestWait).toBeLessThan(cycle * 2);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(R.all);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });
});

// ---- The run across the first three levels ----------------------------------------------------------------

function botClear(game: Game, pick: 'zero' | 'main' | 'all'): void {
  const mem = newBotMemory();
  const route = ROUTES[game.level.id][pick];
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
  expect(game.phase).toBe('outro');
  game.skipScene();
  if (game.phase === 'outro') readScene(game);
  expect(game.phase).toBe('results');
}

describe('the campaign as far as the galleria', () => {
  it('lab, hall, galleria, each with its own records', () => {
    expect(LEVELS.slice(0, 3).map((e) => e.level.id)).toEqual(['lab', 'hall', 'galleria']);
    expect(LEVELS.slice(0, 3).map((e) => e.bestKey)).toEqual([BEST_KEY, HALL_BEST_KEY, GALLERIA_BEST_KEY]);
    expect(new Set(LEVELS.map((e) => e.bestKey)).size).toBe(LEVELS.length);
    expect(SCENES.galleriaOutro.length).toBeGreaterThanOrEqual(2);
  });

  it('Next level carries the extra lives and the score from the hall into the galleria, and on to the cafeteria', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false });
    botClear(game, 'all');
    expect(game.nextLevel()).toBe(true);
    botClear(game, 'main');
    expect(game.campaign).toEqual({ banked: 6700, carry: 3, atoms: 67 });
    expect(game.hasNext).toBe(true);

    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('galleria');
    expect(game.phase).toBe('play'); // no opening scene
    expect(game.scene).toBeNull();
    expect(game.sim).toEqual(createState(GALLERIA, TUNE, 3, 67));
    expect(game.shownScore).toBe(6700);
    expect(game.hasNext).toBe(true); // the cafeteria is next: tests/lunch.test.ts takes it from here

    botClear(game, 'all');
    // The running count passes 100 at the galleria's 33rd atom: one extra life, and the count starts over (67 + 41 = 108 -> 8).
    expect(game.result).toMatchObject({ score: 4100, atoms: 41, total: 41, gold: true, livesLeft: 4, onTime: null, spareTicks: null, campaignScore: 6700 + 4100 });
    expect(game.campaign).toEqual({ banked: 10800, carry: 4, atoms: 8 });
    expect(JSON.parse(storage.data.get(GALLERIA_BEST_KEY)!)).toMatchObject({ score: 4100, atoms: 41 });
    expect(JSON.parse(storage.data.get(HALL_BEST_KEY)!)).toMatchObject({ score: 2700, atoms: 27 });
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('lunch');
    expect(game.shownScore).toBe(6700 + 4100);
    expect(game.sim.lives).toBe(4);
    expect(game.sim.atomBase).toBe(8);
  });

  it('starting at the galleria directly: no scene, three extra lives, an empty campaign', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 2 });
    expect(game.level.id).toBe('galleria');
    expect(game.phase).toBe('play');
    expect(game.sim).toEqual(createState(GALLERIA, TUNE));
    expect(game.shownScore).toBe(0);
  });

  it('a wipeout past the first check-in restarts on the gallery, not on the concourse', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 2 });
    const mem = newBotMemory();
    for (let i = 0; i < 60 * 60 && game.sim.checkpointAt < 0; i++) game.step(botStep(game.sim, mem, GALLERIA, TUNE, ROUTES.galleria.zero));
    expect(game.sim.checkpointAt).toBe(0);
    game.sim.hp = 1;
    // Stand him in the first gallery grille until it vents.
    const v = GALLERIA.vents.find((o) => o.baseY === G)!;
    for (let i = 0; i < 60 * 10 && game.sim.wipeouts === 0; i++) {
      if (game.sim.mode === 'play') {
        const p = game.sim.player;
        p.x = v.x + v.w / 2 - W / 2;
        p.prevX = p.x;
        p.y = G - H;
        p.prevY = p.y;
        p.vy = 0;
      }
      game.step(NO_INPUT);
    }
    expect(game.sim.wipeouts).toBe(1);
    for (let i = 0; i < 60 * 5 && game.sim.mode !== 'play'; i++) game.step(NO_INPUT);
    expect(game.sim.player.y + H).toBe(G);
    expect(game.sim.player.x).toBe(GALLERIA.checkpoints[0]!.spawnX);
    expect(game.sim.camera.y).toBe(G - GALLERIA.floorY);
  });
});

// A walk through atoms on a flat floor still works with a tall level's parts present.
describe('atoms and pickups in a tall room', () => {
  it('are collected at any height', () => {
    const deck: Solid = { id: 'deck', kind: 'deck', x: 0, y: FLOOR - 160, w: 600, h: 12 };
    const atoms = floorAtoms([200, 240]).map((a) => ({ ...a, y: a.y - 160 }));
    const level = tallRig({ top: -240, atoms }, [deck]);
    const state = createState(level, TUNE);
    put(state, 100, FLOOR - 160);
    run(state, level, TUNE, 90, () => ({ dir: 1 }));
    expect(state.atomCount).toBe(2);
  });
});

describe('the construction zone: the beam gap first, the switch below', () => {
  const task = GALLERIA.task!;
  const sw = task.targets[0]!;
  const bridge = task.bridge!;
  const yard = GALLERIA.galleria!.yard!;
  const pit = task.pits![0]!;
  // The view's top when he stands on a surface: the camera keeps his feet on the floor line.
  const viewTop = (surface: number): number => Math.min(0, surface - GALLERIA.floorY);

  it('the gallery runs on past the third well to the pit’s edge', () => {
    const last = solid('GF3');
    expect(last.y).toBe(G);
    expect(last.x + last.w).toBe(pit.x);
    const well = GALLERIA.galleria!.wells[2]!;
    expect(last.x).toBe(well.x + well.w);
  });

  it('the hoist’s switch is on the yard floor, under the gallery’s last stretch, out of sight from up there', () => {
    expect(task.kind).toBe('hoist');
    expect(sw.y + sw.h).toBe(GALLERIA.floorY);
    expect(sw.x).toBeGreaterThan(yard.x);
    expect(sw.x + sw.w).toBeLessThan(yard.x + yard.w);
    const last = solid('GF3');
    expect(sw.x).toBeGreaterThanOrEqual(last.x);
    expect(sw.x + sw.w).toBeLessThanOrEqual(last.x + last.w);
    // From the gallery the view stops short of the concourse floor.
    expect(viewTop(G) + VIEW.height).toBeLessThan(sw.y);
    // Nothing he could stand on puts him in reach of it but the yard floor.
    expect(GALLERIA.floorY - (sw.y + sw.h)).toBe(0);
  });

  it('a pier closes the yard off from the pit’s shaft', () => {
    expect(GALLERIA.solids.some((s) => s.kind === 'barrier' && s.x + s.w === pit.x && s.x === yard.x + yard.w && s.y === G)).toBe(true);
  });

  it('the beam hangs in plain view over the pit before the switch, from the pit’s edge and from the switch', () => {
    const hang = bridge.y - (task.hang ?? 0);
    expect(task.hang).toBeGreaterThan(0);
    for (const surface of [G, GALLERIA.floorY]) {
      expect(hang, `standing at ${surface}`).toBeGreaterThan(viewTop(surface) + 8);
      expect(bridge.y + bridge.h).toBeLessThan(viewTop(surface) + VIEW.height);
    }
    // From the switch the pit is within half a screen, so the beam is seen swinging down.
    expect(bridge.x - (sw.x + sw.w)).toBeLessThan(VIEW.width / 2 - 40);
    expect(task.bridgeAfter).toBeGreaterThanOrEqual(1.5);
  });

  it('the yard holds nothing that hurts', () => {
    for (const v of GALLERIA.vents) expect(v.x + v.w > yard.x && v.x < yard.x + yard.w && (v.baseY ?? 0) === GALLERIA.floorY, v.id).toBe(false);
    for (const z of GALLERIA.staticlings) expect(z.y === GALLERIA.floorY && z.xMax > yard.x && z.xMin < yard.x + yard.w, z.id).toBe(false);
  });

  it('every hanging lamp has a rod up to a ceiling: the roof truss, or the gallery’s underside over the yard', () => {
    const lamps = GALLERIA.galleria!.construction!.lamps;
    expect(lamps.length).toBeGreaterThan(0);
    for (const l of lamps) {
      expect(l.from).toBeLessThan(l.y);
      const roof = l.from === GALLERIA.top + 30;
      const underside = l.from === G + 12 && l.x > solid('GF3').x && l.x < solid('GF3').x + solid('GF3').w;
      expect(roof || underside, `lamp at ${l.x}`).toBe(true);
    }
  });

  it('the yard’s hint and the new objective fit the caption lane in both languages', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const key of ['hintYard', 'hintHoist', 'hintHoistLocked', 'hintPallet'] as const) expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
    }
    expect(STRINGS.en.goalHoist).toMatch(/below/);
  });
});
