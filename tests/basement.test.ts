import { describe, expect, it } from 'vitest';
import { BASEMENT, BASEMENT_WORDS, CAPSULE, CHAMBER } from '../src/basement';
import { brassPoseNow } from '../src/basementart';
import { BASEMENT_FRAMES } from '../src/basementpack';
import { brassPoseBox, type BrassPose } from '../src/brass';
import { BRASS_HITS, BRASS_TIME, CAPSULE_ROLL, brassRect, brassStart, capsuleRect } from '../src/brassfight';
import { ROUTES, botStep, newBotMemory, type BotRoute } from '../src/bot';
import { FONT_CHARS } from '../src/font';
import { Game, SCENES } from '../src/game';
import type { Rect } from '../src/level';
import { LEVELS } from '../src/levels';
import { OBJECTIVES } from '../src/objectives';
import { NO_INPUT, createState, exitLocked, placePlayer, step, type SimEvent, type SimInput, type SimState } from '../src/sim';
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
const CW = tops.find((t) => t.id === 'CW')!;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const body = (x: number, surfaceY: number): Rect => ({ x, y: surfaceY - H, w: W, h: H });
const centreOf = (s: SimState): number => s.player.x + W / 2;

/** Every left edge the Brassman can stop at, a pixel apart. */
const TRACK: number[] = [];
for (let x = D.track.min; x <= D.track.max; x++) TRACK.push(x);

/** A state with him standing at left edge x on the surface at y, the chamber awake and the Brassman at bx, idle long enough to go. */
function inChamber(x: number, surfaceY: number, bx: number): SimState {
  const s = createState(L, TUNE);
  placePlayer(s, L, TUNE, x, surfaceY);
  s.brassWoke = true;
  const b = s.brass!;
  b.x = b.prevX = b.from = b.targetX = bx;
  b.t = frames(BRASS_TIME.idle);
  return s;
}

describe('the basement chamber (outline section 3 and 4)', () => {
  it('sits in the last thirty tiles, all of it inside one view', () => {
    expect(D.room.to).toBe(L.width);
    expect(D.room.to - D.room.from).toBe(VIEW.width);
    const landed = [D.track.min, D.track.max].map((x, i) => ({ x: x + D.w / 2 + (i === 0 ? CAPSULE_ROLL : -CAPSULE_ROLL) - D.capsule.w / 2, y: FLOOR - D.capsule.h, ...D.capsule }));
    for (const r of [TL, TR, CW, D.station, ...landed]) {
      expect(r.x).toBeGreaterThanOrEqual(ROOM);
      expect(r.x + r.w).toBeLessThanOrEqual(D.room.to);
      expect(r.y).toBeGreaterThan(FLOOR - VIEW.height + 40);
    }
  });

  it('keeps the outline’s numbers', () => {
    expect([TL.x - ROOM, TL.x + TL.w - ROOM, FLOOR - TL.y]).toEqual([16, 84, 52]);
    expect([TR.x - ROOM, TR.x + TR.w - ROOM, FLOOR - TR.y]).toEqual([396, 464, 52]);
    expect([CW.x - ROOM, CW.x + CW.w - ROOM, FLOOR - CW.y]).toEqual([148, 332, 104]);
    // The tiers are stone from the floor up: their inner faces are the walls it charges into.
    const base = (id: string) => L.solids.find((s) => s.id === id)!;
    expect([base('TLB').x - ROOM, base('TLB').x + base('TLB').w - ROOM, base('TLB').y, base('TLB').y + base('TLB').h]).toEqual([16, 84, TL.y, FLOOR]);
    expect([base('TRB').x - ROOM, base('TRB').x + base('TRB').w - ROOM, base('TRB').y, base('TRB').y + base('TRB').h]).toEqual([396, 480, TR.y, FLOOR]);
    // A charge stops with its body 20 px short of either face.
    expect([D.track.min - ROOM, D.track.max + D.w - ROOM]).toEqual([104, 376]);
    expect([D.w, D.h]).toEqual([CHAMBER.brass.w, CHAMBER.brass.h]);
    expect(BRASS_TIME).toMatchObject({ idle: 1.0, cue: 1.2, dazed: 2.0, fall: 0.6, speed: 300 });
    expect(BRASS_HITS).toBe(3);
    expect(D.startX).toBe(D.track.max);
  });
});

