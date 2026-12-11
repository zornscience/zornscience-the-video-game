// The Brassman in its chamber (Level 9): a bullfight (Nick, Dec 11). It is not
// solid and it cannot be jumped (76 px tall, over his 68 px jump): touching it
// costs a segment in every phase until it is out cold. Its refuges are the side
// tiers and the catwalk.
//
//   idle    at least 1.0 s. It faces him. It leaves idle only on a step when he
//           stands on the chamber floor: while he is up on a tier or the
//           catwalk it waits.
//   cue     1.2 s. It lowers its head: on the first step it picks the wall on
//           his side of it, and it will charge all the way there.
//   dash    300 px/s, straight at that wall. It does not stop for him: the
//           only way clear is up onto a tier (or the catwalk).
//   dazed   2.0 s after it slams into the wall's stone face. Then idle again.
//   down    after the third crash it falls flat and stays down. The capsule is
//           knocked out of its chest and rolls onto the floor beside it.
//
// No floor arrow and no target mark: the lowered head is its only tell (Nick,
// Dec 6: no hazard warnings). A wipeout starts the fight over: no crashes, the
// capsule back in its chest.

import type { BrassDef, Level, Rect } from './level';
import type { SimEvent, SimState } from './sim';
import { DT, frames, type Tunables } from './tunables';

export type BrassPhase = 'idle' | 'cue' | 'dash' | 'dazed' | 'down';
export type CapsuleAt = 'chest' | 'loose' | 'carried' | 'home';

export interface BrassState {
  phase: BrassPhase;
  t: number; // steps into the phase
  x: number; // left edge of its body
  prevX: number;
  dir: -1 | 1; // the way it faces: towards him while idle, the way it charges after
  from: number; // where the dash started
  targetX: number; // the wall it charges at: locked on the first step of the cue
  steps: number; // steps the dash takes
  hits: number; // times it has slammed into a wall this attempt
  capsule: CapsuleAt;
  capX: number; // centre of the loose capsule on the floor, px (meaningful once it is loose)
}

/** Times in seconds, speed in px/s. */
export const BRASS_TIME = { idle: 1.0, cue: 1.2, dazed: 2.0, fall: 0.6, speed: 300 } as const;
/** Crashes into a wall that knock it out. */
export const BRASS_HITS = 3;
/** How far from its body's centre the capsule lands, away from the wall, px. */
export const CAPSULE_ROLL = 84;

export function brassStart(def: BrassDef): BrassState {
  return {
    phase: 'idle',
    t: 0,
    x: def.startX,
    prevX: def.startX,
    dir: -1,
    from: def.startX,
    targetX: def.startX,
    steps: 0,
    hits: 0,
    capsule: 'chest',
    capX: def.startX,
  };
}

/** Its body at left edge x: what hurts. */
export function brassRect(def: BrassDef, floorY: number, x: number): Rect {
  return { x, y: floorY - def.h, w: def.w, h: def.h };
}

/** True while it can hurt him: every phase but out cold. */
export function brassHurts(b: BrassState): boolean {
  return b.phase !== 'down';
}

/** True while he stands on the chamber's floor: grounded, feet on the floor, between its walls. */
export function onChamberFloor(state: SimState, level: Level, tune: Tunables): boolean {
  const def = level.brass;
  if (!def) return false;
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  return p.grounded && Math.abs(p.y + tune.playerHeight - level.floorY) < 0.01 && centre >= def.room.from && centre < def.room.to;
}

/** The wall a charge aimed at his centre `centre` ends at, from its body at x: the left edge it stops with. */
export function brassWall(def: BrassDef, x: number, centre: number): number {
  return centre < x + def.w / 2 ? def.track.min : def.track.max;
}

/** The loose capsule on the floor: walking into it picks it up. */
export function capsuleRect(def: BrassDef, b: BrassState, floorY: number): Rect {
  return { x: b.capX - def.capsule.w / 2, y: floorY - def.capsule.h, w: def.capsule.w, h: def.capsule.h };
}

/** True once the knocked-out capsule has come to rest on the floor. */
export function capsuleLanded(b: BrassState): boolean {
  return b.capsule === 'loose' && b.phase === 'down' && b.t >= frames(BRASS_TIME.fall);
}

function enter(b: BrassState, phase: BrassPhase): void {
  b.phase = phase;
  b.t = 0;
}

/** One step of the Brassman. Runs with the other threats, before he moves. */
export function stepBrass(state: SimState, level: Level, tune: Tunables): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b) return;
  b.prevX = b.x;
  const events: SimEvent[] = state.events;
  const centre = state.player.x + tune.playerWidth / 2;
  b.t += 1;
  switch (b.phase) {
    case 'idle': {
      b.dir = centre < b.x + def.w / 2 ? -1 : 1;
      if (b.t >= frames(BRASS_TIME.idle) && state.mode === 'play' && onChamberFloor(state, level, tune)) {
        const wall = brassWall(def, b.x, centre);
        if (wall === b.x) break; // already against that wall: he is on top of it, and it hurts as it is
        b.targetX = wall;
        b.from = b.x;
        b.dir = wall < b.x ? -1 : 1;
        enter(b, 'cue');
        events.push('brassCue');
      }
      break;
    }
    case 'cue': {
      if (b.t >= frames(BRASS_TIME.cue)) {
        b.steps = Math.max(1, Math.round(Math.abs(b.targetX - b.from) / BRASS_TIME.speed / DT));
        enter(b, 'dash');
        events.push('brassDash');
      }
      break;
    }
    case 'dash': {
      if (b.t >= b.steps) {
        b.x = b.targetX;
        b.hits += 1;
        events.push('brassCrash');
        if (b.hits >= BRASS_HITS) {
          // Out cold: it falls back from the wall, and the capsule flies out of its chest.
          enter(b, 'down');
          b.capsule = 'loose';
          b.capX = b.x + def.w / 2 - b.dir * CAPSULE_ROLL;
          events.push('capsuleDrop');
        } else enter(b, 'dazed');
      } else b.x = b.from + ((b.targetX - b.from) * b.t) / b.steps;
      break;
    }
    case 'dazed': {
      if (b.t >= frames(BRASS_TIME.dazed)) enter(b, 'idle');
      break;
    }
    case 'down':
      break;
  }
}

/** The capsule, once it has landed on the floor, is his when he walks into it. */
export function pickUpCapsule(state: SimState, level: Level, body: Rect): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b || !capsuleLanded(b) || state.mode !== 'play') return;
  const r = capsuleRect(def, b, level.floorY);
  if (body.x < r.x + r.w && body.x + body.w > r.x && body.y < r.y + r.h && body.y + body.h > r.y) {
    b.capsule = 'carried';
    state.events.push('capsule');
  }
}

/** The capsule is home in the station. The Brassman stays where it fell. */
export function sendHome(state: SimState): void {
  const b = state.brass;
  if (!b) return;
  b.capsule = 'home';
  state.events.push('home');
}
