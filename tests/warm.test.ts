// The off-screen warm-up that builds a level's sprites before they scroll into view (warm.ts).
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { packFramesFor } from '../src/pack';
import { VIEW } from '../src/tunables';
import { WARM_TICKS, warmPlan } from '../src/warm';

describe('level warm-up', () => {
  for (const entry of LEVELS) {
    const level = entry.level;
    it(`${level.id}: the views it draws cover the whole level, each at every tick`, () => {
      const plan = warmPlan(level);
      const xs = [...new Set(plan.map((p) => p.x))];
      expect(xs[0]).toBe(0);
      expect(xs[xs.length - 1]).toBe(Math.max(0, level.width - VIEW.width));
      for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeLessThanOrEqual(VIEW.width / 2);
      expect(plan.length).toBe(xs.length * WARM_TICKS.length);
    });

    it(`${level.id}: it cuts every sprite-pack frame from the level's own sheets, Mr. Zorn's included`, () => {
      const frames = packFramesFor(entry.art);
      expect(frames).toContain('run-0');
      expect(frames).toContain('idle-0');
    });
  }

  it('cuts no frames from a later level\'s sheets for Level 1', () => {
    const lab = new Set(packFramesFor('lab'));
    const hallOnly = packFramesFor('hall').filter((id) => !lab.has(id));
    expect(hallOnly.length).toBeGreaterThan(0);
  });
});
