// The students on their phones are scenery: on open floor, clear of everything in play, most in pajamas.
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { busySpans, officeTeachers, phoneStudents, studentFrame, STUDENT_REPEATS, STUDENT_SPACING, teacherFrame } from '../src/students';
import { TEACHERS, TEACHER_FRAMES } from '../src/teacherspack';
import { PHONE_STUDENTS, PHONE_STUDENT_FRAMES } from '../src/phonestudentspack';

describe('students staring at their phones', () => {
  const levels = LEVELS.map((e) => e.level);

  it('stand in every level but the basement and the staff office, a fair number in each', () => {
    for (const level of levels) {
      // In the cafeteria Derrick stands at his post in place of one of them (Nick, Dec 18).
      const n = phoneStudents(level).length + (level.lunch?.post !== undefined ? 1 : 0);
      if (level.id === 'basement' || level.id === 'office') expect(n, level.id).toBe(0);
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

  it('stay clear of ground-level construction cones and stacks in the galleria', () => {
    const level = levels.find((l) => l.id === 'galleria')!;
    const d = level.galleria!.construction!;
    for (const s of phoneStudents(level)) {
      for (const c of d.cones.filter((c) => c.y === level.floorY)) {
        expect(s.x + 12 <= c.x - 4 || s.x - 12 >= c.x + 18, 'cone').toBe(true);
      }
      for (const c of d.stacks.filter((c) => c.y === level.floorY)) {
        expect(s.x + 12 <= c.x - 4 || s.x - 12 >= c.x + 44, 'stack').toBe(true);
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

describe('teachers in the staff office (Nick, Dec 18: teachers only, no students)', () => {
  const levels = LEVELS.map((e) => e.level);
  const office = levels.find((l) => l.id === 'office')!;

  it('stand only in the office: each of the three drawn teachers once, in his own colours (Nick, Dec 19)', () => {
    for (const level of levels) {
      const n = officeTeachers(level).length;
      if (level.id === 'office') expect(n).toBe(3);
      else expect(n, level.id).toBe(0);
    }
    expect(TEACHERS.count).toBe(TEACHERS.drawn); // no recoloured copies on the sheet
    expect(Object.keys(TEACHER_FRAMES)).toHaveLength(TEACHERS.count * TEACHERS.frames);
    expect(officeTeachers(office).map((s) => s.who).sort()).toEqual([0, 1, 2]);
  });

  it('spread out through the room, one early, one in the middle, one late', () => {
    const list = officeTeachers(office);
    for (let i = 1; i < list.length; i++) expect(list[i]!.x - list[i - 1]!.x).toBeGreaterThanOrEqual(STUDENT_SPACING.gapMin);
    expect(list[0]!.x).toBeLessThan(office.width / 3);
    expect(list[2]!.x).toBeGreaterThan((office.width * 2) / 3);
  });

  it('keep clear of everything in play, like the students', () => {
    const spans = busySpans(office);
    for (const s of officeTeachers(office)) {
      for (const [a, b] of spans) expect(s.x + 12 <= a || s.x - 12 >= b, `teacher at ${s.x} vs [${a}, ${b}]`).toBe(true);
      expect(s.x).toBeLessThan(office.exit.x - 100);
    }
  });

  it('mostly stand, and now and then do something: read, think, wave, point', () => {
    const s = { x: 0, who: 0, flip: false, phase: 0 };
    let standing = 0;
    const seen = new Set<number>();
    for (let t = 0; t < 720 * 6; t++) {
      const f = teacherFrame(s, t);
      seen.add(f);
      if (f === 4) standing++;
    }
    expect(standing / (720 * 6)).toBeGreaterThan(0.7);
    // The man in the black suit (drawn third) has no wave: his 6 and 7 are a book and a clipboard, so each
    // pose is held, never flicked between: at most two changes a cycle (into the pose and out of it).
    const suit = { ...s, who: 2 };
    for (let c = 0; c < 8; c++) {
      let changes = 0;
      for (let t = c * 720 + 1; t < (c + 1) * 720; t++) if (teacherFrame(suit, t) !== teacherFrame(suit, t - 1)) changes++;
      expect(changes, `cycle ${c}`).toBeLessThanOrEqual(2);
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
    for (const f of seen) expect(f).toBeGreaterThanOrEqual(4); // never a walking frame: they stand still
  });

  it('report', () => {
    console.log('office', officeTeachers(office).map((s) => `${Math.round(s.x)}${s.flip ? '<' : '>'}${s.who}`).join(' '));
  });
});
