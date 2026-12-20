import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { CART, DECK, FIELDHOUSE, FIELDHOUSE_PLAN, FIELDHOUSE_WORDS, ISLAND, RACE, STAIR, VOLLEY, buildFieldhouse } from '../src/fieldhouse';
import { FIELDHOUSE_ANCHORS, FIELDHOUSE_FRAMES } from '../src/fieldhousepack';
import { FONT_CHARS } from '../src/font';
import { Game, SCENES } from '../src/game';
import { bookCartRect, cartSize, cartSpeed, crewRects, plumeRect, volleyBallRect, type Level, type Rect } from '../src/level';
import { LEVELS } from '../src/levels';
import { OBJECTIVES } from '../src/objectives';
import { COACH_ANCHORS, COACH_FRAMES } from '../src/coachpack';
import { COACH_READY, coachPose } from '../src/fieldhouseart';
import { RACE_WIPEOUT_COST, coachX, raceLead, raceSpeed, raceTicks, rewindRace } from '../src/race';
import { NO_INPUT, cartDwell, cartLoop, createState, exitLocked, hazardTouched, placePlayer, step, ventFrames, type SimEvent, type SimState } from '../src/sim';
import { FIELDHOUSE_BEST_KEY } from '../src/storage';
import { STRINGS, type StringKey } from '../src/strings';
import { SIM_HZ, TUNE, VIEW, frames } from '../src/tunables';
import { memoryStorage, readScene } from './helpers';

const L = FIELDHOUSE;
const T = VIEW.tile;
const W = TUNE.playerWidth;
const H = TUNE.playerHeight;
const FLOOR = L.floorY;
const tops = L.tops!;
const decks = tops.filter((t) => t.kind === 'mezzanine');
const stairs = tops.filter((t) => t.kind === 'stair');
const islands = L.solids.filter((s) => s.kind === 'island');
const carts = L.bookCarts;
const floorVents = L.vents.filter((v) => !v.volley);
const volleys = L.vents.filter((v) => v.volley);
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const body = (x: number, surfaceY: number): Rect => ({ x, y: surfaceY - H, w: W, h: H });
const RUN = { dir: 1 as const, jumpHeld: false, jumpPressed: false };

/** The Field House with nothing that hurts in it: for testing where he can go. */
const BARE: Level = buildFieldhouse({ ...FIELDHOUSE_PLAN, carts: [], volleys: [], staticlings: [] });

/** The gaps between neighbouring decks at the same height. */
const gaps = decks.slice(1).flatMap((d, i) => {
  const prev = decks[i]!;
  return d.y === prev.y && d.x - (prev.x + prev.w) < 120 ? [{ from: prev, to: d }] : [];
});

/** The step on which each vent turns active, within its first cycle of an attempt. */
function activeSteps(level: Level): number[] {
  const s = createState(level, TUNE);
  placePlayer(s, level, TUNE, level.spawn.x, FLOOR);
  const at: number[] = level.vents.map(() => -1);
  const period = Object.values(ventFrames(TUNE)).reduce((a, b) => a + b, 0);
  for (let k = 0; k < period * 2; k++) {
    const before = s.vents.map((v) => v.phase);
    step(s, NO_INPUT, level, TUNE);
    s.vents.forEach((v, i) => {
      if (at[i]! < 0 && v.phase === 'active' && before[i] !== 'active') at[i] = k % period;
    });
  }
  return at;
}

/** From standing at x on a surface, run right; press jump (held) once he reaches `takeoff`. Where he lands, as the surface y and x. */
function runJump(level: Level, startX: number, surfaceY: number, takeoff: number | null): { x: number; y: number } {
  const s = createState(level, TUNE);
  placePlayer(s, level, TUNE, startX, surfaceY);
  let jumped = false;
  for (let i = 0; i < 400; i++) {
    const go = takeoff !== null && !jumped && s.player.x >= takeoff;
    if (go) jumped = true;
    step(s, { dir: 1, jumpHeld: jumped, jumpPressed: go }, level, TUNE);
    if (jumped && s.player.grounded && i > 2) break;
    if (takeoff === null && s.player.grounded && s.player.y + H !== surfaceY) break;
  }
  return { x: s.player.x, y: s.player.y + H };
}

