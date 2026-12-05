import { describe, expect, it } from 'vitest';
import { LEVEL, plumeRect } from '../src/level';
import { measureJump } from '../src/measure';
import { createState, ventFrames, type SimState } from '../src/sim';
import { TUNE, frames } from '../src/tunables';
import { feet, run } from './helpers';

const LEN = ventFrames(TUNE);
const CYCLE = LEN.safe + LEN.warn + LEN.active;
const W = TUNE.playerWidth;

function onVent(): SimState {
  const state = createState(LEVEL, TUNE);
  state.player.x = LEVEL.vent.x + LEVEL.vent.w / 2 - W / 2;
  return state;
}

describe('vent cycle', () => {
  it('runs safe, warning, active for the tuned durations', () => {
    expect(LEN.safe / 60).toBeCloseTo(TUNE.ventSafe, 2);
    expect(LEN.warn / 60).toBeCloseTo(TUNE.ventWarn, 2);
    expect(LEN.active / 60).toBeCloseTo(TUNE.ventActive, 2);

    const state = createState(LEVEL, TUNE);
    const seen: string[] = [];
    const changes: number[] = [];
    let last = state.vent.phase;
    run(state, LEVEL, TUNE, CYCLE * 2, () => ({}), (s) => {
      if (s.vent.phase !== last) {
        last = s.vent.phase;
        seen.push(last);
        changes.push(s.tick);
      }
      return false;
    });
    expect(seen).toEqual(['warn', 'active', 'safe', 'warn', 'active', 'safe']);
    expect(changes).toEqual([
      LEN.safe,
      LEN.safe + LEN.warn,
      CYCLE,
      CYCLE + LEN.safe,
      CYCLE + LEN.safe + LEN.warn,
      CYCLE * 2,
    ]);
  });

  it('the warning never hurts; the hit lands on the first active step', () => {
    const state = onVent();
    const hitTick = run(state, LEVEL, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
    expect(hitTick).toBe(LEN.safe + LEN.warn);
    expect(state.run.hits).toBe(1);
  });

  it('standing in the waiting area is never hit', () => {
    const state = createState(LEVEL, TUNE);
    state.player.x = LEVEL.vent.waitZone.x + LEVEL.vent.waitZone.w - W;
    run(state, LEVEL, TUNE, CYCLE * 3);
    expect(state.run.hits).toBe(0);
    const gapToPlume = plumeRect(LEVEL).x - (state.player.x + W);
    expect(gapToPlume).toBeGreaterThanOrEqual(16);
  });

  it('the active plume is taller than a full jump, so it is waited out, not jumped', () => {
    expect(LEVEL.vent.plumeHeight).toBeGreaterThan(measureJump(TUNE, Infinity).apex);
  });
});

describe('vent hit and retry', () => {
  it('returns control within 0.65 s, at the waiting area, with the vent reset', () => {
    const state = onVent();
    run(state, LEVEL, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
    const hitTick = state.tick;
    run(state, LEVEL, TUNE, 120, () => ({}), (s) => s.mode === 'play');
    const delay = (state.tick - hitTick) / 60;
    expect(delay).toBeLessThanOrEqual(0.65);
    expect(delay).toBeGreaterThanOrEqual(0.3);
    expect(state.tick - hitTick).toBe(frames(TUNE.respawnDelay));

    expect(state.player.x).toBe(LEVEL.vent.respawnX);
    expect(feet(state, TUNE)).toBe(LEVEL.floorY);
    const zone = LEVEL.vent.waitZone;
    expect(state.player.x).toBeGreaterThanOrEqual(zone.x);
    expect(state.player.x + W).toBeLessThanOrEqual(zone.x + zone.w);

    expect(state.vent.phase).toBe('safe');
    expect(state.vent.t).toBe(0);
    // The next danger is a full safe phase plus a full warning away.
    const before = state.tick;
    run(state, LEVEL, TUNE, CYCLE, () => ({}), (s) => s.vent.phase === 'active');
    expect(state.tick - before).toBe(LEN.safe + LEN.warn);
  });

  it('a direction held through the hit moves the player as soon as control returns', () => {
    const state = onVent();
    run(state, LEVEL, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
    run(state, LEVEL, TUNE, 120, () => ({ dir: 1 }), (s) => s.mode === 'play');
    expect(state.player.vx).toBe(0);
    run(state, LEVEL, TUNE, 1, () => ({ dir: 1 }));
    expect(state.player.vx).toBeGreaterThan(0);
    expect(state.player.x).toBeGreaterThan(LEVEL.vent.respawnX);
    // And holding it straight through clears the vent before it fires again.
    run(state, LEVEL, TUNE, 240, () => ({ dir: 1 }), (s) => s.player.x > LEVEL.vent.x + LEVEL.vent.w + 8);
    expect(state.run.hits).toBe(1);
    expect(state.mode).toBe('play');
  });

  it('jump presses made during the hit pause are discarded', () => {
    for (const pressOffset of [0, 1, 10, frames(TUNE.respawnDelay) - 2, frames(TUNE.respawnDelay) - 1]) {
      const state = onVent();
      run(state, LEVEL, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
      let jumped = false;
      run(
        state,
        LEVEL,
        TUNE,
        frames(TUNE.respawnDelay) + 30,
        (i) => ({ jumpPressed: i === pressOffset, jumpHeld: i >= pressOffset }),
        (s) => {
          if (s.events.includes('jump')) jumped = true;
          return false;
        },
      );
      expect(jumped, `press ${pressOffset} steps into the pause`).toBe(false);
      expect(state.player.grounded).toBe(true);
    }
  });

  it('a jump buffered just before the hit does not fire after the retry', () => {
    // Fall into the active plume with a jump pressed on the way down.
    const state = onVent();
    state.vent.phase = 'active';
    state.vent.t = 0;
    state.player.y -= LEVEL.vent.plumeHeight + 12;
    state.player.grounded = false;
    state.player.coyote = 0;
    let jumped = false;
    run(state, LEVEL, TUNE, 90, (i) => ({ jumpPressed: i === 0, jumpHeld: true }), (s) => {
      if (s.events.includes('jump')) jumped = true;
      return false;
    });
    expect(state.run.hits).toBe(1);
    expect(state.mode).toBe('play');
    expect(jumped).toBe(false);
  });

  it('a fresh press after the retry jumps normally', () => {
    const state = onVent();
    run(state, LEVEL, TUNE, CYCLE, () => ({}), (s) => s.mode === 'hit');
    run(state, LEVEL, TUNE, 120, () => ({}), (s) => s.mode === 'play');
    run(state, LEVEL, TUNE, 1, () => ({ jumpPressed: true, jumpHeld: true }));
    expect(state.events).toContain('jump');
  });

  it('retries are repeatable: three hits in a row each reset the same way', () => {
    const state = onVent();
    for (let n = 1; n <= 3; n++) {
      state.player.x = LEVEL.vent.x + LEVEL.vent.w / 2 - W / 2;
      run(state, LEVEL, TUNE, CYCLE + 5, () => ({}), (s) => s.mode === 'hit');
      expect(state.run.hits).toBe(n);
      run(state, LEVEL, TUNE, 120, () => ({}), (s) => s.mode === 'play');
      expect(state.player.x).toBe(LEVEL.vent.respawnX);
      expect(state.vent).toEqual({ phase: 'safe', t: 0 });
    }
  });
});
