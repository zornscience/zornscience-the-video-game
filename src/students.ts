// Students in hoodies, hoods up, staring at their phones, most of them still in pajamas (Nick, Dec 17).
// They are scenery: drawn with the room, behind everything Mr. Zorn can touch, and nothing in the game
// notices them, which suits them. Where they stand is worked out from the level itself: on the floor, clear
// of anything that moves, hurts, or is part of a challenge, so a player never mistakes one for a hazard and
// never loses sight of one behind them.

import type { Level, Rect } from './level';
import { LOCKER } from './level';
import { pack, type PackId } from './pack';
import { PHONE_STUDENT_ANCHOR, PHONE_STUDENTS } from './phonestudentspack';
import { TEACHER_ANCHOR, TEACHERS } from './teacherspack';
import type { Ctx } from './palette';
import { put1 } from './pix';
import { VIEW } from './tunables';

export interface PhoneStudent {
  x: number; // world x of the middle of the feet
  who: number; // row of the sheet
  flip: boolean; // true: facing left
  phase: number; // ticks: where in its fidget cycle it starts
}

/** How the students are spread out. Gaps are in px between neighbours that are not a pair. */
export const STUDENT_SPACING = { gapMin: 200, gapMax: 420, pairChance: 0.3, pairGap: 26, clear: 18, edge: 160 } as const;

/** No students in Level 9 (the basement is the Brassman's), and none in the staff office: only teachers there (Nick, Dec 18). */
const NO_STUDENTS: ReadonlySet<Level['id']> = new Set(['basement', 'office']);
/** The levels where teachers stand about instead, on the same open floor the students would use. */
const TEACHER_LEVELS: ReadonlySet<Level['id']> = new Set(['office']);

