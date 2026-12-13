// Levels 1 to 8: the Brassman waits at each stage's exit and dashes out ahead of Mr. Zorn.
//
// From the start of an attempt it stands just short of the exit, facing out of
// the screen, capsule in its chest. When he comes within CHASE.near of it (and
// the exit is open: a locked exit keeps it standing there), it starts, turns,
// and dashes out through the exit, so the level reads as a chase. It is only a
// picture: it never touches him, never blocks a jump, and leaves once per
// attempt (a wipeout does not bring it back). It is the only place the
// Brassman shows before the last level, whose chamber is the fight itself.
//
// The art is the Level 9 pack's stand, turn and dash poses (the same Brassman,
// at the same 76 px, that the player meets in the basement). That sheet is
// fetched behind play, so it is simply not drawn, never waited on, until it is in.

import { brassPose, type BrassPose } from './brass';
import type { Level } from './level';
import { sheetReady } from './pack';
import type { Ctx } from './palette';
import { exitLocked, type SimState } from './sim';
import { VIEW, type Tunables } from './tunables';

export const CHASE = {
  wait: 72, // px short of the door's centre where it stands (less if the ground there runs out)
  close: 36, // px short of the door at least: right beside its frame
  reach: 120, // px short of the door at most it will stand, to keep clear of the challenge
  half: 18, // px either side of its centre that it covers, standing
  near: 150, // px between his centre and its centre that sets it off
  startle: 12, // steps it holds the turn before it dashes
  bolt: 64, // px: if he is already this close when it is set off (a locked exit just opened), it skips the turn
  speed: 3, // px per step: a little faster than his top speed, so he never quite catches it
  fade: 18, // px before the door's centre over which it slips out of sight
  sink: 18, // steps to drop down through a floor hatch (the Field House); half that when it bolts, less if he is nearly there
  stride: 7, // steps per dash frame
} as const;

