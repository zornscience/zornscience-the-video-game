import { describe, expect, it } from 'vitest';
import { GYM_TRACK, ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS, textWidth } from '../src/font';
import { BIN, HOOP_RIM, ROOM, binCentre } from '../src/gymart';
import { createGags, stepGags, type GagEvent } from '../src/gags';
import { Game, SCENES } from '../src/game';
import { BALCONY, GYM, GYM_WORDS, PULL, RETICLE, RUNNER, SAFE_BOX, SPAN_TILES, TIER, TRACK } from '../src/gym';
import { GYM_FRAMES } from '../src/gympack';
import * as gymart from '../src/gymart';
import {
  ballAge,
  ballLandings,
  ballRect,
  ballSprite,
  binRimY,
  ballSpan,
  launcherWarning,
  ledgeRect,
  reticleLit,
  safeBoxes,
  type BallLauncherDef,
  type Level,
  type Rect,
} from '../src/level';
import { LEVELS } from '../src/levels';
import { OBJECTIVES } from '../src/objectives';
import { OFFICE } from '../src/office';
import { NO_INPUT, createState, exitLocked, hazardTouched, step, type SimEvent, type SimState } from '../src/sim';
import { GYM_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { SIM_HZ, TUNE, VIEW, frames } from '../src/tunables';
import { memoryStorage, readScene } from './helpers';

const T = VIEW.tile;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FLOOR = GYM.floorY;
const launchers = GYM.launchers!;
const tops = GYM.tops!;
const PERIOD = frames(TUNE.ballPeriod);
const overlaps = (a: Rect, b: Rect | null): boolean => b !== null && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** His body standing with its left edge at x on a surface whose top is y. */
const body = (x: number, y: number): Rect => ({ x, y: y - H, w: W, h: H });
/** The launchers, one entry per span: twins share one. */
const spans = [...new Set(launchers.map((l) => l.x))].map((x) => launchers.filter((l) => l.x === x));
const boxCentres = (def: BallLauncherDef): number[] => safeBoxes(TUNE).map((d) => def.x + def.dir * d);
const ringCentres = (def: BallLauncherDef): number[] => ballLandings(TUNE).map((l) => def.x + def.dir * l.at);
const rings = launchers.flatMap((def) => ringCentres(def).map((c) => ({ x: c - RETICLE / 2, w: RETICLE })));
const ballHits = (b: Rect, tick: number): boolean => launchers.some((def) => overlaps(b, ballRect(def, TUNE, FLOOR, tick)));

/** The gym with nothing in it that moves but what a test asks for. */
function bare(keep: { launchers?: boolean; staticlings?: boolean } = {}): Level {
  return { ...GYM, launchers: keep.launchers ? GYM.launchers : [], staticlings: keep.staticlings ? GYM.staticlings : [] };
}

function put(state: SimState, x: number, feetY: number): void {
  const p = state.player;
  Object.assign(p, { x, prevX: x, y: feetY - H, prevY: feetY - H, vx: 0, vy: 0, grounded: true });
}

// ---- The ball ------------------------------------------------------------------------

describe('the ball launcher', () => {
  const def: BallLauncherDef = { id: 'test', x: 1000, dir: -1, offset: 0 };

  it('a 2.5 s flight over a 320 px span, fired every 3 s: two landings 128 px apart, the bin 128 px on, two safe boxes between', () => {
    expect(ballSpan(TUNE)).toBe(SPAN_TILES * T);
    expect(ballLandings(TUNE)).toEqual([
      { at: 64, t: 0.5 },
      { at: 192, t: 1.5 },
    ]);
    // The bin is where the next landing would be: every arc after the first half-arc is the same length.
    expect(ballSpan(TUNE)).toBe(192 + 128);
    expect(TUNE.ballFlight).toBe(1.5 + TUNE.ballBounce);
    expect(TUNE.ballFlight).toBeLessThan(TUNE.ballPeriod);
    expect(safeBoxes(TUNE)).toEqual([128, 256]);
  });

  it('leaves the barrel at the top of an arc, touches the floor at each landing, and comes down into the bin on an even arc', () => {
    const lower = (tick: number): number => FLOOR - (ballSprite(def, TUNE, FLOOR, tick)!.y + TUNE.ballSize);
    const centre = (tick: number): number => ballSprite(def, TUNE, FLOOR, tick)!.x + TUNE.ballSize / 2;
    const FLIGHT = frames(TUNE.ballFlight);
    expect(lower(0)).toBeCloseTo(TUNE.ballHeight, 6);
    expect(centre(0)).toBe(def.x);
    for (const land of ballLandings(TUNE)) {
      const tick = land.t * SIM_HZ;
      expect(lower(tick)).toBeCloseTo(0, 6);
      expect(centre(tick)).toBeCloseTo(def.x - land.at, 6);
    }
    // Every step it moves the same distance along the floor: nothing slows it over the bin.
    for (let tick = 1; tick < FLIGHT; tick++) expect(centre(tick - 1) - centre(tick)).toBeCloseTo(TUNE.ballSpeed / SIM_HZ, 6);
    // Its last arc is as high as the others, and it comes down at the bin's middle.
    expect(lower(FLIGHT - SIM_HZ / 2)).toBeCloseTo(TUNE.ballHeight, 6);
    expect(lower(FLIGHT - 1)).toBeLessThan(8); // one step above the floor
    expect(Math.abs(centre(FLIGHT - 1) - binCentre(def, TUNE))).toBeLessThan(3);
    // Never behind the barrel, never past the bin; then it is in the bin and hurts nobody until the next shot.
    for (let tick = 0; tick < FLIGHT; tick++) {
      expect(centre(tick)).toBeLessThanOrEqual(def.x);
      expect(centre(tick)).toBeGreaterThanOrEqual(def.x - ballSpan(TUNE));
    }
    for (let tick = FLIGHT; tick < PERIOD; tick++) expect(ballRect(def, TUNE, FLOOR, tick)).toBeNull();
    expect(ballRect(def, TUNE, FLOOR, PERIOD)).not.toBeNull();
  });

  it('the ball goes into the bin between its sides: its top is under the rim while it is still over the bin', () => {
    const cx = binCentre(def, TUNE);
    const rim = FLOOR - BIN.h;
    for (let tick = frames(TUNE.ballFlight - TUNE.ballBounce / 2); tick < frames(TUNE.ballFlight); tick++) {
      const r = ballSprite(def, TUNE, FLOOR, tick)!;
      // While any of it is below the rim it is inside the bin's sides.
      if (r.y + r.h > rim) {
        expect(r.x, `tick ${tick}`).toBeGreaterThan(cx - BIN.w / 2);
        expect(r.x + r.w, `tick ${tick}`).toBeLessThan(cx + BIN.w / 2);
      }
    }
  });

  it('going into the bin, only the part above the rim hurts, and a ball all below the rim hurts nobody', () => {
    const rim = binRimY(FLOOR);
    let hidden = 0;
    for (let tick = frames(TUNE.ballFlight - TUNE.ballBounce / 2); tick < frames(TUNE.ballFlight); tick++) {
      const drawn = ballSprite(def, TUNE, FLOOR, tick)!;
      const hurt = ballRect(def, TUNE, FLOOR, tick);
      if (drawn.y >= rim) {
        hidden += 1;
        expect(hurt, `tick ${tick}`).toBeNull();
      } else {
        expect(hurt!.y).toBe(drawn.y);
        expect(hurt!.y + hurt!.h).toBeLessThanOrEqual(rim);
      }
    }
    expect(hidden).toBeGreaterThan(0);
    // Standing on the floor just short of the bin's middle, as the last ball goes in: no hit from a hidden ball.
    const level = bare({ launchers: true });
    const b1 = level.launchers!.find((l) => l.id === 'B1')!;
    const state = createState(level, TUNE);
    put(state, binCentre(b1, TUNE) - 5 - W, FLOOR);
    const land = Math.round((((TUNE.ballFlight - b1.offset) % TUNE.ballPeriod) + TUNE.ballPeriod) % TUNE.ballPeriod * SIM_HZ);
    for (let tick = land - 4; tick <= land + 1; tick++) {
      state.tick = tick;
      const r = ballRect(b1, TUNE, FLOOR, tick);
      const touched = hazardTouched(state, level, TUNE, body(state.player.x, FLOOR));
      if (touched) expect(r && r.y + r.h <= rim, `tick ${tick}`).toBe(true);
      if (ballSprite(b1, TUNE, FLOOR, tick) && ballSprite(b1, TUNE, FLOOR, tick)!.y >= rim) expect(touched, `hidden at ${tick}`).toBeNull();
    }
  });

  it('every bin stands on bare floor, with no bleacher or balcony over it', () => {
    for (const l of launchers) {
      const cx = binCentre(l, TUNE);
      const bin = { x: cx - BIN.w / 2, y: FLOOR - BIN.h - 120, w: BIN.w, h: BIN.h + 120 };
      for (const t of tops.filter((t) => t.kind === 'tier' || t.kind === 'balcony')) expect(overlaps(bin, { x: t.x, y: t.y, w: t.w, h: FLOOR - t.y }), `${l.id} bin under ${t.id}`).toBe(false);
    }
  });

  it('its place is a formula of the clock alone: a respawn does not move it', () => {
    const state = createState(GYM, TUNE);
    // Stand him on B1's first ring: a ball comes down on him.
    const b1 = launchers[0]!;
    put(state, ringCentres(b1)[0]! - W / 2, FLOOR);
    const seen: SimEvent[] = [];
    for (let i = 0; i < 600; i++) {
      step(state, NO_INPUT, GYM, TUNE);
      seen.push(...state.events);
      expect(state.tick).toBe(i + 1);
    }
    expect(seen).toContain('hurt');
    expect(ballAge(b1, TUNE, state.tick)).toBeCloseTo(((600 / SIM_HZ + b1.offset) % TUNE.ballPeriod), 6);
  });

  it('the warning frame and each ring light at least 0.6 s ahead, and only then', () => {
    const lead = frames(TUNE.ballWarn);
    for (const l of launchers) {
      for (let tick = 0; tick < 2 * PERIOD; tick++) {
        // The next shot is `until` steps away.
        const until = Math.round((TUNE.ballPeriod - ballAge(l, TUNE, tick)) * SIM_HZ) % PERIOD;
        expect(launcherWarning(l, TUNE, tick), `${l.id} ${tick}`).toBe(until > 0 && until <= lead);
        ballLandings(TUNE).forEach((land, i) => {
          const away = Math.round((((land.t - ballAge(l, TUNE, tick)) % TUNE.ballPeriod) + TUNE.ballPeriod) % TUNE.ballPeriod * SIM_HZ);
          if (away >= 1 && away <= lead) expect(reticleLit(l, TUNE, tick, i), `${l.id} ring ${i} ${tick}`).toBe(true);
          if (away > lead) expect(reticleLit(l, TUNE, tick, i)).toBe(false);
        });
      }
    }
  });

  it('a ball hurts: one touch is a hit', () => {
    const state = createState(GYM, TUNE);
    const b1 = launchers[0]!;
    const tick = SIM_HZ * (((0.5 - b1.offset) % TUNE.ballPeriod) + TUNE.ballPeriod) % (PERIOD);
    state.tick = tick;
    expect(hazardTouched(state, GYM, TUNE, body(ringCentres(b1)[0]! - W / 2, FLOOR))).not.toBeNull();
  });
});

/** Cross every span box to box from every start time. `overhead`: leave each box as a ball passes over it. `landed`: as a ball lands on the ring behind. Returns the hits. */
function crossings(cue: 'overhead' | 'landed'): string[] {
const hits: string[] = [];
  for (const span of spans) {
    const first = span[0]!;
    const net = first.x - ballSpan(TUNE);
    const stops = [net - 3 * T, ...boxCentres(first).reverse(), first.x + 3 * T];
    for (let start = 0; start < PERIOD; start += 7) {
      const level = bare({ launchers: true });
      const state = createState(level, TUNE);
      state.tick = start;
      put(state, stops[0]! - W / 2, FLOOR);
      let leg = 0;
      let walking = false;
      for (let i = 0; i < 20 * SIM_HZ && leg < stops.length - 1; i++) {
        const centre = state.player.x + W / 2;
        if (!walking) {
          // Go when a ball is overhead.
          const go = span.some((def) => {
            // Before the span, he goes as a ball drops into the bin by him: the next is not on its way yet.
            const last = TUNE.ballFlight - 1 / SIM_HZ;
            if (leg === 0) return Math.abs(ballAge(def, TUNE, state.tick) - last) < 0.5 / SIM_HZ;
            const r = ballRect(def, TUNE, FLOOR, state.tick);
            if (!r) return false;
            const bx = r.x + r.w / 2;
            if (cue === 'overhead') return Math.abs(bx - centre) <= 4;
            // The ring behind this box: lands at that step.
            const behind = ballLandings(TUNE).find((l) => Math.abs(def.x + def.dir * l.at - (centre - 64)) < 8);
            return behind !== undefined && Math.abs(ballAge(def, TUNE, state.tick) - behind.t) < 0.5 / SIM_HZ;
          });
          if (go) walking = true;
        } else if (centre >= stops[leg + 1]! - 2) {
          walking = false;
          leg += 1;
        }
        step(state, { dir: walking ? 1 : 0, jumpHeld: false, jumpPressed: false }, level, TUNE);
        if (state.events.includes('hurt')) {
          hits.push(`${first.id} from ${start}, leg ${leg}`);
          break;
        }
      }
      if (leg !== stops.length - 1 && !hits.some((h) => h.startsWith(`${first.id} from ${start},`))) hits.push(`${first.id} from ${start}: stuck at leg ${leg}`);
    }
  }
  return hits;
}

// ---- Layout rules (the outline's section 6) ------------------------------------------

describe('the outline’s layout rules', () => {
  it('rule 1: standing still in any safe box for 12 s is never hit, with one launcher or two, even a few px off centre', () => {
    for (const span of spans) {
      for (const c of boxCentres(span[0]!)) {
        for (const off of [-6, 0, 6]) {
          const b = body(c + off - W / 2, FLOOR);
          for (let tick = 0; tick < 12 * SIM_HZ; tick++) {
            for (const def of span) expect(overlaps(b, ballRect(def, TUNE, FLOOR, tick)), `${def.id} box ${c / T} off ${off} at ${tick}`).toBe(false);
          }
        }
      }
    }
    expect(spans.some((s) => s.length === 2)).toBe(true);
  });

  it('rule 1: the observation tier and the scoreboard balcony are safe, hanging 19 px past either edge', () => {
    for (const id of ['T4', 'BAL']) {
      const t = tops.find((o) => o.id === id)!;
      for (const x of [t.x - 19, t.x + t.w - W + 19]) {
        const b = body(x, t.y);
        for (let tick = 0; tick < 12 * SIM_HZ; tick++) expect(ballHits(b, tick), `${id} ${x}`).toBe(false);
      }
    }
  });

  it('rule 2: crossing each span box to box, leaving each box as a ball passes overhead (the cue the captions teach), is never hit', () => {
    expect(crossings('overhead')).toEqual([]);
  });

  it('the captions teach the overhead cue, at the first span and again at the twins', () => {
    for (const key of ['hintBallBoxes', 'hintTwins'] as const) {
      expect(STRINGS.en[key]).toMatch(/passes over your head/);
      expect(STRINGS.en[key]).not.toMatch(/lands behind/);
    }
  });

  it('the old cue, leaving a box as the ball lands behind you, is not safe at the twins', () => {
    const hurt = crossings('landed');
    expect(hurt.some((h) => h.startsWith('B4'))).toBe(true);
  });

  it('rule 4: no Staticling patrol on the floor overlaps a ring, a safe box or a check-in (joggers run on the track, over them)', () => {
    for (const z of GYM.staticlings) {
      if (z.y !== FLOOR) {
        expect(FLOOR - z.y, `${z.id} runs on the track`).toBe(TRACK.on);
        continue;
      }
      const patrol = { x: z.xMin, w: z.xMax + TUNE.staticWidth - z.xMin };
      const across = (x: number, w: number): boolean => patrol.x < x + w && patrol.x + patrol.w > x;
      for (const r of rings) expect(across(r.x, r.w), `${z.id} ring`).toBe(false);
      for (const def of launchers) for (const c of boxCentres(def)) expect(across(c - SAFE_BOX / 2, SAFE_BOX), `${z.id} box`).toBe(false);
      for (const c of GYM.checkpoints) expect(across(c.x - W, 2 * W), `${z.id} check-in`).toBe(false);
    }
  });

  it('rule 5: walking off the right end of any tier, the balcony or a pull-out lands outside every ring', () => {
    const level = bare();
    const stands: { id: string; x: number; y: number; w: number; ledge?: number }[] = [
      ...tops.map((t) => ({ id: t.id, x: t.x, y: t.y, w: t.w })),
      ...level.ledges.map((l, i) => ({ id: l.id, ...ledgeRect(l, 3)!, ledge: i })),
    ];
    for (const s of stands) {
      if (s.x + s.w > GYM.width - 2 * T) continue; // the last step runs to the end wall, at the door
      const state = createState(level, TUNE);
      state.ledges.forEach((l) => Object.assign(l, { phase: 3, t: 0 }));
      put(state, s.x + s.w - W - 2, s.y);
      state.player.vx = TUNE.maxSpeed;
      let left = false;
      for (let i = 0; i < 300; i++) {
        step(state, { dir: 1, jumpHeld: false, jumpPressed: false }, level, TUNE);
        if (!state.player.grounded) left = true;
        if (left && state.player.grounded) break;
      }
      if (!left) continue; // its end meets the next piece at the same height: he walks on
      expect(state.player.grounded, `${s.id} ${state.player.x / T} ${state.player.y + H}`).toBe(true);
      const feet = state.player.y + H;
      if (feet !== FLOOR) continue; // onto the next step
      for (const r of rings) expect(state.player.x < r.x + r.w && state.player.x + W > r.x, `${s.id} lands at ${(state.player.x / T).toFixed(1)}`).toBe(false);
    }
  });

  it('the running track: its gap is a jump, its ends come down clear of the rings, and nothing on the floor is under its joggers’ reach', () => {
    const level = bare();
    const track = tops.filter((t) => t.kind === 'track');
    expect(track.map((t) => t.id)).toEqual(['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7']);
    for (const t of track) expect(FLOOR - t.y).toBe(TRACK.on);
    // Each gap of 4 tiles or less between pieces: a running jump from one end lands on the next piece.
    const jumps = track.slice(1).filter((t, i) => t.x - (track[i]!.x + track[i]!.w) <= 4 * T);
    expect(jumps.map((t) => t.id)).toEqual(['R2', 'R4', 'R7']);
    for (const next of jumps) {
      const from = track[track.indexOf(next) - 1]!;
      const state = createState(level, TUNE);
      put(state, from.x + from.w - W - 4, from.y);
      state.player.vx = TUNE.maxSpeed;
      let pressed = false;
      for (let i = 0; i < 120; i++) {
        const jump = !pressed;
        pressed = true;
        step(state, { dir: 1, jumpHeld: i < 30, jumpPressed: jump }, level, TUNE);
        if (i > 5 && state.player.grounded) break;
      }
      expect(state.player.y + H, `${from.id} to ${next.id}`).toBe(from.y);
      expect(state.player.x, `${from.id} to ${next.id}`).toBeGreaterThan(next.x);
    }
    // Off each end of each piece, at full speed, letting go of Right the moment his feet leave it:
    // he comes down clear of every ring and every floor Staticling's beat (or on the next surface).
    // (A pull-out's own ends are the timed crossing the outline designs, between the boxes, and are not in this check.)
    for (const t of tops.filter((o) => o.kind === 'track' || o.kind === 'tier')) {
      if (GYM.ledges.some((l) => Math.abs(l.x - (t.x + t.w)) < T)) continue; // its end meets a pull-out
      const st = createState(level, TUNE);
      st.ledges.forEach((l) => Object.assign(l, { phase: 3, t: 0 }));
      put(st, t.x + t.w - W - 2, t.y);
      st.player.vx = TUNE.maxSpeed;
      let off = false;
      for (let i = 0; i < 400; i++) {
        step(st, { dir: off ? 0 : 1, jumpHeld: false, jumpPressed: false }, level, TUNE);
        if (!st.player.grounded) off = true;
        if (off && st.player.grounded) break;
      }
      if (!off || st.player.y + H !== FLOOR) continue;
      const feet = { x: st.player.x, w: W };
      for (const r of rings) expect(feet.x < r.x + r.w && feet.x + feet.w > r.x, `${t.id}: a short fall lands on a ring at ${(feet.x / T).toFixed(2)}`).toBe(false);
      if (t.id.startsWith('E') || t.id.startsWith('T')) continue; // the equipment room's steps are over its Staticlings by design
      for (const z of GYM.staticlings.filter((o) => o.y === FLOOR)) {
        expect(feet.x < z.xMax + TUNE.staticWidth && feet.x + feet.w > z.xMin, `${t.id}: a short fall lands in ${z.id}'s beat`).toBe(false);
      }
    }
    // A body on a step under the track has its head clear of the deck.
    for (const t of tops.filter((o) => o.kind === 'tier')) {
      for (const r of track) {
        if (t.x < r.x + r.w && t.x + t.w > r.x) expect(t.y - H, `${t.id} under ${r.id}`).toBeGreaterThan(r.y + TRACK.thick);
      }
    }
  });

  it('rule 6 (as built): each pull-out over a span is centred over a safe box, and above the ball', () => {
    for (const id of ['P1', 'P2']) {
      const l = GYM.ledges.find((o) => o.id === id)!;
      const r = ledgeRect(l, 3)!;
      const centres = launchers.flatMap(boxCentres);
      expect(Math.min(...centres.map((c) => Math.abs(r.x + r.w / 2 - c))), id).toBeLessThanOrEqual(1);
      expect(FLOOR - r.y).toBe(PULL.top);
    }
    // Top tiers and high pull-outs are over the highest a ball goes.
    expect(PULL.top).toBeGreaterThan(TUNE.ballHeight + TUNE.ballSize);
    expect(TRACK.on).toBeGreaterThan(TUNE.ballHeight + TUNE.ballSize);
  });

  it('rule 7: standing in a box, the launcher’s barrel, the rings and the next box are in view', () => {
    for (const span of spans) {
      const def = span[0]!;
      for (const c of boxCentres(def)) {
        const level = bare();
        const state = createState(level, TUNE);
        put(state, c - 200 - W / 2, FLOOR);
        state.camera.x = state.camera.prevX = Math.max(0, c - 200 - VIEW.width / 2);
        for (let i = 0; i < 240; i++) {
          const centre = state.player.x + W / 2;
          step(state, { dir: centre < c - 2 ? 1 : 0, jumpHeld: false, jumpPressed: false }, level, TUNE);
        }
        const view = { from: state.camera.x, to: state.camera.x + VIEW.width };
        const seen = (x: number): boolean => x >= view.from && x <= view.to;
        expect(seen(def.x), `${def.id} barrel from ${c / T}`).toBe(true);
        for (const r of ringCentres(def)) expect(seen(r), `${def.id} ring ${r / T} from ${c / T}`).toBe(true);
        for (const b of boxCentres(def)) expect(seen(b)).toBe(true);
      }
    }
  });

  it('rule 8: every main atom is on the floor or a step, a jump of 55 px or less above it', () => {
    const surfaces = [{ x: 0, w: GYM.width, y: FLOOR }, ...tops];
    for (const a of GYM.atoms.filter((o) => o.kind === 'main')) {
      const under = surfaces.filter((s) => a.x >= s.x && a.x <= s.x + s.w && s.y > a.y).sort((p, q) => p.y - q.y)[0]!;
      const jump = under.y - H - (a.y + TUNE.atomHalf);
      expect(jump, a.id).toBeLessThanOrEqual(55);
    }
  });

  it('every main atom on a step can also be reached the long way: nothing gold is in the way of the main route', () => {
    // Gold over a pull-out is out of reach from the floor below it.
    for (const a of GYM.atoms.filter((o) => o.kind === 'bonus')) {
      const fromFloor = FLOOR - H - TUNE.jumpHeight - (a.y + TUNE.atomHalf);
      expect(fromFloor, a.id).toBeGreaterThan(0);
    }
  });

  it('the tiers, balcony and pull-outs are where the outline puts them', () => {
    expect(BALCONY).toMatchObject({ w: 96, high: 52 });
    const heights = new Set(tops.map((t) => FLOOR - t.y));
    expect([...heights].sort((a, b) => a - b)).toEqual([TIER.low, TIER.high, TIER.upper, TRACK.on]);
    const bal = tops.find((t) => t.id === 'BAL')!;
    const cp = GYM.checkpoints[0]!;
    expect(cp.x).toBeGreaterThanOrEqual(bal.x);
    expect(cp.x).toBeLessThanOrEqual(bal.x + bal.w);
    expect(cp.surfaceY).toBe(bal.y);
  });

  it('the back wall (Nick\'s Dec 18 panorama) spans the whole room, joined only at its columns, never stretched', () => {
    const { PANO, panorama, roomPanorama } = gymart;
    const [c0, c1] = PANO.columns;
    for (const n of [0, 1, 3]) {
      const { pieces, width } = panorama(n);
      // The full-height pieces tile the panorama edge to edge, each sheet px used once at its own size.
      const full = pieces.filter((p) => p.h === PANO.h);
      let x = 0;
      for (const p of full) {
        expect(p.dx).toBe(x);
        expect(p.sx >= 0 && p.sx + p.w <= PANO.w).toBe(true);
        x += p.w;
      }
      expect(x).toBe(width);
      // Every join between two stretches lands on a column's left edge in the source, so the column hides it.
      for (const p of full.slice(1)) expect([c0, c1]).toContain(p.sx);
      // The ceiling patches stay above the pipe and end where the next column starts.
      for (const p of pieces.filter((q) => q.h !== PANO.h)) {
        expect(p.h).toBe(PANO.pipe);
        expect(full.some((f) => f.sx === c0 && f.dx === p.dx + p.w)).toBe(true);
      }
      // The last stretch ends as painted: hoop, column and curtain.
      expect(full[full.length - 1]).toMatchObject({ sx: c1, w: PANO.w - c1 });
    }
    // It moves with the room (1:1, like every other level's wall) and reaches the far end with no more than one stretch spare.
    const room = roomPanorama(GYM.width);
    expect(room.width / 2).toBeGreaterThanOrEqual(GYM.width);
    expect(room.width / 2 - GYM.width).toBeLessThan((c1 - c0) / 2);
  });

  it('the scenery on the walls is clear of every tier, the track, the launchers, the ball bins, the pull-outs and each other', () => {
    const d = GYM.gym!;
    const half = (id: keyof typeof GYM_FRAMES): { w: number; h: number } => ({ w: GYM_FRAMES[id][3] / 2, h: GYM_FRAMES[id][4] / 2 });
    const sign = (words: readonly string[]): { w: number; h: number } => ({ w: Math.max(...words.map((w) => textWidth(w))) + 10, h: 23 });
    const hoop = half('basketball-hoop');
    const scenery: (Rect & { id: string })[] = [
      ...d.lapSigns.map((x, i) => ({ id: `laps ${i}`, x: x - sign(GYM_WORDS.laps).w / 2, y: FLOOR - ROOM.lapSign, ...sign(GYM_WORDS.laps) })),
      // The hoops to score: the pack's hoop, its rim on the target.
      ...GYM.task!.targets.map((t) => ({ id: `hoop ${t.id}`, x: t.x + t.w / 2 - HOOP_RIM.x, y: t.y - HOOP_RIM.y, ...hoop })),
    ];
    for (let i = 0; i < scenery.length; i++) {
      for (let j = i + 1; j < scenery.length; j++) expect(overlaps(scenery[i]!, scenery[j]!), `${scenery[i]!.id} and ${scenery[j]!.id}`).toBe(false);
    }
    const things: (Rect & { id: string })[] = [
      // A bleacher row stands on its grandstand, down to the floor; the track has its rail over it and its gussets under it.
      ...tops.filter((t) => t.kind === 'tier').map((t) => ({ id: t.id, x: t.x, y: t.y, w: t.w, h: FLOOR - t.y })),
      ...tops.filter((t) => t.kind === 'track').map((t) => ({ id: t.id, x: t.x, y: t.y - ROOM.rail - 3, w: t.w, h: ROOM.rail + 3 + 24 })),
      ...tops.filter((t) => t.kind === 'balcony').map((t) => ({ id: t.id, x: t.x, y: t.y - 60, w: t.w, h: FLOOR - t.y + 60 })),
      ...[...new Set(launchers.map((l) => l.x))].map((x) => ({ id: `launcher ${x / T}`, x, y: FLOOR - 160, w: 62, h: 160 })),
      ...[...new Set(launchers.map((l) => binCentre(l, TUNE)))].map((x) => ({ id: `bin ${x / T}`, x: x - BIN.w / 2 - 12, y: FLOOR - 160, w: BIN.w + 24, h: 160 })),
      ...GYM.ledges.map((l) => ({ id: l.id, x: l.x - 12, y: l.y - 12, w: 76, h: 40 })),
      { id: 'exit', ...GYM.exit },
    ];
    for (const a of scenery) for (const b of things) expect(overlaps(a, b), `${a.id} over ${b.id}`).toBe(false);
  });

  it('44 atoms: 32 on the main route and 12 gold, each labelled with its beat, and the gold stamp line says so', () => {
    expect(GYM.atoms.filter((a) => a.kind === 'main')).toHaveLength(32);
    expect(GYM.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(12);
    for (const a of GYM.atoms) {
      const beat = GYM.beats.findIndex((x, i) => a.x >= x && a.x < GYM.beats[i + 1]!) + 1;
      expect(a.beat, a.id).toBe(beat);
    }
    expect(STRINGS.en.resultsGoldHintGym).toContain(String(GYM.atoms.length));
  });

  it('the art sizes match the sprite pack: ball, ring, tier and balcony', () => {
    expect(GYM_FRAMES.ball![3] / 2).toBe(TUNE.ballSize);
    expect(GYM_FRAMES.reticle![3] / 2).toBe(RETICLE);
    expect(GYM_FRAMES.tier![3] / 2).toBe(TIER.w);
    expect(GYM_FRAMES.balcony![3] / 2).toBe(BALCONY.w);
  });
});

// ---- Check-ins -----------------------------------------------------------------------

describe('the hoops (the unlock challenge, Dec 18)', () => {
  const task = GYM.task!;
  const jumpUnder = (t: Rect): SimState => {
    const s = createState(bare(), TUNE);
    put(s, t.x + t.w / 2 - W / 2, FLOOR);
    step(s, { dir: 0, jumpHeld: true, jumpPressed: true }, bare(), TUNE);
    for (let i = 0; i < 90 && !s.player.grounded; i++) step(s, { dir: 0, jumpHeld: true, jumpPressed: false }, bare(), TUNE);
    return s;
  };

  it('three hoops, in any order, each a full jump over the floor: standing under one or a short hop does not score it', () => {
    expect(task.kind).toBe('hoops');
    expect(task.ordered).toBe(false);
    expect(task.targets).toHaveLength(3);
    for (const t of task.targets) {
      expect(overlaps(body(t.x, FLOOR), t), t.id).toBe(false);
      expect(FLOOR - H - TUNE.jumpHeight, t.id).toBeLessThan(t.y + t.h - 4); // a full jump reaches well into it
      const s = createState(bare(), TUNE);
      put(s, t.x + t.w / 2 - W / 2, FLOOR);
      step(s, { dir: 0, jumpHeld: true, jumpPressed: true }, bare(), TUNE);
      for (let i = 0; i < 90 && !s.player.grounded; i++) step(s, NO_INPUT, bare(), TUNE);
      expect(s.task.n, `${t.id}: a tap of Jump`).toBe(0);
    }
  });

  it('a full jump straight up under each one scores it, and the doors open only once all three are in', () => {
    for (let i = 0; i < task.targets.length; i++) {
      const s = jumpUnder(task.targets[i]!);
      expect(s.task.got[i], task.targets[i]!.id).toBe(true);
      expect(s.task.n).toBe(1);
      expect(exitLocked(s, GYM)).toBe(true);
    }
    const s = createState(GYM, TUNE);
    expect(exitLocked(s, GYM)).toBe(true);
    s.task.got = [true, true, true];
    s.task.n = 3;
    s.task.done = true;
    expect(exitLocked(s, GYM)).toBe(false);
  });

  it('each hangs over plain floor: no ring, no span, no Staticling beat, no tier, no track or pull-out over it', () => {
    for (const t of task.targets) {
      const under = { x: t.x - 24, w: t.w + 48 };
      for (const r of rings) expect(under.x < r.x + r.w && under.x + under.w > r.x, `${t.id} over a ring`).toBe(false);
      for (const def of launchers) {
        const a = Math.min(def.x, def.x + def.dir * ballSpan(TUNE));
        const b = Math.max(def.x, def.x + def.dir * ballSpan(TUNE));
        expect(t.x + t.w < a || t.x > b, `${t.id} in ${def.id}'s span`).toBe(true);
      }
      for (const z of GYM.staticlings.filter((z) => z.y === FLOOR)) expect(t.x + t.w < z.xMin - 24 || t.x > z.xMax + 42, `${t.id} by ${z.id}`).toBe(true);
      for (const o of tops) expect(o.x < under.x + under.w && o.x + o.w > under.x && o.y > t.y - 120, `${t.id} under ${o.id}`).toBe(false);
      for (const l of GYM.ledges) expect(l.x + 64 < under.x || l.x > under.x + under.w, `${t.id} by ${l.id}`).toBe(true);
    }
  });

  it('all three are behind him well before the door, so the Brassman still waits there and dashes out ahead of him', () => {
    for (const t of task.targets) expect(GYM.exit.x - (t.x + t.w), t.id).toBeGreaterThan(1000);
  });

  it('the stage card states the objective and names where each hoop is; the locked doors name the ones still to score', () => {
    expect(OBJECTIVES.gym).toBe('goalHoops');
    const last = GYM.captions[GYM.captions.length - 1]!;
    expect(last).toMatchObject({ locked: 'hintHoopsLocked', missing: true });
    expect(task.targets.map((t) => t.where)).toEqual(['whereHoopBalcony', 'whereHoopTrack', 'whereHoopEquipment']);
    // The caption over each hoop says one is still to score there, until it is.
    task.targets.forEach((t, i) => {
      const c = GYM.captions.find((c) => c.from <= t.x + t.w / 2 && c.to > t.x + t.w / 2)!;
      expect(c, t.id).toMatchObject({ locked: 'hintHoopHere', lockedFor: i });
    });
    for (const lang of ['en'] as const) {
      expect(STRINGS[lang].hintHoopsLocked).toContain('{list}');
      for (const t of task.targets) expect(STRINGS[lang].goalHoops).toContain(STRINGS[lang][t.where!]);
    }
  });
});

describe('check-ins', () => {
  it('walking under the balcony does not stamp its check-in, but the floor one after it still counts', () => {
    const level = bare();
    const state = createState(level, TUNE);
    const events: SimEvent[] = [];
    put(state, GYM.checkpoints[0]!.x - 60, FLOOR);
    for (let i = 0; i < 60 * 30 && state.player.x < GYM.checkpoints[1]!.x + 40; i++) {
      step(state, { dir: 1, jumpHeld: false, jumpPressed: false }, level, TUNE);
      events.push(...state.events);
    }
    expect(events.filter((e) => e === 'checkpoint')).toHaveLength(1);
    expect(state.checkpointAt).toBe(1);
  });

  it('a jump from the floor just past the balcony’s right edge does not stamp it', () => {
    const level = bare();
    const bal = tops.find((t) => t.id === 'BAL')!;
    const state = createState(level, TUNE);
    put(state, bal.x + bal.w + 32 - W / 2, FLOOR);
    const events: SimEvent[] = [];
    step(state, { dir: 0, jumpHeld: true, jumpPressed: true }, level, TUNE);
    for (let i = 0; i < 60; i++) {
      step(state, { dir: 0, jumpHeld: true, jumpPressed: false }, level, TUNE);
      events.push(...state.events);
    }
    expect(events).not.toContain('checkpoint');
    expect(state.checkpointAt).toBe(-1);
    // Standing on the balcony still stamps it.
    put(state, GYM.checkpoints[0]!.x, bal.y);
    step(state, NO_INPUT, level, TUNE);
    expect(state.events).toContain('checkpoint');
    expect(state.checkpointAt).toBe(0);
  });
});

// ---- Captions and words --------------------------------------------------------------

describe('Level 6 captions and words', () => {
  const keys = Object.keys(STRINGS.en) as StringKey[];
  const used = GYM.captions.map((c) => c.keys);

  it('cover the whole gym without gaps, each said once', () => {
    for (let i = 1; i < GYM.captions.length; i++) expect(GYM.captions[i]!.from).toBe(GYM.captions[i - 1]!.to);
    expect(GYM.captions[0]!.from).toBe(-Infinity);
    expect(GYM.captions[GYM.captions.length - 1]!.to).toBe(Infinity);
    expect(new Set(used).size).toBe(used.length);
  });

  it('exist and fit the caption lane', () => {
    const scenes = [...SCENES.gymIntro, ...SCENES.gymOutro].map((p) => p.caption);
    const more: StringKey[] = ['toastBall', 'titleGym', 'resultsTitleGym', 'resultsGoldGym', 'resultsGoldHintGym', 'resultsNextGym'];
    for (const key of [...used, ...scenes, ...more]) expect(keys).toContain(key);
    for (const lang of ['en'] as const) {
      for (const key of [...used, ...scenes, 'toastBall' as StringKey]) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('the words painted in the gym and its scenes stay inside the pixel font', () => {
    const words: string[] = Object.values(GYM_WORDS).flat();
    for (const lang of ['en'] as const) for (const k of ['wordFieldHouse', 'wordLaunchers'] as const) words.push(STRINGS[lang][k]);
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
  });

  it('its page title, results and Game Over have their own lines, and the office points to it', () => {
    const entry = LEVELS[5]!;
    expect(entry.level).toBe(GYM);
    expect(entry).toMatchObject({ art: 'gym', intro: 'gymIntro', outro: 'gymOutro', bestKey: GYM_BEST_KEY });
    for (const key of Object.values(entry.text)) expect(keys).toContain(key);
    for (const other of LEVELS.slice(0, 5)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(STRINGS.en.resultsNextOffice).toMatch(/gym/i);
    expect(STRINGS.en.resultsNextGym).toMatch(/Field House/);
  });

  it('two scenes, two panels each, long enough to read', () => {
    expect(SCENES.gymIntro.map((p) => p.caption)).toEqual(['gymIntro1', 'gymIntro2']);
    expect(SCENES.gymOutro.map((p) => p.caption)).toEqual(['gymOutro1', 'gymOutro2']);
    for (const p of [...SCENES.gymIntro, ...SCENES.gymOutro]) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
  });
});

// ---- Scripted clears (rule 9) --------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
  gags: GagEvent[];
}

function play(route: BotRoute): Clear {
  const state = createState(GYM, TUNE);
  const mem = newBotMemory();
  const g = createGags(GYM, 1);
  const out: Clear = { state, events: [], gags: [] };
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    step(state, botStep(state, mem, GYM, TUNE, route), GYM, TUNE);
    for (const event of state.events) out.events.push({ tick: state.tick, event, atoms: state.atomCount });
    out.gags.push(...stepGags(g, state, GYM, TUNE, state.events));
  }
  return out;
}

describe('scripted clears of the gym (rule 9)', () => {
  const R = ROUTES.gym;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms, all on the floor: the exit works with nothing collected', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, lives: 3, wipeouts: 0 });
  });

  it('the floor route: all 32 main atoms and none of the gold', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 32, wipeouts: 0 });
    expect(GYM.atoms.every((a, i) => main.state.atoms[i] === (a.kind === 'main'))).toBe(true);
  });

  it('the high route: all 44 in one run, with the Coffee', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 44, wipeouts: 0 });
    expect(all.state.atoms.every(Boolean)).toBe(true);
    expect(only(all, 'coffee')).toHaveLength(1);
  });

  it('each scores all three hoops, once each, and the doors open', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'taskStep')).toHaveLength(3);
      expect(only(c, 'taskDone')).toHaveLength(1);
      expect(c.state.task.done).toBe(true);
    }
  });

  it('none of them took a hit', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
    }
  });

  it('the main and high routes stamp both check-ins; the floor-only run stamps the floor one; each ends at the door', () => {
    expect(only(main, 'checkpoint')).toHaveLength(2);
    expect(only(all, 'checkpoint')).toHaveLength(2);
    expect(only(zero, 'checkpoint').length).toBeGreaterThanOrEqual(1);
    for (const c of [zero, main, all]) expect(c.events[c.events.length - 1]!.event).toBe('clear');
  });

  it('the first launcher warning is explained once', () => {
    for (const c of [zero, main, all]) expect(c.gags.filter((e) => e === 'gagBall')).toHaveLength(1);
  });

  it('launchers are heard: warnings, shots and bounces', () => {
    for (const e of ['ballWarn', 'ballLaunch', 'ballBounce'] as SimEvent[]) expect(only(main, e).length, e).toBeGreaterThan(0);
  });

  it('a practised run takes under a minute and a quarter', () => {
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / SIM_HZ).toBeGreaterThan(30);
      expect(c.state.run.ticks / SIM_HZ).toBeLessThan(75);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(R.all);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });
});

