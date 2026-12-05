import { describe, expect, it } from 'vitest';
import { LEVEL } from '../src/level';
import { fitLines } from '../src/pix';

// The sprite pack's furniture is one size; the level's collision boxes are
// several. fitLines picks which source columns (or rows) a resized copy uses.
describe('fitting furniture art to a collision box', () => {
  it('leaves a sprite of the right size alone', () => {
    expect(fitLines(5, 5, [2])).toEqual([0, 1, 2, 3, 4]);
  });

  it('grows by repeating the named line', () => {
    expect(fitLines(5, 8, [2])).toEqual([0, 1, 2, 2, 2, 2, 3, 4]);
  });

  it('shrinks by dropping lines from the named one on', () => {
    expect(fitLines(8, 5, [3])).toEqual([0, 1, 2, 6, 7]);
  });

  it('shares the change between two named lines', () => {
    expect(fitLines(6, 9, [1, 4])).toEqual([0, 1, 1, 1, 2, 3, 4, 4, 5]);
    expect(fitLines(10, 7, [2, 6])).toEqual([0, 1, 4, 5, 7, 8, 9]); // two from the first, one from the second
  });

  // The same plans props.ts uses: [source size, lines safe to repeat or cut from].
  const plans = {
    table: { cols: [92, [40]], rows: [32, [20]] },
    stool: { cols: [18, [9]], rows: [22, [7, 17]] },
    counter: { cols: [80, [36, 62]], rows: [48, [30]] },
  } as const;

  it('every table, stool and counter in the level gets art exactly the size of its box, edges intact', () => {
    for (const s of LEVEL.solids) {
      if (s.kind !== 'table' && s.kind !== 'stool' && s.kind !== 'counter') continue;
      const plan = plans[s.kind];
      for (const [target, [n, at]] of [[s.w, plan.cols], [s.h, plan.rows]] as const) {
        const picked = fitLines(n, target, at);
        expect(picked.length, `${s.id} ${s.kind}`).toBe(target);
        expect(picked[0]).toBe(0);
        expect(picked[picked.length - 1]).toBe(n - 1);
        for (let i = 1; i < picked.length; i++) expect(picked[i]!).toBeGreaterThanOrEqual(picked[i - 1]!);
      }
    }
  });
});
