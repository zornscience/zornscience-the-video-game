import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS } from '../src/font';
import { createGags, stepGags, type GagEvent } from '../src/gags';
import { Game, SCENES } from '../src/game';
import { HALL } from '../src/hall';
import { HR_POSTERS, POSTER_KINDS, bookCartRect, type Rect } from '../src/level';
import { LEVELS } from '../src/levels';
import { LUNCH } from '../src/lunch';
import { BIG, COPIER, DESK, FILER, OFFICE, OFFICE_WORDS, posterLines } from '../src/office';
import { POSTER, ROOM, overCartLane, posterWidth } from '../src/officeart';
import { OFFICE_ANCHORS, OFFICE_FRAMES } from '../src/officepack';
import { frameSize } from '../src/pack';
import { NO_INPUT, cartCueing, cartLoop, createState, exitLocked, hazardTouched, jamCleared, jetFrames, step, type SimEvent, type SimState } from '../src/sim';
import { OFFICE_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { SIM_HZ, TUNE, VIEW, frames } from '../src/tunables';
import { memoryStorage, readScene } from './helpers';

const T = VIEW.tile;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FLOOR = OFFICE.floorY;
const jets = OFFICE.jets!;
const latches = OFFICE.latches!;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const copiers = OFFICE.solids.filter((s) => s.kind === 'copier');
const filers = OFFICE.solids.filter((s) => s.kind === 'filer');
const desks = OFFICE.tops!.filter((t) => t.kind === 'desk');
const PERIOD = Object.values(jetFrames(TUNE)).reduce((a, b) => a + b, 0);

/** His body standing with its left edge at x on a surface whose top is y. */
const body = (x: number, y: number): Rect => ({ x, y: y - H, w: W, h: H });

function put(state: SimState, x: number, feetY: number): void {
  const p = state.player;
  Object.assign(p, { x, prevX: x, y: feetY - H, prevY: feetY - H, vx: 0, vy: 0 });
}

// ---- Paper bursts --------------------------------------------------------------------

describe('paper bursts', () => {
  it('a safe, warn, active cycle of 3.2 s: 1.5 s safe, 0.75 s warning, 0.95 s burst', () => {
    expect(jetFrames(TUNE)).toEqual({ safe: 90, warn: 45, active: 57 });
    expect(PERIOD).toBe(192);
  });

  it('hurts only while active: a body in the band is touched exactly on the active steps', () => {
    const state = createState(OFFICE, TUNE);
    const j = jets.findIndex((d) => d.id === 'C1L');
    const def = jets[j]!;
    const b = body(def.x + def.w / 2 - W / 2, FLOOR);
    const seen = new Set<string>();
    for (let i = 0; i < 2 * PERIOD; i++) {
      step(state, NO_INPUT, OFFICE, TUNE);
      const phase = state.jets[j]!.phase;
      seen.add(phase);
      const hit = hazardTouched(state, OFFICE, TUNE, b);
      expect(hit !== null && hit.x === def.x && hit.y === def.y, `${i} ${phase}`).toBe(phase === 'active');
    }
    expect([...seen].sort()).toEqual(['active', 'safe', 'warn']);
  });

  it('each band comes straight out of the side of its copier, low, and reaches 96 px', () => {
    for (const d of jets) {
      const c = OFFICE.solids.find((s) => s.id === d.copier)!;
      expect(d.dir < 0 ? d.x + d.w : d.x, d.id).toBe(d.dir < 0 ? c.x : c.x + c.w);
      expect(d.w).toBe(96);
      expect(d.y + d.h, d.id).toBeLessThan(FLOOR); // off the floor: never a pit
      expect(d.y, d.id).toBeGreaterThan(c.y); // below the lid
    }
  });

  it('never reaches anyone standing on a copier lid or a filing cabinet, wherever on it he stands', () => {
    // F4 is the way back up past the shared copier: its burst reaches it until the jam is cleared, then stops for good.
    const jam = OFFICE.jam!.jets;
    for (const s of [...copiers, ...filers]) {
      for (let x = s.x - W + 1; x <= s.x + s.w - 1; x++) {
        for (const d of jets) {
          if (s.id === 'F4' && jam.includes(d.id)) continue;
          expect(overlaps(body(x, s.y), d), `${s.id} ${x} ${d.id}`).toBe(false);
        }
      }
    }
  });

  it('nobody is stranded past the shared copier: a desk and a cabinet climb back to its lid', () => {
    const big = OFFICE.solids.find((s) => s.id === 'BIG')!;
    const f4 = OFFICE.solids.find((s) => s.id === 'F4')!;
    const d17 = desks.find((t) => t.id === 'D17')!;
    expect(f4.x).toBe(big.x + big.w); // flush: from its top, a jump left lands on the lid
    expect(d17.x).toBeGreaterThanOrEqual(f4.x + f4.w);
    const rise = (from: number, to: number) => from - to;
    const full = 68;
    expect(rise(FLOOR, d17.y)).toBeLessThan(full);
    expect(rise(d17.y, f4.y)).toBeLessThan(full);
    expect(rise(f4.y, big.y)).toBeLessThan(full);
    // And in play: from the floor past the desk, Left held with a full jump at each step lands him on the lid.
    const state = createState(OFFICE, TUNE);
    state.latch = 3; // the climb back is the same before; this keeps the bursts out of it
    put(state, d17.x + d17.w + 8, FLOOR);
    let held = 0;
    for (let i = 0; i < 60 * 6 && !(state.player.grounded && state.player.y + H === big.y); i++) {
      const p = state.player;
      const press = p.grounded && held === 0;
      if (press) held = 40;
      if (held > 0) held -= 1;
      step(state, { dir: -1, jumpHeld: held > 0, jumpPressed: press }, OFFICE, TUNE);
    }
    expect(state.player.y + H).toBe(big.y);
  });

  it('does reach the floor and the desks beside a copier: the burst is what makes the desk next to it a timed spot', () => {
    expect(jets.some((d) => overlaps(body(d.x + 10, FLOOR), d))).toBe(true);
    expect(desks.some((t) => jets.some((d) => overlaps(body(Math.max(t.x, d.x), t.y), d) && t.x < d.x + d.w && t.x + t.w > d.x))).toBe(true);
  });
});

// ---- Stop-start file carts -----------------------------------------------------------

describe('stop-start file carts', () => {
  const k1 = OFFICE.bookCarts.findIndex((c) => c.id === 'K1');

  it('every office cart stops at its ends, and no cart in the hall or the cafeteria does', () => {
    expect(OFFICE.bookCarts.length).toBe(7);
    for (const c of OFFICE.bookCarts) expect(c.stops, c.id).toBeDefined();
    for (const c of [...HALL.bookCarts, ...LUNCH.bookCarts]) expect(c.stops, c.id).toBeUndefined();
  });

  it('a loop is 6.4 s, exactly two burst cycles, so carts and bursts keep the same timing forever', () => {
    for (const c of OFFICE.bookCarts) expect(cartLoop(c, TUNE), c.id).toBe(2 * PERIOD);
  });

  it('stands still 0.8 s at each end; the lamp shows for the last 0.6 s; then it rolls the lane at the cart speed', () => {
    const state = createState(OFFICE, TUNE);
    const def = OFFICE.bookCarts[k1]!;
    const c = state.carts[k1]!;
    expect(c).toMatchObject({ x: def.xMin, stopped: true, t: 0 });
    const dwell = frames(TUNE.cartDwell);
    const cue = frames(TUNE.cartCue);
    const cueSteps: number[] = [];
    let i = 0;
    for (; i < dwell; i++) {
      step(state, NO_INPUT, OFFICE, TUNE);
      expect(c.x).toBe(def.xMin);
      if (cartCueing(c, TUNE)) cueSteps.push(i);
      if (state.events.includes('cartCue')) expect(cartCueing(c, TUNE)).toBe(true);
    }
    expect(cueSteps.length).toBe(cue);
    expect(c.stopped).toBe(false);
    const start = c.x;
    for (let k = 0; k < 30; k++) step(state, NO_INPUT, OFFICE, TUNE);
    expect(c.x - start).toBeCloseTo(TUNE.bookCartSpeed * 0.5, 0);
  });

  it('rattles as its lamp lights, only when it is near the screen', () => {
    const state = createState(OFFICE, TUNE);
    let cues = 0;
    for (let i = 0; i < 2 * PERIOD; i++) {
      step(state, NO_INPUT, OFFICE, TUNE);
      cues += state.events.filter((e) => e === 'cartCue').length;
    }
    expect(cues).toBe(0); // at the start no cart is in view
    const near = createState(OFFICE, TUNE);
    near.shieldTimer = 60 * 60;
    put(near, OFFICE.bookCarts[k1]!.xMin - 40, FLOOR);
    near.camera.x = near.camera.prevX = OFFICE.bookCarts[k1]!.xMin - 120;
    for (let i = 0; i < 2 * PERIOD; i++) {
      step(near, NO_INPUT, OFFICE, TUNE);
      if (!near.events.includes('cartCue')) continue;
      cues += 1;
      const lit = near.carts.some((c) => cartCueing(c, TUNE) && c.t === frames(TUNE.cartDwell) - frames(TUNE.cartCue) && Math.abs(c.x - near.camera.x - VIEW.width / 2) < VIEW.width);
      expect(lit).toBe(true);
    }
    expect(cues).toBeGreaterThanOrEqual(2);
  });

  it('its box stays the 32 px book-cart box, and the 40 px picture overhangs it 4 px each side', () => {
    expect(TUNE.bookCartWidth).toBe(32);
    expect(OFFICE_ANCHORS.cart.w).toBe(40);
    const r = bookCartRect(OFFICE, TUNE, 100);
    expect(r.w).toBe(32);
  });
});

// ---- Latches, the jam and the locked door --------------------------------------------

describe('the shared copier’s latches', () => {
  const big = OFFICE.solids.find((s) => s.id === 'BIG')!;

  /** Drop him onto a latch from just above it, safe from the bursts, and let him settle. */
  function landOn(state: SimState, i: number): void {
    const top = latches[i]!.top;
    state.shieldTimer = 60 * 60;
    put(state, top.x + top.w / 2 - W / 2, top.y - 2);
    for (let k = 0; k < 10; k++) step(state, NO_INPUT, OFFICE, TUNE);
  }

  it('three latches up the copier’s left side, each higher than the last, the third flush against it', () => {
    expect(latches.map((l) => l.id)).toEqual(['L1', 'L2', 'L3']);
    for (let i = 1; i < 3; i++) expect(latches[i]!.top.y).toBeLessThan(latches[i - 1]!.top.y);
    expect(latches[2]!.top.x + latches[2]!.top.w).toBe(big.x);
    expect(latches[2]!.top.y).toBeGreaterThan(big.y); // the lid is one more jump up
  });

  it('close in order: landing on the lit one closes it; landing on another does nothing', () => {
    const state = createState(OFFICE, TUNE);
    landOn(state, 1);
    expect(state.latch).toBe(0);
    landOn(state, 0);
    expect(state.latch).toBe(1);
    landOn(state, 0); // already closed
    expect(state.latch).toBe(1);
    landOn(state, 2);
    expect(state.latch).toBe(1);
    landOn(state, 1);
    landOn(state, 2);
    expect(state.latch).toBe(3);
    expect(jamCleared(state, OFFICE)).toBe(true);
  });

  it('stay closed after a wipeout, like atoms', () => {
    const state = createState(OFFICE, TUNE);
    landOn(state, 0);
    landOn(state, 1);
    state.shieldTimer = 0;
    state.hp = 1;
    const d = jets.find((j) => j.id === 'C1L')!;
    for (let i = 0; i < 60 * 10 && state.wipeouts === 0; i++) {
      if (state.mode === 'play') put(state, d.x + 20, FLOOR);
      step(state, NO_INPUT, OFFICE, TUNE);
    }
    expect(state.wipeouts).toBe(1);
    for (let i = 0; i < 60 * 5 && state.mode !== 'play'; i++) step(state, NO_INPUT, OFFICE, TUNE);
    expect(state.latch).toBe(2);
  });

  it('the door is locked until the third latch closes, then it is the exit', () => {
    const at = (state: SimState): void => {
      const e = OFFICE.exit;
      put(state, e.x + e.w / 2 - W / 2, FLOOR);
      step(state, NO_INPUT, OFFICE, TUNE);
    };
    const locked = createState(OFFICE, TUNE);
    expect(exitLocked(locked, OFFICE)).toBe(true);
    at(locked);
    expect(locked.mode).toBe('play');
    locked.latch = 3;
    expect(exitLocked(locked, OFFICE)).toBe(false);
    at(locked);
    expect(locked.mode).toBe('cleared');
  });

  it('closing latch 3 on the first active step of the left burst: no damage that step or after, and the paper drifts down', () => {
    const state = createState(OFFICE, TUNE);
    const j = jets.findIndex((d) => d.id === 'BIGL');
    const top = latches[2]!.top;
    // Dropped onto latch 3 a few steps early, so that he lands on it as the burst starts.
    for (let lead = 1; lead < 8; lead++) {
      const probe = createState(OFFICE, TUNE);
      const warnEnd = jetFrames(TUNE).warn;
      for (let i = 0; i < 2 * PERIOD && !(probe.jets[j]!.phase === 'warn' && probe.jets[j]!.t === warnEnd - lead); i++) step(probe, NO_INPUT, OFFICE, TUNE);
      probe.latch = 2;
      put(probe, top.x + top.w / 2 - W / 2, top.y - 1);
      for (let i = 0; i < lead && probe.latch < 3; i++) step(probe, NO_INPUT, OFFICE, TUNE);
      if (probe.latch === 3 && probe.events.includes('jamCleared')) {
        Object.assign(state, structuredClone(probe));
        break;
      }
    }
    expect(state.latch).toBe(3);
    expect(state.events).toContain('jamCleared');
    expect(state.events).toContain('jamCleared');
    const hp = state.hp;
    // Hold Left off the latch, down through the band, for the rest of the burst and beyond.
    const band = jets[j]!;
    let inBand = 0;
    for (let i = 0; i < 120; i++) {
      // Left off the latch and down into the band, then stand there.
      step(state, { dir: i < 12 ? -1 : 0, jumpHeld: false, jumpPressed: false }, OFFICE, TUNE);
      if (overlaps({ x: state.player.x, y: state.player.y, w: W, h: H }, band)) inBand += 1;
      expect(state.events, `${i}`).not.toContain('hurt');
      expect(state.jets[j]!.phase).toBe('safe');
    }
    expect(inBand).toBeGreaterThan(frames(TUNE.jetActive)); // he stood in the band for longer than a whole burst
    expect(state.hp).toBe(hp);
    expect(state.jets[j]!.fired).toBe(true); // drawn as spent paper drifting down
    // A body anywhere in either band touches nothing.
    for (const d of jets.filter((d) => OFFICE.jam!.jets.includes(d.id))) {
      expect(hazardTouched(state, OFFICE, TUNE, { x: d.x, y: d.y, w: d.w, h: d.h })).toBeNull();
    }
  });

  it('a parked cart stays at the end it parked at through a wipeout, whichever end that is', () => {
    const k7 = OFFICE.bookCarts.findIndex((c) => c.id === 'K7');
    const def = OFFICE.bookCarts[k7]!;
    const ends = new Set<number>();
    for (let wait = 0; wait < 2 * PERIOD; wait += 24) {
      const state = createState(OFFICE, TUNE);
      for (let i = 0; i < wait; i++) step(state, NO_INPUT, OFFICE, TUNE);
      state.latch = 3;
      for (let i = 0; i < PERIOD; i++) step(state, NO_INPUT, OFFICE, TUNE);
      const parkedAt = state.carts[k7]!.x;
      expect(state.carts[k7]!.parked).toBe(true);
      ends.add(parkedAt);
      // A wipeout on the first burst, far from the cart.
      state.hp = 1;
      const d = jets.find((j) => j.id === 'C1L')!;
      for (let i = 0; i < 60 * 10 && state.wipeouts === 0; i++) {
        if (state.mode === 'play') put(state, d.x + 20, FLOOR);
        step(state, NO_INPUT, OFFICE, TUNE);
      }
      expect(state.wipeouts).toBe(1);
      for (let i = 0; i < 60 * 5 && state.mode !== 'play'; i++) step(state, NO_INPUT, OFFICE, TUNE);
      expect(state.carts[k7]).toMatchObject({ x: parkedAt, parked: true });
    }
    expect([...ends].sort((a, b) => a - b)).toEqual([def.xMin, def.xMax - TUNE.bookCartWidth]); // both ends were tried
  });

  it('clearing the jam stops its bursts at once, and parks the cart on the approach', () => {
    for (let wait = 0; wait < PERIOD; wait += 16) {
      const state = createState(OFFICE, TUNE);
      for (let i = 0; i < wait; i++) step(state, NO_INPUT, OFFICE, TUNE);
      state.latch = 3;
      const held = jets.map((d, i) => (OFFICE.jam!.jets.includes(d.id) ? i : -1)).filter((i) => i >= 0);
      expect(held).toHaveLength(2);
      step(state, NO_INPUT, OFFICE, TUNE);
      const k7 = OFFICE.bookCarts.findIndex((c) => c.id === 'K7');
      for (let i = 0; i < 3 * PERIOD; i++) {
        step(state, NO_INPUT, OFFICE, TUNE);
        for (const j of held) expect(state.jets[j]!.phase, `${wait} ${i}`).toBe('safe');
      }
      const x = state.carts[k7]!.x;
      for (let i = 0; i < PERIOD; i++) step(state, NO_INPUT, OFFICE, TUNE);
      expect(state.carts[k7]!.x).toBe(x);
      expect(state.carts[k7]!.parked).toBe(true);
      // Parked, it is switched off: touching it costs nothing.
      const r = bookCartRect(OFFICE, TUNE, state.carts[k7]!.x);
      expect(hazardTouched(state, OFFICE, TUNE, { x: r.x - W + 4, y: FLOOR - H, w: W, h: H })).toBeNull();
      // The other copiers keep going.
      expect(state.jets.some((j, i) => !held.includes(i) && j.phase !== 'safe') || state.jets.some((j, i) => !held.includes(i) && j.t > 0)).toBe(true);
    }
  });
});

// ---- Layout --------------------------------------------------------------------------

describe('Level 5 layout', () => {
  it('is one room a screen high, 384 tiles long, eight beats, no countdown', () => {
    expect(OFFICE.width).toBe(384 * T);
    expect(OFFICE.height).toBe(VIEW.height);
    expect(OFFICE.beats).toHaveLength(9);
    expect(OFFICE.countdown).toBe(false);
    expect(OFFICE.bell).toBe(false);
  });

  it('what he stands on or bumps is the size of its picture in the sprite pack', () => {
    const half = (id: Parameters<typeof frameSize>[0]) => ({ w: frameSize(id).w / 2, h: frameSize(id).h / 2 });
    expect(Math.abs(half('staff-desk').w - DESK.w)).toBeLessThanOrEqual(1);
    expect(half('staff-desk').h).toBe(DESK.high);
    expect(half('filing-cabinet')).toEqual({ w: FILER.w, h: FILER.h });
    expect(Math.abs(OFFICE_ANCHORS.copier.w - COPIER.w)).toBeLessThanOrEqual(1);
    expect(half('copier-idle').h).toBe(COPIER.h);
    expect(Math.abs(OFFICE_ANCHORS['big-copier'].w - BIG.w)).toBeLessThanOrEqual(1);
    expect(half('big-copier-idle').h).toBe(BIG.h);
  });

  it('nothing solid stands in a cart’s lane, and no two solids overlap', () => {
    const things = OFFICE.solids.filter((s) => s.kind === 'copier' || s.kind === 'filer');
    for (const c of OFFICE.bookCarts) {
      for (const s of things) expect(s.x >= c.xMax || s.x + s.w <= c.xMin, `${c.id} ${s.id}`).toBe(true);
    }
    for (let i = 0; i < things.length; i++) for (let k = i + 1; k < things.length; k++) expect(overlaps(things[i]!, things[k]!)).toBe(false);
  });

  it('no main atom floats in a burst band', () => {
    for (const a of OFFICE.atoms.filter((a) => a.kind === 'main')) {
      for (const d of jets) expect(overlaps({ x: a.x - 6, y: a.y - 6, w: 12, h: 12 }, d), `${a.id} ${d.id}`).toBe(false);
    }
  });

  it('every check-in restart is on open floor: no burst, cart lane or Staticling beat under it', () => {
    for (const cp of OFFICE.checkpoints) {
      const b = body(cp.spawnX, FLOOR);
      for (const d of jets) expect(overlaps(b, d)).toBe(false);
      for (const c of OFFICE.bookCarts) expect(b.x >= c.xMax || b.x + b.w <= c.xMin, c.id).toBe(true);
      for (const z of OFFICE.staticlings) expect(b.x >= z.xMax || b.x + b.w <= z.xMin, z.id).toBe(true);
    }
  });

  it('where a burst and a cart share a screen, their warnings never start within 0.6 s of each other', () => {
    // Bursts and carts share one 6.4 s clock (see the cart loop test), so one loop shows every case.
    const state = createState(OFFICE, TUNE);
    const loop = 2 * PERIOD;
    const warnAt: number[][] = jets.map(() => []);
    const cueAt: number[][] = OFFICE.bookCarts.map(() => []);
    const cueStart = frames(TUNE.cartDwell) - frames(TUNE.cartCue);
    for (let i = 0; i < loop; i++) {
      step(state, NO_INPUT, OFFICE, TUNE);
      state.jets.forEach((j, k) => j.phase === 'warn' && j.t === 0 && warnAt[k]!.push(i));
      state.carts.forEach((c, k) => c.stopped && c.t === cueStart && cueAt[k]!.push(i));
    }
    const gap = frames(0.6);
    let pairs = 0;
    jets.forEach((d, a) => {
      OFFICE.bookCarts.forEach((c, b) => {
        const mid = (c.xMin + c.xMax) / 2;
        if (Math.abs(d.x + d.w / 2 - mid) > VIEW.width) return;
        pairs += 1;
        for (const w of warnAt[a]!) for (const q of cueAt[b]!) {
          const dt = Math.abs(w - q) % loop;
          expect(Math.min(dt, loop - dt), `${d.id} ${c.id}`).toBeGreaterThanOrEqual(gap);
        }
      });
    });
    expect(pairs).toBeGreaterThan(0);
  });

  it('every atom is labelled with the beat it is in', () => {
    for (const a of OFFICE.atoms) {
      const beat = OFFICE.beats.findIndex((x, i) => a.x >= x && a.x < OFFICE.beats[i + 1]!) + 1;
      expect(a.beat, a.id).toBe(beat);
    }
  });

  it('49 atoms: 36 on the main route and 13 gold, and the gold stamp line says so', () => {
    expect(OFFICE.atoms.filter((a) => a.kind === 'main')).toHaveLength(36);
    expect(OFFICE.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(13);
    expect(STRINGS.en.resultsGoldHintOffice).toContain(String(OFFICE.atoms.length));
    expect(STRINGS.es.resultsGoldHintOffice).toContain(String(OFFICE.atoms.length));
  });
});

// ---- Captions and words --------------------------------------------------------------

describe('Level 5 captions and words', () => {
  const keys = Object.keys(STRINGS.en) as StringKey[];
  const used = OFFICE.captions.map((c) => c.keys);

  it('cover the whole office without gaps, each said once, and the way-out hints know the door can be locked', () => {
    for (let i = 1; i < OFFICE.captions.length; i++) expect(OFFICE.captions[i]!.from).toBe(OFFICE.captions[i - 1]!.to);
    expect(OFFICE.captions[0]!.from).toBe(-Infinity);
    expect(OFFICE.captions[OFFICE.captions.length - 1]!.to).toBe(Infinity);
    expect(new Set(used).size).toBe(used.length);
    expect(OFFICE.captions.filter((c) => c.locked).map((c) => c.keys)).toEqual(['hintJamPast', 'hintOfficeExit']);
  });

  it('exist in both languages and fit the caption lane', () => {
    const scenes = [...SCENES.officeIntro, ...SCENES.officeOutro].map((p) => p.caption);
    const toasts: StringKey[] = ['toastBurst', 'toastCart', 'toastLatch', 'toastJam', 'hintJamLocked'];
    for (const key of [...used, ...toasts, ...scenes]) expect(keys).toContain(key);
    for (const lang of ['en', 'es'] as const) {
      for (const key of [...used, ...toasts, ...scenes]) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(0);
      }
      expect(STRINGS[lang].hudLatch).toContain('{n}');
    }
  });

  it('the words painted in the office and its scenes stay inside the pixel font, in both languages', () => {
    const words: string[] = [...OFFICE_WORDS.office, ...OFFICE_WORDS.jam, ...OFFICE_WORDS.school, '1', '2', '3'];
    for (const lang of ['en', 'es'] as const) {
      for (const k of ['wordStaffOnly', 'wordPaperJam', 'wordCard', 'wordCapsule', 'wordReturnStation'] as const) words.push(STRINGS[lang][k]);
    }
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
  });

  it('every poster has a title and two lines in both languages, inside the pixel font, and half are HR notices', () => {
    expect(HR_POSTERS).toHaveLength(POSTER_KINDS.length / 2);
    for (const lang of ['en', 'es'] as const) {
      const lines = posterLines(lang);
      for (const k of POSTER_KINDS) {
        expect(lines[k], `${lang} ${k}`).toHaveLength(3);
        for (const line of lines[k]) for (const ch of line) expect(FONT_CHARS.includes(ch), `${lang} ${k} "${line}" "${ch}"`).toBe(true);
        expect(posterWidth(lines[k]), `${lang} ${k}`).toBeLessThanOrEqual(84);
      }
    }
    // Every kind is on a wall somewhere.
    for (const k of POSTER_KINDS) expect(OFFICE.office!.posters.some((p) => p.kind === k), k).toBe(true);
  });

  it('nothing on the walls overlaps anything else on the walls, in either language, or the tall machines and the door in front of them', () => {
    const d = OFFICE.office!;
    const half = (id: keyof typeof OFFICE_FRAMES): { w: number; h: number } => ({ w: OFFICE_FRAMES[id][3] / 2, h: OFFICE_FRAMES[id][4] / 2 });
    const board = half('bulletin-board');
    const keys = half('keys-and-pa-speaker');
    for (const lang of ['en', 'es'] as const) {
      const lines = posterLines(lang);
      const pieces: (Rect & { id: string })[] = [
        ...d.boards.map((x, i) => ({ id: `board ${i}`, x, y: FLOOR - ROOM.board, ...board })),
        ...d.keys.map((x, i) => ({ id: `keys ${i}`, x, y: FLOOR - ROOM.keys, ...keys })),
        ...d.slots.map((s, i) => ({ id: `slots ${i}`, x: s.x, y: FLOOR - ROOM.slots.top, w: Math.floor((s.w - 2) / ROOM.slotCol) * ROOM.slotCol + 2, h: ROOM.slots.rows * ROOM.slotRow + 5 })),
        ...d.windows.map((x, i) => ({ id: `window ${i}`, x, y: ROOM.window.top, w: ROOM.window.w, h: ROOM.window.h })),
        ...d.posters.map((p, i) => {
          const w = posterWidth(lines[p.kind]);
          return { id: `poster ${i} ${p.kind}`, x: p.x - w / 2, y: FLOOR - POSTER.top, w, h: POSTER.h + 2 };
        }),
      ];
      const gap = 4; // px of wall showing between neighbours
      for (let i = 0; i < pieces.length; i++) {
        for (let j = i + 1; j < pieces.length; j++) {
          const a = pieces[i]!;
          const b = pieces[j]!;
          expect(overlaps({ ...a, x: a.x - gap, w: a.w + 2 * gap }, b), `${lang}: ${a.id} and ${b.id}`).toBe(false);
        }
      }
      // In front of them: the shared copier is the only machine that reaches the wall pieces, and the door.
      const tall = [...OFFICE.solids.filter((s) => s.kind !== 'wall' && s.kind !== 'floor' && FLOOR - s.y > 80), { ...OFFICE.exit, kind: 'door' }];
      for (const p of pieces) for (const t of tall) expect(overlaps(p, t), `${lang}: ${p.id} behind ${t.kind}`).toBe(false);
    }
  });

  it('a desk over a cart lane is drawn as an open work table, so the cart rolls under it; the rest are desks', () => {
    const tables = desks.filter((t) => overCartLane(OFFICE, t)).map((t) => t.id);
    expect(tables).toEqual(['D6', 'D7', 'D8', 'D16']);
  });

  it('its page title, results and Game Over have their own lines, and the cafeteria points to it', () => {
    const entry = LEVELS[4]!;
    expect(entry.level).toBe(OFFICE);
    expect(entry).toMatchObject({ art: 'office', intro: 'officeIntro', outro: 'officeOutro', bestKey: OFFICE_BEST_KEY });
    for (const key of Object.values(entry.text)) expect(keys).toContain(key);
    for (const other of LEVELS.slice(0, 4)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(STRINGS.en.resultsNextLunch).toMatch(/office/i);
    expect(STRINGS.en.resultsNextOffice).toMatch(/gymnasium/i);
  });

  it('two scenes, two panels each', () => {
    expect(SCENES.officeIntro.map((p) => p.caption)).toEqual(['officeIntro1', 'officeIntro2']);
    expect(SCENES.officeOutro.map((p) => p.caption)).toEqual(['officeOutro1', 'officeOutro2']);
    for (const p of [...SCENES.officeIntro, ...SCENES.officeOutro]) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
  });
});

// ---- Scripted clears -----------------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
  gags: GagEvent[];
}

function play(route: BotRoute): Clear {
  const state = createState(OFFICE, TUNE);
  const mem = newBotMemory();
  const g = createGags(OFFICE, 1);
  const out: Clear = { state, events: [], gags: [] };
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; i++) {
    step(state, botStep(state, mem, OFFICE, TUNE, route), OFFICE, TUNE);
    for (const event of state.events) out.events.push({ tick: state.tick, event, atoms: state.atomCount });
    out.gags.push(...stepGags(g, state, OFFICE, TUNE, state.events));
  }
  return out;
}