// ---- The campaign --------------------------------------------------------------------

describe('the campaign, six levels long', () => {
  it('Next level carries the lives and score from the office into the gym, and the auditorium follows it', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 4 });
    const clear = (pick: 'zero' | 'main' | 'all'): void => {
      const mem = newBotMemory();
      const route = ROUTES[game.level.id][pick];
      for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
      expect(game.phase).toBe('outro');
      game.skipScene();
      if (game.phase === 'outro') readScene(game);
      expect(game.phase).toBe('results');
    };
    expect(game.level).toBe(OFFICE);
    clear('all');
    expect(game.hasNext).toBe(true);
    const carry = game.campaign.carry;
    const banked = game.campaign.banked;
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('gym');
    expect(game.sim).toEqual(createState(GYM, TUNE, carry, game.campaign.atoms));
    expect(game.shownScore).toBe(banked);
    expect(game.hasNext).toBe(true);
    clear('all');
    expect(game.result).toMatchObject({ atoms: 44, total: 44, gold: true });
    expect(JSON.parse(storage.data.get(GYM_BEST_KEY)!)).toMatchObject({ atoms: 44 });
  });

  it('arriving from the office plays the gym’s scene first, and nothing moves while it is up', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 5 });
    expect(game.scene).toMatchObject({ id: 'gymIntro', panel: 0 });
    for (let i = 0; i < 120; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.sim.tick).toBe(0);
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('play');
  });
});

