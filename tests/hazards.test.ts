import { describe, expect, it } from 'vitest';
import { plumeRect, type Level, type ProjectorDef, type Solid } from '../src/level';
import { createState, projectorRect, ventFrames, type SimState } from '../src/sim';
import { frames } from '../src/tunables';
import { FLOOR, record, rig, run, tuned, vent } from './helpers';

// These tests are about the hit that empties the life bar, so the bar here has
// one segment. The bar itself is covered in health.test.ts.
const TUNE = tuned({ health: 1 });

const LEN = ventFrames(TUNE);
const CYCLE = LEN.safe + LEN.warn + LEN.active;
const W = TUNE.playerWidth;

function standAt(level: Level, x: number): SimState {
  const state = createState(level, TUNE);
  state.player.x = x;
  state.player.prevX = x;
  return state;
}

describe('vent cycle', () => {
  const level = rig({ vents: [vent(400)] });
  const plume = plumeRect(level, level.vents[0]!);

  it('runs safe, warning, active for the tuned durations', () => {
    expect(LEN.safe / 60).toBeCloseTo(TUNE.ventSafe, 2);
    expect(LEN.warn / 60).toBeCloseTo(TUNE.ventWarn, 2);
    expect(LEN.active / 60).toBeCloseTo(TUNE.ventActive, 2);

    const state = createState(level, TUNE);
    const seen: string[] = [];
    const changes: number[] = [];
    let last = state.vents[0]!.phase;
    run(state, level, TUNE, CYCLE * 2, () => ({}), (s) => {
      const phase = s.vents[0]!.phase;
      if (phase !== last) {
        last = phase;
        seen.push(phase);
        changes.push(s.tick);
      }
      return false;
    });
    expect(seen).toEqual(['warn', 'active', 'safe', 'warn', 'active', 'safe']);
    expect(changes).toEqual([LEN.safe, LEN.safe + LEN.warn, CYCLE, CYCLE + LEN.safe, CYCLE + LEN.safe + LEN.warn, CYCLE * 2]);
  });

  it('a start offset puts the vent part-way through its cycle', () => {
    const offset = rig({ vents: [vent(400, 1.5), vent(600, 2.5), vent(800, 3.0)] });
    const state = createState(offset, TUNE);
    expect(state.vents[0]).toEqual({ phase: 'warn', t: 90 - LEN.safe });
    expect(state.vents[1]).toEqual({ phase: 'active', t: 150 - LEN.safe - LEN.warn });
    expect(state.vents[2]).toEqual({ phase: 'safe', t: 0 });
  });

  it('the warning never hurts; the wipeout lands on the first active step', () => {
    const state = standAt(level, plume.x + plume.w / 2 - W / 2);
    const tick = run(state, level, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
    expect(tick).toBe(LEN.safe + LEN.warn);
    expect(state.wipeouts).toBe(1);
  });

  it('the damaging area is exactly the plume: one pixel outside is safe, one pixel inside is not', () => {
    for (const x of [plume.x - W, plume.x + plume.w]) {
      const state = standAt(level, x);
      run(state, level, TUNE, CYCLE * 3);
      expect(state.wipeouts).toBe(0);
    }
    for (const x of [plume.x - W + 1, plume.x + plume.w - 1]) {
      const state = standAt(level, x);
      run(state, level, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
      expect(state.wipeouts).toBe(1);
    }
  });
});

// A lane from x = 300 to 600 with a table at each end, like the ones in the level.
const TABLE_L: Solid = { id: 'left', kind: 'table', x: 268, y: FLOOR - 32, w: 32, h: 32 };
const TABLE_R: Solid = { id: 'right', kind: 'table', x: 600, y: FLOOR - 32, w: 32, h: 32 };
const CART: ProjectorDef = { id: 'cart', xMin: 300, xMax: 600, startX: 400, dir: -1, wakeX: 200 };
const ROLL = frames(TUNE.projectorRoll);
const WARN = frames(TUNE.projectorWarn);
const RECOVER = frames(TUNE.projectorRecover);
const ROLL_PX = (TUNE.projectorRollSpeed * ROLL) / 60;
const CHARGE_PX = TUNE.projectorChargeSpeed / 60;

describe('Runaway Projector', () => {
  const level = rig({ solids: [TABLE_L, TABLE_R], projectors: [CART] });

  it('timings match the plan: 0.60 s warning, 0.90 s recovery', () => {
    expect(WARN / 60).toBeCloseTo(0.6, 5);
    expect(RECOVER / 60).toBeCloseTo(0.9, 5);
  });

  it('stays parked until the player passes its wake line', () => {
    const state = createState(level, TUNE);
    run(state, level, TUNE, 300);
    expect(state.projectors[0]).toMatchObject({ phase: 'idle', x: CART.startX });
    state.player.x = CART.wakeX - W / 2;
    run(state, level, TUNE, 1);
    expect(state.projectors[0]!.phase).toBe('roll');
  });

  it('rolls, warns, charges to the furniture, recovers, then turns round', () => {
    // On top of the left table: inside the lane's sight, above the cart.
    const state = standAt(level, TABLE_L.x + 8);
    state.player.y = TABLE_L.y - TUNE.playerHeight;
    const log = record(state, level, TUNE, 600).filter((e) => e.event.startsWith('proj'));
    const leftCharge = Math.ceil((CART.startX - ROLL_PX - CART.xMin) / CHARGE_PX);
    const rightCharge = Math.ceil((CART.xMax - TUNE.projectorWidth - (CART.xMin + ROLL_PX)) / CHARGE_PX);
    const t1 = 1 + ROLL; // one step to wake
    const t2 = t1 + WARN;
    const t3 = t2 + leftCharge;
    const t4 = t3 + RECOVER + ROLL;
    const t5 = t4 + WARN;
    const t6 = t5 + rightCharge;
    expect(log.slice(0, 6)).toEqual([
      { tick: t1, event: 'projWarn' },
      { tick: t2, event: 'projCharge' },
      { tick: t3, event: 'projBonk' },
      { tick: t4, event: 'projWarn' },
      { tick: t5, event: 'projCharge' },
      { tick: t6, event: 'projBonk' },
    ]);
    expect(state.wipeouts).toBe(0); // the table top is above the cart
  });

  it('stops flush against the furniture at each end of its lane', () => {
    const state = standAt(level, TABLE_L.x + 8);
    state.player.y = TABLE_L.y - TUNE.playerHeight;
    run(state, level, TUNE, 600, () => ({}), (s) => s.events.includes('projBonk'));
    expect(state.projectors[0]).toMatchObject({ x: TABLE_L.x + TABLE_L.w, phase: 'recover', stop: 'wall' });
    run(state, level, TUNE, 600, () => ({}), (s) => s.events.includes('projBonk'));
    expect(state.projectors[0]).toMatchObject({ x: TABLE_R.x - TUNE.projectorWidth, phase: 'recover', stop: 'wall' });
  });

  it('with no furniture it brakes at its travel limit instead', () => {
    const open = rig({ projectors: [CART] });
    const state = standAt(open, 250);
    run(state, open, TUNE, 600, () => ({}), (s) => s.events.includes('projBonk'));
    expect(state.projectors[0]).toMatchObject({ x: CART.xMin, stop: 'limit' });
  });

  it('keeps the direction it locked at the warning, wherever the player goes', () => {
    const state = standAt(level, 250);
    run(state, level, TUNE, 600, () => ({}), (s) => s.events.includes('projWarn'));
    // The player is now carried to the far side of the cart.
    state.player.x = 560;
    state.player.y = TABLE_R.y - 200;
    const before = state.projectors[0]!.x;
    run(state, level, TUNE, WARN + 5);
    expect(state.projectors[0]!.dir).toBe(-1);
    expect(state.projectors[0]!.x).toBeLessThan(before);
  });

  it('only the body, and only during the charge, does damage', () => {
    // Standing where the cart stops to warn: it rolls into the player and
    // leans back on top of them, all harmlessly.
    const state = standAt(level, CART.startX - ROLL_PX + 6);
    const log = record(state, level, TUNE, 600, () => ({}), (s) => s.mode === 'hit');
    const charge = log.find((e) => e.event === 'projCharge')!;
    const wipe = log.find((e) => e.event === 'wipeout')!;
    expect(charge.tick).toBe(1 + ROLL + WARN);
    expect(wipe.tick).toBe(charge.tick); // the step the warning ends, and not one step sooner
    expect(log.filter((e) => e.event === 'wipeout')).toHaveLength(1);
  });

  it('the focus cone ahead of the cart does not hurt; the hit comes when the body arrives', () => {
    const x = 322; // not a whole number of charge steps from the cart, so rounding cannot move the hit by a step
    const state = standAt(level, x);
    const log = record(state, level, TUNE, 600, () => ({}), (s) => s.mode === 'hit');
    const charge = log.find((e) => e.event === 'projCharge')!;
    const wipe = log.find((e) => e.event === 'wipeout')!;
    const stepsToReach = Math.ceil((CART.startX - ROLL_PX - (x + W) + 0.001) / CHARGE_PX);
    expect(wipe.tick).toBe(charge.tick + stepsToReach);
    const cart = projectorRect(level, TUNE, state.projectors[0]!.x);
    expect(cart.x).toBeLessThan(x + W);
  });

  it('a jump clears the charge, and landing on the stopped cart is harmless', () => {
    const state = standAt(level, 320);
    let chargeAt = -1;
    const log = record(state, level, TUNE, 400, (i, s) => {
      if (chargeAt < 0 && s.projectors[0]!.phase === 'charge') chargeAt = i;
      const jumping = chargeAt >= 0 && i >= chargeAt + 1;
      return { jumpPressed: chargeAt >= 0 && i === chargeAt + 1, jumpHeld: jumping };
    }, (s) => s.events.includes('land'));
    expect(log.some((e) => e.event === 'projBonk')).toBe(true);
    expect(log.some((e) => e.event === 'jump')).toBe(true);
    expect(state.wipeouts).toBe(0);
    expect(state.player.grounded).toBe(true);
  });

  it('a recovering cart can be walked through', () => {
    const state = standAt(level, TABLE_L.x + 8);
    state.player.y = TABLE_L.y - TUNE.playerHeight;
    run(state, level, TUNE, 600, () => ({}), (s) => s.events.includes('projBonk'));
    // Step down beside the stopped cart and walk right through it.
    run(state, level, TUNE, RECOVER - 2, () => ({ dir: 1 }));
    expect(state.player.x).toBeGreaterThan(TABLE_L.x + TABLE_L.w);
    expect(state.wipeouts).toBe(0);
  });

  it('a cart far from the view keeps cycling but makes no sound events', () => {
    const state = standAt(level, CART.wakeX);
    run(state, level, TUNE, 2, () => ({}));
    expect(state.projectors[0]!.phase).toBe('roll');
    const twoCycles = 2 * (ROLL + WARN + RECOVER) + 240;
    const moveTo = (x: number): void => {
      state.player.x = x;
      state.player.prevX = x;
      state.camera.x = Math.max(0, x - 240);
      state.camera.prevX = state.camera.x;
    };
    // The player, and the view with them, are several screens further on.
    moveTo(3500);
    const before = state.projectors[0]!.dir;
    const far = record(state, level, TUNE, twoCycles);
    expect(far.filter((e) => e.event.startsWith('proj'))).toEqual([]);
    let turned = state.projectors[0]!.dir !== before;
    // Back beside the lane, the same cart is heard again.
    moveTo(150);
    const near = record(state, level, TUNE, twoCycles, () => ({}), (s) => {
      turned = turned || s.projectors[0]!.dir !== before;
      return false;
    });
    expect(turned).toBe(true); // it kept cycling throughout
    const heard = new Set(near.map((e) => e.event));
    expect(heard.has('projWarn') && heard.has('projCharge') && heard.has('projBonk')).toBe(true);
    expect(state.wipeouts).toBe(0);
  });

  it('a wipeout sends every cart and vent back to its starting state', () => {
    const both = rig({ solids: [TABLE_L, TABLE_R], projectors: [CART], vents: [vent(900, 0.5)] });
    const state = standAt(both, CART.startX - ROLL_PX + 6);
    run(state, both, TUNE, 600, () => ({}), (s) => s.events.includes('respawn'));
    const fresh = createState(both, TUNE);
    expect(state.projectors).toEqual(fresh.projectors);
    expect(state.vents).toEqual(fresh.vents);
    expect(state.player.x).toBe(both.spawn.x);
  });
});
