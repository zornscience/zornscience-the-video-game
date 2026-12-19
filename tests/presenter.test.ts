// The Instructional Playbook presenter, Dr. Riley (Nick, Dec 18): once in the auditorium, on a low stage in a curtain
// bay with his blue and gold screen centred on the curtain behind him (Dec 19), clear of everything in play, and he
// greets Mr. Zorn.
import { describe, expect, it } from 'vitest';
import { AUDITORIUM } from '../src/auditorium';
import { AUDITORIUM_ANCHORS } from '../src/auditoriumpack';
import { FONT_CHARS } from '../src/font';
import { LEVELS } from '../src/levels';
import {
  PLAYBOOK_WORDS,
  PRESENTER_GREET,
  PRESENTER_LOOP,
  PRESENTER_REACH,
  PRESENTER_WALK,
  PresenterClock,
  SCREEN,
  STAGE_DECK,
  STAGE_DECK_COLOURS,
  playbookFits,
  presenterAt,
  presenterView,
} from '../src/presenter';
import { PRESENTER_ANCHOR, PRESENTER_FRAMES } from '../src/presenterpack';
import { phoneStudents } from '../src/students';
import { TUNE } from '../src/tunables';

const L = AUDITORIUM;
const P = L.auditorium!.presenter!;

describe('the Instructional Playbook presenter', () => {
  it('is in the auditorium and nowhere else, once', () => {
    for (const { level } of LEVELS) expect(Boolean(level.auditorium?.presenter), level.id).toBe(level.id === 'auditorium');
  });

  it('the slide reads INSTRUCTIONAL PLAYBOOK, in letters the font has, and fits across the screen', () => {
    expect(PLAYBOOK_WORDS.join(' ')).toBe('INSTRUCTIONAL PLAYBOOK');
    for (const word of PLAYBOOK_WORDS) for (const ch of word) expect(FONT_CHARS.includes(ch), `"${ch}"`).toBe(true);
    expect(playbookFits()).toBe(true);
  });

  it('stands on open stage, clear of the steps, flats, risers, catwalks, Staticlings, check-ins and exit', () => {
    const a = P.spot - PRESENTER_ANCHOR.w / 2;
    const b = P.spot + PRESENTER_REACH + PRESENTER_ANCHOR.w / 2;
    const clear = (x0: number, x1: number, what: string): void => expect(x1 <= a || x0 >= b, `${what} [${x0}, ${x1}] vs presenter [${a}, ${b}]`).toBe(true);
    for (const f of L.flats ?? []) clear(f.x, f.x + TUNE.flatWidth, `flat ${f.id}`);
    for (const s of L.solids) if (s.kind !== 'floor' && s.kind !== 'wall') clear(s.x, s.x + s.w, `solid ${s.id}`);
    for (const t of L.tops ?? []) clear(t.x, t.x + t.w, `top ${t.id}`);
    for (const z of L.staticlings) clear(z.xMin - 24, z.xMax + 40, `Staticling ${z.id}`);
    for (const c of L.checkpoints) clear(c.x - 48, c.x + 160, 'check-in booth');
    clear(L.exit.x - 140, L.width, 'exit');
    for (let t = 0; t < PRESENTER_LOOP * 2; t += 5) {
      const v = presenterAt(P.spot, t);
      expect(v.x).toBeGreaterThanOrEqual(P.spot - 0.01);
      expect(v.x).toBeLessThanOrEqual(P.spot + PRESENTER_REACH + 0.01);
    }
  });

  it('his screen is centred on a curtain bay, above his head, clear of the signs, catwalks and the loft lights', () => {
    const d = L.auditorium!;
    const c = AUDITORIUM_ANCHORS.curtain;
    const bay = d.curtains.find((x) => x === P.stage.x);
    expect(bay, 'his stage is in a curtain bay').toBeDefined();
    expect(P.stage.w).toBe(c.w);
    expect(P.screen).toBe(bay! + c.w / 2);
    const a = P.screen - SCREEN.w / 2;
    const b = P.screen + SCREEN.w / 2;
    // The screen is inside the curtain, and its pull tab is above where his head is.
    expect(a).toBeGreaterThanOrEqual(bay!);
    expect(b).toBeLessThanOrEqual(bay! + c.w);
    expect(SCREEN.top + SCREEN.h + 10).toBeLessThan(L.floorY - STAGE_DECK.h - TUNE.playerHeight + 8);
    const clear = (x0: number, x1: number, what: string): void => expect(x1 <= a || x0 >= b, `${what} [${x0}, ${x1}] vs screen [${a}, ${b}]`).toBe(true);
    for (const s of d.signs) clear(s.x - 40, s.x + 40, `sign ${s.words}`);
    for (const t of L.tops ?? []) clear(t.x, t.x + t.w, `top ${t.id}`);
    for (const r of d.ropes) clear(r, r + 64, 'fly rail');
    // The battens (y 41 to 56) and the brass pendant lamps (y 27 to 83) hang above the top of the screen.
    expect(SCREEN.top).toBeGreaterThan(83);
  });

  it('stands on his stage, a little left of the screen\'s centre, the slide over his shoulder', () => {
    const a = P.spot - PRESENTER_ANCHOR.w / 2;
    const b = P.spot + PRESENTER_REACH + PRESENTER_ANCHOR.w / 2;
    expect(a).toBeGreaterThanOrEqual(P.stage.x);
    expect(b).toBeLessThanOrEqual(P.stage.x + P.stage.w);
    expect(P.spot).toBeLessThan(P.screen);
    expect(P.spot + PRESENTER_REACH).toBeGreaterThan(P.screen - SCREEN.w / 2);
    expect(STAGE_DECK.h).toBeGreaterThan(0);
    expect(STAGE_DECK.h).toBeLessThan(TUNE.playerHeight / 3);
  });

  it('his stage has no bright edge: bright edges mark what Mr. Zorn can stand on, and this stage is only scenery', () => {
    const lum = (hex: string): number => {
      const n = parseInt(hex.slice(1), 16);
      return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    };
    for (const k of ['edge', 'edgeLo', 'top', 'face', 'faceHi'] as const) expect(lum(STAGE_DECK_COLOURS[k]), k).toBeLessThan(0.4);
  });

  it('runs his talk in place: walks the way he faces, and loops without a jump', () => {
    let prev = presenterAt(P.spot, 0);
    const seen = new Set<string>();
    for (let t = 1; t <= PRESENTER_LOOP; t++) {
      const v = presenterAt(P.spot, t);
      seen.add(v.frame);
      expect(v.frame in PRESENTER_FRAMES, v.frame).toBe(true);
      expect(Math.abs(v.x - prev.x), `tick ${t}`).toBeLessThanOrEqual(PRESENTER_WALK.speed + 0.01);
      if (v.frame.startsWith('presenter-walk') && v.x !== prev.x) expect(v.flip, `tick ${t}`).toBe(v.x < prev.x);
      prev = v;
    }
    for (const pose of ['present', 'point', 'arms', 'thumbs', 'walk-0', 'walk-1']) expect(seen.has(`presenter-${pose}`), pose).toBe(true);
    expect(presenterAt(P.spot, PRESENTER_LOOP)).toEqual(presenterAt(P.spot, 0));
  });

  it('has the stage to himself: no student stands in front of his stage or screen', () => {
    const a = Math.min(P.spot - 48, P.stage.x);
    const b = Math.max(P.screen + 56, P.stage.x + P.stage.w);
    for (const s of phoneStudents(L)) expect(s.x + 12 <= a || s.x - 12 >= b, `student at ${s.x}`).toBe(true);
  });
});

