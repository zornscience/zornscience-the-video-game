// What the player still has to do before the exit opens, as places on the map.
// The renderer hangs a bobbing pointer over each one that is on screen, and an
// edge arrow towards the nearest one that is not, so a switch, key or jammed copier is
// never walked past unseen. These point at goals, not at hazards: nothing here
// warns of danger, and nothing is drawn on the floor.

import { capsuleLanded, capsuleRect } from './brassfight';
import type { Level, Rect } from './level';
import { exitLocked, roamerLid, type SimState } from './sim';
import type { Tunables } from './tunables';

/** Every place still to visit for the exit to open, in world px. Empty once the exit is open. */
export function goalTargets(state: SimState, level: Level): Rect[] {
  if (!exitLocked(state, level)) return [];
  const brass = level.brass;
  if (brass && state.brass) {
    const b = state.brass;
    if (b.capsule === 'loose') return capsuleLanded(b) ? [capsuleRect(brass, b, level.floorY)] : [];
    return []; // the fight itself: the Brassman is in plain sight, and pointing at it would be a hazard warning
  }
  const task = level.task;
  if (task && !state.task.done) {
    const left = task.targets.filter((_, i) => !state.task.got[i]);
    // The hoist switch is underneath an impassable gallery deck. Once the
    // player approaches the work yard from above, point at the actual way
    // down (the third lift well), not through the solid deck/pit wall.
    const gal = level.galleria;
    const well = gal?.wells[2];
    if (task.kind === 'hoist' && left.length && task.room && gal && well &&
        state.player.x >= task.room.from && state.player.y < gal.gallery) {
      return [{ x: well.x, y: gal.gallery, w: well.w, h: 1 }];
    }
    if (task.ordered) {
      const next = task.targets[state.task.n];
      return next ? [next] : task.finish ? [task.finish] : [];
    }
    if (left.length === 0 && task.finish) return [task.finish];
    return left;
  }
  // The jammed copier's lid, wherever it has rolled to.
  if (level.roamer && state.roamer) return [roamerLid(level.roamer, level.floorY, state.roamer.x)];
  return [];
}

/**
 * Where to go once a stage's task is done: the way out. Null while there is still a goal to point at, on a stage
 * that never locked its exit (the way on is simply right), and in the Brassman's fight. The renderer shows it only
 * at the edge of the picture, as a direction, and only until the exit comes into view.
 */
export function exitTarget(state: SimState, level: Level, tune: Tunables): Rect | null {
  if (level.brass || exitLocked(state, level)) return null;
  if (!level.task && !level.jam) return null;
  // The galleria's exit is up on the gallery: from anywhere below it, the way on is a lift he can walk to.
  return (level.galleria && liftUp(state, level, level.galleria.gallery, tune)) || level.exit;
}

/**
 * The top of the lift to take from below the gallery, or null when he is up on it. The piers that stand from the
 * floor to the gallery cut the concourse into stretches, so it is a lift in his own stretch, and one that comes
 * down to where he is standing: the furthest right of them, since that is the way he is going.
 */
function liftUp(state: SimState, level: Level, gallery: number, tune: Tunables): Rect | null {
  const feet = state.player.y + tune.playerHeight;
  if (feet <= gallery) return null;
  const centre = state.player.x + tune.playerWidth / 2;
  const piers = level.solids.filter((s) => s.kind === 'barrier' && s.y <= gallery);
  const from = Math.max(-Infinity, ...piers.filter((p) => p.x + p.w / 2 <= centre).map((p) => p.x + p.w));
  const to = Math.min(Infinity, ...piers.filter((p) => p.x + p.w / 2 > centre).map((p) => p.x));
  const near = level.lifts.filter((l) => l.x >= from && l.x + l.w <= to && l.bottom >= feet - 1);
  if (near.length === 0) return null;
  const lift = near.reduce((a, b) => (b.x > a.x ? b : a));
  return { x: lift.x, y: lift.top, w: lift.w, h: 1 };
}

/** The goal nearest to x, by its centre, or null when there is none. */
export function nearestGoal(goals: readonly Rect[], x: number): Rect | null {
  let best: Rect | null = null;
  let bestD = Infinity;
  for (const g of goals) {
    const d = Math.abs(g.x + g.w / 2 - x);
    if (d < bestD) {
      best = g;
      bestD = d;
    }
  }
  return best;
}
