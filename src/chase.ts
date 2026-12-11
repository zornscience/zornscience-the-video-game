// Levels 1 to 8: the Brassman leaves each stage ahead of Mr. Zorn.
//
// The first time in an attempt that the exit comes into view, the Brassman runs
// out of the room through it, capsule in its chest, so the level reads as a
// chase. It is only a picture: it never touches him, never blocks a jump, and
// plays once per attempt (a wipeout does not replay it). It is the only place
// the Brassman shows before the last level, whose chamber is the fight itself.
//
// The art is the Level 9 pack's dash cycle (the same Brassman, at the same
// 76 px, that the player meets in the basement). That sheet is fetched behind
// play, so the run is skipped, never waited on, if it is not in yet.

import { brassPose, type BrassPose } from './brass';
import type { Level } from './level';
import { sheetReady } from './pack';
import type { Ctx } from './palette';
import type { SimState } from './sim';
import { VIEW, type Tunables } from './tunables';

export const CHASE = {
  run: 150, // px of floor at most that it crosses in view before the door
  lead: 72, // px it starts at least this far ahead of his centre
  speed: 3, // px per step: a little faster than his top speed, so he never quite catches it
  fade: 18, // px before the door's centre over which it slips out of sight
  sink: 18, // steps to drop down through a floor hatch (the Field House)
  stride: 7, // steps per dash frame
  margin: 8, // px of the door that must be in view, inside the view's right edge
} as const;

export interface ChaseRun {
  from: number; // centre x where it appears
  to: number; // the door's centre
  feetY: number; // the floor or deck the door stands on
  hatch: boolean; // the way out is a floor hatch: it drops through instead of walking through
  t: number; // steps since it appeared
}

/** True for the levels the Brassman runs out of: every one but the last, where it waits in its chamber. */
export function chaseLevel(level: Level): boolean {
  return !level.brass;
}

/** The way out is a hatch in the floor rather than a door (the Field House). */
function isHatch(level: Level): boolean {
  return level.exit.h < 48;
}

/** Something it can stand on at x, at the door's height: the floor, or the top of a solid or deck there. */
function supported(level: Level, x: number, feetY: number): boolean {
  if (Math.abs(feetY - level.floorY) < 1) return true;
  const on = (r: { x: number; y: number; w: number }): boolean => Math.abs(r.y - feetY) < 1 && x >= r.x && x <= r.x + r.w;
  return level.solids.some(on) || (level.tops ?? []).some(on);
}

/** How far left of the door it can start, running only over ground at the door's height. */
function startFor(level: Level, to: number, feetY: number, earliest: number): number {
  let x = to;
  while (x - 4 >= earliest && supported(level, x - 4, feetY)) x -= 4;
  return x;
}

/**
 * Start the run if the exit has just come into view with him still well short of it.
 * Returns the run, or null when it should not start this step.
 */
export function chaseStart(state: SimState, level: Level, tune: Tunables): ChaseRun | null {
  if (!chaseLevel(level) || state.mode !== 'play') return null;
  const e = level.exit;
  const cam = state.camera;
  if (e.x + e.w > cam.x + VIEW.width - CHASE.margin || e.x < cam.x) return null;
  if (e.y < cam.y || e.y + e.h > cam.y + VIEW.height) return null;
  const to = e.x + e.w / 2;
  const centre = state.player.x + tune.playerWidth / 2;
  if (centre > to - CHASE.lead - CHASE.fade) return null; // he is already at the door: too late to show it leaving
  const feetY = e.y + e.h;
  const from = startFor(level, to, feetY, Math.max(to - CHASE.run, centre + CHASE.lead, cam.x + 24));
  return { from, to, feetY, hatch: isHatch(level), t: 0 };
}

/** Steps the whole run takes, from appearing to gone. */
export function chaseLength(run: ChaseRun): number {
  return Math.ceil((run.to - run.from) / CHASE.speed) + (run.hatch ? CHASE.sink : 0);
}

export function chaseOver(run: ChaseRun): boolean {
  return run.t >= chaseLength(run);
}

export interface ChaseView {
  x: number; // body centre
  feetY: number;
  pose: BrassPose;
  alpha: number;
  sinking: boolean; // dropping through the hatch: the hatch shows open
}

/** Where to draw it this frame, or null once it is gone. */
export function chaseView(run: ChaseRun | null): ChaseView | null {
  if (!run || chaseOver(run)) return null;
  const x = Math.min(run.to, run.from + run.t * CHASE.speed);
  const pose: BrassPose = Math.floor(run.t / CHASE.stride) % 2 === 0 ? 'dash0' : 'dash1';
  if (run.hatch) {
    const walked = Math.ceil((run.to - run.from) / CHASE.speed);
    const down = Math.max(0, run.t - walked) / CHASE.sink;
    return { x, feetY: run.feetY + down * 80, pose: down > 0 ? 'dash1' : pose, alpha: 1, sinking: down > 0 || run.to - x < 24 };
  }
  const alpha = Math.max(0, Math.min(1, (run.to - x) / CHASE.fade));
  return { x, feetY: run.feetY, pose, alpha, sinking: false };
}

/** Draw the run, if it is showing and its art is in. Through a hatch, only what is still above the floor shows. */
export function drawChase(ctx: Ctx, run: ChaseRun | null, camX: number): void {
  const v = chaseView(run);
  if (!v || v.alpha <= 0 || !sheetReady('bsPlay')) return;
  ctx.save();
  ctx.globalAlpha = v.alpha;
  if (run!.hatch) {
    ctx.beginPath();
    ctx.rect(-8, run!.feetY - 200, VIEW.width + 16, 200);
    ctx.clip();
  }
  brassPose(ctx, v.pose, v.x - camX, v.feetY, 1, true);
  ctx.restore();
}