describe('the equipment cart (outline 4.1)', () => {
  it('48 x 36, 100 px/s over a 224 px run, a 0.6 s stop at each end: a 5.7 s lap', () => {
    for (const c of carts) {
      expect(c.equipment).toBe(true);
      expect(cartSize(c, TUNE)).toEqual({ w: CART.w, h: CART.h });
      expect(cartSpeed(c, TUNE)).toBe(100);
      expect(cartDwell(c, TUNE)).toBe(0.6);
      expect(c.xMax - c.xMin - CART.w).toBe(CART.run);
      expect(CART.run + CART.w).toBe(272); // the same stretch of track as the 32 px cart's 240 px run
      expect(Math.abs(cartLoop(c, TUNE) - frames(2 * (CART.run / CART.speed + CART.dwell)))).toBeLessThanOrEqual(2);
      expect(c.stops?.quiet).toBe(true);
    }
  });

  it('a cart with no speed, size or dwell of its own is just as before, in every other level', () => {
    for (const entry of LEVELS.filter((e) => e.level.id !== 'fieldhouse')) {
      for (const c of entry.level.bookCarts) {
        expect(c.speed, `${entry.level.id} ${c.id}`).toBeUndefined();
        expect(c.size).toBeUndefined();
        expect(c.equipment).toBeFalsy();
        expect(cartSpeed(c, TUNE)).toBe(TUNE.bookCartSpeed);
        expect(cartSize(c, TUNE)).toEqual({ w: TUNE.bookCartWidth, h: TUNE.bookCartHeight });
        expect(bookCartRect(entry.level, TUNE, 100, c)).toEqual(bookCartRect(entry.level, TUNE, 100));
        if (c.stops?.dwell === undefined) expect(cartDwell(c, TUNE)).toBe(TUNE.cartDwell);
        expect(c.stops?.quiet).toBeFalsy();
      }
    }
  });

  it('it hurts on touch, its top included: he never rides it', () => {
    const s = createState(L, TUNE);
    const c = carts[0]!;
    s.carts[0]!.x = c.xMin;
    s.carts[0]!.stopped = true;
    // Standing on its top edge.
    placePlayer(s, L, TUNE, c.xMin + 6, FLOOR - CART.h);
    s.shieldTimer = 0;
    s.goggles.worn = false;
    const hp = s.hp;
    for (let i = 0; i < 4 && s.hp === hp; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.hp).toBeLessThan(hp);
  });

  it('two Staticlings ride on top of each cart, and touching one hurts like the cart', () => {
    for (const c of carts) {
      expect(c.crew).toBe(2);
      const crew = crewRects(L, TUNE, c.xMin, c);
      const top = bookCartRect(L, TUNE, c.xMin, c);
      expect(crew).toHaveLength(2);
      for (const r of crew) {
        expect(r.y).toBeLessThan(top.y);
        expect(r.y + r.h).toBeGreaterThan(top.y); // sitting in it, not floating over it
        expect(r.x).toBeGreaterThanOrEqual(top.x);
        expect(r.x + r.w).toBeLessThanOrEqual(top.x + top.w);
        // Together, cart and rider stay well under a full jump.
        expect(FLOOR - r.y).toBeLessThanOrEqual(TUNE.jumpHeight - 16);
      }
    }
    const s = createState(L, TUNE);
    const c = carts[0]!;
    s.carts[0]!.x = c.xMin;
    s.carts[0]!.stopped = true;
    const rider = crewRects(L, TUNE, c.xMin, c)[0]!;
    // Walking into it from the side, his feet over the cart's top: only the rider touches him.
    placePlayer(s, L, TUNE, rider.x - W + 2, rider.y + 8);
    s.player.vy = 0;
    s.shieldTimer = 0;
    s.goggles.worn = false;
    const hp = s.hp;
    step(s, NO_INPUT, L, TUNE);
    expect(s.hp).toBeLessThan(hp);
  });

  it('landing on a rider of a cart from above stomps it flat: he bounces, takes no hit, and it hurts no more', () => {
    const s = createState(L, TUNE);
    const c = carts[0]!;
    s.carts[0]!.x = c.xMin;
    s.carts[0]!.stopped = true;
    const crew = crewRects(L, TUNE, c.xMin, c);
    const rider = crew[0]!;
    // Coming down onto its head, his feet just inside it.
    placePlayer(s, L, TUNE, rider.x + rider.w / 2 - W / 2, rider.y + 1);
    s.player.prevY = s.player.y - 3;
    s.player.vy = 180;
    s.shieldTimer = 0;
    s.goggles.worn = false;
    const hp = s.hp;
    step(s, NO_INPUT, L, TUNE);
    expect(s.events).toContain('stomp');
    expect(s.hp).toBe(hp);
    expect(s.player.vy).toBeLessThan(0);
    expect(s.carts[0]!.crewDown[0]).toBeGreaterThanOrEqual(0);
    // Flat in the cart, it no longer hurts from the side either.
    expect(hazardTouched(s, L, TUNE, { x: rider.x - 2, y: rider.y, w: 4, h: 6 })).toBeNull();
    // Back aboard after a respawn.
    s.hp = 1;
    for (let i = 0; i < 600 && s.carts[0]!.crewDown[0]! >= 0; i++) {
      if (s.mode === 'play') placePlayer(s, L, TUNE, s.carts[0]!.x + 6, FLOOR);
      step(s, NO_INPUT, L, TUNE);
    }
    expect(s.carts[0]!.crewDown[0]).toBe(-1);
  });

  it('it gives no warning before it sets off: no cue event, ever', () => {
    const s = createState(L, TUNE);
    const events = new Set<SimEvent>();
    for (let i = 0; i < frames(12); i++) {
      step(s, NO_INPUT, L, TUNE);
      for (const e of s.events) events.add(e);
    }
    expect(events.has('cartCue' as SimEvent)).toBe(false);
  });

  it('every cart is where it would be at the same time into an attempt, after a wipeout at either check-in', () => {
    const start = createState(L, TUNE);
    for (let c = 0; c < L.checkpoints.length; c++) {
      const s = createState(L, TUNE);
      placePlayer(s, L, TUNE, L.checkpoints[c]!.x + 4, FLOOR);
      for (let i = 0; i < 200; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.checkpointAt).toBe(c);
      // Walk him into the next cart until he is wiped out.
      const def = carts.find((d) => d.xMin > s.player.x)!;
      s.hp = 1;
      s.shieldTimer = 0;
      s.goggles.worn = false;
      for (let i = 0; i < 2000 && s.mode === 'play'; i++) {
        placePlayer(s, L, TUNE, s.carts[carts.indexOf(def)]!.x + 6, FLOOR);
        step(s, NO_INPUT, L, TUNE);
      }
      expect(s.mode).toBe('hit');
      for (let i = 0; i < 400 && s.mode === 'hit'; i++) step(s, NO_INPUT, L, TUNE);
      expect(s.mode).toBe('play');
      expect(s.carts).toEqual(start.carts);
    }
  });
});

