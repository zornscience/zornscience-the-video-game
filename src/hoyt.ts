// Mr. Hoyt, the drama teacher, rehearsing on the auditorium stage (Nick, Dec 18). He paces one stretch of the
// stage in front of the grand curtain, stopping to run his blocking: presenting to the house, "one more time",
// the script, the comedy mask, the headset to the booth, applause, a bow. Like the phone students he is
// scenery: drawn with the room, behind everything in play, and nothing in the game touches or notices him. His
// sheet loads beside the auditorium's but is never waited on: if it fails, the level plays without him.
// Where he is comes from the tick, so every run sees the same rehearsal; when Mr. Zorn comes by he stops,
// turns and applauds him (Nick, Dec 18), and the rehearsal waits for him (HoytClock).

import { HOYT_ANCHOR } from './hoytpack';
import type { Level } from './level';
import { pack, sheetReady, type PackId } from './pack';
import type { Ctx } from './palette';
import { put1 } from './pix';
import { VIEW } from './tunables';

export type HoytPose = 'stand' | 'present' | 'finger' | 'clap' | 'script' | 'mask' | 'headset' | 'bow';

/** One step of his rehearsal: walk to `to` (0 = the left end of his stretch, 1 = the right end), or hold a pose. */
type Step = { walk: number } | { pose: HoytPose; ticks: number };

/** How he walks: px per tick, and ticks per walk frame (four frames make a stride of about 40 px). */
export const HOYT_WALK = { speed: 0.6, frameTicks: 16 } as const;

/** The rehearsal, from the left end of his stretch round to it again. Poses face the middle of the stretch. */
export const HOYT_SCRIPT: readonly Step[] = [
  { pose: 'script', ticks: 150 }, // reading his lines
  { walk: 0.5 },
  { pose: 'present', ticks: 110 }, // "and you enter here"
  { walk: 1 },
  { pose: 'finger', ticks: 80 }, // "one more time"
  { pose: 'headset', ticks: 120 }, // to the booth
  { walk: 0.45 },
  { pose: 'mask', ticks: 120 },
  { pose: 'clap', ticks: 70 },
  { walk: 0 },
  { pose: 'bow', ticks: 80 },
  { pose: 'stand', ticks: 40 },
];

export interface HoytView {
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
  for (const step of HOYT_SCRIPT) {
    if ('walk' in step) {
      const end = from + (to - from) * step.walk;
      const ticks = Math.max(1, Math.round(Math.abs(end - x) / HOYT_WALK.speed));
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

/** Where Mr. Hoyt is and what he is doing at `tick`, pacing between world x `from` and `to`. */
export function hoytAt(from: number, to: number, tick: number): HoytView {
  const { legs, loop } = plan(from, to);
  const t = ((tick % loop) + loop) % loop;
  const leg = legs.find((l) => t < l.start + l.ticks) ?? legs[legs.length - 1]!;
  const into = t - leg.start;
  if ('walk' in leg.step) {
    const x = leg.from + (leg.to - leg.from) * (into / leg.ticks);
    const n = Math.floor(into / HOYT_WALK.frameTicks) % 4;
    return { x, frame: `hoyt-walk-${n}` as PackId, flip: leg.to < leg.from };
  }
  const mid = (from + to) / 2;
  return { x: leg.from, frame: `hoyt-${leg.step.pose}` as PackId, flip: leg.from > mid + 1 };
}

/** How close Mr. Zorn's centre comes (px from Mr. Hoyt's hips) before Mr. Hoyt stops to applaud him. */
export const HOYT_APPLAUSE = { near: 72 } as const;

/**
 * Mr. Hoyt's place in his rehearsal. While Mr. Zorn is near, he stops, turns to him and claps, and his rehearsal
 * waits: `held` counts the ticks spent applauding, so he picks up exactly where he left off. Only drawing uses it.
 */
export class HoytClock {
  held = 0;
  private last = -1;

  /** What he shows at `tick` with Mr. Zorn's centre at world x `zornX`. */
  view(from: number, to: number, tick: number, zornX: number): HoytView {
    if (tick < this.last) this.held = 0; // a new attempt: the tick started again
    const step = this.last < 0 || tick < this.last ? 0 : tick - this.last;
    this.last = tick;
    const here = hoytAt(from, to, tick - this.held);
    if (Math.abs(zornX - here.x) > HOYT_APPLAUSE.near) return here;
    this.held += step;
    const v = hoytAt(from, to, tick - this.held);
    return { x: v.x, frame: 'hoyt-clap' as PackId, flip: zornX < v.x };
  }
}

const clocks = new WeakMap<Level, HoytClock>();

/**
 * What Mr. Hoyt shows this frame in `level`. A live draw goes through the level's HoytClock, so he applauds Mr. Zorn;
 * `warm` marks an off-screen warm-up draw (warm.ts), whose ticks are made up: it shows his rehearsal at that tick
 * and leaves the live clock alone.
 */
export function hoytView(level: Level, tick: number, zornX: number, warm = false): HoytView | null {
  const stretch = level.auditorium?.hoyt;
  if (!stretch) return null;
  if (warm) return hoytAt(stretch.from, stretch.to, tick);
  let clock = clocks.get(level);
  if (!clock) clocks.set(level, (clock = new HoytClock()));
  return clock.view(stretch.from, stretch.to, tick, zornX);
}

/** Draw Mr. Hoyt if this level has him and he is on screen. Call it with the room, before anything in play. */
export function drawHoyt(ctx: Ctx, level: Level, camX: number, tick: number, zornX: number, warm = false): void {
  // His sheet is scenery (pack.ts SCENERY): the auditorium starts without it, and he is left out until it is in.
  if (!level.auditorium?.hoyt || !sheetReady('hoyt')) return;
  const v = hoytView(level, tick, zornX, warm)!;
  const A = HOYT_ANCHOR;
  const x = Math.round(v.x - camX) - A.x;
  if (x + A.w < 0 || x > VIEW.width) return;
  put1(ctx, pack(v.frame), x, level.floorY - A.y, v.flip);
}
