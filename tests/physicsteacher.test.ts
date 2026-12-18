// The physics teacher walks up and down a Level 1 lab table: he stays on its top, clear of everything in play,
// and he runs through every pose Nick drew.
import { describe, expect, it } from 'vitest';
import { buildLevel, solidById } from '../src/level';
import { LEVELS } from '../src/levels';
import { TEACHER_WALK, teacherAt, teacherLoop } from '../src/physicsteacher';
import { PHYS_TEACHER_ANCHOR, PHYS_TEACHER_FRAMES } from '../src/physicsteacherpack';
import { TUNE } from '../src/tunables';

const L = buildLevel();
const table = L.teacher!;
const loop = teacherLoop(table.from, table.to);

describe('the physics teacher on the lab table', () => {
  it('is only in Level 1', () => {
    for (const { level } of LEVELS) expect(Boolean(level.teacher), level.id).toBe(level.id === 'lab');
  });

  it('stands on the table top and never walks off either end', () => {
    const t = solidById(L, 'T2');
    expect(table.top).toBe(t.y);
    // His feet (about 24 px across) stay on the table wherever his hips are.
    expect(table.from - 12).toBeGreaterThanOrEqual(t.x);
    expect(table.to + 12).toBeLessThanOrEqual(t.x + t.w);
    for (let k = 0; k < loop * 2; k += 5) {
      const v = teacherAt(table.from, table.to, k);
      expect(v.x).toBeGreaterThanOrEqual(table.from - 0.01);
      expect(v.x).toBeLessThanOrEqual(table.to + 0.01);
    }
  });

  it('is in the first classroom, clear of burners, Staticlings, carts, vents, spills, atoms, pickups and check-ins', () => {
    const a = table.from - PHYS_TEACHER_ANCHOR.w / 2;
    const b = table.to + PHYS_TEACHER_ANCHOR.w / 2;
    expect(b).toBeLessThan(L.decor!.doorways[0]!);
    const clear = (x0: number, x1: number, what: string): void => expect(x1 <= a || x0 >= b, `${what} [${x0}, ${x1}] vs teacher [${a}, ${b}]`).toBe(true);
    for (const z of L.staticlings) if (z.y < L.floorY - 4) clear(z.xMin, z.xMax + 18, `Staticling ${z.id}`);
    for (const br of L.burners) clear(br.x - 8, br.x + 8, `burner ${br.id}`);
    for (const p of L.projectors) clear(p.xMin, p.xMax + TUNE.projectorWidth, `cart ${p.id}`);
    for (const v of L.vents) clear(v.x, v.x + v.w, `vent ${v.id}`);
    for (const s of L.spills) clear(s.x, s.x + s.w, `spill ${s.id}`);
    for (const at of L.atoms) clear(at.x - 6, at.x + 6, `atom ${at.id}`);
    for (const g of L.goggles ?? []) clear(g.x - 8, g.x + 8, 'goggles');
    for (const c of L.checkpoints) clear(c.x - 48, c.x + 48, 'check-in');
  });

  it('shows every frame Nick drew, walks the way he faces, and loops without a jump', () => {
    const seen = new Set<string>();
    let prev = teacherAt(table.from, table.to, 0);
    for (let k = 1; k <= loop; k++) {
      const v = teacherAt(table.from, table.to, k);
      seen.add(v.frame);
      expect(Math.abs(v.x - prev.x), `tick ${k}`).toBeLessThanOrEqual(TEACHER_WALK.speed + 0.01);
      if (v.frame.startsWith('phys-walk') && v.x !== prev.x) expect(v.flip, `tick ${k}`).toBe(v.x < prev.x);
      prev = v;
    }
    expect([...seen].sort()).toEqual(Object.keys(PHYS_TEACHER_FRAMES).sort());
    expect(teacherAt(table.from, table.to, loop)).toEqual(teacherAt(table.from, table.to, 0));
  });
});