function hash(n: number): number {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Stretches of floor (px, [from, to]) where a student would get in the way of play or be hidden. */
export function busySpans(level: Level): [number, number][] {
  const out: [number, number][] = [];
  const add = (a: number, b: number): void => {
    out.push([Math.min(a, b), Math.max(a, b)]);
  };
  const rect = (r: Rect, pad = 0): void => add(r.x - pad, r.x + r.w + pad);
  const floorY = level.floorY;
  // Anything standing on the floor, up to head height, hides them or is something to jump on.
  const low = (r: Rect): boolean => r.y + r.h > floorY - 64 && r.y < floorY - 1;
  for (const s of level.solids) if (low(s)) rect(s);
  for (const t of level.tops ?? []) if (low({ ...t, h: Math.max(t.h, floorY - t.y) })) rect(t);
  // Everything that moves or hurts, with room round it.
  for (const z of level.staticlings) if (z.y >= floorY - 4 || z.drop) add(z.xMin - 24, z.xMax + 42);
  for (const p of level.projectors) add(p.xMin - 24, p.xMax + 56);
  for (const c of level.bookCarts) add(c.xMin - 24, c.xMax + 72);
  for (const v of level.vents) {
    add(v.x - 20, v.x + v.w + 20);
    if (v.waitZone) rect(v.waitZone);
  }
  for (const s of level.spills) rect({ x: s.x, y: floorY, w: s.w, h: 1 }, 40); // and its wet-floor sign
  for (const d of level.doors) add(d.x - 12, d.x + LOCKER.w * 2 + 12);
  for (const b of level.burners) add(b.x - 24, b.x + 24);
  for (const l of level.lifts) rect({ ...l, y: l.top, h: 1 }, 12);
  for (const l of level.ledges) add(l.x - 24, l.x + 96);
  for (const b of level.belts ?? []) rect({ ...b, h: 1 }, 24);
  for (const j of level.jets ?? []) rect(j, 24);
  if (level.roamer) add(level.roamer.xMin - 48, level.roamer.xMax + level.roamer.w + 48);
  for (const l of level.launchers ?? []) add(l.x - 40, l.x + l.dir * 400);
  for (const f of level.flats ?? []) add(f.x - 24, f.x + 120);
  if (level.task) {
    for (const t of level.task.targets) rect(t, 24);
    for (const p of level.task.pits ?? []) rect(p, 24);
    if (level.task.finish) rect(level.task.finish, 24);
    if (level.task.bridge) rect(level.task.bridge, 24);
  }
  if (level.brass) add(0, level.width);
  // Where he starts, the check-ins, the exit (the Brassman runs out of it), and the dark room.
  add(level.spawn.x - STUDENT_SPACING.edge, level.spawn.x + STUDENT_SPACING.edge);
  rect(level.startMat, 24);
  for (const c of level.checkpoints) add(c.x - 48, c.x + 48);
  add(level.exit.x - 140, level.width);
  if (level.cool) add(level.cool.from - 24, level.cool.to);
  // The Galleria's construction props are painted behind students, so a
  // student on a cone or stack would appear to be standing inside the prop.
  const construction = level.galleria?.construction;
  if (construction) {
    for (const c of construction.cones) if (c.y === floorY) add(c.x - 4, c.x + 18);
    for (const c of construction.stacks) if (c.y === floorY) add(c.x - 4, c.x + 44);
  }
  // Mr. Hoyt's rehearsal space, with room for his outstretched arm.
  const hoyt = level.auditorium?.hoyt;
  if (hoyt) add(hoyt.from - 48, hoyt.to + 48);
  // The Instructional Playbook presenter, his screen and his stage.
  const presenter = level.auditorium?.presenter;
  if (presenter) add(Math.min(presenter.spot - 48, presenter.stage.x - 24), Math.max(presenter.screen + 56, presenter.stage.x + presenter.stage.w + 24));
  return out;
}

/** How close the same face may come again: a drawn student (any colourway) skips this many neighbours, a colourway this many more. */
export const STUDENT_REPEATS = { face: 2, look: 8 } as const;
/** The same for the teachers' candidate spots (each teacher is then placed once, see officeTeachers). */
export const TEACHER_REPEATS = { face: 1, look: 1 } as const;
/** Two teachers talking stand further apart than two students on their phones: their hands move. */
export const TEACHER_PAIR_GAP = 36;

interface Cast {
  count: number;
  drawn: number;
  repeats: { face: number; look: number };
  pairGap: number; // px between two standing together
}
const STUDENT_CAST: Cast = { count: PHONE_STUDENTS.count, drawn: PHONE_STUDENTS.drawn, repeats: STUDENT_REPEATS, pairGap: STUDENT_SPACING.pairGap };
const TEACHER_CAST: Cast = { count: TEACHERS.count, drawn: TEACHERS.drawn, repeats: TEACHER_REPEATS, pairGap: TEACHER_PAIR_GAP };

/**
 * The person to stand next, from `start` on round the sheet: not the same drawn person as any of the last
 * `face` (whatever its colours), and not the same colourway as any of the last `look`.
 */
function nextPerson(cast: Cast, start: number, before: readonly PhoneStudent[]): number {
  const n = cast.count;
  const faces = before.slice(-cast.repeats.face).map((s) => s.who % cast.drawn);
  const looks = before.slice(-cast.repeats.look).map((s) => s.who);
  for (let i = 0; i < n; i++) {
    const who = (start + i * 7) % n; // 7 shares no factor with 18 or 6, so this visits everyone
    if (!faces.includes(who % cast.drawn) && !looks.includes(who)) return who;
  }
  return start % n;
}

/** px either side of Derrick's post in the cafeteria where no student stands. */
export const POST_ROOM = 40;

const cache = new Map<Level, PhoneStudent[]>();
const teacherCache = new Map<Level, PhoneStudent[]>();

/** Where this level's students stand, left to right. The same every time for the same level. */
export function phoneStudents(level: Level): PhoneStudent[] {
  const known = cache.get(level);
  if (known) return known;
  // Derrick's post in the cafeteria takes the place of the student who stood there (Nick, Dec 18).
  const post = level.lunch?.post;
  const out = (NO_STUDENTS.has(level.id) ? [] : crowd(level, STUDENT_CAST)).filter((s) => post === undefined || Math.abs(s.x - post) > POST_ROOM);
  cache.set(level, out);
  return out;
}

/** Where along the office each teacher stands, as a share of its width: one early, one halfway, one near the end. */
export const TEACHER_SPREAD = [1 / 6, 1 / 2, 5 / 6] as const;

/**
 * Where the staff office's teachers stand, left to right. Each drawn teacher appears once, in his own colours
 * (Nick, Dec 19: no recoloured repeats): the open floor spots the students would have had are worked out as
 * for a crowd, and each teacher takes the free spot nearest his share of the room (TEACHER_SPREAD).
 */
export function officeTeachers(level: Level): PhoneStudent[] {
  const known = teacherCache.get(level);
  if (known) return known;
  const out: PhoneStudent[] = [];
  if (TEACHER_LEVELS.has(level.id)) {
    const spots = crowd(level, TEACHER_CAST);
    const taken = new Set<number>();
    TEACHER_SPREAD.slice(0, TEACHERS.count).forEach((share, who) => {
      const aim = level.width * share;
      let best = -1;
      spots.forEach((s, i) => {
        if (taken.has(i)) return;
        // Not right beside another teacher: a lone figure each, so no two read as a pair of the same person.
        if (out.some((o) => Math.abs(o.x - s.x) < STUDENT_SPACING.gapMin)) return;
        if (best < 0 || Math.abs(s.x - aim) < Math.abs(spots[best]!.x - aim)) best = i;
      });
      if (best < 0) return;
      taken.add(best);
      out.push({ ...spots[best]!, who });
    });
    out.sort((a, b) => a.x - b.x);
  }
  teacherCache.set(level, out);
  return out;
}

function crowd(level: Level, cast: Cast): PhoneStudent[] {
  const nextStudent = (start: number, before: readonly PhoneStudent[]): number => nextPerson(cast, start, before);
  const out: PhoneStudent[] = [];
  const spans = busySpans(level);
  const half = 12 + STUDENT_SPACING.clear; // a student's half width, and room round it
  const free = (x: number): boolean => x - half >= 0 && x + half <= level.width && !spans.some(([a, b]) => x + half > a && x - half < b);
  const seed = [...level.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 100003, 7) * 97;
  let k = 0;
  let x = 0;
  while (x < level.width) {
    if (!free(x)) {
      x += 8;
      continue;
    }
    const r = hash(seed + k * 13);
    const who = nextStudent(Math.floor(hash(seed + k * 17 + 3) * cast.count), out);
    // Most face the way he runs (students: so their phones are what you see); some face back.
    const flip = hash(seed + k * 19 + 5) < 0.3;
    out.push({ x, who, flip, phase: Math.floor(hash(seed + k * 23 + 1) * 600) });
    k++;
    // Sometimes two stand together, facing each other (students each on their own phone).
    const pair = x + cast.pairGap;
    if (r < STUDENT_SPACING.pairChance && free(pair)) {
      out[out.length - 1]!.flip = false;
      out.push({ x: pair, who: nextStudent(Math.floor(hash(seed + k * 37 + 11) * cast.count), out), flip: true, phase: Math.floor(hash(seed + k * 29) * 600) });
      k++;
      x = pair;
    }
    x += STUDENT_SPACING.gapMin + Math.floor(hash(seed + k * 31 + 9) * (STUDENT_SPACING.gapMax - STUDENT_SPACING.gapMin));
  }
  return out;
}

/**
 * Which frame a student shows at `tick`: scrolling (0 and 1, a thumb flick every so often), now and then
 * dozing off over the phone (2) or shifting from foot to foot (3).
 */
export function studentFrame(s: PhoneStudent, tick: number): number {
  const t = (tick + s.phase) % 600;
  if (t >= 420 && t < 510) return (s.who % PHONE_STUDENTS.drawn) % 2 === 0 ? 2 : 3;
  return Math.floor(t / 40) % 3 === 2 ? 1 : 0;
}

/** Every frame the students use, so they are cut ahead of play (warm.ts takes them with the rest of the pack). */
export function studentFrameId(who: number, frame: number): PackId {
  return `phone-student-${who}-${frame}` as PackId;
}

/** Draw the students that are on screen. Call it with the room, before anything in play. */
export function drawPhoneStudents(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const A = PHONE_STUDENT_ANCHOR;
  for (const s of phoneStudents(level)) {
    const x = Math.round(s.x - camX) - A.x;
    if (x + A.w < 0 || x > VIEW.width) continue;
    put1(ctx, pack(studentFrameId(s.who, studentFrame(s, tick))), x, level.floorY - A.y, s.flip);
  }
}

/**
 * Which frame a teacher shows at `tick`. Column 4 is standing; 0-3 are walking (not used). The poses differ
 * by teacher (who: 0 red shirt, 1 tie-dye, 2 black suit): the first two have 5 explaining, 6 and 7 waving, 8 pointing, 9 a
 * calculator (red shirt) or a folder (tie-dye), 10 reading, 11 thinking or a thumbs-up; the man in the black
 * suit has 5 explaining, 6 reading, 7 a clipboard, 8 a stack of books, 9 chalk, 10 an idea, 11 thinking.
 * Mostly they stand; every twelve seconds or so each one does something for a little under three, a
 * different thing each time.
 */
export function teacherFrame(s: PhoneStudent, tick: number): number {
  const t = tick + s.phase;
  const k = t % 720;
  if (k < 520 || k >= 690) return 4;
  const poses = TEACHER_POSES[s.who] ?? TEACHER_POSES[0]!;
  const pose = poses[(s.who + Math.floor(t / 720)) % poses.length]!;
  return pose === WAVE ? (Math.floor(k / 12) % 2 === 0 ? 6 : 7) : pose;
}
const WAVE = -1; // frames 6 and 7 in turn
const TEACHER_POSES: readonly (readonly number[])[] = [
  [11, 10, 5, 9, WAVE, 8],
  [11, 10, 5, 9, WAVE, 8],
  [11, 10, 5, 9, 6, 7, 8],
];

export function teacherFrameId(who: number, frame: number): PackId {
  return `teacher-${who}-${frame}` as PackId;
}

/** Draw the staff office's teachers that are on screen, like the students: part of the room. */
export function drawTeachers(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const A = TEACHER_ANCHOR;
  for (const s of officeTeachers(level)) {
    const x = Math.round(s.x - camX) - A.x;
    if (x + A.w < 0 || x > VIEW.width) continue;
    put1(ctx, pack(teacherFrameId(s.who, teacherFrame(s, tick))), x, level.floorY - A.y, s.flip);
  }
}
