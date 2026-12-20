// The Field House race (Nick, Dec 18): the cross-country coach against Mr. Zorn,
// start line to far door. The race clock (state.race.t) starts the step Mr. Zorn's
// centre crosses the start line and counts every step after, wipeouts included;
// where the coach is is a formula of that clock alone, so a replay of the same
// inputs gives the same race.

import type { Level, RaceDef } from './level';
import { SIM_HZ } from './tunables';
import type { SimState } from './sim';

/** Seconds a wipeout gives the coach: he waits while Mr. Zorn walks back from the check-in, but not for free. */
export const RACE_WIPEOUT_COST = 2;

/** Steps of the race clock at which the coach reaches the finish. */
export function raceTicks(race: RaceDef): number {
  return Math.round(race.seconds * SIM_HZ);
}

/** The coach's px per second. */
export function raceSpeed(race: RaceDef): number {
  return (race.to - race.from) / race.seconds;
}

/** The coach's centre x after `ticks` steps of the race clock. */
export function coachX(race: RaceDef, ticks: number): number {
  const k = Math.min(1, Math.max(0, ticks / raceTicks(race)));
  return race.from + (race.to - race.from) * k;
}

/** True once the coach has reached the finish: the race is lost unless Mr. Zorn is already through. */
export function coachFinished(race: RaceDef, ticks: number): boolean {
  return ticks >= raceTicks(race);
}

/**
 * Mr. Zorn's lead in seconds: how long until the coach reaches where Mr. Zorn's
 * centre is now. Above 0 he is ahead; below 0 the coach is ahead.
 */
export function raceLead(level: Level, state: SimState, centreX: number): number | null {
  const race = level.race;
  if (!race) return null;
  if (state.race.t < 0) return null;
  const coachAt = ((Math.min(race.to, Math.max(race.from, centreX)) - race.from) / raceSpeed(race)) * SIM_HZ;
  return (coachAt - state.race.t) / SIM_HZ;
}

/** Steps of the race clock at which the coach's centre is at x. */
function coachTicksAt(race: RaceDef, x: number): number {
  return ((Math.min(race.to, Math.max(race.from, x)) - race.from) / raceSpeed(race)) * SIM_HZ;
}

/**
 * A wipeout in the race (Nick, Dec 20): the coach waits while Mr. Zorn walks back from the
 * check-in. When he is put back at `toX`, the race clock is wound back so the coach keeps the
 * same gap he had when Mr. Zorn went down at `fromX`, plus `costSeconds` for the stumble.
 * `downSteps` is how long ago that was. The clock is never wound forward.
 */
export function rewindRace(race: RaceDef, clock: { t: number }, fromX: number, toX: number, downSteps: number, costSeconds: number): void {
  if (clock.t < 0) return;
  const lead = coachTicksAt(race, fromX) - (clock.t - downSteps);
  const t = Math.max(0, Math.round(coachTicksAt(race, toX) - lead + costSeconds * SIM_HZ));
  clock.t = Math.min(clock.t, t);
}

/**
 * One step of the race: the clock starts the step his centre reaches the start line,
 * then counts every step. True on the step the coach reaches the finish.
 */
export function stepRace(race: RaceDef, clock: { t: number }, centreX: number): boolean {
  if (clock.t < 0) {
    if (centreX < race.line) return false;
    clock.t = 0;
  }
  clock.t += 1;
  return coachFinished(race, clock.t);
}
