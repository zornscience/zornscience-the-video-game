// The Field House race (Nick, Dec 18): the cross-country coach against Mr. Zorn,
// start to far door. Where the coach is is a formula of the run's clock alone
// (state.run.ticks, which starts with the first input), so it needs no state of
// its own and a replay of the same inputs gives the same race.

import type { Level, RaceDef } from './level';
import { SIM_HZ } from './tunables';
import type { SimState } from './sim';

/** Steps of the run's clock at which the coach reaches the finish. */
export function raceTicks(race: RaceDef): number {
  return Math.round(race.seconds * SIM_HZ);
}

/** The coach's px per second. */
export function raceSpeed(race: RaceDef): number {
  return (race.to - race.from) / race.seconds;
}

/** The coach's centre x after `ticks` steps of the run's clock. */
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
  const coachAt = ((Math.min(race.to, Math.max(race.from, centreX)) - race.from) / raceSpeed(race)) * SIM_HZ;
  return (coachAt - state.run.ticks) / SIM_HZ;
}
