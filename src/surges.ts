// Radiation surges (Level 9, Nick, Dec 18): low green bolts that shoot from right
// to left while he makes his way to the chamber. Jump them. A surge comes in from
// the right edge of the view (never closer than SURGE.clear px to him, and never
// from past the stone sill outside the chamber door) and dies against the first
// stone, hatch or wall in its way.
//
// Each one runs at the height he is moving at when it starts (Nick, Dec 18: "at
// different heights where the player should be moving"): skimming the floor while
// he is on it, along a shelf top, the landing, the catwalk or the pipe run when he
// is up there. It keeps that height all the way, so dropping off or climbing out of
// its line dodges it as well as a jump does. While he rides a lift they run along
// the floor, under him. Once he has passed the chamber door they stop for the rest
// of the attempt (sim.brassWoke), even after a wipeout: the fight has no surges.
//
// No warning: like every other hazard, the bolt itself is the only tell.

import type { Rect, SurgeDef } from './level';
import { VIEW, frames } from './tunables';

/** A surge's box, px: w by h, its bottom `lift` px above the surface it runs along. It hurts inside an inset box (`inset` px off each end). */
export const SURGE = { w: 30, h: 12, lift: 8, inset: 4, clear: 120 } as const;

export interface SurgeState {
  x: number; // left edge, px
  prevX: number;
  age: number; // steps since it appeared, for its flicker
  y: number; // the surface it runs along, px: the floor, or a shelf, landing, catwalk or pipe top he was on
}

/** Where the surge with left edge x is, running along the surface at surfaceY. */
export function surgeRect(surfaceY: number, x: number): Rect {
  return { x, y: surfaceY - SURGE.lift - SURGE.h, w: SURGE.w, h: SURGE.h };
}

/** The part of it that hurts: its glowing core, a little shorter than the art. */
export function surgeHurtRect(surfaceY: number, x: number): Rect {
  const r = surgeRect(surfaceY, x);
  return { x: r.x + SURGE.inset, y: r.y + 2, w: r.w - 2 * SURGE.inset, h: r.h - 4 };
}

/** Steps between surges, and before the first once he is past `def.from`. */
export function surgeFrames(def: SurgeDef): { every: number; first: number } {
  return { every: frames(def.every), first: frames(def.first) };
}

/** True while surges can start: he is in play between def.from and the chamber door, and has not been through it this attempt. */
export function surgesLive(def: SurgeDef, centre: number, woke: boolean): boolean {
  return !woke && centre >= def.from && centre < def.until;
}

/** Where a new surge appears: just off the right of the view, but never past the sill. */
export function surgeSpawnX(def: SurgeDef, cameraX: number): number {
  return Math.min(cameraX + VIEW.width + 4, def.spawnMax);
}

function hit(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * One step of the surges: move each one left, drop the ones that hit stone or
 * left the view, and start a new one on the beat, running along the surface at
 * laneY. `timer` counts steps since the surges went live (-1 while they are not),
 * and is returned updated.
 */
export function stepSurgeList(
  def: SurgeDef,
  surges: SurgeState[],
  timer: number,
  live: boolean,
  playerRight: number,
  cameraX: number,
  laneY: number,
  solids: readonly Rect[],
): number {
  const dx = def.speed / 60;
  for (let i = surges.length - 1; i >= 0; i--) {
    const s = surges[i]!;
    s.prevX = s.x;
    s.x -= dx;
    s.age += 1;
    const r = surgeRect(s.y, s.x);
    if (s.x + SURGE.w < cameraX - 24 || solids.some((o) => hit(r, o))) surges.splice(i, 1);
  }
  if (!live) return -1;
  const t = timer + 1;
  const { every, first } = surgeFrames(def);
  if (t >= first && (t - first) % every === 0) {
    const x = surgeSpawnX(def, cameraX);
    const r = surgeRect(laneY, x);
    // Never right on top of him, and never out of a wall.
    if (x - playerRight >= SURGE.clear && !solids.some((o) => hit(r, o))) surges.push({ x, prevX: x, age: 0, y: laneY });
  }
  return t;
}