describe('layout rules (outline section 6)', () => {
  it('rule 1: on a tier, even hanging 19 px over its inner edge, or anywhere on the catwalk, the Brassman never touches him', () => {
    const spots: Rect[] = [];
    for (let x = TL.x; x <= TL.x + TL.w - 1; x++) spots.push(body(x, TL.y)); // up to one pixel on, 19 px over
    for (let x = TR.x + 1 - W; x <= TR.x + TR.w - W; x++) spots.push(body(x, TR.y));
    for (let x = CW.x + 1 - W; x <= CW.x + CW.w - 1; x++) spots.push(body(x, CW.y));
    for (const bx of TRACK) {
      const r = brassRect(D, FLOOR, bx);
      for (const b of spots) expect(overlaps(r, b), `brass ${bx - ROOM}, him ${b.x - ROOM}`).toBe(false);
    }
  });

  it('rule 2: a full jump cannot clear it', () => {
    const s = inChamber(ROOM + 200, FLOOR, D.track.max);
    let top = 0;
    for (let i = 0; i < 60; i++) {
      step(s, { dir: 0, jumpHeld: true, jumpPressed: i === 0 }, L, TUNE);
      top = Math.max(top, FLOOR - (s.player.y + H));
    }
    expect(top).toBeGreaterThan(60);
    expect(top).toBeLessThan(D.h);
  });

  /** Stand still until it leans, wait `delay` s, then run for the tier on the far side from it and jump up. Hit or not? */
  function escape(x: number, bx: number, delay: number, toward?: -1 | 1): { hurt: boolean; up: number } {
    const s = inChamber(x, FLOOR, bx);
    const bc = bx + D.w / 2;
    const away: -1 | 1 = toward ?? (bc > x + W / 2 ? -1 : 1);
    const edge = away === -1 ? TL.x + TL.w : TR.x;
    let cueAt = -1;
    let hurt = false;
    let held = 0;
    for (let i = 0; i < SIM_HZ * 6 && !(s.brass!.phase === 'dazed' && s.player.grounded); i++) {
      let input: SimInput = NO_INPUT;
      const up = s.player.grounded && FLOOR - (s.player.y + H) > 50;
      if (cueAt >= 0 && i - cueAt >= frames(delay) && !up) {
        const near = Math.abs(centreOf(s) - edge) <= 44;
        const go = s.player.grounded && near && held === 0;
        if (go) held = 24;
        input = { dir: away, jumpHeld: held > 0, jumpPressed: go };
        if (held > 0) held -= 1;
      }
      step(s, input, L, TUNE);
      if (s.events.includes('brassCue')) cueAt = i;
      if (s.events.includes('hurt') || s.events.includes('shield')) hurt = true;
    }
    return { hurt, up: FLOOR - (s.player.y + H) };
  }

  it('rule 3: back to either tier’s face, starting 0.5 s into the lean, he gets up onto it untouched and it slams into the face', () => {
    for (const left of [true, false]) {
      const face = left ? TL.x + TL.w : TR.x;
      for (let d = 0; d <= 40; d += 4) {
        const x = left ? face + d : face - W - d; // his body's left edge, d px out from the face
        for (let bx = D.track.min; bx <= D.track.max; bx += 8) {
          const bc = bx + D.w / 2;
          if ((bc - (x + W / 2)) * (left ? 1 : -1) < 60) continue; // it must stand off to his open side
          const got = escape(x, bx, 0.5, left ? -1 : 1);
          expect(got, `him ${x - ROOM}, brass ${bx - ROOM}`).toEqual({ hurt: false, up: 52 });
        }
      }
    }
    // And the crash: dazed, against the face below him.
    const s = inChamber(TL.x + TL.w + 4, FLOOR, D.track.max);
    for (let i = 0; i < SIM_HZ * 3 && !s.events.includes('brassCue'); i++) step(s, NO_INPUT, L, TUNE);
    placePlayer(s, L, TUNE, TL.x + 8, TL.y);
    for (let i = 0; i < SIM_HZ * 3 && !s.events.includes('brassCrash'); i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass).toMatchObject({ phase: 'dazed', x: D.track.min, hits: 1, capsule: 'chest' });
  });

  it('rule 4: from anywhere on the chamber floor, starting 0.5 s into the lean, he gets clear of the dash', () => {
    for (let x = TL.x + TL.w + 2; x <= TR.x - W - 2; x += 8) {
      for (let bx = D.track.min; bx <= D.track.max; bx += 16) {
        if (overlaps(brassRect(D, FLOOR, bx), body(x - 24, FLOOR)) || overlaps(brassRect(D, FLOOR, bx), body(x + 24, FLOOR))) continue;
        expect(escape(x, bx, 0.5).hurt, `him ${x - ROOM}, brass ${bx - ROOM}`).toBe(false);
      }
    }
  });

  it('rule 5: it never leaves idle while he is up on a tier or the catwalk', () => {
    const spots = [
      [TL.x + 2, TL.y],
      [TL.x + TL.w - 2, TL.y],
      [TR.x - W + 2, TR.y],
      [TR.x + TR.w - W, TR.y],
      [CW.x + 4, CW.y],
      [CW.x + CW.w / 2, CW.y],
    ] as const;
    for (const [x, y] of spots) {
      const s = inChamber(x, y, D.track.max);
      for (let i = 0; i < SIM_HZ * 5; i++) {
        step(s, NO_INPUT, L, TUNE);
        expect(s.brass!.phase).toBe('idle');
      }
    }
  });

  /** Stand on the floor with his back to the face away from it until it lowers its head, then step up onto that tier; run until it crashes. */
  function bait(s: SimState): void {
    const left = s.brass!.x + D.w / 2 - ROOM >= 240;
    placePlayer(s, L, TUNE, left ? TL.x + TL.w + 4 : TR.x - W - 4, FLOOR);
    for (let i = 0; i < SIM_HZ * 8 && !s.events.includes('brassCue'); i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.phase).toBe('cue');
    placePlayer(s, L, TUNE, left ? TL.x + 8 : TR.x + 8, TL.y);
    for (let i = 0; i < SIM_HZ * 8 && !s.events.includes('brassCrash'); i++) step(s, NO_INPUT, L, TUNE);
  }

  it('rule 6: three crashes into the walls knock it out: dazed for 2 s after the first two, then down for good, the capsule out on the floor', () => {
    const s = inChamber(ROOM + 230, FLOOR, D.track.max);
    for (let n = 1; n < BRASS_HITS; n++) {
      bait(s);
      expect(s.brass).toMatchObject({ phase: 'dazed', hits: n, capsule: 'chest' });
      let dazed = 0;
      for (; dazed < SIM_HZ * 4 && s.brass!.phase === 'dazed'; dazed++) step(s, NO_INPUT, L, TUNE);
      expect(dazed).toBe(frames(BRASS_TIME.dazed));
      expect(s.brass!.phase).toBe('idle');
    }
    const wall = s.brass!.x === D.track.min ? D.track.max : D.track.min;
    bait(s);
    expect(s.events).toContain('capsuleDrop');
    expect(s.brass).toMatchObject({ phase: 'down', hits: BRASS_HITS, capsule: 'loose', x: wall });
    // The capsule lands away from the wall it hit, on open floor.
    const cx = s.brass!.capX - ROOM;
    expect(cx).toBe(wall === D.track.min ? 104 + 20 + CAPSULE_ROLL : 336 + 20 - CAPSULE_ROLL);
    // Down, it stays down and hurts no one, even stood on.
    placePlayer(s, L, TUNE, s.brass!.x + 10, FLOOR);
    for (let i = 0; i < SIM_HZ * 5; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.phase).toBe('down');
    expect(s.hp).toBe(TUNE.health);
  });

  it('rule 7: no capsule before the third crash, the station does nothing without it, and it is his once it lands', () => {
    const s = inChamber(CW.x + 20, CW.y, D.track.max);
    for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('chest');
    expect(exitLocked(s, L)).toBe(true);
    s.brass!.hits = 2;
    for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('chest');
    // Into the station empty-handed: nothing.
    placePlayer(s, L, TUNE, D.station.x + D.station.w / 2 - W / 2, TL.y);
    for (let i = 0; i < 10; i++) step(s, NO_INPUT, L, TUNE);
    expect(s.mode).toBe('play');
    // Knocked loose: in the air it cannot be taken; landed, walked into, it is his; then the station takes it.
    Object.assign(s.brass!, { phase: 'down', t: 0, hits: 3, capsule: 'loose', capX: ROOM + 208 });
    const r = capsuleRect(D, s.brass!, FLOOR);
    placePlayer(s, L, TUNE, r.x - 2, FLOOR);
    step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('loose');
    for (let i = 0; i < frames(BRASS_TIME.fall); i++) step(s, NO_INPUT, L, TUNE);
    expect(s.brass!.capsule).toBe('carried');
    expect(exitLocked(s, L)).toBe(false);
    placePlayer(s, L, TUNE, D.station.x + D.station.w / 2 - W / 2, TL.y);
    step(s, NO_INPUT, L, TUNE);
    expect(s.mode).toBe('cleared');
    expect(s.brass).toMatchObject({ capsule: 'home', phase: 'down' });
  });

  it('rule 8: a wipeout puts him at the chamber door and the chamber back as it was, without the awakening again', () => {
    const s = createState(L, TUNE);
    placePlayer(s, L, TUNE, L.checkpoints[L.checkpoints.length - 1]!.x - 30, FLOOR);
    for (let i = 0; i < 30; i++) step(s, { dir: 1, jumpHeld: false, jumpPressed: false }, L, TUNE);
    expect(s.checkpointAt).toBe(L.checkpoints.length - 1);
    placePlayer(s, L, TUNE, ROOM - 40, TL.y); // on the sill
    let woke = 0;
    for (let i = 0; i < SIM_HZ; i++) {
      step(s, { dir: 1, jumpHeld: false, jumpPressed: false }, L, TUNE);
      if (s.events.includes('brassWake')) woke += 1;
    }
    expect(woke).toBe(1);
    s.brass!.hits = 1;
    // Stand on the floor until it runs him down.
    placePlayer(s, L, TUNE, ROOM + 200, FLOOR);
    s.hp = 1;
    let wiped = false;
    for (let i = 0; i < SIM_HZ * 8 && !wiped; i++) {
      step(s, NO_INPUT, L, TUNE);
      if (s.events.includes('brassWake')) woke += 1;
      wiped = s.events.includes('respawn');
    }
    expect(wiped).toBe(true);
    expect(s.brass).toEqual(brassStart(D));
    expect(s.brassWoke).toBe(true);
    // The door: the last checkpoint, just outside the chamber.
    expect(ROOM - centreOf(s)).toBeGreaterThan(0);
    expect(ROOM - centreOf(s)).toBeLessThan(6 * VIEW.tile);
    placePlayer(s, L, TUNE, ROOM - 40, TL.y);
    for (let i = 0; i < SIM_HZ; i++) {
      step(s, { dir: 1, jumpHeld: false, jumpPressed: false }, L, TUNE);
      if (s.events.includes('brassWake')) woke += 1;
    }
    expect(centreOf(s)).toBeGreaterThan(D.door);
    expect(woke).toBe(1);
  });

  it('rule 8: after Game Over, Retry Level starts at tile 0 with a sleeping Brassman', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 8 });
    expect(game.level).toBe(L);
    game.phase = 'play';
    Object.assign(game.sim, { mode: 'gameover' });
    game.newAttempt();
    expect(game.sim.player.x).toBe(L.spawn.x);
    expect(game.sim.brassWoke).toBe(false);
    expect(game.sim.brass).toEqual(brassStart(D));
  });

  it('every pose is drawn exactly as tall as what hurts (PR 35 review)', () => {
    const poses: BrassPose[] = ['stand', 'turn', 'scrape', 'lean', 'dash0', 'dash1', 'strike', 'recover', 'frozen'];
    for (const pose of poses) {
      const box = brassPoseBox(pose, 300, FLOOR, -1);
      expect(FLOOR - box.y, pose).toBeCloseTo(D.h, 6);
      // Its body (what hurts) stays inside the drawing, both ways it faces.
      for (const facing of [-1, 1] as const) {
        const drawn = brassPoseBox(pose, 300, FLOOR, facing);
        expect(drawn.x, `${pose} ${facing}`).toBeLessThanOrEqual(300 - D.w / 2 + 6);
        expect(drawn.x + drawn.w, `${pose} ${facing}`).toBeGreaterThanOrEqual(300 + D.w / 2 - 6);
      }
    }
  });

  it('a running jump into it hurts only where the drawing is: never with his feet above the pose drawn (PR 35 review)', () => {
    let touches = 0;
    for (let start = 20; start <= 120; start += 4) {
      const s = inChamber(ROOM + 300 - start - W, FLOOR, ROOM + 300);
      for (let i = 0; i < SIM_HZ * 2; i++) {
        const jump = i >= 10 && i < 40;
        step(s, { dir: 1, jumpHeld: jump, jumpPressed: i === 10 }, L, TUNE);
        const b = s.brass!;
        if (b.phase === 'down') break;
        const me = { x: s.player.x, y: s.player.y, w: W, h: H };
        if (!overlaps(me, brassRect(D, FLOOR, b.x))) continue;
        touches += 1;
        const drawn = brassPoseBox(brassPoseNow(s, L, TUNE), b.x + D.w / 2, FLOOR, b.dir);
        expect(overlaps(me, drawn), `start ${start}, step ${i}, ${b.phase}`).toBe(true);
        expect(me.y + H, `start ${start}, step ${i}`).toBeGreaterThan(drawn.y);
      }
    }
    expect(touches).toBeGreaterThan(0);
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
      expect(count(c, 'brassCrash')).toBe(BRASS_HITS);
      expect(count(c, 'capsuleDrop')).toBe(1);
      expect(count(c, 'capsule')).toBe(1);
      expect(count(c, 'home')).toBe(1);
      expect(c.state.run.ticks / SIM_HZ).toBeGreaterThan(30);
      expect(c.state.run.ticks / SIM_HZ).toBeLessThan(75);
    }
  });

  it('the bot baits it into the left wall, then the right, then the left again', () => {
    const s = createState(L, TUNE);
    const mem = newBotMemory();
    const walls: number[] = [];
    for (let i = 0; i < 60 * 180 && s.mode === 'play'; i++) {
      step(s, botStep(s, mem, L, TUNE, R.main), L, TUNE);
      if (s.events.includes('brassCrash')) walls.push(s.brass!.x);
    }
    expect(walls).toEqual([D.track.min, D.track.max, D.track.min]);
  });

  it('the same inputs always give the same run', () => {
    expect(play(R.all).state).toEqual(all.state);
  });
});