describe('the Field House layout (outline section 6)', () => {
  it('no floor vents on the track; two volley zones, four carts, six Staticlings, two check-ins, one Coffee, two islands', () => {
    expect(floorVents).toHaveLength(0);
    expect(volleys).toHaveLength(2);
    expect(carts).toHaveLength(4);
    expect(L.staticlings).toHaveLength(6);
    expect(L.checkpoints).toHaveLength(2);
    expect(L.coffee).not.toBeNull();
    expect(islands).toHaveLength(2);
    expect(L.width / T).toBeGreaterThanOrEqual(360);
    expect(L.top).toBe(FLOOR - 270);
  });

  it('rule 1: a running full jump clears each 80 px gap from a take-off window of 16 px or more; a standing jump at the edge does not', () => {
    expect(gaps).toHaveLength(3);
    for (const { from, to } of gaps) {
      expect(to.x - (from.x + from.w)).toBe(80);
      const edge = from.x + from.w;
      const start = Math.max(from.x + 2, edge - 200);
      const ok: number[] = [];
      for (let t = edge - 90; t <= edge; t += 1) {
        const land = runJump(BARE, start, from.y, t);
        if (land.y === to.y) ok.push(t);
      }
      expect(ok.length, `${from.id} to ${to.id}`).toBeGreaterThanOrEqual(16);
      for (let i = 1; i < ok.length; i++) expect(ok[i]! - ok[i - 1]!).toBe(1);
      // From a standstill with his toes at the edge, jumping and pushing right, he comes down short.
      const s = createState(BARE, TUNE);
      placePlayer(s, BARE, TUNE, edge - W, from.y);
      step(s, { dir: 1, jumpHeld: true, jumpPressed: true }, BARE, TUNE);
      for (let i = 0; i < 300 && !(s.player.grounded && s.player.y + H !== from.y); i++) step(s, { dir: 1, jumpHeld: true, jumpPressed: false }, BARE, TUNE);
      expect(s.player.y + H, `${from.id}: standing jump`).not.toBe(to.y);
      expect(s.player.y + H).toBeGreaterThan(from.y);
    }
  });

  it('each volley zone is the air over its gap, from 8 px above the deck line, 96 px tall', () => {
    for (const v of volleys) {
      const g = gaps.find((k) => k.from.x + k.from.w === v.x)!;
      expect(g).toBeDefined();
      expect(v.w).toBe(g.to.x - v.x);
      expect(v.baseY).toBe(g.from.y - VOLLEY.lift);
      expect(v.plumeHeight).toBe(VOLLEY.h);
    }
    // Walking the floor under the low gap, he is clear of it.
    const z2 = volleys[1]!;
    expect(overlaps(body(z2.x + 20, FLOOR), plumeRect(L, z2))).toBe(false);
  });

  it('only the volleyball hurts: it leaves the left lip, peaks at the top of the zone and comes down at the right lip', () => {
    const len = ventFrames(TUNE).active;
    for (const v of volleys) {
      const zone = plumeRect(L, v);
      const start = volleyBallRect(L, v, 0);
      const end = volleyBallRect(L, v, 1);
      expect(start.x).toBeLessThan(v.x + 12);
      expect(end.x + end.w).toBeGreaterThan(v.x + v.w - 12);
      expect(start.y + start.h).toBeLessThanOrEqual(v.baseY!);
      for (let t = 0; t <= len; t++) {
        const b = volleyBallRect(L, v, t / len);
        expect(b.y).toBeGreaterThanOrEqual(zone.y);
        expect(b.x).toBeGreaterThanOrEqual(v.x);
        expect(b.x + b.w).toBeLessThanOrEqual(v.x + v.w);
      }
      // In the gap's air, clear of the ball, he is not hit while the ball flies.
      const s = createState(L, TUNE);
      const i = L.vents.indexOf(v);
      s.vents[i]!.phase = 'active';
      s.vents[i]!.t = 0; // the ball is at the left lip
      s.shieldTimer = 0;
      s.goggles.worn = false;
      placePlayer(s, L, TUNE, v.x + v.w - W - 2, v.baseY! - 10);
      s.player.vy = 0;
      expect(overlaps({ x: s.player.x, y: s.player.y, w: W, h: H }, zone)).toBe(true);
      const hp = s.hp;
      step(s, NO_INPUT, L, TUNE);
      expect(s.hp).toBe(hp);
    }
  });

  it('rule 2: standing on a hurdle island for 20 s, he is never hit, and no cart ever reaches an island', () => {
    for (const i of islands) {
      const s = createState(L, TUNE);
      placePlayer(s, L, TUNE, i.x + i.w / 2 - W / 2, i.y);
      s.shieldTimer = 0;
      s.goggles.worn = false;
      const hp = s.hp;
      for (let k = 0; k < 20 * SIM_HZ; k++) {
        step(s, NO_INPUT, L, TUNE);
        for (let ci = 0; ci < carts.length; ci++) expect(overlaps(bookCartRect(L, TUNE, s.carts[ci]!.x, carts[ci]), i), `${carts[ci]!.id} into ${i.id}`).toBe(false);
      }
      expect(s.hp, i.id).toBe(hp);
      expect(s.mode).toBe('play');
    }
    for (const c of carts) for (const i of islands) expect(c.xMin >= i.x + i.w || c.xMax <= i.x).toBe(true);
  });

  it('rule 3: on an island, even hanging 19 px off either edge, he is clear of every volleyball’s flight', () => {
    for (const i of islands) {
      for (const x of [i.x - 19, i.x + i.w - 1]) {
        for (const v of L.vents) expect(overlaps(body(x, i.y), plumeRect(L, v)), `${i.id} at ${x}, ${v.id}`).toBe(false);
      }
    }
  });

  it('rule 4: standing just short of each cart’s run, or on the island before it, the whole run is in view', () => {
    for (const c of carts) {
      const island = islands.find((i) => i.x + i.w <= c.xMin && c.xMin - (i.x + i.w) <= 8);
      const s = createState(L, TUNE);
      if (island) placePlayer(s, L, TUNE, island.x + island.w - W, island.y);
      else placePlayer(s, L, TUNE, c.xMin - W - 4, FLOOR);
      for (let k = 0; k < 60; k++) step(s, NO_INPUT, L, TUNE);
      const camX = s.camera.x;
      expect(c.xMin, c.id).toBeGreaterThanOrEqual(camX);
      expect(c.xMax, c.id).toBeLessThanOrEqual(camX + VIEW.width);
    }
  });

  it('rule 5: the two volleyball gaps fire, each once a 3 s cycle', () => {
    const at = activeSteps(L);
    for (const v of volleys) expect(at[L.vents.indexOf(v)], v.id).toBeGreaterThanOrEqual(0);
  });

  it('rule 6: no Staticling patrol overlaps a cart run, a vent, an island or a check-in', () => {
    for (const z of L.staticlings) {
      const [from, to] = [z.xMin, z.xMax];
      for (const c of carts) expect(to <= c.xMin || from >= c.xMax, `${z.id} on ${c.id}`).toBe(true);
      for (const v of floorVents) expect(to <= v.x || from >= v.x + v.w, `${z.id} on ${v.id}`).toBe(true);
      for (const i of islands) expect(to <= i.x || from >= i.x + i.w, `${z.id} on ${i.id}`).toBe(true);
      for (const c of L.checkpoints) expect(to <= c.x - 24 || from >= c.x + 24, `${z.id} at a check-in`).toBe(true);
    }
  });

  it('rule 7: walking off either end of any deck at a run, he lands clear of every vent and cart run', () => {
    for (const d of decks) {
      for (const dir of [1, -1] as const) {
        const s = createState(BARE, TUNE);
        placePlayer(s, BARE, TUNE, dir > 0 ? d.x + d.w - W - 40 : d.x + 40, d.y);
        for (let i = 0; i < 200 && !(s.player.grounded && s.player.y + H > d.y); i++) step(s, { ...RUN, dir }, BARE, TUNE);
        expect(s.player.y + H, `${d.id} ${dir}`).toBeGreaterThan(d.y);
        const r = body(s.player.x, s.player.y + H);
        for (const v of floorVents) expect(r.x >= v.x + v.w || r.x + W <= v.x, `${d.id} ${dir} onto ${v.id}`).toBe(true);
        for (const c of carts) expect(r.x >= c.xMax || r.x + W <= c.xMin, `${d.id} ${dir} onto ${c.id}`).toBe(true);
      }
    }
  });

  it('rule 8: every main atom is a hop (55 px or less) above the floor, an island or a deck', () => {
    const surfaces = [...tops.map((t) => ({ x: t.x, w: t.w, y: t.y })), ...islands.map((i) => ({ x: i.x, w: i.w, y: i.y }))];
    for (const a of L.atoms.filter((x) => x.kind === 'main')) {
      const below = surfaces.filter((t) => t.y > a.y && a.x + W > t.x && a.x < t.x + t.w).map((t) => t.y);
      const surface = Math.min(FLOOR, ...below);
      expect(surface - a.y - H, a.id).toBeLessThanOrEqual(55);
    }
  });

  it('44 atoms: 32 on the main route and 12 gold, and the gold stamp line says so', () => {
    expect(L.atoms).toHaveLength(44);
    expect(L.atoms.filter((a) => a.kind === 'main')).toHaveLength(32);
    expect(L.atoms.filter((a) => a.kind === 'bonus')).toHaveLength(12);
    expect(STRINGS.en.resultsGoldHintFieldhouse).toContain('44');
  });

  it('every rise is a jump: stair 52, mezzanine 52 over the stair, low deck 52, island 28', () => {
    expect(STAIR.on).toBe(52);
    expect(DECK.on - STAIR.on).toBe(52);
    expect(DECK.low).toBe(52);
    expect(ISLAND.h).toBe(28);
    for (const t of tops) expect(t.kind === 'mezzanine' ? t.w % 16 : 0).toBe(0);
    // Each high deck has a stair at one end, close enough to step across.
    for (const d of decks.filter((k) => k.y === FLOOR - DECK.on)) {
      const near = stairs.some((s) => Math.abs(s.x + s.w - d.x) <= 16 || Math.abs(d.x + d.w - s.x) <= 16 || (s.x >= d.x && s.x + s.w <= d.x + d.w));
      const gapNeighbour = gaps.some((g) => g.to === d);
      expect(near || gapNeighbour, d.id).toBe(true);
    }
  });

  it('a fall through the first gap has a stair back up under the far deck; the low gap is a jump up either side', () => {
    const [g1, , g3] = gaps;
    expect(stairs.some((s) => s.x >= g1!.to.x && s.x + s.w <= g1!.to.x + g1!.to.w)).toBe(true);
    expect(FLOOR - g3!.to.y).toBeLessThanOrEqual(TUNE.jumpHeight - 10);
  });
});

