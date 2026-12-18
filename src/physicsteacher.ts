// The physics teacher in the first lab classroom (Nick, Dec 18), walking up and down a lab table the way only a
// physics teacher would, stopping to run his demos: the chalk, the dynamics cart, the pendulum, the Newton's
// cradle, a wave to the class. Like the phone students and Mr. Hoyt he is scenery: drawn with the room, behind
// everything in play, and nothing in the game touches or notices him. Mr. Zorn can share the table with him.
// Where he is comes from the tick alone, so he needs no state and every run sees the same lesson. His sheet loads
// beside Level 1's but is never waited on (pack.ts SCENERY): if it fails, the level starts without him.

import type { Level } from './level';
import { pack, sheetReady, type PackId } from './pack';
import type { Ctx } from './palette';
import { PHYS_TEACHER_ANCHOR } from './physicsteacherpack';
import { put1 } from './pix';
import { VIEW } from './tunables';

export type TeacherPose = 'stand' | 'present' | 'wave' | 'chalk' | 'cart' | 'pendulum' | 'cradle';

/** One step of his lesson: walk to `walk` (0 = the left end of the table, 1 = the right end), or hold a pose. */
type Step = { walk: number } | { pose: TeacherPose; ticks: number };

/** How he walks: px per tick (slower than on the floor: it is a table), and ticks per walk frame. */
export const TEACHER_WALK = { speed: 0.45, frameTicks: 16 } as const;

/** Ticks per frame of the wave, which swaps between Nick's two waving frames. */
export const TEACHER_WAVE_TICKS = 14;

/** The lesson, from the left end of the table round to it again. Poses face the middle of the table. */
export const TEACHER_SCRIPT: readonly Step[] = [
  { pose: 'chalk', ticks: 120 }, // "write this down"
  { walk: 1 },
  { pose: 'cart', ticks: 140 }, // the dynamics cart
  { pose: 'present', ticks: 90 }, // "and that is Newton's second law"
  { walk: 0.5 },
  { pose: 'pendulum', ticks: 150 },
  { walk: 0 },
  { pose: 'cradle', ticks: 150 }, // the Newton's cradle
  { pose: 'wave', ticks: 84 }, // to the class
  { pose: 'stand', ticks: 50 },
];

export interface TeacherView {
  x: number; // world x of his hips
  frame: PackId;
  flip: boolean; // true: facing left
}

interface Leg {
  start: number; // tick the step starts, within the loop
  ticks: number;
  from: number; // world x at its start
  to: number; // world x at its end
  step: Step;
}

const plans = new Map<string, { legs: Leg[]; loop: number }>();

function plan(from: number, to: number): { legs: Leg[]; loop: number } {
  const key = `${from},${to}`;
  const known = plans.get(key);
  if (known) return known;
  const legs: Leg[] = [];
  let x = from;
  let t = 0;
  for (const step of TEACHER_SCRIPT) {
    if ('walk' in step) {
      const end = from + (to - from) * step.walk;
      const ticks = Math.max(1, Math.round(Math.abs(end - x) / TEACHER_WALK.speed));
      legs.push({ start: t, ticks, from: x, to: end, step });
      t += ticks;
      x = end;
    } else {
      legs.push({ start: t, ticks: step.ticks, from: x, to: x, step });
      t += step.ticks;
    }
  }
  const out = { legs, loop: t };
  plans.set(key, out);
  return out;
}

/** How many ticks one run through the lesson takes on a table from `from` to `to`. */
export function teacherLoop(from: number, to: number): number {
  return plan(from, to).loop;
}

/** Where the physics teacher is and what he is doing at `tick`, pacing between world x `from` and `to`. */
export function teacherAt(from: number, to: number, tick: number): TeacherView {
  const { legs, loop } = plan(from, to);
  const t = ((tick % loop) + loop) % loop;
  const leg = legs.find((l) => t < l.start + l.ticks) ?? legs[legs.length - 1]!;
  const into = t - leg.start;
  if ('walk' in leg.step) {
    const x = leg.from + (leg.to - leg.from) * (into / leg.ticks);
    const n = Math.floor(into / TEACHER_WALK.frameTicks) % 4;
    return { x, frame: `phys-walk-${n}` as PackId, flip: leg.to < leg.from };
  }
  const mid = (from + to) / 2;
  const pose = leg.step.pose;
  const frame = pose === 'wave' ? `phys-wave-${Math.floor(into / TEACHER_WAVE_TICKS) % 2}` : `phys-${pose}`;
  return { x: leg.from, frame: frame as PackId, flip: leg.from > mid + 1 };
}

/** Draw the physics teacher if this level has him and he is on screen. Call it after the furniture, before anything in play. */
export function drawTeacher(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const table = level.teacher;
  // His sheet is not part of Level 1's set: if it has not loaded, the lesson goes on without him.
  if (!table || !sheetReady('physTeacher')) return;
  const v = teacherAt(table.from, table.to, tick);
  const A = PHYS_TEACHER_ANCHOR;
  const x = Math.round(v.x - camX) - A.x;
  if (x + A.w < 0 || x > VIEW.width) return;
  put1(ctx, pack(v.frame), x, table.top - A.y, v.flip);
}