describe('two ways across: the floor or the running track', () => {
  const track = tops.filter((t) => t.kind === 'track');
  const runners = GYM.staticlings.filter((z) => z.y !== FLOOR);

  it('nothing on the wall or the court marks where a ball lands or where it is safe', () => {
    expect(Object.keys(gymart)).not.toContain('drawWallCues');
    expect(Object.keys(gymart)).not.toContain('wallLamps');
    expect(Object.keys(gymart)).not.toContain('wallPlates');
  });

  it('the track is over the first span, the second and the twins; the third has the pull-outs', () => {
    for (const span of spans) {
      const def = span[0]!;
      const net = def.x - ballSpan(TUNE);
      if (def.id === 'B3') continue; // the pull-outs carry the track over it
      expect(track.some((t) => t.x <= net && t.x + t.w >= def.x), def.id).toBe(true);
    }
  });

  it('there is a climb up to the track in beats 1, 4 and 6: a high step with an upper row beside it and the track over it', () => {
    const uppers = tops.filter((t) => t.kind === 'tier' && FLOOR - t.y === TIER.upper);
    expect(uppers.map((t) => t.id)).toEqual(['U0', 'U1', 'U2']);
    for (const u of uppers) {
      const high = tops.find((t) => t.kind === 'tier' && FLOOR - t.y === TIER.high && t.x > u.x && t.x - (u.x + u.w) < 2 * T)!;
      expect(high, u.id).toBeDefined();
      expect(track.some((r) => r.x >= u.x + u.w && r.x < high.x + high.w), u.id).toBe(true);
    }
  });

  it('runners run the track, several times a walker’s speed, and leave each piece’s ends clear', () => {
    expect(runners.length).toBeGreaterThanOrEqual(6);
    expect(RUNNER).toBeGreaterThan(2.5 * TUNE.staticSpeed);
    expect(RUNNER).toBeLessThan(TUNE.maxSpeed);
    for (const z of runners) {
      expect(z.speed, z.id).toBe(RUNNER);
      const on = track.find((t) => z.xMin >= t.x && z.xMax <= t.x + t.w)!;
      expect(on, z.id).toBeDefined();
      expect(z.xMin - on.x, z.id).toBeGreaterThanOrEqual(3 * T);
      expect(on.x + on.w - z.xMax, z.id).toBeGreaterThanOrEqual(3 * T - 1);
    }
    // Every piece but the short one past B2's barrel and the one up to the pull-outs has a runner.
    for (const t of track.filter((o) => !['R4', 'R5'].includes(o.id))) expect(runners.some((z) => z.xMin >= t.x && z.xMax <= t.x + t.w), t.id).toBe(true);
    // A runner covers ground in step with its speed.
    const state = createState(GYM, TUNE);
    const i = GYM.staticlings.indexOf(runners[0]!);
    const x0 = state.staticlings[i]!.x;
    for (let k = 0; k < 30; k++) step(state, NO_INPUT, GYM, TUNE);
    expect(Math.abs(state.staticlings[i]!.x - x0)).toBeCloseTo(RUNNER / 2, 0);
  });

  it('the backstage door stands on the floor, not on the bleachers', () => {
    expect(GYM.exit.y + GYM.exit.h).toBe(FLOOR);
    expect(tops.some((t) => t.x < GYM.exit.x + GYM.exit.w && t.x + t.w > GYM.exit.x)).toBe(false);
  });

  it('a scripted player takes every piece of the track, past every runner, to the door with no hit', () => {
    const c = play(GYM_TRACK);
    expect(c.state.mode).toBe('cleared');
    expect(c.state.task.done).toBe(true); // the track comes down over each hoop's floor
    expect(c.events.filter((e) => e.event === 'hurt' || e.event === 'shield')).toHaveLength(0);
    const onTrack = new Set<string>();
    const state = createState(GYM, TUNE);
    const mem = newBotMemory();
    for (let i = 0; i < 60 * 240 && state.mode !== 'cleared'; i++) {
      step(state, botStep(state, mem, GYM, TUNE, GYM_TRACK), GYM, TUNE);
      const feet = state.player.y + H;
      const cx = state.player.x + W / 2;
      if (state.player.grounded) for (const t of track) if (feet === t.y && cx >= t.x && cx <= t.x + t.w) onTrack.add(t.id);
    }
    expect([...onTrack].sort()).toEqual(track.map((t) => t.id));
  });
});
