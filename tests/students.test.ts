// The students on their phones are scenery: on open floor, clear of everything in play, most in pajamas.
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { busySpans, phoneStudents, studentFrame, STUDENT_REPEATS, STUDENT_SPACING } from '../src/students';
import { PHONE_STUDENTS, PHONE_STUDENT_FRAMES } from '../src/phonestudentspack';

describe('students staring at their phones', () => {
  const levels = LEVELS.map((e) => e.level);

  it('stand in every level but the basement, a fair number in each', () => {
    for (const level of levels) {
      const n = phoneStudents(level).length;
      if (level.id === 'basement') expect(n, level.id).toBe(0);
      else expect(n, `${level.id}: ${n}`).toBeGreaterThanOrEqual(4);
    }
  });

  it('never stand on or beside anything in play, the start, a check-in or the exit', () => {
    for (const level of levels) {
      const spans = busySpans(level);
      for (const s of phoneStudents(level)) {
        for (const [a, b] of spans) expect(s.x + 12 <= a || s.x - 12 >= b, `${level.id} student at ${s.x} vs [${a}, ${b}]`).toBe(true);
        expect(s.x).toBeGreaterThan(level.spawn.x + STUDENT_SPACING.edge);
        expect(s.x).toBeLessThan(level.exit.x - 100);
      }
    }
  });

  it('are the same every time, and spread out (pairs aside)', () => {
    for (const level of levels) {
      const xs = phoneStudents(level).map((s) => s.x);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!, level.id).toBeGreaterThanOrEqual(STUDENT_SPACING.pairGap);
    }
  });

  it('are mostly in pajamas: the dressed student is one of six', () => {
    let dressed = 0;
    let all = 0;
    for (const level of levels) for (const s of phoneStudents(level)) {
      all++;
      if (s.who % PHONE_STUDENTS.drawn === PHONE_STUDENTS.dressed) dressed++;
    }
    expect(dressed / all).toBeLessThan(0.35);
    expect(Object.keys(PHONE_STUDENT_FRAMES)).toHaveLength(PHONE_STUDENTS.count * 4);
  });

  it('never stand next to the same face, or near the same colourway (Nick, Dec 17: too many clones)', () => {
    const used = new Set<number>();
    for (const level of levels) {
      const list = phoneStudents(level);
      list.forEach((s, i) => {
        used.add(s.who);
        for (let j = Math.max(0, i - STUDENT_REPEATS.face); j < i; j++) expect(list[j]!.who % PHONE_STUDENTS.drawn, `${level.id} #${i}`).not.toBe(s.who % PHONE_STUDENTS.drawn);
        for (let j = Math.max(0, i - STUDENT_REPEATS.look); j < i; j++) expect(list[j]!.who, `${level.id} #${i}`).not.toBe(s.who);
      });
    }
    // Most of the colourways show up somewhere.
    expect(used.size).toBeGreaterThanOrEqual(PHONE_STUDENTS.count - 3);
  });

  it('mostly scroll, and sometimes doze or shift their weight', () => {
    const s = { x: 0, who: 0, flip: false, phase: 0 };
    const seen = new Set<number>();
    for (let t = 0; t < 600; t++) seen.add(studentFrame(s, t));
    expect([...seen].sort()).toEqual([0, 1, 2]);
    expect(studentFrame({ ...s, who: 1 }, 450)).toBe(3);
  });

  it('report', () => {
    for (const level of levels) console.log(level.id, phoneStudents(level).map((s) => `${Math.round(s.x)}${s.flip ? '<' : '>'}${s.who}`).join(' '));
  });
});
