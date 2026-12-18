// Level 4: Derrick, the cafeteria's security guard, chasing Staticlings.
//
// He turns up at a few of the aisle's Staticlings (LunchDecor.guards) and runs
// after each one as it patrols, always a step behind. When it turns at the end
// of its walk and runs back past him, he lunges for it and misses, then turns
// and gives chase again. When Mr. Zorn lands on it he startles, points at him,
// and calls it in on his radio.
//
// He is only a picture, like the students under the tables: he never touches
// Mr. Zorn, never blocks a jump, and never warns of anything. A Staticling that
// comes down through the ceiling has no guard in sight until it has landed;
// then he runs in from off screen. His state lives with the gags (gags.ts), so
// it is stepped with the simulation and kept across a wipeout; a Staticling
// that comes back after a respawn is simply chased again.

import { GUARD_ANCHORS } from './lunchguardpack';
import type { Level } from './level';
import { pack, sheetReady, type PackId } from './pack';
import type { Ctx } from './palette';
import { ART, put } from './pix';
import { staticlingPresent, type SimState } from './sim';
import { VIEW, type Tunables } from './tunables';

export const GUARD = {
  gap: 26, // px behind the Staticling's centre that he keeps
  speed: 0.9, // px per step while he keeps up (a Staticling walks about 0.57)
  sprint: 2.2, // px per step while he is more than `far` behind
  far: 60,
  enter: 240, // px off to the side he runs in from, once a dropped Staticling lands
  lunge: 24, // steps of the grab that misses
  lungeDrift: 0.5, // px per step he carries forward through it
  shock: 40, // steps of surprise once it is landed on
  point: 70, // steps of pointing at Mr. Zorn after that; then the radio
  stride: 6, // steps per run frame
} as const;

export type GuardPose = 'run-0' | 'run-1' | 'run-2' | 'run-3' | 'stand' | 'ready' | 'lunge' | 'shock' | 'point' | 'radio' | 'back' | 'back-run';

export interface GuardRun {
  staticling: number; // index into level.staticlings
  x: number; // body centre
  face: -1 | 1;
  mode: 'away' | 'chase' | 'lunge' | 'caught';
  t: number; // steps in this mode
  ran: number; // steps spent running, for the stride
  side: -1 | 1; // which side of him the Staticling was on last step
  pointAt: -1 | 1; // the way Mr. Zorn was when it was landed on
}

function centreOf(state: SimState, i: number, tune: Tunables): number {
  return state.staticlings[i]!.x + tune.staticWidth / 2;
}

/** A guard for each Staticling the level names, standing a step behind it as each attempt starts. */
export function guardsFor(level: Level, tune: Tunables): GuardRun[] {
  const out: GuardRun[] = [];
  for (const id of level.lunch?.guards ?? []) {
    const i = level.staticlings.findIndex((z) => z.id === id);
    if (i < 0) throw new Error(`No Staticling named ${id} for a guard`);
    const def = level.staticlings[i]!;
    if (Math.abs(def.y - level.floorY) > 0.5) throw new Error(`${id} is not on the floor: a guard runs on the floor`);
    const c = def.startX + tune.staticWidth / 2;
    const away = def.drop !== undefined;
    out.push({
      staticling: i,
      x: away ? c + GUARD.enter : c - def.dir * GUARD.gap,
      face: away ? -1 : def.dir,
      mode: away ? 'away' : 'chase',
      t: 0,
      ran: 0,
      side: away ? -1 : def.dir,
      pointAt: 1,
    });
  }
  return out;
}

