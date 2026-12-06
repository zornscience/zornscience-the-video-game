import { describe, expect, it } from 'vitest';
import { plumeRect, type Level, type ProjectorDef, type Solid } from '../src/level';
import { createState, placePlayer, projectorRect, ventFrames, type SimState } from '../src/sim';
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
const ROLL_PX = (TUNE.projectorRollSpeed * (ROLL - 1)) / 60;
const CHARGE_PX = TUNE.projectorChargeSpeed / 60;

describe('Runaway Projector', () => {
  const level = rig({ solids: [TABLE_L, TABLE_R], projectors: [CART] });

  it('stays parked until the player passes its wake line', () => {
    const state = createState(level, TUNE);
    run(state, level, TUNE, 300);
    expect(state.projectors[0]).toMatchObject({ phase: 'idle', x: CART.startX });
    state.player.x = CART.wakeX - W / 2;
    run(state, level, TUNE, 1);
    expect(state.projectors[0]!.phase).toBe('roll');
  });

  it('warns before charging, bonks at the furniture, and gives a harmless recovery window', () => {
    const state = createState(level, TUNE);
    placePlayer(state, level, TUNE, TABLE_L.x + 8, TABLE_L.y);
    const log = record(state, level, TUNE, 200, () => ({}), (s) => s.events.includes('projBonk'));
    const t1 = 1 + ROLL;
    const t2 = t1 + WARN;
    const t3 = t2 + Math.ceil((CART.startX - ROLL_PX - CART.xMin) / CHARGE_PX);
    expect(log.filter((e) => e.event.startsWith('proj'))).toEqual([
      { tick: t1, event: 'projWarn' },
      { tick: t2, event: 'projCharge' },
      { tick: t3, event: 'projBonk' },
    ]);
    expect(state.projectors[0]).toMatchObject({ x: TABLE_L.x + TABLE_L.w, phase: 'recover', stop: 'wall' });
    run(state, level, TUNE, RECOVER - 1);
    expect(state.projectors[0]).toMatchObject({ phase: 'recover', t: RECOVER - 1 });
    run(state, level, TUNE, 1);
    expect(state.projectors[0]).toMatchObject({ phase: 'roll', dir: 1 });
    expect(state.wipeouts).toBe(0);
  });

  it('can be baited from either side, including the shorter rear detection range', () => {
    const closer = { ...CART, startX: 530 };
    const both = rig({ solids: [TABLE_L, TABLE_R], projectors: [closer] });
    const state = createState(both, TUNE);
    placePlayer(state, both, TUNE, TABLE_R.x + 4, TABLE_R.y);
    run(state, both, TUNE, 240, () => ({}), (s) => s.events.includes('projWarn'));
    expect(state.projectors[0]).toMatchObject({ phase: 'warn', dir: 1, targetX: TABLE_R.x - TUNE.projectorWidth });
    run(state, both, TUNE, 240, () => ({}), (s) => s.events.includes('projBonk'));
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
    const stepsToReach = Math.ceil((CART.startX - ROLL_PX + 2 - (x + W) + 0.001) / CHARGE_PX);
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

  it('patrols out of view without cueing or starting an attack', () => {
    const state = standAt(level, CART.wakeX);
    run(state, level, TUNE, 2);
    placePlayer(state, level, TUNE, 3500, FLOOR);
    const far = record(state, level, TUNE, 240);
    expect(far.filter((e) => e.event.startsWith('proj'))).toEqual([]);
    expect(state.projectors[0]).toMatchObject({ phase: 'roll' });
    placePlayer(state, level, TUNE, TABLE_L.x + 8, TABLE_L.y);
    run(state, level, TUNE, 480, () => ({}), (s) => s.events.includes('projWarn'));
    expect(state.projectors[0]).toMatchObject({ phase: 'warn', dir: -1 });
  });

  it('cancels a cue if it leaves the view before the charge', () => {
    const state = standAt(level, 320);
    run(state, level, TUNE, 240, () => ({}), (s) => s.events.includes('projWarn'));
    expect(state.projectors[0]!.phase).toBe('warn');
    placePlayer(state, level, TUNE, 3500, FLOOR);
    const log = record(state, level, TUNE, WARN + 1);
    expect(log.some((e) => e.event === 'projCharge')).toBe(false);
    expect(state.projectors[0]!.phase).toBe('roll');
  });

  it('limits the beam and the charge to the available floor before a ledge', () => {
    const offLedge = rig({ projectors: [{ ...CART, dir: 1 }] });
    offLedge.solids[0]!.w = 570 + 64;
    const state = standAt(offLedge, 500);
    run(state, offLedge, TUNE, 240, () => ({}), (s) => s.events.includes('projWarn'));
    const expectedX = 570 - TUNE.projectorWidth;
    expect(state.projectors[0]).toMatchObject({ phase: 'warn', targetX: expectedX });
    placePlayer(state, offLedge, TUNE, 360, FLOOR);
    run(state, offLedge, TUNE, 240, () => ({}), (s) => s.events.includes('projBonk'));
    expect(state.projectors[0]).toMatchObject({ phase: 'recover', x: expectedX, stop: 'limit' });
  });

  it('waits for a paired plume to clear and holds it safe through the charge and opening', () => {
    const plume = vent(500, TUNE.ventSafe + TUNE.ventWarn);
    const paired = rig({
      solids: [TABLE_L, TABLE_R],
      projectors: [{ ...CART, pairedVents: [plume.id] }],
      vents: [plume],
    });
    const state = createState(paired, TUNE);
    placePlayer(state, paired, TUNE, TABLE_L.x + 8, TABLE_L.y);
    run(state, paired, TUNE, ROLL + 1);
    expect(state.vents[0]!.phase).toBe('active');
    expect(state.projectors[0]!.phase).toBe('wait');
    run(state, paired, TUNE, 240, () => ({}), (s) => s.events.includes('projWarn'));
    expect(state.projectors[0]!.phase).toBe('warn');
    expect(state.vents[0]!.phase).toBe('safe');
    const held = { ...state.vents[0]! };
    run(state, paired, TUNE, 240, () => ({}), (s) => s.events.includes('projBonk'));
    expect(state.projectors[0]!.phase).toBe('recover');
    expect(state.vents[0]).toEqual(held);
    run(state, paired, TUNE, frames(TUNE.projectorVentDelay) - 1);
    expect(state.vents[0]).toEqual(held);
    run(state, paired, TUNE, 1);
    expect(state.vents[0]!.t).toBeGreaterThan(held.t);
  });

  it('reserves a charge even when its paired grilles have no shared safe phase', () => {
    const first = vent(500);
    const second = vent(540, (LEN.safe + LEN.warn + LEN.active) / 120);
    const paired = rig({
      solids: [TABLE_L, TABLE_R],
      projectors: [{ ...CART, pairedVents: [first.id, second.id] }],
      vents: [first, second],
    });
    const state = createState(paired, TUNE);
    placePlayer(state, paired, TUNE, TABLE_L.x + 8, TABLE_L.y);
    run(state, paired, TUNE, ROLL + 1);
    expect(state.projectors[0]!.phase).toBe('wait');
    expect(state.vents.map((v) => v.phase)).toEqual(['safe', 'warn']);
    const heldAt = state.vents[0]!.t;
    run(state, paired, TUNE, LEN.warn + LEN.active + 1, () => ({}), (s) => s.events.includes('projWarn'));
    expect(state.projectors[0]!.phase).toBe('warn');
    expect(state.vents.map((v) => v.phase)).toEqual(['safe', 'safe']);
    expect(state.vents[0]!.t).toBe(heldAt);

    run(state, paired, TUNE, WARN);
    expect(state.projectors[0]!.phase).toBe('charge');
    expect(state.vents.map((v) => v.phase)).toEqual(['safe', 'safe']);
  });

  it('releases a reserved grille when the player leaves the encounter', () => {
    const first = vent(500);
    const second = vent(540, (LEN.safe + LEN.warn + LEN.active) / 120);
    const paired = rig({ projectors: [{ ...CART, pairedVents: [first.id, second.id] }], vents: [first, second] });
    const state = standAt(paired, 320);
    run(state, paired, TUNE, ROLL + 1);
    expect(state.projectors[0]!.phase).toBe('wait');
    const heldAt = state.vents[0]!.t;
    placePlayer(state, paired, TUNE, 3500, FLOOR);
    run(state, paired, TUNE, 1);
    expect(state.projectors[0]!.phase).toBe('roll');
    expect(state.vents[0]!.t).toBe(heldAt + 1);
  });

  it('replays the same cart and paired vent steps after a checkpoint wipeout', () => {
    const plume = vent(500);
    const checked = rig({
      checkpointX: 230,
      projectors: [{ ...CART, pairedVents: [plume.id] }],
      vents: [plume],
    });
    const state = createState(checked, TUNE);
    const hitSpot = CART.startX - ROLL_PX + 6;
    placePlayer(state, checked, TUNE, checked.checkpoint.spawnX, FLOOR);
    run(state, checked, TUNE, 1);
    const attempt = () => {
      placePlayer(state, checked, TUNE, hitSpot, FLOOR);
      const trace: { cart: SimState['projectors'][number]; grille: SimState['vents'][number] }[] = [];
      run(state, checked, TUNE, 240, () => ({}), (s) => {
        trace.push({ cart: { ...s.projectors[0]! }, grille: { ...s.vents[0]! } });
        return s.events.includes('respawn');
      });
      expect(state.events).toContain('respawn');
      expect(state.player.x).toBe(checked.checkpoint.spawnX);
      return trace;
    };
    // The first wipeout establishes the exact checkpoint reset state.
    attempt();
    expect(attempt()).toEqual(attempt());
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
