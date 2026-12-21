import { describe, expect, it } from 'vitest';
import { BASEMENT, CAPSULE, CHAMBER } from '../src/basement';
import { brassPoseNow } from '../src/basementart';
import { BASEMENT_FRAMES } from '../src/basementpack';
import { brassPoseBox, type BrassPose } from '../src/brass';
import { BRASS_HITS, BRASS_REACH, BRASS_TIME, CAPSULE_ROLL, FIST, bodyGap, brassStart, capsuleLanded, capsuleRect, fightOn, fistRect, windupSteps } from '../src/brassfight';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { Game, SCENES } from '../src/game';
import type { Rect } from '../src/level';
import { LEVELS } from '../src/levels';
import { OBJECTIVES } from '../src/objectives';
import { NO_INPUT, createState, exitLocked, placePlayer, step, touchingHazard, type SimEvent, type SimInput, type SimState } from '../src/sim';
import { BASEMENT_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { SIM_HZ, TUNE, VIEW, frames } from '../src/tunables';
import { memoryStorage, readScene } from './helpers';

const L = BASEMENT;
const D = L.brass!;
const ROOM = D.room.from;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FLOOR = L.floorY;
const tops = L.tops!;
const TL = tops.find((t) => t.id === 'TL')!;
const TR = tops.find((t) => t.id === 'TR')!;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const body = (x: number, surfaceY: number): Rect => ({ x, y: surfaceY - H, w: W, h: H });
const centreOf = (s: SimState): number => s.player.x + W / 2;

/** Every left edge the Brassman can stop at, a pixel apart. */
const TRACK: number[] = [];
for (let x = D.track.min; x <= D.track.max; x++) TRACK.push(x);

/** A state with him standing at left edge x on the surface at y, in his dobok, the fight on and the Brassman at bx, idle long enough to go. */
function inChamber(x: number, surfaceY: number, bx: number): SimState {
  const s = createState(L, TUNE);
  placePlayer(s, L, TUNE, x, surfaceY);
  s.brassWoke = true;
  s.dobok = true;
  const b = s.brass!;
  b.x = b.prevX = b.from = b.targetX = bx;
  b.intro = 0;
  b.introLen = 0;
  b.t = frames(BRASS_TIME.idle);
  return s;
}

const RIGHT: SimInput = { dir: 1, jumpHeld: false, jumpPressed: false };
const hurtIn = (s: SimState): boolean => s.events.includes('hurt') || s.events.includes('shield') || s.events.includes('wipeout');

/** Run until `event` (or `limit` seconds). Returns the steps taken, -1 if it never came. */
function until(s: SimState, event: SimEvent, limit = 8, input: SimInput = NO_INPUT): number {
  for (let i = 0; i < SIM_HZ * limit; i++) {
    step(s, input, L, TUNE);
    if (s.events.includes(event)) return i + 1;
  }
  return -1;
}

describe('the basement arena (Nick, Dec 14: a kick battle)', () => {
  it('sits in the last thirty tiles, all of it inside one view', () => {
    expect(D.room.to).toBe(L.width);
    expect(D.room.to - D.room.from).toBe(VIEW.width);
    for (const r of [TL, TR]) {
      expect(r.x).toBeGreaterThanOrEqual(ROOM);
      expect(r.x + r.w).toBeLessThanOrEqual(D.room.to);
      expect(r.y).toBeGreaterThan(FLOOR - VIEW.height + 40);
    }
  });

  it('keeps its numbers', () => {
    expect([TL.x - ROOM, TL.x + TL.w - ROOM, FLOOR - TL.y]).toEqual([16, 84, 52]);
    expect([TR.x - ROOM, TR.x + TR.w - ROOM, FLOOR - TR.y]).toEqual([396, 464, 52]);
    // No middle platform (Nick, Dec 14): only the two side tiers stand above the arena floor.
    expect(tops.filter((t) => t.x >= ROOM).map((t) => t.id)).toEqual(['TL', 'TR']);
    // The Coffee hangs over the right tier, across the arena from the door (Nick, Dec 18).
    expect([L.coffee!.x - ROOM, FLOOR - L.coffee!.y]).toEqual([430, 52 + 74]);
    expect(L.coffee!.x).toBeGreaterThan(TR.x);
    expect(L.coffee!.x).toBeLessThan(TR.x + TR.w);
    // The tiers are stone from the floor up: a punch stops short of their faces.
    const base = (id: string) => L.solids.find((s) => s.id === id)!;
    expect([base('TLB').x - ROOM, base('TLB').x + base('TLB').w - ROOM, base('TLB').y, base('TLB').y + base('TLB').h]).toEqual([16, 84, TL.y, FLOOR]);
    expect([base('TRB').x - ROOM, base('TRB').x + base('TRB').w - ROOM, base('TRB').y, base('TRB').y + base('TRB').h]).toEqual([396, 480, TR.y, FLOOR]);
    expect([D.track.min - ROOM, D.track.max + D.w - ROOM]).toEqual([104, 376]);
    expect([D.floor.from, D.floor.to]).toEqual([84, 396]);
    expect([D.w, D.h]).toEqual([CHAMBER.brass.w, CHAMBER.brass.h]);
    expect(BRASS_TIME).toMatchObject({ idle: 0.6, walk: 45, windup: [0.8, 0.7, 0.6, 0.5], punch: 420, punchMin: 0.2, recover: 2.5, reel: 0.7, fall: 0.6, change: 0.8, fight: 1.2 });
    expect(BRASS_REACH).toMatchObject({ range: 120, reel: 40, kick: 6 });
    expect(FIST).toMatchObject({ w: 18, top: 46, bottom: 32 });
    expect(BRASS_HITS).toBe(4);
    expect(D.startX).toBe(D.track.max);
  });
});

describe('the fight', () => {
  it('opens as he walks in: he changes into his dobok, then FIGHT!; nothing moves until it is over, and a respawn skips the change', () => {
    const s = createState(L, TUNE);
    placePlayer(s, L, TUNE, ROOM - 40, TL.y); // on the sill
    expect(s.dobok).toBe(false);
    expect(until(s, 'fightChange', 3, RIGHT)).toBeGreaterThan(0);
    const b = s.brass!;
    expect(b.fightAt).toBe(frames(BRASS_TIME.change));
    expect(b.introLen).toBe(frames(BRASS_TIME.change) + frames(BRASS_TIME.fight));
    const x = s.player.x;
    let fight = -1;
    let i = 0;
    for (; i < b.introLen + 30 && !fightOn(b); i++) {
      step(s, RIGHT, L, TUNE);
      if (s.events.includes('fightStart')) fight = i + 1;
      if (i < b.introLen - 1) expect(b.x).toBe(D.startX);
    }
    expect(fight).toBe(b.fightAt);
    expect(i).toBe(b.introLen);
    expect(s.dobok).toBe(true);
    // He is held exactly still through it.
    expect(s.player.x).toBe(x);
    // Now he moves.
    for (let k = 0; k < 10; k++) step(s, RIGHT, L, TUNE);
    expect(s.player.x).toBeGreaterThan(x + 5);
    // After a wipeout he walks back in already in his dobok: FIGHT! straight away.
    s.hp = 1;
    placePlayer(s, L, TUNE, ROOM + 200, FLOOR);
    expect(until(s, 'respawn', 10)).toBeGreaterThan(0);
    expect(s.brass).toEqual(brassStart(D));
    expect(s.dobok).toBe(true);
    placePlayer(s, L, TUNE, ROOM - 40, TL.y);
    const events: SimEvent[] = [];
    for (let k = 0; k < SIM_HZ; k++) {
      step(s, RIGHT, L, TUNE);
      events.push(...s.events);
    }
    expect(events).toContain('fightStart');
    expect(events).not.toContain('fightChange');
    expect(s.brass!.introLen).toBe(frames(BRASS_TIME.fight));
  });

  it('a jump in from the sill freezes in mid-air through the opening: neither coordinate moves until FIGHT! is gone', () => {
    const s = createState(L, TUNE);
    placePlayer(s, L, TUNE, ROOM - 30, TL.y);
    let i = 0;
    for (; i < SIM_HZ * 2 && s.brass!.intro < 0; i++) step(s, { dir: 1, jumpHeld: true, jumpPressed: i === 0 }, L, TUNE);
    expect(s.brass!.intro).toBe(0);
    expect(s.player.grounded).toBe(false);
    const at = { x: s.player.x, y: s.player.y };
    for (let k = 0; k < s.brass!.introLen; k++) {
      step(s, { dir: 1, jumpHeld: false, jumpPressed: false }, L, TUNE);
      expect({ x: s.player.x, y: s.player.y }, `step ${k}`).toEqual(at);
    }
    expect(fightOn(s.brass!)).toBe(true);
    step(s, RIGHT, L, TUNE);
    expect(s.player.y).not.toBe(at.y);
  });

  it('touching it hurts him (Nick, Dec 18): its body in every phase of the fight, and the fist mid-punch; knocked flat it hurts no one', () => {
    for (const phase of ['idle', 'stalk', 'windup', 'punch', 'recover', 'reel'] as const) {
      const s = inChamber(ROOM + 200, FLOOR, ROOM + 200);
      Object.assign(s.brass!, { phase, t: 0, dir: -1 });
      expect(touchingHazard(s, L, TUNE, body(ROOM + 200, FLOOR)), phase).toBe(true);
      if (phase !== 'punch') expect(fistRect(D, s.brass!, FLOOR), phase).toBeNull();
    }
    const s = inChamber(ROOM + 200, FLOOR, ROOM + 200);
    Object.assign(s.brass!, { phase: 'punch', t: 0, dir: 1 });
    const fist = fistRect(D, s.brass!, FLOOR)!;
    expect(fist).toEqual({ x: ROOM + 200 + D.w, y: FLOOR - FIST.top, w: FIST.w, h: FIST.top - FIST.bottom });
    expect(touchingHazard(s, L, TUNE, body(fist.x + 4, FLOOR))).toBe(true);
    // Just clear of its body: nothing.
    const t = inChamber(ROOM + 200, FLOOR, ROOM + 200);
    expect(touchingHazard(t, L, TUNE, body(ROOM + 200 - W, FLOOR))).toBe(false);
    expect(touchingHazard(t, L, TUNE, body(ROOM + 200 + D.w, FLOOR))).toBe(false);
    // Down, it hurts no one.
    Object.assign(t.brass!, { phase: 'down', t: 0 });
    expect(touchingHazard(t, L, TUNE, body(ROOM + 200, FLOOR))).toBe(false);
    // Before the fight opens it is only standing there.
    const u = inChamber(ROOM + 200, FLOOR, ROOM + 200);
    u.brass!.intro = -1;
    expect(touchingHazard(u, L, TUNE, body(ROOM + 200, FLOOR))).toBe(false);
  });

  it('walking into it while it stands is a hit, not a kick: no bounce off its guard any more', () => {
    const s = inChamber(ROOM + 150, FLOOR, ROOM + 200);
    s.brass!.t = 0;
    const events: SimEvent[] = [];
    for (let i = 0; i < SIM_HZ && !hurtIn(s); i++) {
      step(s, RIGHT, L, TUNE);
      events.push(...s.events);
    }
    expect(events).toContain('hurt');
    expect(events).not.toContain('kick');
    expect(s.hp).toBe(TUNE.health - 1);
    expect(s.brass!.hits).toBe(0);
  });

  it('on a side tier, the fist never reaches him', () => {
    const spots: Rect[] = [];
    for (let x = TL.x; x <= TL.x + TL.w - 1; x++) spots.push(body(x, TL.y));
    for (let x = TR.x + 1 - W; x <= TR.x + TR.w - W; x++) spots.push(body(x, TR.y));
    const b = brassStart(D);
    b.phase = 'punch';
    for (const bx of TRACK) {
      for (const dir of [-1, 1] as const) {
        Object.assign(b, { x: bx, dir });
        const r = fistRect(D, b, FLOOR)!;
        for (const me of spots) expect(overlaps(r, me), `brass ${bx - ROOM} ${dir}, him ${me.x - ROOM}`).toBe(false);
      }
    }
  });

  it('it walks at him, winds up in reach, and the rocket punch speeds up as it goes and hurts him if he stands still', () => {
    const s = inChamber(ROOM + 120, FLOOR, D.track.max);
    const startGap = bodyGap(D, s.brass!, s.player.x, TUNE);
    expect(startGap).toBeGreaterThan(BRASS_REACH.range);
    expect(until(s, 'brassWindup')).toBeGreaterThan(0);
    expect(bodyGap(D, s.brass!, s.player.x, TUNE)).toBeLessThanOrEqual(BRASS_REACH.range);
    expect(s.brass!.phase).toBe('windup');
    expect(until(s, 'brassPunch')).toBe(windupSteps(0));
    const xs: number[] = [s.brass!.x];
    let hurt = false;
    for (let i = 0; i < frames(BRASS_TIME.punch) && !hurt; i++) {
      step(s, NO_INPUT, L, TUNE);
      xs.push(s.brass!.x);
      hurt = hurtIn(s);
    }
    expect(hurt).toBe(true);
    const steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i]!));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]!);
    expect(s.hp).toBe(TUNE.health - 1);
  });

  /** From his spot, the Brassman `gap` px off to his right: wait for the windup, then `move` for the rest. Hit or not? */
  function dodge(x: number, gap: number, move: (s: SimState, i: number) => SimInput): boolean {
    const s = inChamber(x, FLOOR, x + W + gap);
    if (until(s, 'brassWindup', 3) < 0) return true;
    for (let i = 0; i < SIM_HZ * 2 && s.brass!.phase !== 'recover'; i++) {
      step(s, move(s, i), L, TUNE);
      if (hurtIn(s)) return true;
    }
    return false;
  }

  it('the way out of the punch is up onto the tier on his side; a jump over the fist meets its body and hurts', () => {
    // Up: back to the left tier's face, as it rears back, a full jump up and over onto the tier.
    for (let d = 0; d <= 24; d += 4) {
      for (let gap = 30; gap <= BRASS_REACH.range; gap += 15) {
        const hit = dodge(TL.x + TL.w + d, gap, (_s, i) => ({ dir: -1, jumpHeld: i < 24, jumpPressed: i === 6 }));
        expect(hit, `up: ${d} from the face, gap ${gap}`).toBe(false);
      }
    }
    // Over: its body (76 px) is taller than his jump, so a jump over the fist on the open floor is a hit, whenever it is pressed.
    for (let at = 0; at < windupSteps(0) + 20; at += 2) {
      expect(dodge(ROOM + 230, 70, (_s, i) => ({ dir: 0, jumpHeld: i >= at && i < at + 24, jumpPressed: i === at })), `jump at ${at}`).toBe(true);
    }
    // Running away does not work either: the punch carries it to the wall.
    expect(dodge(ROOM + 230, 90, () => ({ dir: -1, jumpHeld: false, jumpPressed: false }))).toBe(true);
  });

  it('the rocket punch runs all the way to the wall on his side, slams in, and leaves it stunned for 2.5 s', () => {
    for (const [zx, bx, wall] of [
      [ROOM + 200, ROOM + 300, D.track.min],
      [ROOM + 300, ROOM + 180, D.track.max],
    ] as const) {
      const s = inChamber(zx, FLOOR, bx);
      expect(until(s, 'brassWindup', 3)).toBeGreaterThan(0);
      expect(until(s, 'brassPunch', 3)).toBeGreaterThan(0);
      placePlayer(s, L, TUNE, zx < bx ? TR.x + 20 : TL.x + 20, TR.y); // out of the way, up on the far tier
      expect(until(s, 'brassCrash', 3)).toBeGreaterThan(0);
      expect(s.brass).toMatchObject({ phase: 'recover', x: wall });
      let stunned = 0;
      while (s.brass!.phase === 'recover' && stunned < SIM_HZ * 5) {
        step(s, NO_INPUT, L, TUNE);
        stunned += 1;
      }
      expect(stunned).toBe(frames(BRASS_TIME.recover));
    }
  });

  it('up on the tier as it punches, then off the tier over it while it is stunned, down against its back: the kick lands, no hit taken', () => {
    for (const [side, gap] of [
      [-1, 40],
      [-1, 100],
      [1, 40],
      [1, 100],
    ] as const) {
      // His back to the face of the tier on his side; the Brassman `gap` px out in the arena.
      const zx = side === -1 ? TL.x + TL.w + 8 : TR.x - W - 8;
      const s = inChamber(zx, FLOOR, side === -1 ? zx + W + gap : zx - gap - D.w);
      expect(until(s, 'brassWindup', 3)).toBeGreaterThan(0);
      // Up onto the tier.
      for (let i = 0; i < SIM_HZ * 3 && s.brass!.phase !== 'recover'; i++) {
        step(s, { dir: side, jumpHeld: i < 24, jumpPressed: i === 0 }, L, TUNE);
        expect(hurtIn(s), `${side}/${gap}: up`).toBe(false);
      }
      expect(s.brass).toMatchObject({ phase: 'recover', x: side === -1 ? D.track.min : D.track.max });
      // Walk to the tier's edge, then a full jump off it, out over its head.
      const over = -side as -1 | 1;
      const edge = side === -1 ? TL.x + TL.w - W / 2 - 8 : TR.x + W / 2 + 8;
      for (let i = 0; i < SIM_HZ && Math.abs(centreOf(s) - edge) > 3; i++) step(s, { dir: centreOf(s) < edge ? 1 : -1, jumpHeld: false, jumpPressed: false }, L, TUNE);
      let kicked = false;
      for (let i = 0; i < frames(BRASS_TIME.recover) && !kicked; i++) {
        // Once down behind it, back towards it.
        const back = i > 5 && s.player.grounded ? (centreOf(s) < s.brass!.x + D.w / 2 ? 1 : -1) : over;
        step(s, { dir: back, jumpHeld: i < 24, jumpPressed: i === 0 }, L, TUNE);
        kicked = s.events.includes('kick');
        expect(hurtIn(s), `${side}/${gap}: over, step ${i}`).toBe(false);
      }
      expect(kicked, `${side}/${gap}`).toBe(true);
      expect(s.brass!.hits).toBe(1);
      expect(s.hp).toBe(TUNE.health);
      // He is behind it (the side away from the wall) and bounced clear.
      expect(Math.sign(centreOf(s) - (s.brass!.x + D.w / 2))).toBe(over);
    }
  });

  it('while it is stunned, coming at it from the front (the wall side) is a hit, not a kick', () => {
    // Stunned at the left wall facing it: its front is towards the left tier.
    const s = inChamber(TL.x + TL.w + 2, FLOOR, D.track.min);
    Object.assign(s.brass!, { phase: 'recover', t: 0, dir: -1 });
    let kicked = false;
    let hurt = false;
    for (let i = 0; i < SIM_HZ && !hurt; i++) {
      step(s, RIGHT, L, TUNE);
      kicked ||= s.events.includes('kick');
      hurt = hurtIn(s);
    }
    expect(hurt).toBe(true);
    expect(kicked).toBe(false);
    expect(s.brass!.hits).toBe(0);
  });

  it('it waits while he is up on a tier', () => {
    const spots = [
      [TL.x + 2, TL.y],
      [TL.x + TL.w - 2, TL.y],
      [TR.x - W + 2, TR.y],
      [TR.x + TR.w - W, TR.y],
    ] as const;
    for (const [x, y] of spots) {
      const s = inChamber(x, y, ROOM + 220); // out of his kick's reach
      for (let i = 0; i < SIM_HZ * 5; i++) {
        step(s, NO_INPUT, L, TUNE);
        expect(s.brass!.phase, `${x - ROOM} ${FLOOR - y} step ${i}`).toBe('idle');
      }
    }
  });

  it('he kicks by himself: against its back while it is stunned, the kick lands and he bounces clear', () => {
    const t = inChamber(ROOM + 150, FLOOR, ROOM + 200);
    Object.assign(t.brass!, { phase: 'recover', t: 0, dir: 1 }); // facing away from him: its back to him
    expect(until(t, 'kick', 3, RIGHT)).toBeGreaterThan(0);
    expect(t.brass).toMatchObject({ phase: 'reel', hits: 1, kickHit: true, dir: 1 });
    expect(t.player.vx).toBeLessThan(0);
    expect(t.hp).toBe(TUNE.health);
    const from = t.brass!.x;
    for (let i = 0; i < frames(BRASS_TIME.reel); i++) {
      step(t, NO_INPUT, L, TUNE);
      expect(hurtIn(t)).toBe(false);
    }
    expect(t.brass!.x).toBe(from + BRASS_REACH.reel);
  });

  it('three kicks knock it out: the capsule flies out onto open floor, and down it hurts no one', () => {
    const s = inChamber(ROOM + 150, FLOOR, ROOM + 200);
    for (let n = 1; n <= BRASS_HITS; n++) {
      Object.assign(s.brass!, { phase: 'recover', t: 0, dir: 1 }); // its back to him
      placePlayer(s, L, TUNE, s.brass!.x - W - 10, FLOOR);
      expect(until(s, 'kick', 3, RIGHT)).toBeGreaterThan(0);
      expect(s.brass!.hits).toBe(n);
      if (n < BRASS_HITS) expect(until(s, 'brassWindup', 3)).toBeGreaterThan(0);
    }
    expect(until(s, 'capsuleDrop', 3)).toBeGreaterThan(0);
    expect(s.brass).toMatchObject({ phase: 'down', capsule: 'loose' });
    const cx = s.brass!.capX - ROOM;
    expect(cx).toBeGreaterThan(D.floor.from);
    expect(cx).toBeLessThan(D.floor.to);
    expect(cx).toBe(Math.min(D.floor.to - D.capsule.w, s.brass!.x + D.w / 2 + CAPSULE_ROLL - ROOM));
    placePlayer(s, L, TUNE, s.brass!.x + 10, FLOOR);
    for (let i = 0; i < SIM_HZ * 3; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.phase).toBe('down');
    expect(s.hp).toBe(TUNE.health);
    // The capsule, once it lands, is his.
    expect(capsuleLanded(s.brass!)).toBe(true);
  });

  it('no capsule before the third kick, nothing ends the level without it, and taking it once it lands ends the level', () => {
    const s = inChamber(TL.x + 20, TL.y, D.track.max);
    for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('chest');
    expect(exitLocked(s, L)).toBe(true);
    s.brass!.hits = 2;
    for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('chest');
    for (const at of [TL.x + 10, L.width - 40]) {
      placePlayer(s, L, TUNE, at, at < 300 + ROOM ? TL.y : TR.y);
      for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.mode).toBe('play');
    }
    Object.assign(s.brass!, { phase: 'down', t: 0, hits: 3, capsule: 'loose', capX: ROOM + 208 });
    const r = capsuleRect(D, s.brass!, FLOOR);
    placePlayer(s, L, TUNE, r.x - 2, FLOOR);
    step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('loose');
    for (let i = 0; i < frames(BRASS_TIME.fall); i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('carried');
    expect(s.mode).toBe('cleared');
  });

  it('a wipeout puts him at the chamber door and the fight back as it was, without the awakening again', () => {
    const s = createState(L, TUNE);
    placePlayer(s, L, TUNE, L.checkpoints[L.checkpoints.length - 1]!.x - 30, FLOOR);
    for (let i = 0; i < 30; i++) step(s, RIGHT, L, TUNE);
    expect(s.checkpointAt).toBe(L.checkpoints.length - 1);
    placePlayer(s, L, TUNE, ROOM - 40, TL.y); // on the sill
    let woke = 0;
    for (let i = 0; i < SIM_HZ * 3; i++) {
      step(s, RIGHT, L, TUNE);
      if (s.events.includes('brassWake')) woke += 1;
    }
    expect(woke).toBe(1);
    s.brass!.hits = 1;
    // Stand on the floor until it punches him out.
    placePlayer(s, L, TUNE, ROOM + 200, FLOOR);
    s.hp = 1;
    expect(until(s, 'respawn', 10)).toBeGreaterThan(0);
    expect(s.brass).toEqual(brassStart(D));
    expect(s.brassWoke).toBe(true);
    expect(ROOM - centreOf(s)).toBeGreaterThan(0);
    expect(ROOM - centreOf(s)).toBeLessThan(6 * VIEW.tile);
    placePlayer(s, L, TUNE, ROOM - 40, TL.y);
    for (let i = 0; i < SIM_HZ; i++) {
      step(s, RIGHT, L, TUNE);
      if (s.events.includes('brassWake')) woke += 1;
    }
    expect(centreOf(s)).toBeGreaterThan(D.door);
    expect(woke).toBe(1);
  });

  it('after Game Over, Retry Level starts at tile 0 with a sleeping Brassman and his lab coat back on', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 8 });
    expect(game.level).toBe(L);
    game.phase = 'play';
    game.sim.dobok = true;
    Object.assign(game.sim, { mode: 'gameover' });
    game.newAttempt();
    expect(game.sim.player.x).toBe(L.spawn.x);
    expect(game.sim.brassWoke).toBe(false);
    expect(game.sim.dobok).toBe(false);
    expect(game.sim.brass).toEqual(brassStart(D));
  });

  it('every pose is drawn exactly as tall as its body, and each phase has one', () => {
    const poses: BrassPose[] = ['stand', 'turn', 'scrape', 'lean', 'dash0', 'dash1', 'strike', 'recover', 'frozen'];
    for (const pose of poses) {
      const box = brassPoseBox(pose, 300, FLOOR, -1);
      expect(FLOOR - box.y, pose).toBeCloseTo(D.h, 6);
      for (const facing of [-1, 1] as const) {
        const drawn = brassPoseBox(pose, 300, FLOOR, facing);
        expect(drawn.x, `${pose} ${facing}`).toBeLessThanOrEqual(300 - D.w / 2 + 6);
        expect(drawn.x + drawn.w, `${pose} ${facing}`).toBeGreaterThanOrEqual(300 + D.w / 2 - 6);
      }
    }
    const s = inChamber(ROOM + 200, FLOOR, ROOM + 300);
    const seen = new Map<string, ReturnType<typeof brassPoseNow>>();
    for (const phase of ['idle', 'stalk', 'windup', 'punch', 'recover', 'reel'] as const) {
      Object.assign(s.brass!, { phase, t: 0 });
      seen.set(phase, brassPoseNow(s, L, TUNE));
    }
    expect(seen.get('windup')).toBe('windup');
    expect(seen.get('punch')).toBe('punch');
    expect(seen.get('recover')).toBe('recover');
    expect(seen.get('reel')).toBe('reel');
  });
});