describe('scripted clears of the office', () => {
  const R = ROUTES.office;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: the exit works with nothing collected, and the Coffee is taken', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, lives: 3, wipeouts: 0 });
    expect(only(zero, 'coffee')).toHaveLength(1);
  });

  it('main route: all 36 main atoms and none of the gold', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 36, wipeouts: 0 });
    expect(OFFICE.atoms.every((a, i) => main.state.atoms[i] === (a.kind === 'main'))).toBe(true);
  });

  it('all 49', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 49, wipeouts: 0 });
    expect(all.state.atoms.every(Boolean)).toBe(true);
  });

  it('none of them took a hit', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
    }
  });

  it('each closes the three latches in order, clears the jam once, passes both check-ins, and ends at the door', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'latch')).toHaveLength(3);
      expect(only(c, 'jamCleared')).toHaveLength(1);
      expect(only(c, 'checkpoint')).toHaveLength(2);
      expect(c.events[c.events.length - 1]!.event).toBe('clear');
    }
  });

  it('the first burst warning and the first cart cue are each explained once', () => {
    for (const c of [zero, main, all]) {
      expect(c.gags.filter((e) => e === 'gagBurst')).toHaveLength(1);
      expect(c.gags.filter((e) => e === 'gagCart')).toHaveLength(1);
    }
  });

  it('a practised run takes about a minute', () => {
    for (const c of [zero, main, all]) {
      expect(c.state.run.ticks / SIM_HZ).toBeGreaterThan(40);
      expect(c.state.run.ticks / SIM_HZ).toBeLessThan(70);
    }
  });

  it('the same inputs always give the same run', () => {
    const again = play(R.all);
    expect(again.state).toEqual(all.state);
    expect(again.events).toEqual(all.events);
  });
});

