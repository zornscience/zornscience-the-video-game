import { describe, expect, it } from 'vitest';
import { COFFEE_GLOW_BLINK, COFFEE_GLOW_END, coffeeGlowAlpha } from '../src/coffeeglow';
import { TUNE, frames } from '../src/tunables';

describe('Coffee glow', () => {
  const total = frames(TUNE.coffeeTime);

  it('is off without Coffee', () => {
    expect(coffeeGlowAlpha(0, 0)).toBe(0);
    expect(coffeeGlowAlpha(-3, 50)).toBe(0);
  });

  it('breathes steadily, never dim, until the last 1.5 s', () => {
    expect(COFFEE_GLOW_END).toBe(90);
    for (let t = total; t > COFFEE_GLOW_END; t--) {
      const a = coffeeGlowAlpha(t, total - t);
      expect(a).toBeGreaterThan(0.63);
      expect(a).toBeLessThanOrEqual(1);
    }
  });

  it('blinks dim and bright in the last 1.5 s, at most 3 bright flashes a second, and fades', () => {
    const series: number[] = [];
    for (let t = COFFEE_GLOW_END; t >= 1; t--) series.push(coffeeGlowAlpha(t, total - t));
    // Every step of the closing phase is dimmer than the steady glow's floor or a bright blink.
    let rises = 0;
    for (let i = 1; i < series.length; i++) if (series[i]! > series[i - 1]! * 1.5) rises++;
    // 90 steps of 12-step halves: 3 full blinks back to bright, i.e. 2 per second.
    expect(rises).toBe(Math.floor((COFFEE_GLOW_END / COFFEE_GLOW_BLINK - 1) / 2));
    expect(rises / 1.5).toBeLessThan(3);
    // Each bright blink is fainter than the one before, and the last step is a dim one.
    const brights = series.filter((a, i) => i === 0 || a > series[i - 1]! * 1.5);
    for (let i = 1; i < brights.length; i++) expect(brights[i]!).toBeLessThan(brights[i - 1]!);
    expect(series[series.length - 1]!).toBeLessThan(0.15);
  });
});