// ---- Scripted clears (rule 11) -------------------------------------------------------

interface Clear {
  state: SimState;
  events: SimEvent[];
}

function play(route: BotRoute): Clear {
  const state = createState(L, TUNE);
  const mem = newBotMemory();
  const out: Clear = { state, events: [] };
  for (let i = 0; i < 60 * 180 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    step(state, botStep(state, mem, L, TUNE, route), L, TUNE);
    out.events.push(...state.events);
  }
  return out;
}

describe('scripted clears of the basement (rule 11)', () => {
  const R = ROUTES.basement;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const count = (c: Clear, e: SimEvent): number => c.events.filter((x) => x === e).length;

  it('zero atoms, the main route and everything: 0, 22 and 30 atoms, no hits', () => {
    expect(L.atoms.filter((a) => a.kind === 'main')).toHaveLength(22);
    expect(L.atoms).toHaveLength(30);
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, wipeouts: 0 });
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 22, wipeouts: 0 });
    expect(L.atoms.every((a, i) => main.state.atoms[i] === (a.kind === 'main'))).toBe(true);
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 30, wipeouts: 0 });
    expect(count(all, 'coffee')).toBe(1);
    for (const c of [zero, main, all]) {
      expect(count(c, 'hurt') + count(c, 'shield')).toBe(0);
      expect(count(c, 'kick')).toBe(BRASS_HITS);
      expect(count(c, 'fightChange')).toBe(1);
      expect(count(c, 'fightStart')).toBe(1);
      expect(c.state.dobok).toBe(true);
      expect(count(c, 'capsuleDrop')).toBe(1);
      expect(count(c, 'capsule')).toBe(1);
      expect(count(c, 'clear')).toBe(1);
      expect(c.state.run.ticks / SIM_HZ).toBeGreaterThan(30);
      expect(c.state.run.ticks / SIM_HZ).toBeLessThan(75);
    }
  });

  it('the bot dodges onto a tier, then jumps over it and kicks its back, from both sides', () => {
    const s = createState(L, TUNE);
    const mem = newBotMemory();
    const kicks: { rel: number; side: number }[] = [];
    let punches = 0;
    for (let i = 0; i < 60 * 180 && s.mode === 'play'; i++) {
      step(s, botStep(s, mem, L, TUNE, R.main), L, TUNE);
      if (s.events.includes('brassPunch')) punches += 1;
      if (s.events.includes('kick')) kicks.push({ rel: centreOf(s) - ROOM, side: Math.sign(centreOf(s) - (s.brass!.x + D.w / 2)) });
    }
    expect(punches).toBe(BRASS_HITS);
    expect(kicks).toHaveLength(BRASS_HITS);
    expect(kicks.map((k) => k.side)).toEqual([1, -1, 1, -1]);
  });

  it('radiation surges come at every route on the way down, and none gets through the chamber door', () => {
    for (const c of [zero, main, all]) expect(count(c, 'surge')).toBeGreaterThanOrEqual(8);
  });

  it('the same inputs always give the same run', () => {
    expect(play(R.all).state).toEqual(all.state);
  });
});

