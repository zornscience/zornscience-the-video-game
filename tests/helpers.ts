import type { Level } from '../src/level';
import { step, type SimInput, type SimState } from '../src/sim';
import type { Tunables } from '../src/tunables';

export type InputFn = (frame: number, state: SimState) => Partial<SimInput>;

/** Run `count` steps. Returns the frame index (1-based) where `until` first held, or -1. */
export function run(
  state: SimState,
  level: Level,
  tune: Tunables,
  count: number,
  inputFn: InputFn = () => ({}),
  until?: (state: SimState) => boolean,
): number {
  for (let i = 0; i < count; i++) {
    const partial = inputFn(i, state);
    step(
      state,
      { dir: partial.dir ?? 0, jumpHeld: partial.jumpHeld ?? false, jumpPressed: partial.jumpPressed ?? false },
      level,
      tune,
    );
    if (until && until(state)) return i + 1;
  }
  return -1;
}

export function feet(state: SimState, tune: Tunables): number {
  return state.player.y + tune.playerHeight;
}
