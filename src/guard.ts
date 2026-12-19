// Level 4: Derrick, the cafeteria's security guard.
//
// He shows up twice (Nick, Dec 19). At the start he stands at his post near
// the entrance, facing into the cafeteria: once Mr. Zorn comes near he points
// ahead, then talks into his radio. About midway through he runs across the
// screen from right to left as Mr. Zorn runs by, and is gone.
//
// He is only a picture: he never touches Mr. Zorn, never blocks a jump, and
// never warns of anything. His state lives with the gags (gags.ts), so it is
// stepped with the simulation and kept across a wipeout; each appearance
// plays once an attempt.

import { GUARD_ANCHORS } from './lunchguardpack';
import type { Level } from './level';
import { pack, sheetReady, type PackId } from './pack';
import type { Ctx } from './palette';
import { ART, put } from './pix';
import type { SimState } from './sim';
import { VIEW, type Tunables } from './tunables';

export type GuardPose = 'run-0' | 'run-1' | 'run-2' | 'run-3' | 'stand' | 'ready' | 'lunge' | 'shock' | 'point' | 'radio' | 'back' | 'back-run';

/** Derrick running right to left across the screen as Mr. Zorn runs by, about midway through the cafeteria. */
export interface GuardDash {
  at: number; // where Mr. Zorn's centre sets him off
  x: number; // body centre, on the floor
  mode: 'waiting' | 'running' | 'gone';
  ran: number; // steps spent running, for the stride
}

export const DASH = {
  speed: 3.2, // px per step, leftward (Mr. Zorn runs about 2.7 the other way)
  enter: 40, // px past the screen's right edge that he starts from
  leave: 60, // px past the screen's left edge where he is gone
  stride: 5, // steps per run frame
} as const;

export function dashFor(level: Level): GuardDash | null {
  const at = level.lunch?.dash;
  return at === undefined ? null : { at, x: at, mode: 'waiting', ran: 0 };
}

/** Advance one step, after the simulation's: off from the screen's right edge once Mr. Zorn reaches his spot. */
export function stepDash(d: GuardDash, state: SimState, tune: Tunables): void {
  const cam = state.camera.x;
  if (d.mode === 'waiting') {
    if (state.mode !== 'play' || state.player.x + tune.playerWidth / 2 < d.at) return;
    d.mode = 'running';
    d.x = cam + VIEW.width + DASH.enter;
  }
  if (d.mode !== 'running') return;
  d.x -= DASH.speed;
  d.ran += 1;
  if (d.x < cam - DASH.leave) d.mode = 'gone';
}

export function dashPose(d: GuardDash): { pose: GuardPose; face: -1 | 1 } | null {
  if (d.mode !== 'running') return null;
  const runs: GuardPose[] = ['run-0', 'run-1', 'run-2', 'run-3'];
  return { pose: runs[Math.floor(d.ran / DASH.stride) % 4]!, face: -1 };
}

/** Derrick standing at his post near the cafeteria's entrance, facing in: he points ahead as Mr. Zorn comes, then calls it in. */
export interface GuardPost {
  x: number; // body centre, on the floor
  face: 1; // into the cafeteria, always (Nick, Dec 19)
  t: number; // steps since he pointed, -1 before
}

export const POST = {
  near: 150, // px between their centres that sets him off
  point: 90, // steps of pointing; then the radio, for the rest of the attempt
} as const;

export function postFor(level: Level): GuardPost | null {
  const x = level.lunch?.post;
  return x === undefined ? null : { x, face: 1, t: -1 };
}

/** Advance one step: facing right, he points once Mr. Zorn is near, then talks into his radio. */
export function stepPost(p: GuardPost, state: SimState, tune: Tunables): void {
  const zorn = state.player.x + tune.playerWidth / 2;
  if (p.t >= 0) p.t += 1;
  else if (state.mode === 'play' && Math.abs(zorn - p.x) <= POST.near) p.t = 0;
}

export function postPose(p: GuardPost): { pose: GuardPose; face: -1 | 1 } {
  return { pose: p.t < 0 ? 'stand' : p.t < POST.point ? 'point' : 'radio', face: p.face };
}

/** Draw Derrick on screen, standing on the floor. Drawn before the tables, so a table in front hides his legs. */
export function drawGuards(ctx: Ctx, dash: GuardDash | null, level: Level, camX: number, post: GuardPost | null = null): void {
  if ((!dash && !post) || !sheetReady('lunchGuard')) return;
  const shown: { x: number; p: { pose: GuardPose; face: -1 | 1 } | null }[] = [];
  if (dash) shown.push({ x: dash.x, p: dashPose(dash) });
  if (post) shown.push({ x: post.x, p: postPose(post) });
  for (const { x: gx, p } of shown) {
    if (!p) continue;
    const x = gx - camX;
    if (x < -60 || x > VIEW.width + 60) continue;
    const id = `guard-${p.pose}` as PackId & keyof typeof GUARD_ANCHORS;
    const art = pack(id);
    const [ax, ay] = GUARD_ANCHORS[id];
    const w = art.width / ART;
    const left = p.face === 1 ? x - ax : x - (w - ax);
    put(ctx, art, left, level.floorY - ay, p.face === -1);
  }
}