describe('the far door and the no-food notices (Dec 17)', () => {
  const L = FIELDHOUSE;
  const T = VIEW.tile;

  it('the way out is a door standing on the track past the last deck, not a hatch in the floor', () => {
    const e = L.exit;
    expect(e.y + e.h).toBe(L.floorY);
    expect(e.h).toBeGreaterThanOrEqual(96);
    expect(e.x + e.w).toBeLessThanOrEqual(L.width - 16);
    // The door's picture (72 px) and the Brassman waiting 72 px short of it stay clear of the low decks.
    const lastDeck = Math.max(...(L.tops ?? []).map((t) => t.x + t.w));
    expect(e.x + e.w / 2 - 36).toBeGreaterThanOrEqual(lastDeck + 16);
    expect(e.x + e.w / 2 - 72 - 18).toBeGreaterThanOrEqual(lastDeck);
    expect(Object.keys(FIELDHOUSE_WORDS)).not.toContain('hatch');
  });

  it('a few notices hang on the wall, clear of the banners and the racks', () => {
    const d = L.fieldhouse!;
    expect(d.notices.length).toBeGreaterThanOrEqual(3);
    for (const n of d.notices) {
      for (const b of d.banners) expect(Math.abs(n - b.x), `notice at ${n / T}, banner at ${b.x / T}`).toBeGreaterThan(110);
      for (const r of d.racks) expect(n < r - 50 || n > r + 130, `notice at ${n / T}, rack at ${r / T}`).toBe(true);
    }
  });

  it('say no food or drink is permitted in the Field House, inside the pixel font', () => {
    expect([STRINGS.en.noFood1, STRINGS.en.noFood2, STRINGS.en.noFood3].join(' ')).toBe('NO FOOD OR DRINK IS PERMITTED IN THE FIELD HOUSE');
  });
});