// ---- The campaign --------------------------------------------------------------------

describe('the campaign, through the office', () => {
  it('Next level carries the lives and score from the cafeteria into the office, and on to the gym', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 3 });
    const clear = (pick: 'zero' | 'main' | 'all'): void => {
      const mem = newBotMemory();
      const route = ROUTES[game.level.id][pick];
      for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
      expect(game.phase).toBe('outro');
      game.skipScene();
      if (game.phase === 'outro') readScene(game);
      expect(game.phase).toBe('results');
    };
    clear('all');
    expect(game.hasNext).toBe(true);
    const carry = game.campaign.carry;
    const banked = game.campaign.banked;
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('office');
    expect(game.sim).toEqual(createState(OFFICE, TUNE, carry, game.campaign.atoms));
    expect(game.shownScore).toBe(banked);
    expect(game.hasNext).toBe(true);
    clear('all');
    expect(game.result).toMatchObject({ atoms: 49, total: 49, gold: true });
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('gym');
    expect(JSON.parse(storage.data.get(OFFICE_BEST_KEY)!)).toMatchObject({ atoms: 49 });
  });

  it('arriving from the cafeteria plays the office’s scene first, and nothing moves while it is up', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 4 });
    expect(game.scene).toMatchObject({ id: 'officeIntro', panel: 0 });
    for (let i = 0; i < 120; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.sim.tick).toBe(0);
    expect(game.skipScene()).toBe(true);
    expect(game.phase).toBe('play');
  });
});
