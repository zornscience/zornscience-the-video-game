// The Field House race (Nick, Dec 18): the cross-country coach against Mr. Zorn,
// start line to far door. The race clock (state.race.t) starts the step Mr. Zorn's
// centre crosses the start line and counts every step after, wipeouts included;
// where the coach is is a formula of that clock alone, so a replay of the same
// inputs gives the same race.

import type { Level, RaceDef } from './level';
import { SIM_HZ } from './tunables';
import type { SimState } from './sim';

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
