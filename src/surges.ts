// Radiation surges (Level 9, Nick, Dec 18): low green bolts that shoot along the
// basement floor from right to left while he makes his way to the chamber. Jump
// them. A surge comes in from the right edge of the view (never closer than
// SURGE.clear px to him, and never from past the stone sill outside the chamber
// door) and dies against the first stone, hatch or wall in its way. Standing up
// on a shelf, the landing, the pipe run or a lift off the floor keeps him clear
// of them. Once he has passed the chamber door they stop for the rest of the
// attempt (sim.brassWoke), even after a wipeout: the fight has no surges.
//
// No warning: like every other hazard, the bolt itself is the only tell.

import type { Rect, SurgeDef } from './level';
import { VIEW, frames } from './tunables';

/** A surge's box, px: w by h, its bottom `lift` px above the floor. It hurts inside an inset box (`inset` px off each end). */
export const SURGE = { w: 30, h: 12, lift: 8, inset: 4, clear: 120 } as const;

export interface SurgeState {
  x: number; // left edge, px
  prevX: number;
  age: number; // steps since it appeared, for its flicker
}

/** Where the surge with left edge x is, on the floor. */
export function surgeRect(floorY: number, x: number): Rect {
  return { x, y: floorY - SURGE.lift - SURGE.h, w: SURGE.w, h: SURGE.h };
}

/** The part of it that hurts: its glowing core, a little shorter than the art. */
export function surgeHurtRect(floorY: number, x: number): Rect {
  const r = surgeRect(floorY, x);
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
 * left the view, and start a new one on the beat. `timer` counts steps since
 * the surges went live (-1 while they are not), and is returned updated.
 */
export function stepSurgeList(
  def: SurgeDef,
  surges: SurgeState[],
  timer: number,
  live: boolean,
  playerRight: number,
  cameraX: number,
  floorY: number,
  solids: readonly Rect[],
): number {
  const dx = def.speed / 60;
  for (let i = surges.length - 1; i >= 0; i--) {
    const s = surges[i]!;
    s.prevX = s.x;
    s.x -= dx;
    s.age += 1;
    const r = surgeRect(floorY, s.x);
    if (s.x + SURGE.w < cameraX - 24 || solids.some((o) => hit(r, o))) surges.splice(i, 1);
  }
  if (!live) return -1;
  const t = timer + 1;
  const { every, first } = surgeFrames(def);
  if (t >= first && (t - first) % every === 0) {
    const x = surgeSpawnX(def, cameraX);
    const r = surgeRect(floorY, x);
    // Never right on top of him, and never out of a wall.
    if (x - playerRight >= SURGE.clear && !solids.some((o) => hit(r, o))) surges.push({ x, prevX: x, age: 0 });
  }
  return t;
}
