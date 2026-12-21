import { capsuleRect } from '../src/brassfight';
import { describe, expect, it } from 'vitest';
import { exitTarget, goalTargets, nearestGoal } from '../src/goals';
import { buildLevel } from '../src/level';
import { buildOffice } from '../src/office';
import { buildBasement } from '../src/basement';
import { GALLERIA } from '../src/galleria';
import { buildHall } from '../src/hall';
import { LEVELS } from '../src/levels';
import { NO_INPUT, createState, roamerLid, step } from '../src/sim';
import { TUNE } from '../src/tunables';

describe('goal pointers', () => {
  it('Level 1 points at every HDMI switch still to hit, and at nothing once all three are done', () => {
    const level = buildLevel();
    const s = createState(level, TUNE);
    expect(goalTargets(s, level)).toHaveLength(3);
    s.task.got[1] = true;
    expect(goalTargets(s, level)).toEqual([level.task!.targets[0], level.task!.targets[2]]);
    s.task.got = s.task.got.map(() => true);
    s.task.done = true;
    expect(goalTargets(s, level)).toEqual([]);
  });

  it('the office points at the jammed copier’s lid, wherever it has rolled, until the jam is cleared', () => {
    const level = buildOffice();
    const s = createState(level, TUNE);
    expect(goalTargets(s, level)).toEqual([roamerLid(level.roamer!, level.floorY, s.roamer!.x)]);
    for (let i = 0; i < 600; i++) step(s, NO_INPUT, level, TUNE);
    expect(goalTargets(s, level)).toEqual([roamerLid(level.roamer!, level.floorY, s.roamer!.x)]);
    s.latch = level.jam!.hits;
    expect(goalTargets(s, level)).toEqual([]);
  });

  it('the basement points at nothing during the fight, then at the capsule once it lands', () => {
    const level = buildBasement();
    const s = createState(level, TUNE);
    expect(goalTargets(s, level)).toEqual([]);
    const b = s.brass!;
    Object.assign(b, { phase: 'down', t: 0, capsule: 'loose', capX: level.brass!.room.from + 208 });
    expect(goalTargets(s, level)).toEqual([]); // still in the air
    b.t = 600;
    expect(goalTargets(s, level)).toEqual([capsuleRect(level.brass!, b, level.floorY)]);
  });

  it('the hoist pointer guides the player to the lift well from the gallery, then to the switch in the yard', () => {
    const level = GALLERIA;
    const state = createState(level, TUNE);
    const task = level.task!;
    const gal = level.galleria!;
    const well = gal.wells[2]!;
    const switchTarget = task.targets[0]!;
    expect(goalTargets(state, level)).toEqual([switchTarget]);
    state.player.x = task.pits![0]!.x - 24;
    state.player.y = gal.gallery - TUNE.playerHeight;
    expect(goalTargets(state, level)).toEqual([{ x: well.x, y: gal.gallery, w: well.w, h: 1 }]);
    state.player.x = well.x + 20;
    state.player.y = level.floorY - TUNE.playerHeight;
    expect(goalTargets(state, level)).toEqual([switchTarget]);
    state.task.done = true;
    expect(goalTargets(state, level)).toEqual([]);
  });

  it('a level with nothing to unlock points at nothing', () => {
    const level = buildHall();
    expect(goalTargets(createState(level, TUNE), level)).toEqual([]);
    expect(exitTarget(createState(level, TUNE), level, TUNE)).toBeNull();
  });

  it('once a stage’s task is done, and not before, the way out is the exit', () => {
    let tried = 0;
    for (const { level } of LEVELS) {
      if (!level.task && !level.jam) continue;
      tried++;
      const s = createState(level, TUNE);
      expect(exitTarget(s, level, TUNE), level.id).toBeNull();
      s.task.done = true;
      if (level.jam) s.latch = level.jam.hits;
      s.player.y = level.exit.y + level.exit.h - TUNE.playerHeight; // on the exit's own floor
      expect(exitTarget(s, level, TUNE), level.id).toEqual(level.exit);
    }
    expect(tried).toBe(6);
  });

  it('below the gallery, following the arrow to the way out reaches a lift in his own well and rides it up', () => {
    const level = GALLERIA;
    const gal = level.galleria!;
    const yard = level.task!.targets[0]!;
    // Both ends of each of the first two wells, and the hoist's switch in the third.
    const starts = [...gal.wells.slice(0, 2).flatMap((w) => [w.x + 4, w.x + w.w - TUNE.playerWidth - 4]), yard.x];
    for (const x of starts) {
      const s = createState(level, TUNE);
      s.task.got = s.task.got.map(() => true);
      s.task.done = true;
      Object.assign(s.player, { x, prevX: x, y: level.floorY - TUNE.playerHeight, prevY: level.floorY - TUNE.playerHeight });
      expect(exitTarget(s, level, TUNE), `from ${x}`).not.toEqual(level.exit);
      let steps = 0;
      for (; steps < 60 * 25 && s.player.y + TUNE.playerHeight > gal.gallery; steps++) {
        const to = exitTarget(s, level, TUNE)!;
        const off = to.x + to.w / 2 - (s.player.x + TUNE.playerWidth / 2);
        step(s, { ...NO_INPUT, dir: Math.abs(off) < 8 ? 0 : off < 0 ? -1 : 1 }, level, TUNE);
      }
      expect(s.player.y + TUNE.playerHeight, `from ${x} after ${steps} steps`).toBeLessThanOrEqual(gal.gallery);
      expect(exitTarget(s, level, TUNE)).toEqual(level.exit);
    }
  });

  it('the edge arrow goes to the nearest goal', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    const b = { x: 500, y: 0, w: 10, h: 10 };
    expect(nearestGoal([a, b], 400)).toBe(b);
    expect(nearestGoal([], 400)).toBeNull();
  });
});
