// What the player still has to do before the exit opens, as places on the map.
// The renderer hangs a bobbing pointer over each one that is on screen, and an
// edge arrow towards the nearest one that is not, so a switch, key or jammed copier is
// never walked past unseen. These point at goals, not at hazards: nothing here
// warns of danger, and nothing is drawn on the floor.

import { capsuleLanded, capsuleRect } from './brassfight';
import type { Level, Rect } from './level';
import { exitLocked, roamerLid, type SimState } from './sim';

/** Every place still to visit for the exit to open, in world px. Empty once the exit is open. */
export function goalTargets(state: SimState, level: Level): Rect[] {
  if (!exitLocked(state, level)) return [];
  const brass = level.brass;
  if (brass && state.brass) {
    const b = state.brass;
    if (b.capsule === 'loose') return capsuleLanded(b) ? [capsuleRect(brass, b, level.floorY)] : [];
    if (b.capsule === 'carried') return [brass.station];
    return []; // the fight itself: the Brassman is in plain sight, and pointing at it would be a hazard warning
  }
  const task = level.task;
  if (task && !state.task.done) {
    const left = task.targets.filter((_, i) => !state.task.got[i]);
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
