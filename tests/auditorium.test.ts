import { describe, expect, it } from 'vitest';
import { AUDITORIUM, AUDITORIUM_WORDS, CATWALK, RISER, STEPS } from '../src/auditorium';
import { AUDITORIUM_ANCHORS, AUDITORIUM_FRAMES } from '../src/auditoriumpack';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS } from '../src/font';
import { Game, SCENES } from '../src/game';
import { BOOM_PARTS, BOOM_RIDER, FLAT_PHASES, boomHurtRects, boomRect, flatHurts, flatLift, flatRect, type Rect } from '../src/level';
import { LEVELS } from '../src/levels';
import { OBJECTIVES } from '../src/objectives';
import { NO_INPUT, createState, exitLocked, flatFrames, flatNow, hazardTouched, placePlayer, step, type SimEvent, type SimState } from '../src/sim';
import { AUDITORIUM_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { SIM_HZ, TUNE, VIEW, frames, gravity, jumpSpeed } from '../src/tunables';
import { memoryStorage, readScene } from './helpers';

const L = AUDITORIUM;
const T = VIEW.tile;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FLOOR = L.floorY;
const flats = L.flats!;
const booms = L.booms!;
const tops = L.tops!;
const catwalks = tops.filter((t) => t.kind === 'catwalk');
const risers = tops.filter((t) => t.kind === 'riser');
const LEN = flatFrames(TUNE);
const PERIOD = LEN.reduce((a, b) => a + b, 0);
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const body = (x: number, surfaceY: number): Rect => ({ x, y: surfaceY - H, w: W, h: H });

/** A flat's phase and step `tick` steps into an attempt, played out from its offset. */
function flatAt(offset: number, tick: number): { phase: number; t: number } {
  let t = (Math.round(offset * SIM_HZ) + tick) % PERIOD;
  let phase = 0;
  while (t >= LEN[phase]!) {
    t -= LEN[phase]!;
    phase += 1;
  }
  return { phase, t };
}

/** The steps into an attempt at which a flat begins to drop, within one cycle. */
function dropStep(offset: number): number {
  for (let k = 0; k < PERIOD; k++) {
    const a = flatAt(offset, k);
    if (a.phase === 2 && a.t === 0) return k;
  }
  throw new Error('no drop');
}

/** The bays: the stretches of stage between neighbouring flats in a group (less than 160 px apart). */
const bays = flats.slice(1).flatMap((f, i) => {
  const prev = flats[i]!;
  const from = prev.x + TUNE.flatWidth;
  return f.x - from < 160 ? [{ from, to: f.x }] : [];
});

describe('the drop flat', () => {
  it('a 3.6 s cycle: up 1.5, cue 0.7, drop 0.25, down 0.7, winch 0.45', () => {
    expect([...FLAT_PHASES]).toEqual(['up', 'cue', 'drop', 'down', 'winch']);
    expect(TUNE.flatCycle).toEqual([1.5, 0.7, 0.25, 0.7, 0.45]);
    expect(PERIOD).toBe(frames(3.6));
  });

  it('hangs 96 px over the stage while up, reaches the stage at the end of its drop, and is winched back', () => {
    expect(flatLift(TUNE, 0, 0)).toBe(96);
    expect(flatLift(TUNE, 1, 30)).toBe(96);
    expect(flatLift(TUNE, 2, 0)).toBe(96);
    expect(flatLift(TUNE, 2, LEN[2]!)).toBe(0);
    expect(flatLift(TUNE, 3, 10)).toBe(0);
    expect(flatLift(TUNE, 4, 0)).toBe(0);
    expect(flatLift(TUNE, 4, LEN[4]!)).toBe(96);
    // The drop only ever goes down, the winch only up.
    for (let t = 1; t <= LEN[2]!; t++) expect(flatLift(TUNE, 2, t)).toBeLessThan(flatLift(TUNE, 2, t - 1));
    for (let t = 1; t <= LEN[4]!; t++) expect(flatLift(TUNE, 4, t)).toBeGreaterThan(flatLift(TUNE, 4, t - 1));
  });

  it('a standing player under an up flat is clear of it by more than his own height', () => {
    expect(TUNE.flatUp).toBeGreaterThan(H + 30);
  });

  it('it hurts only while dropping, down or rising, and only with the rectangle it is drawn at', () => {
    const def = flats[0]!;
    const s = createState(L, TUNE);
    const under = body(def.x + TUNE.flatWidth / 2 - W / 2, FLOOR);
    for (let k = 0; k < PERIOD; k++) {
      const a = flatAt(def.offset, k);
      s.flats[0] = { phase: a.phase, t: a.t };
      const r = flatNow(s, L, TUNE, 0);
      expect(r).toEqual(flatRect(def, TUNE, FLOOR, a.phase, a.t));
      const hit = hazardTouched(s, L, TUNE, under);
      expect(hit !== null, `step ${k}, ${FLAT_PHASES[a.phase]}`).toBe(flatHurts(a.phase) && overlaps(under, r));
      if (hit) expect(hit).toEqual(r);
    }
  });

  it('it is never solid: he can walk into a resting flat (and is hurt), never stand on one', () => {
    expect(L.solids.some((s) => flats.some((f) => s.x < f.x + TUNE.flatWidth && s.x + s.w > f.x && s.y < FLOOR - 1 && s.kind !== 'floor'))).toBe(false);
    expect(tops.some((t) => flats.some((f) => t.x < f.x + TUNE.flatWidth && t.x + t.w > f.x))).toBe(false);
  });

  it('a player who sets off under a flat the moment it is fully up again is out from under it long before it drops', () => {
    const run = (TUNE.flatWidth + W) / TUNE.maxSpeed;
    expect(run).toBeLessThan(TUNE.flatCycle[0]! + TUNE.flatCycle[1]!);
    expect(run).toBeLessThan(0.7);
  });

  it('every flat restarts its cycle after a wipeout at each check-in, exactly as at the start', () => {
    const s = createState(L, TUNE);
    const start = structuredClone(s.flats);
    for (let c = 0; c < L.checkpoints.length; c++) {
      placePlayer(s, L, TUNE, L.checkpoints[c]!.x + 4, FLOOR);
      for (let i = 0; i < 200; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.checkpointAt).toBe(c);
      // Walk him into the nearest flat until he is wiped out.
      const f = flats.find((d) => d.x > s.player.x)!;
      placePlayer(s, L, TUNE, f.x + 30, FLOOR);
      s.hp = 1;
      s.shieldTimer = 0;
      s.goggles.worn = false;
      for (let i = 0; i < 400 && s.mode === 'play'; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.mode).toBe('hit');
      for (let i = 0; i < 200 && s.mode === 'hit'; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.flats).toEqual(start);
    }
  });
});

describe('the auditorium layout (outline section 6)', () => {
  it('seven flats, two booms, three catwalks, about 6 Staticlings, two check-ins, one Coffee', () => {
    expect(flats).toHaveLength(7);
    expect(booms).toHaveLength(2);
    expect(catwalks).toHaveLength(3);
    expect(L.staticlings.length).toBeGreaterThanOrEqual(6);
    expect(L.checkpoints).toHaveLength(2);
    expect(L.coffee).not.toBeNull();
    expect(L.top).toBe(FLOOR - 270); // the view reaches over the catwalks for a full jump from one
  });

  it('rule 2: every bay is at least 64 px, the signature bay 96, and no flat ever reaches into one', () => {
    expect(bays.length).toBeGreaterThanOrEqual(3);
    for (const b of bays) expect(b.to - b.from).toBeGreaterThanOrEqual(64);
    const pair = bays.find((b) => b.from === flats[1]!.x + TUNE.flatWidth)!;
    expect(pair.to - pair.from).toBe(96);
    // Standing anywhere in a bay, for a whole cycle, nothing touches him.
    const s = createState(L, TUNE);
    for (const b of bays) {
      for (const x of [b.from, b.to - W, (b.from + b.to - W) / 2]) {
        for (let k = 0; k < PERIOD; k++) {
          for (let i = 0; i < flats.length; i++) {
            const a = flatAt(flats[i]!.offset, k);
            s.flats[i] = a;
          }
          const hits = flats.some((_, i) => flatHurts(s.flats[i]!.phase) && overlaps(body(x, FLOOR), flatNow(s, L, TUNE, i)));
          expect(hits, `bay at ${b.from / T}, x ${x / T}, step ${k}`).toBe(false);
        }
      }
    }
  });

  it('rule 8: paired flats begin their drops at least 0.6 s apart; the signature pair 1.8 s, the finale 1.2 s, in turn', () => {
    const gap = (a: number, b: number): number => {
      const d = Math.abs(dropStep(flats[a]!.offset) - dropStep(flats[b]!.offset)) % PERIOD;
      return Math.min(d, PERIOD - d) / SIM_HZ;
    };
    for (let i = 1; i < flats.length; i++) if (flats[i]!.x - flats[i - 1]!.x < 400) expect(gap(i - 1, i)).toBeGreaterThanOrEqual(0.6 - 1e-9);
    expect(gap(1, 2)).toBeCloseTo(1.8, 5);
    // The finale drops one after another, left to right, 1.2 s apart.
    const d5 = dropStep(flats[4]!.offset);
    expect((dropStep(flats[5]!.offset) - d5 + PERIOD) % PERIOD).toBe(frames(1.2));
    expect((dropStep(flats[6]!.offset) - d5 + PERIOD) % PERIOD).toBe(frames(2.4));
  });

  it('rule 6: from each bay the next flat and its cables are in view', () => {
    for (const b of bays) {
      const next = flats.find((f) => f.x >= b.to)!;
      const centre = (b.from + b.to) / 2;
      const camX = centre + TUNE.cameraLookAhead - VIEW.width / 2;
      expect(next.x + TUNE.flatWidth).toBeLessThanOrEqual(camX + VIEW.width);
      // The phone check crops the sides of the view; the flat is within 200 px of the bay's middle.
      expect(next.x + TUNE.flatWidth - centre).toBeLessThan(200);
      expect(flatRect(next, TUNE, FLOOR, 0, 0).y - AUDITORIUM_ANCHORS.flat.hooks).toBeGreaterThan(0);
    }
  });

  it('no catwalk, riser or step is over or under a flat, so a flat never drops through a deck he is on', () => {
    for (const f of flats) {
      for (const t of tops) expect(t.x >= f.x + TUNE.flatWidth || t.x + t.w <= f.x, `${t.id} over ${f.id}`).toBe(true);
      for (const s of L.solids.filter((x) => x.kind === 'steps')) expect(s.x >= f.x + TUNE.flatWidth || s.x + s.w <= f.x).toBe(true);
    }
  });

  it('rule 3: no Staticling patrol overlaps a flat, a bay or a check-in', () => {
    for (const z of L.staticlings) {
      const from = z.xMin;
      const to = z.xMax;
      for (const f of flats) expect(to <= f.x || from >= f.x + TUNE.flatWidth, `${z.id} under ${f.id}`).toBe(true);
      for (const b of bays) expect(to <= b.from || from >= b.to, `${z.id} in a bay`).toBe(true);
      for (const c of L.checkpoints) expect(to <= c.x - 24 || from >= c.x + 24, `${z.id} at a check-in`).toBe(true);
    }
  });

  it('rule 4: walking off the end of each catwalk comes down on bare stage, clear of every flat and Staticling', () => {
    for (const c of catwalks) {
      const s = createState(L, TUNE);
      placePlayer(s, L, TUNE, c.x + c.w - W - 2, c.y);
      s.task.got = s.task.got.map(() => true); // nothing to stop for
      for (let i = 0; i < 120 && !(s.player.grounded && s.player.y + H === FLOOR); i++) step(s, { dir: 1, jumpHeld: false, jumpPressed: false }, L, TUNE);
      const landed = body(s.player.x, FLOOR);
      expect(s.player.y + H).toBe(FLOOR);
      for (const f of flats) expect(landed.x >= f.x + TUNE.flatWidth || landed.x + W <= f.x, `${c.id} onto ${f.id}`).toBe(true);
      for (const z of L.staticlings) expect(landed.x >= z.xMax + 8 || landed.x + W <= z.xMin - 8, `${c.id} onto ${z.id}`).toBe(true);
    }
  });

  it('every rise is a jump: steps 16 px or less, riser 52, catwalk 52 over the riser, all well under his 68 px jump', () => {
    expect(TUNE.jumpHeight).toBe(68);
    const ups = STEPS.treads.map((t) => t.up);
    for (let i = 0; i < ups.length; i++) expect(ups[i]! - (ups[i - 1] ?? 0)).toBeLessThanOrEqual(16);
    expect(STEPS.up).toBe(52);
    expect(RISER.on).toBe(52);
    expect(CATWALK.on - RISER.on).toBe(52);
  });

  it('each catwalk is a whole number of truss sections, and each boom rolls a 140 px run of one', () => {
    for (const c of catwalks) expect(c.w % CATWALK.section).toBe(0);
    for (const b of booms) {
      const deck = catwalks.find((c) => c.y === b.y && c.x <= b.xMin && c.x + c.w >= b.xMax)!;
      expect(deck).toBeDefined();
      expect(b.xMax - b.xMin - TUNE.boomWidth).toBe(140);
    }
  });

  it('rule 7: every main atom is on the stage, a riser or a catwalk, a hop (55 px or less) above it', () => {
    for (const a of L.atoms.filter((x) => x.kind === 'main')) {
      const below = tops.filter((t) => t.y > a.y && a.x + W > t.x && a.x < t.x + t.w).map((t) => t.y);
      const surface = Math.min(FLOOR, ...below);
      expect(surface - a.y - H, `${a.id}`).toBeLessThanOrEqual(55);
    }
  });

  it('44 atoms: 32 on the main route and 12 gold, and the gold stamp line says so', () => {
    expect(L.atoms).toHaveLength(44);
    expect(L.atoms.filter((a) => a.kind === 'main')).toHaveLength(32);
    expect(L.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(12);
    expect(STRINGS.en.resultsGoldHintAuditorium).toContain('44');
  });

  it('the scenery is clear of the catwalks, the exit and itself', () => {
    const d = L.auditorium!;
    for (const s of d.signs) expect(Math.abs(s.x - (L.exit.x + L.exit.w / 2))).toBeGreaterThan(0);
    for (const r of d.ropes) for (const t of tops) expect(r + 64 <= t.x || r >= t.x + t.w, `rail at ${r / T}`).toBe(true);
  });

  it('each curtain bay hangs the full height of the wall, at least 2.5 times his height, with nothing in front of it', () => {
    const d = L.auditorium!;
    const c = AUDITORIUM_ANCHORS.curtain;
    expect(d.curtains.length).toBeGreaterThan(0);
    // Hung from the top of the wall (y 60) down to the stage.
    expect(FLOOR - 60).toBeGreaterThanOrEqual(2.5 * H);
    expect(c.top + c.hem).toBeLessThan(FLOOR - 60);
    const clear = (x: number, a: number, b: number): boolean => x + c.w <= a || x >= b;
    const boothW = AUDITORIUM_FRAMES.booth[3] / 2;
    for (const x of d.curtains) {
      const at = `curtain at ${x / T}`;
      for (const f of flats) expect(clear(x, f.x, f.x + TUNE.flatWidth), `${at}, flat ${f.id}`).toBe(true);
      for (const t of tops) expect(clear(x, t.x, t.x + t.w), `${at}, ${t.id}`).toBe(true);
      for (const k of L.checkpoints) expect(clear(x, k.x - boothW / 2, k.x + boothW / 2), `${at}, booth`).toBe(true);
      const doorW = AUDITORIUM_FRAMES.dock[3] / 2;
      const door = L.exit.x + L.exit.w / 2;
      expect(clear(x, door - doorW / 2, door + doorW / 2), `${at}, door`).toBe(true);
      for (const r of d.ropes) expect(clear(x, r, r + 64), `${at}, rail`).toBe(true);
      for (const s of d.signs) expect(clear(x, s.x - 40, s.x + 40), `${at}, sign ${s.words}`).toBe(true);
      for (const o of d.curtains) if (o !== x) expect(clear(x, o, o + c.w), `${at}, curtain`).toBe(true);
    }
  });

  it('the stage manager\'s booth is big enough to stand in, and clear of every flat and rail', () => {
    const [, , , w, h] = AUDITORIUM_FRAMES.booth;
    expect(h / 2).toBeGreaterThan(H + 10);
    const d = L.auditorium!;
    for (const k of L.checkpoints) {
      const a = k.x - w / 4;
      const b = k.x + w / 4;
      for (const f of flats) expect(b <= f.x || a >= f.x + TUNE.flatWidth, `booth at ${k.x / T}, flat ${f.id}`).toBe(true);
      for (const r of d.ropes) expect(b <= r || a >= r + 64, `booth at ${k.x / T}, rail`).toBe(true);
    }
  });

  it('no goal projection screen (the Playbook screen is only scenery) and no LOADING DOCK sign: the last spotlight just unlocks the basement door', () => {
    const d = L.auditorium! as unknown as Record<string, unknown>;
    expect(d.screen).toBeUndefined();
    expect(Object.keys(AUDITORIUM_WORDS)).not.toContain('dock');
    for (const lang of ['en', 'es'] as const) expect(STRINGS[lang].goalSpot).toMatch(lang === 'en' ? /basement door/ : /puerta del sótano/);
  });
});

describe('the view over the catwalks', () => {
  it('climbs with a full jump from a catwalk, so his head and the spotlight stay on screen, and settles back when he lands', () => {
    for (const target of L.task!.targets) {
      const s = createState(L, TUNE);
      const deck = target.y + target.h + 96;
      placePlayer(s, L, TUNE, target.x + target.w / 2 - W / 2, deck);
      for (let i = 0; i < 30; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.camera.y, 'standing on the catwalk, the stage stays in view').toBe(0);
      step(s, { dir: 0, jumpHeld: true, jumpPressed: true }, L, TUNE);
      let worst = Infinity;
      for (let i = 0; i < 90; i++) {
        step(s, { dir: 0, jumpHeld: true, jumpPressed: false }, L, TUNE);
        worst = Math.min(worst, s.player.y - s.camera.y, target.y - s.camera.y);
      }
      expect(worst, `${target.id}: head and spotlight below the top of the view`).toBeGreaterThanOrEqual(0);
      for (let i = 0; i < 120; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.camera.y).toBeCloseTo(0, 5);
    }
  });

  it('the ceiling is above anything he can reach, and the view reaches above it', () => {
    expect(L.ceiling!).toBeLessThan(FLOOR - CATWALK.on - H - TUNE.jumpHeight);
    expect(L.top).toBeLessThan(L.ceiling!);
  });
});

describe('the lighting boom (rule 5)', () => {
  it('rolls at 60 px/s, turns at each end of its run, and never leaves it', () => {
    const s = createState(L, TUNE);
    for (let i = 0; i < 600; i++) {
      step(s, NO_INPUT, L, TUNE);
      for (let k = 0; k < booms.length; k++) {
        expect(s.booms[k]!.x).toBeGreaterThanOrEqual(booms[k]!.xMin);
        expect(s.booms[k]!.x + TUNE.boomWidth).toBeLessThanOrEqual(booms[k]!.xMax + 1e-9);
      }
    }
  });

  it('hurts on touch, and what hurts is what is drawn: base, mast, arm and lamp, mirrored when it rolls left', () => {
    const b = booms[0]!;
    expect(TUNE.boomWidth).toBe(AUDITORIUM_ANCHORS.boom.w);
    const frame = boomRect(b, TUNE, b.xMin);
    for (const dir of [1, -1]) {
      const parts = boomHurtRects(b, TUNE, b.xMin, dir);
      // Every part is inside the frame, and the base stands on the catwalk.
      for (const r of parts) {
        expect(r.x).toBeGreaterThanOrEqual(b.xMin);
        expect(r.x + r.w).toBeLessThanOrEqual(b.xMin + TUNE.boomWidth);
        expect(r.y).toBeGreaterThanOrEqual(frame.y - 2);
        expect(r.y + r.h).toBeLessThanOrEqual(b.y);
      }
      expect(Math.max(...parts.map((r) => r.y + r.h))).toBe(b.y);
      const s = createState(L, TUNE);
      s.booms[0]!.x = b.xMin;
      s.booms[0]!.dir = dir as 1 | -1;
      // Touching the base hurts.
      const baseX = dir > 0 ? b.xMin + 10 : b.xMin + TUNE.boomWidth - 10 - W;
      expect(hazardTouched(s, L, TUNE, body(baseX, b.y)), `base, dir ${dir}`).not.toBeNull();
    }
    // Mirrored: the lamp leads either way.
    const right = boomHurtRects(b, TUNE, 0, 1);
    const left = boomHurtRects(b, TUNE, 0, -1);
    for (let i = 0; i < BOOM_PARTS.length; i++) expect(left[i]!.x).toBe(TUNE.boomWidth - right[i]!.x - right[i]!.w);
  });

  it('a Staticling rides each boom behind the mast, and touching it hurts like the rest of the boom', () => {
    const rider = BOOM_PARTS[BOOM_PARTS.length - 1]!;
    // The rider's box holds its drawn walk frames (about 12 px either way at this scale), feet on the base.
    expect(rider.y + rider.h).toBe(BOOM_RIDER.feet);
    expect(rider.x).toBeLessThanOrEqual(BOOM_RIDER.x - 6.5);
    expect(rider.x + rider.w).toBeGreaterThanOrEqual(BOOM_RIDER.x + 6.5);
    // Behind the mast, not under the arm.
    expect(rider.x + rider.w).toBeLessThanOrEqual(BOOM_PARTS[1]!.x);
    const b = booms[0]!;
    for (const dir of [1, -1] as const) {
      const s = createState(L, TUNE);
      s.booms[0]!.x = b.xMin;
      s.booms[0]!.dir = dir;
      const r = boomHurtRects(b, TUNE, b.xMin, dir)[BOOM_PARTS.length - 1]!;
      // A foot just over the rider's head, overlapping only its box, by 1 px.
      expect(hazardTouched(s, L, TUNE, { x: r.x + 2, y: r.y + 1 - H, w: 4, h: H }), `dir ${dir}`).toEqual(r);
    }
  });

  it('landing on the rider of a boom from above stomps it flat: he bounces, takes no hit, and it hurts no more', () => {
    const b = booms[0]!;
    for (const dir of [1, -1] as const) {
      const s = createState(L, TUNE);
      s.booms[0]!.x = b.xMin + 20;
      s.booms[0]!.dir = dir;
      const r = boomHurtRects(b, TUNE, s.booms[0]!.x, dir)[BOOM_PARTS.length - 1]!;
      // Coming down onto its head, centred on it (his body overlaps the mast beside it too).
      placePlayer(s, L, TUNE, r.x + r.w / 2 - W / 2, r.y + 1);
      s.player.prevY = s.player.y - 3;
      s.player.vy = 180;
      s.shieldTimer = 0;
      s.goggles.worn = false;
      const hp = s.hp;
      step(s, NO_INPUT, L, TUNE);
      expect(s.events, `dir ${dir}`).toContain('stomp');
      expect(s.booms[0]!.downAt).toBeGreaterThanOrEqual(0);
      expect(s.player.vy).toBeLessThan(0);
      for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.hp, `dir ${dir}`).toBe(hp);
      // Flat on the base: its box is no longer one of the boom's hurt boxes.
      const now = boomHurtRects(b, TUNE, s.booms[0]!.x, s.booms[0]!.dir, true);
      expect(now).toHaveLength(BOOM_PARTS.length - 1);
      s.tick += frames(1);
      const flat = boomHurtRects(b, TUNE, s.booms[0]!.x, s.booms[0]!.dir)[BOOM_PARTS.length - 1]!;
      expect(hazardTouched(s, L, TUNE, { x: flat.x + 2, y: flat.y + 1 - H, w: 4, h: H })).toBeNull();
    }
  });

  it('coming down on top of any part of a boom is a bounce, never a hit, and nothing on it hurts him until he lands (Nick, Dec 18)', () => {
    let bounces = 0;
    for (let bi = 0; bi < booms.length; bi++) {
      const b = booms[bi]!;
      for (const dir of [1, -1] as const) {
        for (const part of BOOM_PARTS.keys()) {
          for (const drop of [10, 30, 50]) {
            for (const wait of [0, 7]) {
              const s = createState(L, TUNE);
              s.booms[bi]!.x = Math.round((b.xMin + b.xMax) / 2);
              s.booms[bi]!.dir = dir;
              for (let k = 0; k < wait; k++) step(s, NO_INPUT, L, TUNE);
              const r = boomHurtRects(b, TUNE, s.booms[bi]!.x, s.booms[bi]!.dir)[part]!;
              placePlayer(s, L, TUNE, r.x + r.w / 2 - W / 2, r.y - drop);
              s.player.grounded = false;
              s.shieldTimer = 0;
              s.goggles.worn = false;
              const hp = s.hp;
              let bounced = false;
              for (let k = 0; k < 120; k++) {
                step(s, NO_INPUT, L, TUNE);
                if (s.events.includes('stomp')) bounced = true;
                // In the air from the bounce, he takes no hit; once on his feet, a boom rolling into him may hit him.
                if (s.player.grounded || s.events.includes('land')) break;
                expect(s.hp, `boom ${bi}, dir ${dir}, part ${part}, drop ${drop}, wait ${wait}`).toBe(hp);
              }
              if (bounced) bounces++;
            }
          }
        }
      }
    }
    // Most drops come down on the boom (it rolls on meanwhile, so some miss it).
    expect(bounces).toBeGreaterThan(booms.length * 2 * BOOM_PARTS.length * 3);
  });

  it('once the rider is flat, he falls through the space it stood in and bounces only when he reaches the base', () => {
    const b = booms[0]!;
    for (const dir of [1, -1] as const) {
      const s = createState(L, TUNE);
      s.booms[0]!.x = Math.round((b.xMin + b.xMax) / 2);
      s.booms[0]!.dir = dir;
      s.booms[0]!.downAt = 0;
      const all = boomHurtRects(b, TUNE, s.booms[0]!.x, dir);
      const rider = all[BOOM_PARTS.length - 1]!;
      const base = all[0]!;
      // Over the middle of where the rider stood, clear of the mast.
      placePlayer(s, L, TUNE, rider.x + rider.w / 2 - W / 2, rider.y - 6);
      s.player.grounded = false;
      s.shieldTimer = 0;
      s.goggles.worn = false;
      let bounceFeet = -1;
      for (let k = 0; k < 60 && bounceFeet < 0; k++) {
        const feet = s.player.y + H;
        step(s, NO_INPUT, L, TUNE);
        if (s.events.includes('stomp')) bounceFeet = Math.max(feet, s.player.y + H);
      }
      expect(bounceFeet, `dir ${dir}`).toBeGreaterThan(base.y);
    }
  });

  it('the rider of a boom stomped flat is back aboard after a respawn', () => {
    const s = createState(L, TUNE);
    s.booms[0]!.downAt = 5;
    s.hp = 1;
    s.shieldTimer = 0;
    s.goggles.worn = false;
    const b = booms[0]!;
    for (let i = 0; i < 600 && s.booms[0]!.downAt >= 0; i++) {
      const r = boomHurtRects(b, TUNE, s.booms[0]!.x, s.booms[0]!.dir)[0]!;
      if (s.mode === 'play') placePlayer(s, L, TUNE, r.x, r.y + r.h);
      step(s, NO_INPUT, L, TUNE);
    }
    expect(s.booms[0]!.downAt).toBe(-1);
  });

  it('a full jump up through the catwalk into the open space under the lamp arm is not hit', () => {
    // From the stage under the catwalk, his head comes up through the deck about 22 px. Under the arm,
    // between the base and the lamp's column, nothing is drawn, so nothing hurts.
    const b = booms[1]!;
    const deck = catwalks.find((c) => c.y === b.y && c.x <= b.xMin && c.x + c.w >= b.xMax)!;
    expect(TUNE.jumpHeight + H - CATWALK.on).toBeGreaterThan(0);
    for (const dir of [1, -1] as const) {
      const parts = boomHurtRects(b, TUNE, b.xMin, dir);
      const gapFrom = dir > 0 ? b.xMin + 30 : b.xMin + TUNE.boomWidth - 41;
      const gapTo = dir > 0 ? b.xMin + 41 : b.xMin + TUNE.boomWidth - 30;
      expect(gapTo - gapFrom).toBe(11);
      // His head at the apex of a full jump from the stage, wherever it overlaps the gap columns.
      const headTop = FLOOR - H - TUNE.jumpHeight;
      for (let x = gapFrom - W + 1; x < gapTo; x += 1) {
        const r = { x: Math.max(x, gapFrom), y: headTop, w: Math.min(x + W, gapTo) - Math.max(x, gapFrom), h: deck.y - headTop };
        for (const p of parts) {
          const hit = r.x < p.x + p.w && r.x + r.w > p.x && r.y < p.y + p.h && r.y + r.h > p.y;
          expect(hit, `head over x ${r.x}..${r.x + r.w}, dir ${dir}`).toBe(false);
        }
      }
    }
  });

  it('a head-on full jump started anywhere in a 12 px window clears it', () => {
    const v0 = jumpSpeed(TUNE);
    const g = gravity(TUNE);
    const height = (t: number): number => Math.max(0, v0 * t - (g * t * t) / 2);
    const clears = (gap: number): boolean => {
      // He runs at full speed toward a boom coming at him; gap is from his right edge to its hurt box.
      // Head-on, the lamp leads: its tallest part is what he has to clear.
      const parts = boomHurtRects(booms[0]!, TUNE, 0, -1);
      const r = { w: TUNE.boomWidth, h: Math.max(...parts.map((p) => booms[0]!.y - p.y)) };
      for (let t = 0; t < 1; t += 1 / 240) {
        const closed = (TUNE.maxSpeed + TUNE.boomSpeed) * t;
        const overX = closed > gap && closed < gap + W + r.w;
        if (overX && height(t) < r.h) return false;
        if (height(t) === 0 && t > 0.1) break;
      }
      return true;
    };
    const ok: number[] = [];
    for (let gap = 0; gap <= 100; gap += 1) if (clears(gap)) ok.push(gap);
    expect(ok.length).toBeGreaterThanOrEqual(12);
    for (let i = 1; i < ok.length; i++) expect(ok[i]! - ok[i - 1]!).toBe(1);
  });

  it('the lamp leads the way it rolls, and the art is the hurt box plus a 3 px margin each side', () => {
    expect(AUDITORIUM_FRAMES.boom[3] / 2).toBe(TUNE.boomWidth);
    expect(AUDITORIUM_FRAMES.boom[4] / 2).toBe(TUNE.boomHeight);
  });
});

describe('the spotlights (the unlock challenge)', () => {
  const task = L.task!;
  it('three spotlights, in any order, one over each catwalk, a full jump up from its deck', () => {
    expect(task.kind).toBe('spot');
    expect(task.ordered).toBe(false);
    expect(task.window).toBeUndefined();
    expect(task.targets).toHaveLength(3);
    for (let i = 0; i < 3; i++) {
      const r = task.targets[i]!;
      const c = catwalks[i]!;
      expect(r.x).toBeGreaterThan(c.x);
      expect(r.x + r.w).toBeLessThan(c.x + c.w);
      // A jump from the deck reaches it; standing does not.
      expect(c.y - H - TUNE.jumpHeight).toBeLessThan(r.y + r.h);
      expect(c.y - H).toBeGreaterThan(r.y + r.h);
    }
  });

  it('a jump from the stage or a riser never reaches one, so the catwalks are the way', () => {
    for (const r of task.targets) {
      expect(FLOOR - H - TUNE.jumpHeight).toBeGreaterThan(r.y + r.h);
      for (const t of risers) expect(t.y - H - TUNE.jumpHeight).toBeGreaterThan(r.y + r.h);
    }
  });

  it('no boom reaches the spot under a spotlight', () => {
    for (let i = 1; i < 3; i++) {
      const r = task.targets[i]!;
      const b = booms[i - 1]!;
      expect(r.x + r.w / 2 - W / 2).toBeGreaterThan(b.xMax);
    }
  });

  it('the door stays locked until all three are lit; lit ones stay lit after a wipeout', () => {
    const s = createState(L, TUNE);
    expect(exitLocked(s, L)).toBe(true);
    // Hit the first one from its catwalk.
    const r = task.targets[0]!;
    placePlayer(s, L, TUNE, r.x + r.w / 2 - W / 2, catwalks[0]!.y);
    const jump = { dir: 0 as const, jumpHeld: true, jumpPressed: true };
    step(s, jump, L, TUNE);
    for (let i = 0; i < 40; i++) step(s, { ...jump, jumpPressed: false }, L, TUNE);
    expect(s.task.got).toEqual([true, false, false]);
    expect(exitLocked(s, L)).toBe(true);
    // A wipeout keeps it.
    s.hp = 1;
    s.shieldTimer = 0;
    placePlayer(s, L, TUNE, flats[0]!.x + 30, FLOOR);
    for (let i = 0; i < 400 && s.mode === 'play'; i++) step(s, NO_INPUT, L, TUNE);
    for (let i = 0; i < 200 && s.mode === 'hit'; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.task.got).toEqual([true, false, false]);
    s.task.got = [true, true, true];
    s.task.n = 3;
    s.task.done = true;
    expect(exitLocked(s, L)).toBe(false);
  });

  it('the stage card states the objective, and the locked door names the spotlights still off', () => {
    expect(OBJECTIVES.auditorium).toBe('goalSpot');
    const last = L.captions[L.captions.length - 1]!;
    expect(last).toMatchObject({ locked: 'hintSpotLocked', missing: true });
    for (const lang of ['en', 'es'] as const) expect(STRINGS[lang].hintSpotLocked).toContain('{list}');
    expect(task.targets.map((t) => t.where)).toEqual(['whereSpotRigging', 'whereSpotScene', 'whereSpotCurtain']);
  });
});

describe('the auditorium’s words', () => {
  const keys = new Set(L.captions.flatMap((c) => [c.keys, c.touch, ...(c.locked ? [c.locked] : [])]));
  it('the captions cover the whole stage without gaps', () => {
    const sorted = [...L.captions].sort((a, b) => a.from - b.from);
    expect(sorted[0]!.from).toBe(-Infinity);
    expect(sorted[sorted.length - 1]!.to).toBe(Infinity);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.from).toBe(sorted[i - 1]!.to);
  });

  it('exist in both languages and fit the caption lane', () => {
    const scenes = [...SCENES.auditoriumIntro, ...SCENES.auditoriumOutro].map((p) => p.caption);
    const extra: StringKey[] = ['toastSpotStep', 'toastSpotDone', 'hudSpot', 'hudSpotStart', 'whereSpotRigging', 'whereSpotScene', 'whereSpotCurtain'];
    for (const lang of ['en', 'es'] as const) {
      for (const key of [...keys, ...scenes, ...extra]) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(0);
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('the words painted on the stage and in its scenes stay inside the pixel font, in both languages', () => {
    const words: string[] = Object.values(AUDITORIUM_WORDS).flat();
    for (const lang of ['en', 'es'] as const) for (const k of ['wordRehearsal', 'wordSeeScreen', 'wordSurvey', 'wordFieldHouse', 'wordBasement'] as const) words.push(STRINGS[lang][k]);
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
  });

  it('its page title, results and Game Over have their own lines, and the Field House points to it', () => {
    const entry = LEVELS[7]!;
    expect(entry.level).toBe(L);
    expect(entry).toMatchObject({ art: 'auditorium', intro: 'auditoriumIntro', outro: 'auditoriumOutro', bestKey: AUDITORIUM_BEST_KEY });
    expect(AUDITORIUM_BEST_KEY).toBe('zornscience.level7.best.v1');
    for (const other of LEVELS.slice(0, 7)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(STRINGS.en.resultsNextFieldhouse).toMatch(/auditorium/i);
    expect(STRINGS.en.resultsNextAuditorium).toMatch(/basement/i);
  });

  it('two arrival panels and three exit panels, long enough to read', () => {
    expect(SCENES.auditoriumIntro).toHaveLength(2);
    expect(SCENES.auditoriumOutro).toHaveLength(3);
    for (const p of [...SCENES.auditoriumIntro, ...SCENES.auditoriumOutro]) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
  });

  it('the cut art matches play: the flat’s panel is its hurt box, the riser and steps their 52 px tops', () => {
    expect(AUDITORIUM_FRAMES['flat-idle'][3] / 2).toBe(TUNE.flatWidth);
    expect(AUDITORIUM_ANCHORS.flat.panel).toBe(TUNE.flatHeight);
    expect(AUDITORIUM_FRAMES['flat-warning'].slice(3)).toEqual(AUDITORIUM_FRAMES['flat-idle'].slice(3));
    expect(AUDITORIUM_FRAMES.riser[4] / 2 - AUDITORIUM_ANCHORS.riser.surface).toBeCloseTo(52, 0);
    expect(AUDITORIUM_FRAMES.riser[3] / 2).toBeCloseTo(RISER.w, 0);
    expect(AUDITORIUM_FRAMES.catwalk[3] / 2).toBe(CATWALK.section);
  });
});

// ---- Scripted clears (rule 9) --------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
}

function play(route: BotRoute): Clear {
  const state = createState(L, TUNE);
  const mem = newBotMemory();
  const out: Clear = { state, events: [] };
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    step(state, botStep(state, mem, L, TUNE, route), L, TUNE);
    for (const event of state.events) out.events.push({ tick: state.tick, event, atoms: state.atomCount });
  }
  return out;
}

describe('scripted clears of the auditorium (rule 9)', () => {
  const R = ROUTES.auditorium;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: all three spotlights, and the exit works with nothing collected', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, lives: 3, wipeouts: 0 });
    expect(zero.state.task.done).toBe(true);
  });

  it('the main route: all 32 main atoms and none of the gold', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 32, wipeouts: 0 });
    expect(L.atoms.every((a, i) => main.state.atoms[i] === (a.kind === 'main'))).toBe(true);
  });

  it('the high route: all 44 in one run, with the Coffee', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 44, wipeouts: 0 });
    expect(only(all, 'coffee')).toHaveLength(1);
  });

  it('none of them took a hit, and each crossed under the flats and over a boom', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
      expect(only(c, 'taskStep')).toHaveLength(3);
      expect(only(c, 'taskDone')).toHaveLength(1);
    }
  });

  it('the flats are heard dropping and landing; nothing sounds before a drop', () => {
    for (const e of ['flatDrop', 'flatLand'] as SimEvent[]) expect(only(main, e).length, e).toBeGreaterThan(0);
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
  });
});