describe('the race against the coach (the challenge, Nick, Dec 18)', () => {
  const race = L.race!;
  it('there are no keys: no task, and the far door is never locked', () => {
    expect(L.task).toBeUndefined();
    const s = createState(L, TUNE);
    expect(exitLocked(s, L)).toBe(false);
    expect(L.captions.some((c) => c.locked !== undefined || c.missing)).toBe(false);
  });

  it('a start line a few steps ahead of the spawn; the coach waits just behind it and finishes at the far door’s centre', () => {
    const centre = L.spawn.x + W / 2;
    expect(race.line).toBe(RACE.line * T);
    expect(race.line - centre).toBeGreaterThanOrEqual(32);
    expect(race.line - centre).toBeLessThanOrEqual(80);
    expect(race.from).toBe(race.line - RACE.behind);
    // Nothing hurts between the spawn and the line.
    expect(L.staticlings.every((z) => z.xMin > race.line + 64)).toBe(true);
    expect(L.bookCarts.every((c) => c.xMin > race.line + 64)).toBe(true);
    expect(race.to).toBe(L.exit.x + L.exit.w / 2);
    expect(race.seconds).toBe(RACE.seconds);
    expect(coachX(race, 0)).toBe(race.from);
    expect(coachX(race, raceTicks(race))).toBe(race.to);
    expect(coachX(race, raceTicks(race) * 2)).toBe(race.to);
    // A steady pace a little under his top speed: a clean run on the track is quicker, but not by much.
    expect(raceSpeed(race)).toBeLessThan(TUNE.maxSpeed);
    expect(raceSpeed(race)).toBeGreaterThan(TUNE.maxSpeed * 0.75);
  });

  it('he waits in the ready position until Mr. Zorn crosses the start line, then takes off', () => {
    const s = createState(L, TUNE);
    for (let i = 0; i < 600; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.race.t).toBe(-1);
    expect(coachPose(race, 0, false, race.from)).toBe(COACH_READY);
    // Walking up to the line: the run clock starts, the coach does not.
    let steps = 0;
    while (s.player.x + W / 2 < race.line - 30 && steps < 600) {
      step(s, RUN, L, TUNE);
      steps += 1;
      if (s.player.x + W / 2 < race.line) expect(s.race.t).toBe(-1);
    }
    expect(s.run.started).toBe(true);
    expect(s.run.ticks).toBeGreaterThan(0);
    // Waiting just short of it for a minute (he slides to a stop short of it): still no race.
    for (let i = 0; i < 3600; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.player.x + W / 2).toBeLessThan(race.line);
    expect(s.race.t).toBe(-1);
    expect(s.mode).toBe('play');
    // Across it: he is off.
    for (let i = 0; i < 40; i++) step(s, RUN, L, TUNE);
    expect(s.player.x + W / 2).toBeGreaterThan(race.line);
    expect(s.race.t).toBeGreaterThan(0);
    expect(coachPose(race, s.race.t, true, coachX(race, s.race.t))).toMatch(/^coach-run-/);
    expect(coachX(race, s.race.t)).toBeGreaterThan(race.from);
  });

  it('if the coach reaches the door first, the race is lost and the level starts over', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 6 });
    if (game.phase === 'stage') game.dismissStageCard();
    expect(game.level).toBe(L);
    for (let i = 0; i < 120 && game.sim.race.t < 0; i++) game.step(RUN);
    const seen: string[] = [];
    for (let i = 0; i < raceTicks(race) + 10 && game.phase === 'play'; i++) {
      game.step(NO_INPUT);
      seen.push(...game.events);
    }
    expect(game.phase).toBe('tardy');
    expect(game.sim.mode).toBe('tardy');
    expect(game.sim.race.t).toBe(raceTicks(race));
    expect(seen.filter((e) => e === 'raceLost')).toHaveLength(1);
    expect(seen).not.toContain('tardy');
    expect(coachPose(race, game.sim.race.t, true, race.to)).toBe('coach-cheer');
  });

  it('a wipeout costs 2 s against the coach, not the walk back from the check-in (Nick, Dec 20)', () => {
    const s = createState(L, TUNE);
    for (let i = 0; i < 120 && s.race.t < 0; i++) step(s, RUN, L, TUNE);
    // Past the first check-in, with the coach well into his run but still behind.
    s.checkpointAt = 0;
    s.race.t = Math.round(raceTicks(L.race!) * 0.4);
    s.hp = 1;
    s.shieldTimer = 0;
    s.goggles.worn = false;
    for (let i = 0; i < 2000 && s.mode === 'play'; i++) {
      placePlayer(s, L, TUNE, s.carts[1]!.x + 6, FLOOR);
      step(s, NO_INPUT, L, TUNE);
    }
    expect(s.mode).toBe('hit');
    const half = TUNE.playerWidth / 2;
    const leadDown = raceLead(L, s, s.hitAt.x + half)!;
    const hitAt = s.race.t;
    for (let i = 0; i < 400 && s.mode === 'hit'; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.mode).toBe('play');
    // The coach was wound back: he is behind where he was when Mr. Zorn went down.
    expect(s.race.t).toBeLessThan(hitAt);
    // He keeps the gap he had, less the 2 s the stumble costs (within a step).
    const leadNow = raceLead(L, s, s.player.x + half)!;
    expect(leadNow).toBeCloseTo(leadDown - RACE_WIPEOUT_COST, 1);
  });

  it('a wipeout that straddles the coach’s finish is decided after the rewind, not during the respawn', () => {
    const s = createState(L, TUNE);
    for (let i = 0; i < 120 && s.race.t < 0; i++) step(s, RUN, L, TUNE);
    s.checkpointAt = 1; // the second check-in
    s.race.t = raceTicks(L.race!) - 10; // ten steps before the coach would finish
    // Down far ahead of the coach, just short of the door: the state a wipeout leaves (sim.ts wipeout()).
    const downX = L.race!.to - 6 * 16;
    placePlayer(s, L, TUNE, downX, FLOOR);
    s.hitAt = { x: downX, y: s.player.y };
    s.lives -= 1;
    s.mode = 'hit';
    s.hitTimer = frames(TUNE.respawnDelay);
    let lost = false;
    expect(s.mode).toBe('hit');
    for (let i = 0; i < 400 && s.mode === 'hit'; i++) {
      step(s, NO_INPUT, L, TUNE);
      if (s.events.includes('raceLost')) lost = true;
    }
    expect(lost).toBe(false);
    expect(s.mode).toBe('play');
    expect(s.player.x).toBe(L.checkpoints[1]!.spawnX);
    step(s, NO_INPUT, L, TUNE);
    expect(s.mode).toBe('play');
    expect(s.race.t).toBeLessThan(raceTicks(L.race!));
  });

  it('a wipeout never winds the coach forward, and the race still runs out', () => {
    const clock = { t: 600 };
    rewindRace(L.race!, clock, 100, 3000, 30, RACE_WIPEOUT_COST);
    expect(clock.t).toBe(600);
    const back = { t: 600 };
    rewindRace(L.race!, back, 3000, 100, 30, RACE_WIPEOUT_COST);
    expect(back.t).toBeGreaterThanOrEqual(0);
    expect(back.t).toBeLessThan(600);
  });

  it('the stage card states the race, and the coach’s art is cut at about his height', () => {
    expect(OBJECTIVES.fieldhouse).toBe('goalRace');
    for (const lang of ['en'] as const) {
      expect(STRINGS[lang].hudRaceLead).toContain('{s}');
      expect(STRINGS[lang].hudRaceBehind).toContain('{s}');
    }
    const standH = COACH_FRAMES['coach-stand'][4] / 2;
    expect(standH).toBeGreaterThanOrEqual(H);
    expect(standH).toBeLessThanOrEqual(H + 10);
    for (const [id, f] of Object.entries(COACH_FRAMES)) {
      expect(f[0], id).toBe('coach');
      const ax = COACH_ANCHORS[id as keyof typeof COACH_ANCHORS];
      expect(ax, id).toBeGreaterThan(0);
      expect(ax, id).toBeLessThan(f[3]);
    }
  });
});

