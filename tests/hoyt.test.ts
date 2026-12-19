// Mr. Hoyt rehearses in the auditorium: on his stretch of open stage late in the level, reaching into a curtain bay,
// clear of everything in play, and he runs through every pose Nick drew.
import { describe, expect, it } from 'vitest';
import { AUDITORIUM } from '../src/auditorium';
import { HOYT_SCRIPT, HOYT_WALK, hoytAt } from '../src/hoyt';
import { HOYT_ANCHOR, HOYT_FRAMES } from '../src/hoytpack';
import { LEVELS } from '../src/levels';
import { phoneStudents } from '../src/students';
import { TUNE } from '../src/tunables';

const L = AUDITORIUM;
const stretch = L.auditorium!.hoyt!;
const loop = (() => {
  let ticks = 0;
  let x = 0;
  for (const s of HOYT_SCRIPT) {
    if ('walk' in s) {
      ticks += Math.max(1, Math.round((Math.abs(s.walk - x) * (stretch.to - stretch.from)) / HOYT_WALK.speed));
      x = s.walk;
    } else ticks += s.ticks;
  }
  return ticks;
})();

describe('Mr. Hoyt rehearsing', () => {
  it('is only in the auditorium', () => {
    for (const { level } of LEVELS) expect(Boolean(level.auditorium?.hoyt), level.id).toBe(level.id === 'auditorium');
  });

  it('is late in the level (Nick, Dec 19), past the last flat and the Playbook presenter', () => {
    const lastFlat = Math.max(...(L.flats ?? []).map((f) => f.x + TUNE.flatWidth));
    expect(stretch.from).toBeGreaterThan(lastFlat);
    expect(stretch.from).toBeGreaterThan(L.width * 0.8);
    const p = L.auditorium!.presenter!;
    expect(stretch.from).toBeGreaterThan(p.stage.x + p.stage.w);
  });

  it('stays on his stretch, reaching into a curtain bay, clear of the flats, steps, risers, booms, Staticlings and check-ins', () => {
    const reach = HOYT_ANCHOR.w / 2; // his widest pose, the presenting arm, stays inside the frame
    const a = stretch.from - reach;
    const b = stretch.to + reach;
    const bay = L.auditorium!.curtains.find((c) => c < stretch.to && stretch.from < c + 208);
    expect(bay, 'a curtain bay behind part of his stretch').toBeDefined();
    const clear = (x0: number, x1: number, what: string): void => expect(x1 <= a || x0 >= b, `${what} [${x0}, ${x1}] vs Hoyt [${a}, ${b}]`).toBe(true);
    for (const f of L.flats ?? []) clear(f.x, f.x + TUNE.flatWidth, `flat ${f.id}`);
    for (const s of L.solids) if (s.kind !== 'floor' && s.kind !== 'wall') clear(s.x, s.x + s.w, `solid ${s.id}`);
    // A catwalk may hang over him, well clear of his head; a riser may not.
    for (const t of L.tops ?? []) {
      if (t.kind === 'catwalk') expect(L.floorY - (t.y + t.h), `catwalk ${t.id} over him`).toBeGreaterThan(HOYT_ANCHOR.h + 30);
      else clear(t.x, t.x + t.w, `top ${t.id}`);
    }
    for (const m of L.booms ?? []) clear(m.xMin, m.xMax, `boom ${m.id}'s run`);
    for (const z of L.staticlings) clear(z.xMin - 24, z.xMax + 40, `Staticling ${z.id}`);
    for (const c of L.checkpoints) clear(c.x - 48, c.x + 160, 'check-in booth');
    for (let t = 0; t < loop * 2; t += 7) {
      const v = hoytAt(stretch.from, stretch.to, t);
      expect(v.x).toBeGreaterThanOrEqual(stretch.from - 0.01);
      expect(v.x).toBeLessThanOrEqual(stretch.to + 0.01);
    }
  });

  it('shows every frame Nick drew, walks the way he faces, and loops without a jump', () => {
    const seen = new Set<string>();
    let prev = hoytAt(stretch.from, stretch.to, 0);
    for (let t = 1; t <= loop; t++) {
      const v = hoytAt(stretch.from, stretch.to, t);
      seen.add(v.frame);
      expect(Math.abs(v.x - prev.x), `tick ${t}`).toBeLessThanOrEqual(HOYT_WALK.speed + 0.01);
      if (v.frame.startsWith('hoyt-walk') && v.x !== prev.x) expect(v.flip, `tick ${t}`).toBe(v.x < prev.x);
      prev = v;
    }
    expect([...seen].sort()).toEqual(Object.keys(HOYT_FRAMES).sort());
    expect(hoytAt(stretch.from, stretch.to, loop)).toEqual(hoytAt(stretch.from, stretch.to, 0));
  });

  it('has the stage to himself: no student stands in his way', () => {
    for (const s of phoneStudents(L)) expect(s.x + 12 <= stretch.from - 48 || s.x - 12 >= stretch.to + 48, `student at ${s.x}`).toBe(true);
  });
});

describe('Mr. Hoyt applauding Mr. Zorn', () => {
  it('stops, turns to Mr. Zorn and claps while he is near, then picks up his rehearsal where he left off', async () => {
    const { HoytClock, HOYT_APPLAUSE } = await import('../src/hoyt');
    const c = new HoytClock();
    const far = -10000;
    const before = c.view(stretch.from, stretch.to, 100, far);
    // Mr. Zorn arrives on his left and stays a while.
    for (let t = 101; t <= 400; t++) {
      const v = c.view(stretch.from, stretch.to, t, before.x - HOYT_APPLAUSE.near + 10);
      expect(v.frame).toBe('hoyt-clap');
      expect(v.flip).toBe(true);
      expect(v.x).toBe(before.x);
    }
    // He leaves: the rehearsal goes on from the moment it stopped.
    const after = c.view(stretch.from, stretch.to, 401, far);
    expect(after).toEqual(hoytAt(stretch.from, stretch.to, 401 - c.held));
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(HOYT_WALK.speed + 0.01);
    // A new attempt starts the tick again, and the rehearsal with it.
    expect(c.view(stretch.from, stretch.to, 0, far)).toEqual(hoytAt(stretch.from, stretch.to, 0));
  });

  it('off-screen warm-up draws, with their made-up ticks, leave the live applause alone', async () => {
    const { hoytView, HOYT_APPLAUSE } = await import('../src/hoyt');
    const level = { ...L, auditorium: { ...L.auditorium!, hoyt: { ...stretch } } };
    const far = -10000;
    const before = hoytView(level, 100, far)!;
    const zorn = before.x - HOYT_APPLAUSE.near + 10;
    for (let t = 101; t <= 300; t++) {
      for (const fake of [5000 + t * 37, 90 + t]) expect(hoytView(level, fake, zorn, true)).toEqual(hoytAt(stretch.from, stretch.to, fake));
      const v = hoytView(level, t, zorn)!;
      expect(v.frame).toBe('hoyt-clap');
      expect(v.x).toBe(before.x);
    }
    // He leaves: the rehearsal goes on from where it stopped, not from wherever warm-up ticks pushed it.
    expect(hoytView(level, 301, far)).toEqual(hoytAt(stretch.from, stretch.to, 101));
  });
});
