import { describe, expect, it } from 'vitest';
import { ROUTE_ALL, ROUTE_MAIN, ROUTE_ZERO, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { DOORWAY, LEVEL, coffeeRect, flameRect, gogglesRect, plumeRect, solidById, spillRect, type Rect, type Solid } from '../src/level';
import { measureJump, measureReach } from '../src/measure';
import { createState, step, ventFrames, type SimEvent, type SimState } from '../src/sim';
import { TUNE, VIEW } from '../src/tunables';

const T = VIEW.tile;
const H = TUNE.playerHeight;
const FULL = measureJump(TUNE, Infinity).apex;
const TAP = measureJump(TUNE, 1).apex;

const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const furniture = LEVEL.solids.filter((s) => s.kind !== 'floor' && s.kind !== 'wall');

/** The highest surface directly under a point. */
function surfaceUnder(x: number, y: number): Solid {
  const under = LEVEL.solids.filter((s) => s.x <= x && s.x + s.w >= x && s.y > y).sort((a, b) => a.y - b.y);
  return under[0]!;
}

describe('Level 1 layout', () => {
  it('uses the 16 px grid and fits the view height', () => {
    expect(LEVEL.height).toBe(VIEW.height);
    expect(LEVEL.width % T).toBe(0);
    for (const s of furniture) {
      expect(s.x % T, s.id).toBe(0);
      expect(s.w % T, s.id).toBe(0);
      expect((LEVEL.floorY - s.y) % T, s.id).toBe(0);
    }
  });

  it('has eight beats in order across the whole level', () => {
    expect(LEVEL.beats).toHaveLength(9);
    expect(LEVEL.beats[0]).toBe(0);
    expect(LEVEL.beats[8]).toBe(LEVEL.width);
    for (let i = 1; i < LEVEL.beats.length; i++) expect(LEVEL.beats[i]!).toBeGreaterThan(LEVEL.beats[i - 1]!);
  });

  it('has 40 uniquely named atoms: 25 on the main route and 15 on detours', () => {
    expect(LEVEL.atoms).toHaveLength(40);
    expect(new Set(LEVEL.atoms.map((a) => a.id)).size).toBe(40);
    expect(LEVEL.atoms.filter((a) => a.kind === 'main')).toHaveLength(25);
    expect(LEVEL.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(15);
  });

  it('spreads them over the beats: 4/0, 3/2, 3/2, 3/3, then 3/2 in each of the last four', () => {
    const perBeat = [1, 2, 3, 4, 5, 6, 7, 8].map((beat) => {
      const here = LEVEL.atoms.filter((a) => a.beat === beat);
      return [here.filter((a) => a.kind === 'main').length, here.filter((a) => a.kind === 'bonus').length];
    });
    expect(perBeat).toEqual([[4, 0], [3, 2], [3, 2], [3, 3], [3, 2], [3, 2], [3, 2], [3, 2]]);
    for (const a of LEVEL.atoms) {
      expect(a.x, a.id).toBeGreaterThanOrEqual(LEVEL.beats[a.beat - 1]!);
      expect(a.x, a.id).toBeLessThan(LEVEL.beats[a.beat]!);
    }
  });

  it('every atom floats a short hop above a surface: walking passes under it, a tap reaches it', () => {
    const half = TUNE.atomHalf;
    for (const a of LEVEL.atoms) {
      const box = { x: a.x - half, y: a.y - half, w: half * 2, h: half * 2 };
      expect(LEVEL.solids.some((s) => overlaps(box, s)), a.id).toBe(false);
      const ground = surfaceUnder(a.x, a.y);
      const bottom = ground.y - (a.y + half); // gap from the surface to the atom's lower edge
      expect(bottom, a.id).toBeGreaterThan(H); // a standing player's head is below it
      expect(bottom, a.id).toBeLessThan(H + TAP - 4); // a tap hop reaches it with room to spare
      // Main atoms are over the floor; detour atoms are up on ledges.
      expect(ground.kind, a.id).toBe(a.kind === 'main' ? 'floor' : 'ledge');
      // Nothing overhead stops the hop.
      const hop = { x: a.x - TUNE.playerWidth / 2, y: ground.y - H - TAP, w: TUNE.playerWidth, h: TAP };
      expect(LEVEL.solids.some((s) => overlaps(hop, s)), a.id).toBe(false);
    }
  });

  it('no climb on the ground route is more than three tiles, about 20 px inside a full jump', () => {
    for (const s of furniture.filter((x) => x.kind !== 'ledge')) {
      expect(LEVEL.floorY - s.y, s.id).toBeLessThanOrEqual(3 * T);
    }
    expect(FULL - 3 * T).toBeGreaterThan(19.9);
  });

  it('every jump between surfaces is inside the measured standing reach', () => {
    const jumps: [string, string][] = [
      ['S2', 'T2'],
      ['T3', 'T4'],
      ['T4', 'SH1'],
      ['T5', 'SH2'],
      ['C1', 'SH3'],
      ['SH3', 'SH4'],
      ['SH4', 'SH5'],
      ['T9', 'SH7'],
      ['S4', 'T10'],
      ['T11', 'T12'],
      ['T12', 'T13'],
      ['C3', 'SH8'],
      ['T15', 'T16'],
      ['C4', 'SH10'],
      ['T8', 'SH6'],
    ];
    for (const [fromId, toId] of jumps) {
      const from = solidById(LEVEL, fromId);
      const to = solidById(LEVEL, toId);
      const gap = to.x - (from.x + from.w);
      const rise = from.y - to.y;
      expect(gap, `${fromId} to ${toId}`).toBeGreaterThanOrEqual(0);
      expect(rise, `${fromId} to ${toId}`).toBeLessThanOrEqual(3 * T);
      const reach = measureReach(TUNE, rise, 'standing');
      expect(reach - gap, `${fromId} to ${toId} spare reach`).toBeGreaterThanOrEqual(30);
    }
  });

  it('ledges leave room to walk underneath', () => {
    for (const s of furniture.filter((x) => x.kind === 'ledge')) {
      expect(LEVEL.floorY - (s.y + s.h), s.id).toBeGreaterThanOrEqual(H + 8);
    }
  });

  it('a ledge he would stand level with starts three tiles clear of the furniture below it', () => {
    // Standing on a table or counter puts his head above a ledge's underside,
    // so the ledge must not overhang it: he could not walk along the top, or
    // jump up onto it from the floor beneath the ledge.
    for (const ledge of furniture.filter((x) => x.kind === 'ledge')) {
      const underside = LEVEL.floorY - (ledge.y + ledge.h);
      for (const s of furniture.filter((x) => x.kind !== 'ledge' && LEVEL.floorY - x.y + H > underside)) {
        const gap = Math.max(ledge.x - (s.x + s.w), s.x - (ledge.x + ledge.w));
        expect(gap, `${ledge.id} and ${s.id}`).toBeGreaterThanOrEqual(3 * T);
      }
    }
  });

  it('a full jump from the highest ledge stays inside the view', () => {
    const top = Math.min(...furniture.map((s) => s.y));
    expect(top - H - FULL).toBeGreaterThan(0);
  });

  it('every vent is taller than any jump that could cross it', () => {
    for (const v of LEVEL.vents) {
      // The highest take-off beside this vent: the floor, or a table next to it.
      const beside = furniture.filter((s) => s.kind !== 'ledge' && s.x + s.w >= v.x - 2 * T && s.x <= v.x + v.w + 2 * T);
      const takeoff = Math.max(0, ...beside.map((s) => LEVEL.floorY - s.y));
      expect(v.plumeHeight, v.id).toBeGreaterThan(takeoff + FULL);
      // And a ledge above it is out of the plume's reach.
      const p = plumeRect(LEVEL, v);
      for (const ledge of furniture.filter((s) => s.kind === 'ledge' && s.x < p.x + p.w && s.x + s.w > p.x)) {
        expect(p.y, `${v.id} under ${ledge.id}`).toBeGreaterThanOrEqual(ledge.y + ledge.h);
      }
    }
  });

  it('the first vent is on open floor with a marked place to wait and watch', () => {
    const v = LEVEL.vents[0]!;
    const zone = v.waitZone!;
    const plume = plumeRect(LEVEL, v);
    expect(plume.x - (zone.x + zone.w)).toBeGreaterThanOrEqual(2 * T);
    expect(furniture.some((s) => s.x < v.x + v.w + 3 * T && s.x + s.w > zone.x - T)).toBe(false);
    // A player stopping from full speed needs under 6 px.
    expect((TUNE.maxSpeed * TUNE.maxSpeed) / (2 * TUNE.groundDecel)).toBeLessThan(6);
  });

  it('threats are introduced one at a time, in the plan’s order', () => {
    const firstVent = LEVEL.vents[0]!.x;
    const firstCart = Math.min(...LEVEL.projectors.map((p) => p.xMin));
    const beat = (x: number): number => LEVEL.beats.findIndex((b, i) => x >= b && x < LEVEL.beats[i + 1]!) + 1;
    expect(beat(firstVent)).toBe(2);
    expect(beat(firstCart)).toBe(3);
    expect(LEVEL.vents.every((v) => v.x >= LEVEL.beats[1]!)).toBe(true); // beat 1 is safe
    // No vent sits inside the first cart's lane; the first overlap is in beat 4.
    const lanes = LEVEL.projectors;
    const inLane = (x: number): number => lanes.findIndex((p) => x >= p.xMin && x < p.xMax);
    expect(LEVEL.vents.filter((v) => inLane(v.x) === 0)).toHaveLength(0);
    const combined = LEVEL.vents.filter((v) => inLane(v.x) >= 0);
    expect(combined.length).toBeGreaterThanOrEqual(1);
    expect(beat(combined[0]!.x)).toBe(4);
  });

  it('two checkpoints split the level into three stretches, none much over 40% of it', () => {
    expect(LEVEL.checkpoints).toHaveLength(2);
    expect(LEVEL.checkpoint).toEqual(LEVEL.checkpoints[0]);
    const stops = [0, ...LEVEL.checkpoints.map((c) => c.x), LEVEL.width];
    for (let i = 1; i < stops.length; i++) {
      const share = (stops[i]! - stops[i - 1]!) / LEVEL.width;
      expect(share, `stretch ${i}`).toBeGreaterThan(0.2);
      expect(share, `stretch ${i}`).toBeLessThan(0.45);
    }
  });

  it('each checkpoint puts him back on clear floor with nothing dangerous in reach', () => {
    for (const c of LEVEL.checkpoints) {
      expect(c.spawnX).toBeGreaterThanOrEqual(c.x);
      const body = { x: c.spawnX, y: LEVEL.floorY - H, w: TUNE.playerWidth, h: H };
      expect(furniture.some((s) => overlaps(body, s))).toBe(false);
      const near = (x: number, w: number): boolean => x < c.spawnX + TUNE.playerWidth + 4 * T && x + w > c.spawnX - 4 * T;
      expect(LEVEL.vents.some((v) => near(v.x, v.w))).toBe(false);
      expect(LEVEL.spills.some((s) => near(s.x, s.w))).toBe(false);
      expect(LEVEL.burners.some((b) => near(b.x, 0))).toBe(false);
      expect(LEVEL.staticlings.some((z) => near(z.xMin, z.xMax - z.xMin))).toBe(false);
      expect(LEVEL.projectors.some((p) => near(p.xMin, p.xMax - p.xMin))).toBe(false);
      // A cart ahead only wakes once the respawned player moves on.
      expect(LEVEL.projectors.filter((p) => p.xMin > c.spawnX).every((p) => p.wakeX > c.spawnX + TUNE.playerWidth / 2)).toBe(true);
    }
    // The attendance station comes before the first cart.
    expect(LEVEL.projectors.every((p) => p.xMin > LEVEL.checkpoint.spawnX + 6 * T)).toBe(true);
  });

  it('the first thrower arrives after the tutorial table, with spills and burners in beat 6', () => {
    const beat = (x: number): number => LEVEL.beats.findIndex((b, i) => x >= b && x < LEVEL.beats[i + 1]!) + 1;
    expect(Math.min(...LEVEL.staticlings.map((z) => beat(z.xMin)))).toBe(1);
    expect(LEVEL.staticlings.find((z) => z.xMin === Math.min(...LEVEL.staticlings.map((enemy) => enemy.xMin)))!.throws).toBe('stopper');
    expect(Math.min(...LEVEL.spills.map((s) => beat(s.x)))).toBe(6);
    expect(Math.min(...LEVEL.burners.map((b) => beat(b.x)))).toBe(6);
    // The first ordinary patrol in beat 5 is alone on open floor with room to stand and watch on both sides.
    const first = LEVEL.staticlings[0]!;
    expect(first.y).toBe(LEVEL.floorY);
    expect(furniture.some((s) => s.x < first.xMax + 4 * T && s.x + s.w > first.xMin - 4 * T)).toBe(false);
    // The second checkpoint stands after the last Staticling of beat 5 and before the first spill.
    const second = LEVEL.checkpoints[1]!;
    const firstSpill = Math.min(...LEVEL.spills.map((s) => s.x));
    expect(Math.max(...LEVEL.staticlings.filter((z) => beat(z.xMin) === 5).map((z) => z.xMax))).toBeLessThan(second.x);
    expect(firstSpill).toBeGreaterThan(second.spawnX);
    // Running from the stamp to the puddle takes less time than the station's line lasts,
    // so the jump instruction takes the lane from it: after the stamp has had a moment,
    // and at least 0.6 s of running before the puddle.
    const hint = LEVEL.captions.find((c) => c.keys === 'hintSpill')!;
    expect(hint.touch).toBe('hintSpill');
    expect(hint.takesOver).toEqual(['toastCheckpoint2']);
    expect(hint.to).toBeGreaterThan(firstSpill);
    const run = (px: number): number => px / TUNE.maxSpeed;
    expect(run(firstSpill - TUNE.playerWidth / 2 - hint.from)).toBeGreaterThanOrEqual(0.6);
    expect(run(hint.from - second.x)).toBeGreaterThanOrEqual(0.5);
  });

  it('every Staticling has a beat on one surface, with room on it to walk', () => {
    for (const z of LEVEL.staticlings) {
      expect(z.xMax - z.xMin, z.id).toBeGreaterThanOrEqual(5 * T);
      expect(z.startX, z.id).toBeGreaterThanOrEqual(z.xMin);
      expect(z.startX + TUNE.staticWidth, z.id).toBeLessThanOrEqual(z.xMax);
      const under = LEVEL.solids.filter((s) => s.y === z.y && s.x <= z.xMin && s.x + s.w >= z.xMax);
      expect(under, z.id).toHaveLength(1);
      // Nothing solid stands in its way.
      const sweep = { x: z.xMin, y: z.y - TUNE.staticHeight, w: z.xMax - z.xMin, h: TUNE.staticHeight };
      expect(furniture.some((s) => overlaps(sweep, s)), z.id).toBe(false);
    }
  });

  it('a Staticling or a spill on the floor is never under a shelf, so it can always be jumped', () => {
    const ledges = furniture.filter((s) => s.kind === 'ledge');
    const clear = (x: number, w: number, id: string): void => {
      for (const l of ledges) expect(l.x < x + w + T && l.x + l.w > x - T, `${id} under ${l.id}`).toBe(false);
    };
    for (const z of LEVEL.staticlings.filter((s) => s.y === LEVEL.floorY)) clear(z.xMin, z.xMax - z.xMin, z.id);
    for (const s of LEVEL.spills) clear(s.x, s.w, s.id);
  });

  it('spills are two or three tiles wide, on open floor or filling the gap between two tables', () => {
    for (const sp of LEVEL.spills) {
      expect([2 * T, 3 * T], sp.id).toContain(sp.w);
      const r = spillRect(LEVEL, TUNE, sp);
      expect(furniture.some((s) => overlaps({ ...r, y: r.y - 8, h: 8 }, s)), sp.id).toBe(false);
      // Room to land beyond it: a tile of plain floor, or a table to land on.
      const beyond = furniture.filter((s) => s.kind !== 'ledge' && s.x >= sp.x + sp.w && s.x < sp.x + sp.w + T);
      for (const s of beyond) expect(LEVEL.floorY - s.y, `${sp.id} then ${s.id}`).toBeLessThanOrEqual(2 * T);
    }
  });

  it('every burner stands on a table with room to stand and wait on its near side', () => {
    for (const b of LEVEL.burners) {
      const on = furniture.find((s) => s.y === b.baseY && s.x < b.x && s.x + s.w > b.x)!;
      expect(on, b.id).toBeDefined();
      expect(on.kind, b.id).toBe('table');
      const f = flameRect(TUNE, b);
      expect(f.x - on.x, `${b.id} near side`).toBeGreaterThanOrEqual(TUNE.playerWidth + 12);
      expect(on.x + on.w - (f.x + f.w), `${b.id} far side`).toBeGreaterThanOrEqual(0);
      // The flame is lower than a full jump from its own table, and clear of any shelf.
      expect(TUNE.burnerFlameHeight).toBeLessThan(FULL - 16);
      expect(furniture.some((s) => s.kind === 'ledge' && overlaps({ ...f, y: f.y - H - FULL, h: H + FULL }, s)), b.id).toBe(false);
    }
  });

  it('each cart lane runs between two pieces of furniture and its cart starts in view of the wake line', () => {
    for (const p of LEVEL.projectors) {
      expect(furniture.some((s) => s.kind !== 'ledge' && s.x + s.w === p.xMin), `${p.id} left end`).toBe(true);
      expect(furniture.some((s) => s.kind !== 'ledge' && s.x === p.xMax), `${p.id} right end`).toBe(true);
      expect(p.startX).toBeGreaterThanOrEqual(p.xMin);
      expect(p.startX + TUNE.projectorWidth).toBeLessThanOrEqual(p.xMax);
      // Furniture at both ends is taller than the cart: standing on it is safe.
      for (const s of furniture.filter((x) => x.kind !== 'ledge' && (x.x + x.w === p.xMin || x.x === p.xMax))) {
        expect(LEVEL.floorY - s.y, s.id).toBeGreaterThan(TUNE.projectorHeight);
      }
      // Standing at the wake line, the parked cart is on screen (view centre leads by the look-ahead).
      const viewRight = p.wakeX + TUNE.cameraLookAhead + VIEW.width / 2;
      expect(p.startX + TUNE.projectorWidth, p.id).toBeLessThan(viewRight);
      expect(p.wakeX).toBeLessThan(p.xMin);
    }
  });

  it('one pair of Safety Goggles, among the prep area Staticlings; Coffee on the counter before the combined lane', () => {
    expect(LEVEL.goggles).toHaveLength(1);
    expect(LEVEL.proteins).toHaveLength(1);
    const g = gogglesRect(LEVEL.goggles[0]!);
    const c = coffeeRect(LEVEL.coffee!);
    const c1 = solidById(LEVEL, 'C1');
    const [, p2] = LEVEL.projectors;
    // Between the first two of the prep area's Staticlings (Nick, Dec 18: where the enemies are thickest).
    const z1 = LEVEL.staticlings.find((z) => z.id === 'Z1')!;
    const z9 = LEVEL.staticlings.find((z) => z.id === 'Z9')!;
    expect(g.x + g.w / 2).toBeGreaterThan(z1.xMin);
    expect(g.x + g.w / 2).toBeLessThan(z9.xMax);
    // Goggles are at body height on the floor: walking through picks them up.
    expect(g.y + g.h).toBeGreaterThan(LEVEL.floorY - H);
    expect(g.y + g.h).toBeLessThanOrEqual(LEVEL.floorY);
    // The protein bar is well away from them.
    expect(Math.abs(LEVEL.proteins[0]!.x - LEVEL.goggles[0]!.x)).toBeGreaterThan(100 * T);

    expect(c.x).toBeGreaterThanOrEqual(c1.x);
    expect(c.x + c.w).toBeLessThanOrEqual(c1.x + c1.w);
    expect(c1.x + c1.w).toBe(p2!.xMin);
    // The mug is a hop above the counter: walking under it leaves it there.
    expect(c1.y - (c.y + c.h)).toBeGreaterThan(H);
    expect(c1.y - (c.y + c.h)).toBeLessThan(H + TAP - 4);
    // That lane is the one with a vent in it.
    expect(LEVEL.vents.some((v) => v.x >= p2!.xMin && v.x < p2!.xMax)).toBe(true);
  });

  it('the exit is past the last hazard with clear floor in front of it', () => {
    const lastHazard = Math.max(...LEVEL.vents.map((v) => v.x + v.w), ...LEVEL.projectors.map((p) => p.xMax));
    expect(LEVEL.exit.x).toBeGreaterThan(lastHazard);
    expect(LEVEL.exit.y + LEVEL.exit.h).toBe(LEVEL.floorY);
    expect(LEVEL.exit.x + LEVEL.exit.w).toBeLessThanOrEqual(LEVEL.width);
  });

  it('captions cover the whole level without gaps', () => {
    for (let i = 1; i < LEVEL.captions.length; i++) expect(LEVEL.captions[i]!.from).toBe(LEVEL.captions[i - 1]!.to);
    expect(LEVEL.captions[0]!.from).toBe(-Infinity);
    expect(LEVEL.captions[LEVEL.captions.length - 1]!.to).toBe(Infinity);
  });
});

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
  longestWait: number;
}

function play(route: BotRoute): Clear {
  const state = createState(LEVEL, TUNE);
  const mem = newBotMemory();
  const events: Clear['events'] = [];
  let still = 0;
  let longestWait = 0;
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    const input = botStep(state, mem, LEVEL, TUNE, route);
    still = input.dir === 0 ? still + 1 : 0;
    longestWait = Math.max(longestWait, still);
    step(state, input, LEVEL, TUNE);
    for (const event of state.events) events.push({ tick: state.tick, event, atoms: state.atomCount });
  }
  return { state, events, longestWait };
}

