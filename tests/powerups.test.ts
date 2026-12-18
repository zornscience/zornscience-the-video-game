// Nick, Dec 18: the game was too easy. Each level has at most one of each power-up: one pair of Safety
// Goggles where the enemies are thickest, one Coffee where he runs through open space, and one protein
// bar well away from the goggles. The basement's Brassman fight keeps its own set (no goggles).
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { VIEW } from '../src/tunables';

const T = VIEW.tile;

describe('power-ups: one of each per level', () => {
  for (const { level: L } of LEVELS) {
    it(`${L.id}: one Coffee, one protein bar, at most one pair of goggles, the bar away from the goggles`, () => {
      expect(L.coffee).not.toBeNull();
      expect(L.proteins).toHaveLength(1);
      expect(L.goggles.length).toBeLessThanOrEqual(1);
      if (L.id !== 'basement') expect(L.goggles).toHaveLength(1);
      for (const g of L.goggles) expect(Math.abs(L.proteins[0]!.x - g.x)).toBeGreaterThanOrEqual(50 * T);
    });
  }
});