describe('the old stone before the chamber, and surges at his height (Nick, Dec 18)', () => {
  const T = VIEW.tile;
  const old = tops.filter((t) => t.x >= 170 * T && t.x < ROOM).sort((a, b) => a.x - b.x);
  const C1 = tops.find((t) => t.id === 'C1')!;
  const S5 = tops.find((t) => t.id === 'S5')!;

  it('is no longer empty: a low shelf up to a catwalk, and a low and a tall shelf before the door', () => {
    expect(old.map((t) => `${t.id}:${t.kind}:${FLOOR - t.y}`)).toEqual(['S5:shelf:52', 'C1:catwalk:96', 'S6:shelf:52', 'S7:shelf:104']);
    // The catwalk is too high to jump to from the floor, and a jump from the low shelf beside it reaches it.
    expect(FLOOR - C1.y).toBeGreaterThan(TUNE.jumpHeight);
    expect(S5.y - C1.y).toBeLessThan(TUNE.jumpHeight - 12);
    expect(C1.x - (S5.x + S5.w)).toBeLessThanOrEqual(T);
    // Gold atoms up on the catwalk and the tall shelf; nothing in the old stone is a pit or a wall.
    const up = L.atoms.filter((a) => a.kind === 'bonus' && a.x > 170 * T && a.x < ROOM);
    expect(up.map((a) => FLOOR - a.y)).toEqual([96 + 74, 96 + 74, 104 + 74]);
    expect(L.solids.filter((o) => o.kind !== 'floor' && o.kind !== 'wall' && o.x > 152 * T && o.x < ROOM - 6 * T)).toEqual([]);
  });

  /** The first surge to start with him standing still at centre x on the surface at y. */
  function firstSurge(x: number, y: number): { s: SimState; y: number } {
    const s = createState(L, TUNE);
    placePlayer(s, L, TUNE, x - W / 2, y);
    for (let i = 0; i < SIM_HZ * 4; i++) {
      step(s, NO_INPUT, L, TUNE);
      if (s.events.includes('surge')) return { s, y: s.surges[s.surges.length - 1]!.y };
    }
    throw new Error('no surge');
  }

  it('a surge runs along the surface he is on: the floor, a shelf top, the landing, the catwalk, the pipe run', () => {
    expect(firstSurge(160 * T, FLOOR).y).toBe(FLOOR);
    expect(firstSurge(S5.x + 20, S5.y).y).toBe(S5.y);
    expect(firstSurge(C1.x + 60, C1.y).y).toBe(C1.y);
    expect(firstSurge(88 * T, FLOOR - 80).y).toBe(FLOOR - 80);
    expect(firstSurge(138 * T, FLOOR - 104).y).toBe(FLOOR - 104);
  });

  it('one along the catwalk hurts him standing on it, and passes over his head on the floor below', () => {
    for (const [feet, hurts] of [[C1.y, true], [FLOOR, false]] as const) {
      const { s } = firstSurge(C1.x + 60, C1.y);
      placePlayer(s, L, TUNE, C1.x + 60 - W / 2, feet, false);
      let hit = false;
      for (let i = 0; i < SIM_HZ * 4 && s.surges.some((g) => g.y === C1.y); i++) {
        step(s, NO_INPUT, L, TUNE);
        hit ||= hurtIn(s);
      }
      expect(hit).toBe(hurts);
    }
  });

  it('on a lift a surge keeps to the floor under him', () => {
    const lift = L.lifts.find((l) => l.id === 'L2')!;
    const s = createState(L, TUNE);
    const i = L.lifts.indexOf(lift);
    placePlayer(s, L, TUNE, lift.x + lift.w / 2 - W / 2, s.lifts[i]!.y);
    let lane = -1;
    for (let k = 0; k < SIM_HZ * 4 && lane < 0; k++) {
      step(s, NO_INPUT, L, TUNE);
      if (s.lift === i && s.events.includes('surge')) lane = s.surges[s.surges.length - 1]!.y;
    }
    expect(s.lift).toBe(i);
    expect(lane).toBe(FLOOR);
  });

  it('the route over the shelves, the pipes and the catwalk meets surges up there, and still clears with no hits', () => {
    const s = createState(L, TUNE);
    const mem = newBotMemory();
    const heights = new Set<number>();
    for (let i = 0; i < 60 * 180 && s.mode === 'play'; i++) {
      step(s, botStep(s, mem, L, TUNE, ROUTES.basement.all), L, TUNE);
      if (s.events.includes('surge')) heights.add(FLOOR - s.surges[s.surges.length - 1]!.y);
    }
    expect(s.mode).toBe('cleared');
    expect([...heights].sort((a, b) => a - b)).toEqual(expect.arrayContaining([0, 52, 80, 96, 104]));
  });
});