describe('scripted clears of the real level', () => {
  const zero = play(ROUTE_ZERO);
  const main = play(ROUTE_MAIN);
  const all = play(ROUTE_ALL);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: the exit works with nothing collected', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, score: 0, lives: 3, wipeouts: 0 });
    expect(only(zero, 'atom')).toHaveLength(0);
    expect(only(zero, 'coffee')).toHaveLength(1);
    expect(only(zero, 'shield')).toHaveLength(0);
  });

  it('main route without Coffee: 25 atoms, 2,500 points, no extra life (100 atoms make one)', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 25, score: 2500, lives: 3, wipeouts: 0 });
    expect(main.state.coffee.available).toBe(true); // the mug was left on its counter
    expect(only(main, 'extraLife')).toEqual([]); // one level alone never reaches the 100 atoms of an extra life
    const collected = LEVEL.atoms.filter((_, i) => main.state.atoms[i]);
    expect(collected.every((a) => a.kind === 'main')).toBe(true);
  });

  it('all 40: 4,000 points, nothing missed, still short of the 100 for an extra life', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 40, score: 4000, lives: 3, wipeouts: 0 });
    expect(all.state.atoms.every(Boolean)).toBe(true);
    expect(only(all, 'extraLife')).toEqual([]); // one level alone never reaches the 100 atoms of an extra life
    expect(only(all, 'atom')).toHaveLength(40);
  });

  it('none of them took a hit: no goggles spent, no segment lost, no life lost', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'wipeout')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
      // Any goggles picked up on the way are still on at the exit.
      expect(c.state.goggles.available.every(Boolean) || c.state.goggles.worn).toBe(true);
    }
  });

  it('each passes both checkpoints once and rings the bell once, at the exit', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'checkpoint')).toHaveLength(2);
      expect(c.state.checkpointAt).toBe(1);
      expect(only(c, 'bell')).toHaveLength(1);
      expect(c.events[c.events.length - 1]!.event).toBe('clear');
      expect(c.events[c.events.length - 2]!.event).toBe('bell');
      expect(c.state.checkpoint).toBe(true);
    }
  });

  it('a practised run takes about a minute, and no wait is longer than two vent cycles', () => {
    const len = ventFrames(TUNE);
    const cycle = len.safe + len.warn + len.active;
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / 60).toBeGreaterThan(45);
      expect(c.state.run.ticks / 60).toBeLessThan(75);
      expect(c.longestWait).toBeLessThan(cycle * 2);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(ROUTE_ALL);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });

  it('the bell rings on its own at 3:00 for a player still in the lab', () => {
    expect(TUNE.bellTime).toBe(180);
    const state = createState(LEVEL, TUNE);
    const ticks: number[] = [];
    for (let i = 0; i < 60 * 185; i++) {
      // Shuffle left and right at the entrance.
      step(state, { dir: i % 120 < 60 ? 1 : -1, jumpHeld: false, jumpPressed: false }, LEVEL, TUNE);
      if (state.events.includes('bell')) ticks.push(state.run.ticks);
    }
    expect(ticks).toEqual([180 * 60]);
    expect(state.mode).toBe('play');
  });
});

