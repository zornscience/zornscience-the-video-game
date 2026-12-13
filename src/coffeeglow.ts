// The Coffee shows as a warm glow around Mr. Zorn (Nick, Dec 12), in place of
// the mug and pips that used to float over his head. The glow is the only
// in-play sign of how long the boost has left, so it changes for the end:
// a slow breath while the Coffee lasts, then in its last 1.5 s it blinks
// dim and bright and fades out. The blink is 2.5 per second, under the 3
// per second limit for flashing content, and it is a small halo, not the screen.

import { C } from './palette';

/** The glow's colour. */
export const COFFEE_GLOW_COLOR = C.gold;

/** Steps (1/60 s) at the end of the Coffee during which the glow blinks and fades. */
export const COFFEE_GLOW_END = 90;
/** Steps per half blink in the closing phase: 12 bright, 12 dim. */
export const COFFEE_GLOW_BLINK = 12;

/**
 * Opacity of the Coffee glow, 0 to 1, for `timer` steps of Coffee left at sim
 * step `tick`. 0 when there is no Coffee.
 */
export function coffeeGlowAlpha(timer: number, tick: number): number {
  if (timer <= 0) return 0;
  if (timer > COFFEE_GLOW_END) return 0.82 + 0.18 * Math.sin((tick * 2 * Math.PI) / 60);
  // Counted from the timer, so every run blinks the same way and the last half blink is the dim one.
  const bright = Math.floor((timer - 1) / COFFEE_GLOW_BLINK) % 2 === 1;
  const fade = 0.6 + 0.4 * (timer / COFFEE_GLOW_END);
  return (bright ? 1 : 0.2) * fade;
}
