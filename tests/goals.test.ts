import { describe, expect, it } from 'vitest';
import { goalTargets, nearestGoal } from '../src/goals';
import { buildLevel } from '../src/level';
import { buildOffice } from '../src/office';
import { buildBasement } from '../src/basement';
import { buildHall } from '../src/hall';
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

  it('the basement points at the relays, then the capsule, then the box', () => {
    const level = buildBasement();
    const s = createState(level, TUNE);
    expect(goalTargets(s, level)).toEqual(level.brass!.relays);
    s.brass!.relays[0] = true;
    expect(goalTargets(s, level)).toEqual([level.brass!.relays[1]]);
    s.brass!.capsule = 'loose';
    expect(goalTargets(s, level)).toEqual([level.brass!.patch]);
  });

  it('a level with nothing to unlock points at nothing', () => {
    const level = buildHall();
    expect(goalTargets(createState(level, TUNE), level)).toEqual([]);
  });

  it('the edge arrow goes to the nearest goal', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    const b = { x: 500, y: 0, w: 10, h: 10 };
    expect(nearestGoal([a, b], 400)).toBe(b);
    expect(nearestGoal([], 400)).toBeNull();
  });
});