describe('the doorways between the rooms', () => {
  const doorways = LEVEL.decor!.doorways;
  const dark = doorways[doorways.length - 1]!;

  it('the dark classroom starts right at the edge of its doorway wall', () => {
    expect(LEVEL.cool!.from).toBe(dark + DOORWAY.wall / 2);
  });

  for (const cx of doorways) {
    it(`he walks under the wall at ${cx} px but a jump there bonks its head`, () => {
      const state = createState(LEVEL, TUNE);
      const p = state.player;
      p.x = cx - TUNE.playerWidth / 2;
      p.prevX = p.x;
      p.y = LEVEL.floorY - TUNE.playerHeight;
      p.prevY = p.y;
      let top = p.y;
      let bonked = false;
      for (let i = 0; i < 60; i++) {
        step(state, { dir: 0, jumpHeld: true, jumpPressed: i === 0 }, LEVEL, TUNE);
        top = Math.min(top, p.y);
        bonked ||= state.events.includes('bonk');
      }
      expect(bonked).toBe(true);
      expect(top).toBeGreaterThanOrEqual(LEVEL.floorY - DOORWAY.head);
    });

    it(`he can't jump over or into the wall at ${cx} px`, () => {
      const state = createState(LEVEL, TUNE);
      const p = state.player;
      p.x = cx - 60;
      p.prevX = p.x;
      p.y = LEVEL.floorY - TUNE.playerHeight;
      p.prevY = p.y;
      const wallLeft = cx - DOORWAY.wall / 2;
      for (let i = 0; i < 120; i++) {
        step(state, { dir: 1, jumpHeld: true, jumpPressed: i % 40 === 0 }, LEVEL, TUNE);
        // His box never overlaps the wall over the doorway.
        const inside = p.y < LEVEL.floorY - DOORWAY.head && p.x + TUNE.playerWidth > wallLeft + 1e-6 && p.x < wallLeft + DOORWAY.wall - 1e-6;
        expect(inside).toBe(false);
      }
      // Walking on, he still goes through the doorway.
      for (let i = 0; i < 120; i++) step(state, { dir: 1, jumpHeld: false, jumpPressed: false }, LEVEL, TUNE);
      expect(p.x).toBeGreaterThan(cx + DOORWAY.wall / 2);
    });
  }
});