// ---- Words, scenes, art --------------------------------------------------------------

describe('the basement’s words, scenes and art', () => {
  it('is Level 9, after the auditorium, with its own key and lines', () => {
    expect(LEVELS).toHaveLength(9);
    const entry = LEVELS[8]!;
    expect(entry.level).toBe(L);
    expect(entry).toMatchObject({ art: 'basement', intro: 'basementIntro', outro: 'ending', bestKey: BASEMENT_BEST_KEY });
    expect(BASEMENT_BEST_KEY).toBe('zornscience.level9.best.v1');
    for (const other of LEVELS.slice(0, 8)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(OBJECTIVES.basement).toBe('goalBrass');
    expect(STRINGS.en.resultsNextAuditorium).toMatch(/basement/i);
  });

  it('its captions fit', () => {
    const keys: StringKey[] = L.captions.flatMap((c) => [c.keys, c.touch]);
    keys.push('hintBrass1', 'hintBrass2', 'hintBrass3', 'hintBrass4', 'hintCapsule', 'goalBrass', 'hudHits');
    for (const lang of ['en'] as const) for (const k of keys) expect(STRINGS[lang][k].length, `${lang} ${k}`).toBeLessThanOrEqual(90);
  });

  it('scenes: two to arrive and none at the chamber door (Nick, Dec 14), long enough to read', () => {
    expect(SCENES.basementIntro).toHaveLength(2);
    expect(Object.keys(SCENES)).not.toContain('brassAwake');
    for (const p of SCENES.basementIntro) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
    // The device stays in the classroom (Nick, Dec 12): nothing in the basement's words mentions it.
    for (const lang of ['en'] as const) {
      for (const k of ['basementIntro1', 'basementIntro2', 'goalBrass', 'hintCapsule', 'canvasLabelBasement'] as const) {
        expect(STRINGS[lang][k], `${lang} ${k}`).not.toMatch(/device|aparato|box|caja|station|estaci/i);
      }
    }
  });

  it('the art is cut to the sizes the rules use', () => {
    const size = (k: keyof typeof BASEMENT_FRAMES): [number, number] => [BASEMENT_FRAMES[k][3] / 2, BASEMENT_FRAMES[k][4] / 2];
    expect(size('bs-brass-stand')[1]).toBe(D.h);
    expect(size('bs-capsule')).toEqual([CAPSULE.w, CAPSULE.h]);
    // No warning art: the hatch rattle and the target mark were left out of the cut.
    expect(Object.keys(BASEMENT_FRAMES).some((k) => /rattle|mark|target/.test(k))).toBe(false);
  });
});

describe('the campaign into the basement', () => {
  it('Next level carries lives and score from the auditorium into the basement, the last level, and its awakening plays mid-level', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 7 });
    const clear = (pick: 'zero' | 'main' | 'all'): void => {
      const mem = newBotMemory();
      const route = ROUTES[game.level.id][pick];
      for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
      expect(game.phase).toBe('outro');
      game.skipScene();
      if (game.phase === 'outro') readScene(game);
      // The last level has no results card: its ending goes back to the title.
      expect(game.phase).toBe(game.hasNext ? 'results' : 'ended');
    };
    expect(game.level.id).toBe('auditorium');
    clear('main');
    expect(game.hasNext).toBe(true);
    const carry = game.campaign.carry;
    expect(game.nextLevel()).toBe(true);
    expect(game.level).toBe(L);
    expect(game.sim).toEqual(createState(L, TUNE, carry, game.campaign.atoms));
    clear('all');
    expect(game.result).toMatchObject({ atoms: 30, total: 30, gold: true });
    expect(JSON.parse(storage.data.get(BASEMENT_BEST_KEY)!)).toMatchObject({ atoms: 30 });
    expect(game.hasNext).toBe(false);
    expect(game.nextLevel()).toBe(false);
  });

  it('with between-level scenes off: no exit or arrival scenes mid-campaign, but the awakening and the ending still play', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 7, betweenScenes: false });
    expect(game.level.id).toBe('auditorium');
    expect(game.scene).toBeNull(); // no auditorium arrival scene
    const mem = newBotMemory();
    for (let i = 0; i < 60 * 240 && game.phase !== 'results'; i++) {
      if (game.phase === 'stage') game.dismissStageCard();
      game.step(botStep(game.sim, mem, game.level, TUNE, ROUTES.auditorium.main));
    }
    expect(game.phase).toBe('results'); // straight from the exit to the results card
    expect(game.nextLevel()).toBe(true);
    expect(game.level).toBe(L);
    expect(game.scene).toBeNull(); // no basement arrival scene
    const mem2 = newBotMemory();
    let scenes = 0;
    for (let i = 0; i < 60 * 240 && game.phase !== 'outro'; i++) {
      if (game.phase === 'intro') {
        scenes += 1;
        game.skipScene();
        continue;
      }
      game.step(botStep(game.sim, mem2, game.level, TUNE, ROUTES.basement.main));
    }
    expect(scenes).toBe(0); // no scene at the chamber door
    expect(game.scene?.id).toBe('ending'); // the last level's exit scene still plays
  });

  it('the opening still plays before the first level with between-level scenes off', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, betweenScenes: false });
    expect(game.scene).toMatchObject({ id: 'intro', panel: 0 });
  });

  it('with scenes on, nothing stops play at the chamber door: he walks straight in to the fight (Nick, Dec 14)', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 8 });
    expect(game.scene).toMatchObject({ id: 'basementIntro', panel: 0 });
    game.skipScene();
    for (let i = 0; i < 600 && game.phase !== 'play'; i++) game.step(NO_INPUT);
    expect(game.phase).toBe('play');
    placePlayer(game.sim, L, TUNE, ROOM - 30, TL.y);
    let woke = false;
    for (let i = 0; i < 120; i++) {
      game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
      woke ||= game.sim.brassWoke;
      expect(game.phase).toBe('play');
    }
    expect(woke).toBe(true);
    expect(game.scene).toBeNull();
  });
});
