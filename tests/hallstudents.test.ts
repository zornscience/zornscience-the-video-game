// The hallway's running students are scenery: placed by the tick alone, always heading right, and never in play.
import { describe, expect, it } from 'vitest';
import { HALL_STUDENTS, hallStudents } from '../src/hallart';
import { buildHall } from '../src/hall';

describe('students late for class', () => {
  const hall = buildHall();
  const end = hall.exit.x;

  it('run left to right, each faster than Mr. Zorn with Coffee is at the slowest bound', () => {
    for (let tick = 0; tick < 60 * 60; tick += 37) {
      const now = hallStudents(tick, end);
      const next = hallStudents(tick + 1, end);
      for (const s of now) {
        const later = next.find((n) => n.who === s.who && n.x > s.x && n.x - s.x < 5);
        expect(later, `tick ${tick}`).toBeDefined();
      }
    }
    expect(HALL_STUDENTS.speedMin).toBeGreaterThan(160);
  });

  it('are the same for the same tick, so a replay draws them the same', () => {
    expect(hallStudents(1234, end)).toEqual(hallStudents(1234, end));
  });

  it('keep coming the whole way to the bell, and all four students show up', () => {
    const seen = new Set<number>();
    for (let tick = 600; tick < 60 * 60; tick += 60) {
      const on = hallStudents(tick, end);
      expect(on.length).toBeGreaterThan(0);
      for (const s of on) seen.add(s.who);
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it('are not part of the level: nothing he can touch or stand on is added for them', () => {
    expect(hall.solids.some((s) => /student/i.test(s.id))).toBe(false);
  });
});