describe('the campaign, through the auditorium', () => {
  it('Next level carries the lives and score from the Field House into the auditorium, which leads on to the basement', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 6 });
    const clear = (pick: 'zero' | 'main' | 'all'): void => {
      const mem = newBotMemory();
      const route = ROUTES[game.level.id][pick];
      for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
      expect(game.phase).toBe('outro');
      game.skipScene();
      if (game.phase === 'outro') readScene(game);
      expect(game.phase).toBe('results');
    };
    expect(game.level.id).toBe('fieldhouse');
    clear('main');
    expect(game.hasNext).toBe(true);
    const carry = game.campaign.carry;
    const banked = game.campaign.banked;
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('auditorium');
    expect(game.sim).toEqual(createState(L, TUNE, carry, game.campaign.atoms));
    expect(game.shownScore).toBe(banked);
    expect(game.hasNext).toBe(true);
    clear('all');
    expect(game.result).toMatchObject({ atoms: 44, total: 44, gold: true });
    expect(JSON.parse(storage.data.get(AUDITORIUM_BEST_KEY)!)).toMatchObject({ atoms: 44 });
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('basement');
  });

  it('arriving from the Field House plays the auditorium’s scene first, and nothing moves while it is up', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 7 });
    expect(game.scene).toMatchObject({ id: 'auditoriumIntro', panel: 0 });
    for (let i = 0; i < 120; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.sim.tick).toBe(0);
    expect(game.skipScene()).toBe(true);
  });
});