describe('the presenter greeting Mr. Zorn', () => {
  it('is startled, then turns and waves while he is near, and picks up his talk where he left off', () => {
    const c = new PresenterClock();
    const far = -10000;
    const before = c.view(P.spot, 100, far);
    for (let t = 101; t <= 400; t++) {
      const v = c.view(P.spot, t, before.x - PRESENTER_GREET.near + 10);
      expect(v.frame).toBe(t - 100 < PRESENTER_GREET.startle ? 'presenter-surprise' : 'presenter-wave');
      expect(v.flip).toBe(true);
      expect(v.x).toBe(before.x);
    }
    const after = c.view(P.spot, 401, far);
    expect(after).toEqual(presenterAt(P.spot, 401 - c.held));
    // A new attempt starts the tick again, and the talk with it.
    expect(c.view(P.spot, 0, far)).toEqual(presenterAt(P.spot, 0));
  });

  it('off-screen warm-up draws, with their made-up ticks, leave the live greeting timing alone', () => {
    // A level of its own, so its clock is fresh.
    const level = { ...L, auditorium: { ...L.auditorium!, presenter: { ...P } } };
    const zorn = P.spot - 20;
    for (let t = 1; t <= 200; t++) {
      // Warm-up slices drawn between live frames, at ticks far from the live one, with Mr. Zorn beside him.
      for (const fake of [5000 + t * 37, 90 + t]) {
        const w = presenterView(level, fake, zorn, true)!;
        expect(w).toEqual(presenterAt(P.spot, fake));
      }
      const v = presenterView(level, t, zorn)!;
      expect(v.frame, `live tick ${t}`).toBe(t - 1 < PRESENTER_GREET.startle ? 'presenter-surprise' : 'presenter-wave');
    }
  });
});