// ---- Words, scenes, art --------------------------------------------------------------

describe('the basement’s words, scenes and art', () => {
  it('is Level 9, after the Field House, with its own key and lines', () => {
    expect(LEVELS).toHaveLength(9);
    const entry = LEVELS[8]!;
    expect(entry.level).toBe(L);
    expect(entry).toMatchObject({ art: 'basement', intro: 'basementIntro', outro: 'basementOutro', bestKey: BASEMENT_BEST_KEY });
    expect(BASEMENT_BEST_KEY).toBe('zornscience.level9.best.v1');
    for (const other of LEVELS.slice(0, 8)) for (const key of Object.values(entry.text)) expect(Object.values(other.text)).not.toContain(key);
    expect(OBJECTIVES.basement).toBe('goalBrass');
    expect(STRINGS.en.resultsNextFieldhouse).toMatch(/basement/i);
  });

  it('its captions fit, in both languages', () => {
    const keys: StringKey[] = L.captions.flatMap((c) => [c.keys, c.touch]);
    keys.push('hintBrass2', 'hintBrass3', 'hintCapsule', 'toastCapsule', 'hintStationLocked', 'goalBrass');
    for (const lang of ['en', 'es'] as const) for (const k of keys) expect(STRINGS[lang][k].length, `${lang} ${k}`).toBeLessThanOrEqual(90);
  });

  it('the words painted in the chamber stay inside the pixel font, in both languages', () => {
    const words: string[] = Object.values(BASEMENT_WORDS).flat();
    for (const lang of ['en', 'es'] as const) for (const k of ['wordYear', 'wordHome', 'wordAway'] as const) words.push(STRINGS[lang][k]);
    for (const word of words) for (const ch of word) expect(FONT_CHARS.includes(ch), `${word} "${ch}"`).toBe(true);
  });

  it('scenes: two to arrive, three when it wakes, two to leave, long enough to read', () => {
    expect(SCENES.basementIntro).toHaveLength(2);
    expect(SCENES.brassAwake).toHaveLength(3);
    expect(SCENES.basementOutro).toHaveLength(2);
    for (const p of [...SCENES.basementIntro, ...SCENES.brassAwake, ...SCENES.basementOutro]) expect(p.seconds).toBeGreaterThanOrEqual(3.5);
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
  it('Next level carries lives and score from the Field House into the basement, the last level, and its awakening plays mid-level', () => {
    const storage = memoryStorage();
    const game = new Game(LEVELS, TUNE, storage, { intro: false, start: 7 });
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
    expect(game.level.id).toBe('fieldhouse');
    expect(game.scene).toBeNull(); // no Field House arrival scene
    const mem = newBotMemory();
    for (let i = 0; i < 60 * 240 && game.phase !== 'results'; i++) {
      if (game.phase === 'stage') game.dismissStageCard();
      game.step(botStep(game.sim, mem, game.level, TUNE, ROUTES.fieldhouse.main));
    }
    expect(game.phase).toBe('results'); // straight from the exit to the results card
    expect(game.nextLevel()).toBe(true);
    expect(game.level).toBe(L);
    expect(game.scene).toBeNull(); // no basement arrival scene
    const mem2 = newBotMemory();
    let woke = false;
    for (let i = 0; i < 60 * 240 && game.phase !== 'outro'; i++) {
      if (game.phase === 'intro') {
        woke ||= game.scene?.id === 'brassAwake';
        game.skipScene();
        continue;
      }
      game.step(botStep(game.sim, mem2, game.level, TUNE, ROUTES.basement.main));
    }
    expect(woke).toBe(true);
    expect(game.scene?.id).toBe('basementOutro'); // the last level's exit scene still plays
  });

  it('the opening still plays before the first level with between-level scenes off', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, betweenScenes: false });
    expect(game.scene).toMatchObject({ id: 'intro', panel: 0 });
  });

  it('with scenes on, the awakening stops play at the chamber door and play picks up where it was', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: true, start: 8 });
    expect(game.scene).toMatchObject({ id: 'basementIntro', panel: 0 });
    game.skipScene();
    for (let i = 0; i < 600 && game.phase !== 'play'; i++) game.step(NO_INPUT);
    expect(game.phase).toBe('play');
    placePlayer(game.sim, L, TUNE, ROOM - 30, TL.y);
    let i = 0;
    for (; i < 120 && game.phase === 'play'; i++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.scene).toMatchObject({ id: 'brassAwake', panel: 0 });
    const x = game.sim.player.x;
    for (let k = 0; k < 60; k++) game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
    expect(game.sim.player.x).toBe(x);
    game.skipScene();
    expect(game.phase).toBe('play');
  });
});