describe('the Field House’s words', () => {
  const keys = new Set(L.captions.flatMap((c) => [c.keys, c.touch, ...(c.locked ? [c.locked] : [])]));
  it('the captions cover the whole track without gaps', () => {
    const sorted = [...L.captions].sort((a, b) => a.from - b.from);
    expect(sorted[0]!.from).toBe(-Infinity);
    expect(sorted[sorted.length - 1]!.to).toBe(Infinity);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.from).toBe(sorted[i - 1]!.to);
  });

  it('exist and fit the caption lane', () => {
    const scenes = [...SCENES.fieldIntro, ...SCENES.fieldOutro].map((p) => p.caption);
    const extra: StringKey[] = ['goalRace', 'hudRaceStart', 'hudRaceLead', 'hudRaceBehind', 'hudRaceTie', 'raceLostTitle', 'raceLostText', 'raceLostRetry', 'toastRaceLost'];
    for (const lang of ['en'] as const) {
      for (const key of [...keys, ...scenes, ...extra]) {
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeGreaterThan(0);
        expect(STRINGS[lang][key].length, `${lang} ${key}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('the words painted in the Field House stay inside the pixel font', () => {
    const words: string[] = Object.values(FIELDHOUSE_WORDS).flat();
    for (const lang of ['en'] as const) for (const k of ['wordLapTimer', 'wordAuditorium', 'noFoodTitle', 'noFood1', 'noFood2', 'noFood3'] as const) words.push(STRINGS[lang][k]);
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
  });

  it('its page title, results and Game Over have their own lines, and the gym points to it', () => {
    const entry = LEVELS[6]!;
    expect(LEVELS).toHaveLength(9);
    expect(entry.level).toBe(L);
    expect(entry).toMatchObject({ art: 'fieldhouse', intro: 'fieldIntro', outro: 'fieldOutro', bestKey: FIELDHOUSE_BEST_KEY });
    expect(FIELDHOUSE_BEST_KEY).toBe('zornscience.level8.best.v1');
    for (const other of LEVELS.slice(0, 6)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(STRINGS.en.resultsNextGym).toMatch(/Field House/);
    expect(STRINGS.en.titleFieldhouse).toMatch(/Field House/);
  });

  it('the basement line is said once, as he goes down from the auditorium; the Field House has no way down', () => {
    const all = Object.values(STRINGS.en).filter((v) => /basement under the basement/i.test(v));
    expect(all).toHaveLength(1);
    expect(STRINGS.en.basementIntro1).toMatch(/basement under the basement/i);
    for (const lang of ['en'] as const) for (const k of ['hintFhExit', 'toastRaceLost', 'fieldOutro1', 'fieldOutro2'] as const) expect(STRINGS[lang][k]).not.toMatch(/hatch|trampilla|basement|sótano/i);
  });

  it('two arrival panels and two exit panels, long enough to read', () => {
    expect(SCENES.fieldIntro).toHaveLength(2);
    expect(SCENES.fieldOutro).toHaveLength(2);
    for (const p of [...SCENES.fieldIntro, ...SCENES.fieldOutro]) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
  });

  it('the cut art matches play: cart, island and deck section at their play sizes', () => {
    const size = (k: keyof typeof FIELDHOUSE_FRAMES): [number, number] => [FIELDHOUSE_FRAMES[k][3] / 2, FIELDHOUSE_FRAMES[k][4] / 2];
    // The cart is drawn at 1.5x its cut size, to stand at a sensible size beside him.
    expect(size('fh-cart-right').map((n) => n * 1.5)).toEqual([CART.w, CART.h]);
    expect(size('fh-cart-left').map((n) => n * 1.5)).toEqual([CART.w, CART.h]);
    expect(size('fh-island')).toEqual([ISLAND.w, ISLAND.h]);
    expect(size('fh-deck')[0]).toBe(DECK.section);
    expect(FIELDHOUSE_ANCHORS.deck.w).toBe(DECK.section);
    expect(size('fh-ball')).toEqual([22, 22]);
  });
});

// ---- Scripted clears (rule 9) --------------------------------------------------------

interface Clear {
  state: SimState;
  events: { tick: number; event: SimEvent; atoms: number }[];
}

function play(route: BotRoute, level: Level = L): Clear {
  const state = createState(level, TUNE);
  const mem = newBotMemory();
  const out: Clear = { state, events: [] };
  for (let i = 0; i < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover' && state.mode !== 'tardy'; i++) {
    step(state, botStep(state, mem, level, TUNE, route), level, TUNE);
    for (const event of state.events) out.events.push({ tick: state.tick, event, atoms: state.atomCount });
  }
  return out;
}

describe('scripted clears of the Field House (rule 9)', () => {
  const R = ROUTES.fieldhouse;
  const zero = play(R.zero);
  const main = play(R.main);
  const all = play(R.all);
  const only = (c: Clear, event: SimEvent) => c.events.filter((e) => e.event === event);

  it('zero atoms: through the far door with nothing collected', () => {
    expect(zero.state).toMatchObject({ mode: 'cleared', atomCount: 0, lives: 3, wipeouts: 0 });
  });

  it('the main route: all 32 main atoms and none of the gold', () => {
    expect(main.state).toMatchObject({ mode: 'cleared', atomCount: 32, wipeouts: 0 });
    expect(L.atoms.every((a, i) => main.state.atoms[i] === (a.kind === 'main'))).toBe(true);
  });

  it('the high route: all 44 in one run, with the Coffee', () => {
    expect(all.state).toMatchObject({ mode: 'cleared', atomCount: 44, wipeouts: 0 });
    expect(only(all, 'coffee')).toHaveLength(1);
  });

  it('none of them took a hit', () => {
    for (const c of [zero, main, all]) {
      expect(only(c, 'hurt')).toHaveLength(0);
      expect(only(c, 'shield')).toHaveLength(0);
      expect(c.state.hp).toBe(TUNE.health);
    }
  });

  it('every route beats the coach to the door, the careful zero-atom run only just (Nick: make him faster)', () => {
    const lead = (c: Clear): number => (raceTicks(L.race!) - c.state.race.t) / SIM_HZ;
    for (const c of [zero, main, all]) expect(only(c, 'raceLost')).toHaveLength(0);
    // Dodging every atom costs time: the zero-atom route wins by well under a second.
    expect(lead(zero)).toBeGreaterThan(0.2);
    expect(lead(zero)).toBeLessThan(1.5);
    expect(lead(all)).toBeGreaterThan(lead(zero));
    expect(lead(main)).toBeGreaterThan(lead(all));
    expect(lead(main)).toBeLessThan(11);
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

describe('the campaign, through the Field House', () => {
  it('Next level carries the lives and score from the gym into the Field House, and on into the auditorium', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 5 });
    const clear = (pick: 'zero' | 'main' | 'all'): void => {
      const mem = newBotMemory();
      const route = ROUTES[game.level.id][pick];
      for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) game.step(botStep(game.sim, mem, game.level, TUNE, route));
      expect(game.phase).toBe('outro');
      game.skipScene();
      if (game.phase === 'outro') readScene(game);
      expect(game.phase).toBe('results');
    };
    expect(game.level.id).toBe('gym');
    clear('main');
    expect(game.hasNext).toBe(true);
    const carry = game.campaign.carry;
    const banked = game.campaign.banked;
    expect(game.nextLevel()).toBe(true);
    expect(game.level).toBe(L);
    expect(game.sim).toEqual(createState(L, TUNE, carry, game.campaign.atoms));
    expect(game.shownScore).toBe(banked);
    clear('all');
    expect(game.result).toMatchObject({ atoms: 44, total: 44, gold: true });
    expect(JSON.parse(storage.data.get(FIELDHOUSE_BEST_KEY)!)).toMatchObject({ atoms: 44 });
    expect(game.hasNext).toBe(true);
    expect(game.nextLevel()).toBe(true);
    expect(game.level.id).toBe('auditorium');
  });

  it('arriving from the gym plays the Field House’s scene first, and nothing moves while it is up', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 6 });
    expect(game.scene).toMatchObject({ id: 'fieldIntro', panel: 0 });
    for (let i = 0; i < 120; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.sim.tick).toBe(0);
    expect(game.skipScene()).toBe(true);
  });
});
