import { describe, expect, it } from 'vitest';
import { FixedStepClock, MAX_STEPS_PER_FRAME, fitScale } from '../src/loop';

function feed(clock: FixedStepClock, startMs: number, frameMs: number, count: number): { steps: number; max: number; end: number } {
  let steps = 0;
  let max = 0;
  let now = startMs;
  for (let i = 0; i < count; i++) {
    now += frameMs;
    const n = clock.advance(now);
    steps += n;
    max = Math.max(max, n);
  }
  return { steps, max, end: now };
}

describe('fixed 60 Hz clock', () => {
  it('runs 60 steps per second across regular render rates from 20 to 144 Hz', () => {
    for (const hz of [60, 120, 144, 30, 27, 25, 24, 21, 20]) {
      const clock = new FixedStepClock();
      clock.advance(0);
      const frames = hz * 10;
      const { steps } = feed(clock, 0, 1000 / hz, frames);
      expect(Math.abs(steps - 600), `${hz} Hz`).toBeLessThanOrEqual(1);
    }
  });

  it('the first frame after a reset produces no steps', () => {
    const clock = new FixedStepClock();
    expect(clock.advance(123456)).toBe(0);
    feed(clock, 123456, 1000 / 60, 10);
    clock.reset();
    expect(clock.advance(999999999)).toBe(0);
  });

  it('a long gap never causes a catch-up burst', () => {
    const clock = new FixedStepClock();
    clock.advance(0);
    feed(clock, 0, 1000 / 60, 30);
    // Tab hidden for five minutes without a reset (worst case).
    const burst = clock.advance(500 + 5 * 60 * 1000);
    expect(burst).toBeLessThanOrEqual(MAX_STEPS_PER_FRAME);
    // The frames right after are back to normal pace.
    const after = feed(clock, 500 + 5 * 60 * 1000, 1000 / 60, 60);
    expect(after.max).toBeLessThanOrEqual(2);
    expect(Math.abs(after.steps - 60)).toBeLessThanOrEqual(1);
  });

  it('time going backwards is ignored', () => {
    const clock = new FixedStepClock();
    clock.advance(1000);
    expect(clock.advance(500)).toBe(0);
  });

  it('alpha stays between 0 and 1', () => {
    const clock = new FixedStepClock();
    clock.advance(0);
    let now = 0;
    for (let i = 0; i < 500; i++) {
      now += 3 + (i % 7) * 4;
      clock.advance(now);
      expect(clock.alpha).toBeGreaterThanOrEqual(0);
      expect(clock.alpha).toBeLessThanOrEqual(1);
    }
  });
});

describe('view scale', () => {
  it('fills a 360 px portrait phone at 0.75', () => {
    expect(fitScale(360, 400, 3)).toBeCloseTo(0.75, 6);
  });
  it('uses whole device pixels on a laptop when the cost is small', () => {
    expect(fitScale(1000, 600, 1)).toBe(2);
    expect(fitScale(1300, 760, 2)).toBe(2.5);
  });
  it('keeps the fractional fit when snapping would shrink the view too much', () => {
    expect(fitScale(940, 600, 1)).toBeCloseTo(940 / 480, 6);
  });
  it('is limited by height in landscape', () => {
    expect(fitScale(800, 270, 2)).toBe(1);
  });
});