/** Advance one step, after the simulation's. */
export function stepGuard(g: GuardRun, state: SimState, level: Level, tune: Tunables): void {
  const st = state.staticlings[g.staticling]!;
  const def = level.staticlings[g.staticling]!;
  const s = centreOf(state, g.staticling, tune);
  g.t += 1;

  // Not there yet (a ceiling Staticling before it lands, or again after a respawn): out of sight, off to its side.
  if (!staticlingPresent(st) || (def.drop !== undefined && st.drop !== 'none')) {
    if (g.mode !== 'away') {
      g.mode = 'away';
      g.t = 0;
    }
    g.x = s + GUARD.enter;
    g.face = -1;
    g.side = -1;
    return;
  }

  if (st.grounded) {
    if (g.mode !== 'caught') {
      g.mode = 'caught';
      g.t = 0;
      g.pointAt = state.player.x + tune.playerWidth / 2 >= g.x ? 1 : -1;
      g.face = s >= g.x ? 1 : -1;
    }
    return;
  }

  if (g.mode === 'caught' || g.mode === 'away') {
    g.mode = 'chase';
    g.t = 0;
    g.side = s >= g.x ? 1 : -1;
    g.face = g.side;
  }

  const side: -1 | 1 = s >= g.x ? 1 : -1;
  if (g.mode === 'lunge') {
    g.x += g.face * GUARD.lungeDrift;
    if (g.t >= GUARD.lunge) {
      g.mode = 'chase';
      g.t = 0;
      g.face = side;
      g.side = side;
    }
    return;
  }

  // It turned and came back past him: grab at it, and miss. (Not when it is he who runs past it.)
  if (side !== g.side && Math.abs(s - g.x) < 12 && st.dir === -g.side && g.t > GUARD.lunge) {
    g.side = side;
    g.mode = 'lunge';
    g.t = 0;
    return;
  }
  g.side = side;

  // A step behind it, but never more than half its walk: on a short patrol he would otherwise always be passing it.
  const gap = Math.min(GUARD.gap, (def.xMax - def.xMin - tune.staticWidth) / 2);
  const target = s - st.dir * gap;
  const dx = target - g.x;
  const step = Math.min(Math.abs(dx), Math.abs(dx) > GUARD.far ? GUARD.sprint : GUARD.speed);
  g.x += Math.sign(dx) * step;
  g.face = side;
  if (step > 0.2) g.ran += 1;
}

/** Derrick standing at his post near the cafeteria's entrance: he points at Mr. Zorn as he comes, then calls it in. */
export interface GuardPost {
  x: number; // body centre, on the floor
  face: -1 | 1; // toward Mr. Zorn
  t: number; // steps since he pointed, -1 before
}

export const POST = {
  near: 150, // px between their centres that sets him off
  point: 90, // steps of pointing; then the radio, for the rest of the attempt
} as const;

export function postFor(level: Level): GuardPost | null {
  const x = level.lunch?.post;
  return x === undefined ? null : { x, face: -1, t: -1 };
}

/** Advance one step: he watches Mr. Zorn, points once he is near, then talks into his radio. */
export function stepPost(p: GuardPost, state: SimState, tune: Tunables): void {
  const zorn = state.player.x + tune.playerWidth / 2;
  p.face = zorn < p.x ? -1 : 1;
  if (p.t >= 0) p.t += 1;
  else if (state.mode === 'play' && Math.abs(zorn - p.x) <= POST.near) p.t = 0;
}

export function postPose(p: GuardPost): { pose: GuardPose; face: -1 | 1 } {
  return { pose: p.t < 0 ? 'stand' : p.t < POST.point ? 'point' : 'radio', face: p.face };
}

export function stepGuards(guards: readonly GuardRun[], state: SimState, level: Level, tune: Tunables): void {
  for (const g of guards) stepGuard(g, state, level, tune);
}

/** The pose to draw him in, and which way it faces (1: right). Null while he is out of sight. */
export function guardPose(g: GuardRun): { pose: GuardPose; face: -1 | 1 } | null {
  switch (g.mode) {
    case 'away':
      return null;
    case 'lunge':
      return { pose: 'lunge', face: g.face };
    case 'caught':
      if (g.t < GUARD.shock) return { pose: 'shock', face: g.face };
      if (g.t < GUARD.shock + GUARD.point) return { pose: 'point', face: g.pointAt };
      return { pose: 'radio', face: g.pointAt };
    case 'chase': {
      const runs: GuardPose[] = ['run-0', 'run-1', 'run-2', 'run-3'];
      return { pose: runs[Math.floor(g.ran / GUARD.stride) % 4]!, face: g.face };
    }
  }
}

/** Draw the guards on screen, standing on the floor. Drawn before the tables, so a table in front hides his legs. */
export function drawGuards(ctx: Ctx, guards: readonly GuardRun[], level: Level, camX: number, post: GuardPost | null = null): void {
  if ((guards.length === 0 && !post) || !sheetReady('lunchGuard')) return;
  const shown: { x: number; p: { pose: GuardPose; face: -1 | 1 } | null }[] = guards.map((g) => ({ x: g.x, p: guardPose(g) }));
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