export interface ChaseRun {
  from: number; // centre x where it stands waiting
  to: number; // the door's centre
  feetY: number; // the floor or deck the door stands on
  hatch: boolean; // the way out is a floor hatch: it drops through instead of walking through
  t: number; // steps since it was set off, -1 while it is still waiting
  startle: number; // steps of the turn before the dash, fixed when it is set off
  speed: number; // px per step of the dash, fixed when it is set off
  sink: number; // steps to drop through a hatch, fixed when it is set off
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

/** True if it would stand in front of the level's challenge there (the cafeteria's soup pot sits by its exit). */
function blocksTask(level: Level, x: number, feetY: number): boolean {
  const task = level.task;
  if (!task) return false;
  const boxes = [...task.targets, ...(task.finish ? [task.finish] : [])];
  return boxes.some((r) => r.x < x + CHASE.half && r.x + r.w > x - CHASE.half && r.y < feetY && r.y + r.h > feetY - 76);
}

/** Where it waits: CHASE.wait short of the door, or else the nearest spot on ground, clear of the challenge (the cafeteria's soup pot). */
function waitSpot(level: Level, to: number, feetY: number): number {
  const far = startFor(level, to, feetY, to - CHASE.reach);
  const tries: number[] = [];
  // Nearer the door first, so he never has to pass it to finish the challenge; farther back only if that fails.
  for (let d = CHASE.wait; d >= CHASE.close; d -= 4) tries.push(to - d);
  for (let d = CHASE.wait + 4; d <= CHASE.reach; d += 4) tries.push(to - d);
  return tries.find((x) => x >= far && !blocksTask(level, x, feetY)) ?? Math.max(far, to - CHASE.wait);
}

/** It standing at the exit, waiting for him, as each attempt starts (Levels 1 to 8 only). */
export function chaseWaiting(level: Level): ChaseRun | null {
  if (!chaseLevel(level)) return null;
  const e = level.exit;
  const to = e.x + e.w / 2;
  const feetY = e.y + e.h;
  return { from: waitSpot(level, to, feetY), to, feetY, hatch: isHatch(level), t: -1, startle: CHASE.startle, speed: CHASE.speed, sink: CHASE.sink };
}

/**
 * Set it off once he has come close enough with the exit open. A locked exit
 * keeps it standing there; if he is already close when the lock opens, it bolts
 * without the turn so it still leaves ahead of him. True on the step it goes.
 */
export function chaseTrigger(run: ChaseRun, state: SimState, level: Level, tune: Tunables): boolean {
  if (run.t >= 0 || state.mode !== 'play' || exitLocked(state, level)) return false;
  const gap = Math.abs(run.from - (state.player.x + tune.playerWidth / 2));
  if (gap > CHASE.near) return false;
  run.startle = gap < CHASE.bolt ? 0 : CHASE.startle;
  run.speed = CHASE.speed;
  run.sink = run.startle === 0 ? CHASE.sink / 2 : CHASE.sink;
  // A lock that opens late (the Field House's last key, picked up on the deck past it) can leave him only a
  // few steps from the door: the whole escape then fits in the steps he needs to get there at his fastest.
  const fastest = Math.max(tune.maxSpeed, tune.coffeeSpeed) / 60;
  const budget = Math.floor(Math.max(0, run.to - (state.player.x + tune.playerWidth / 2)) / fastest);
  if (chaseLength(run) > budget) {
    run.startle = 0;
    run.sink = run.hatch ? Math.max(2, Math.min(CHASE.sink / 2, Math.floor(budget / 3))) : 0;
    run.speed = Math.max(CHASE.speed, (run.to - run.from) / Math.max(1, budget - run.sink));
  }
  run.t = 0;
  return true;
}

/** Steps it dashes, from the turn to the door's centre. */
function dashSteps(run: ChaseRun): number {
  return Math.ceil((run.to - run.from) / run.speed);
}

/** Steps from being set off to gone. */
export function chaseLength(run: ChaseRun): number {
  return run.startle + dashSteps(run) + (run.hatch ? run.sink : 0);
}

export function chaseOver(run: ChaseRun): boolean {
  return run.t >= chaseLength(run);
}

export interface ChaseView {
  x: number; // body centre
  feetY: number;
  pose: BrassPose;
  alpha: number;
  leaving: boolean; // set off: the exit shows open
  sinking: boolean; // dropping through the hatch: the hatch shows open
}

/** Where to draw it this frame, or null once it is gone. */
export function chaseView(run: ChaseRun | null): ChaseView | null {
  if (!run || chaseOver(run)) return null;
  if (run.t < 0) return { x: run.from, feetY: run.feetY, pose: 'stand', alpha: 1, leaving: false, sinking: false };
  if (run.t < run.startle) return { x: run.from, feetY: run.feetY, pose: 'turn', alpha: 1, leaving: true, sinking: false };
  const d = run.t - run.startle;
  const x = Math.min(run.to, run.from + d * run.speed);
  const pose: BrassPose = Math.floor(d / CHASE.stride) % 2 === 0 ? 'dash0' : 'dash1';
  if (run.hatch) {
    const down = Math.min(1, Math.max(0, d - dashSteps(run)) / run.sink);
    return { x, feetY: run.feetY + down * 80, pose: down > 0 ? 'dash1' : pose, alpha: 1, leaving: true, sinking: down > 0 || run.to - x < 24 };
  }
  const alpha = Math.max(0, Math.min(1, (run.to - x) / CHASE.fade));
  return { x, feetY: run.feetY, pose, alpha, leaving: true, sinking: false };
}

/** Draw the run, if it is showing and its art is in. Through a hatch, only what is still above the floor shows. */
export function drawChase(ctx: Ctx, run: ChaseRun | null, camX: number): void {
  const v = chaseView(run);
  if (!v || v.alpha <= 0 || !sheetReady('bsPlay')) return;
  if (v.x - camX < -60 || v.x - camX > VIEW.width + 60) return; // off screen while it waits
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
