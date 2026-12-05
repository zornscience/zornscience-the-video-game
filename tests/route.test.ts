import { describe, expect, it } from 'vitest';
import { LEVEL, solidById, type Level } from '../src/level';
import { measureBonkedJump, measureJump, measureReach } from '../src/measure';
import { createState, step, type SimInput, type SimState } from '../src/sim';
import { TUNE, type Tunables } from '../src/tunables';
import { feet } from './helpers';

const W = TUNE.playerWidth;
const H = TUNE.playerHeight;

interface Bot {
  (state: SimState, level: Level, tune: Tunables): SimInput;
}

function overlapsAnySolid(state: SimState, level: Level): boolean {
  const p = state.player;
  return level.solids.some(
    (s) => p.x < s.x + s.w && p.x + W > s.x && p.y < s.y + s.h && p.y + H > s.y,
  );
}

function play(bot: Bot, maxSeconds: number) {
  const state = createState(LEVEL, TUNE);
  let everInsideSolid = false;
  let minTop = Infinity;
  for (let i = 0; i < maxSeconds * 60 && state.mode !== 'cleared'; i++) {
    step(state, bot(state, LEVEL, TUNE), LEVEL, TUNE);
    if (overlapsAnySolid(state, LEVEL)) everInsideSolid = true;
    minTop = Math.min(minTop, state.player.y);
  }
  return { state, everInsideSolid, minTop, seconds: state.run.ticks / 60 };
}

/**
 * A plain player: holds Right, and holds Jump whenever a step is in the way.
 * Jumps at the lip of the counter to cross to the shelf. With `patient` it
 * waits in the marked area until the vent has just gone flat.
 */
function makeBot(options: { patient: boolean; stopBeforeJumps: boolean }): Bot {
  let jumpHeld = false;
  let blockedFor = 0;
  let waiting = options.patient;
  let settle = 0;
  return (state, level, tune) => {
    const p = state.player;
    const counter = solidById(level, 'counter');
    const zone = level.vent.waitZone;
    let dir: -1 | 0 | 1 = 1;
    let wantJump = false;

    // Wait for the vent inside the marked area.
    const inZone = p.x >= zone.x && p.x + tune.playerWidth <= zone.x + zone.w && p.grounded;
    if (waiting && inZone) {
      dir = 0;
      if (state.vent.phase === 'safe' && state.vent.t <= 6 && p.vx === 0) waiting = false;
    }

    const blocked = p.grounded && p.vx === 0 && dir === 1 && state.tick > 2;
    blockedFor = blocked ? blockedFor + 1 : 0;
    if (blockedFor >= 2) wantJump = true;

    // Counter to shelf: jump from the lip.
    const onCounter = p.grounded && feet(state, tune) === counter.y;
    if (onCounter) {
      const lip = counter.x + counter.w;
      if (options.stopBeforeJumps) {
        // Walk to the lip, stop dead, then jump from a standstill.
        if (p.x + tune.playerWidth >= lip - 2) {
          if (settle < 12) {
            dir = 0;
            settle += 1;
          } else {
            wantJump = true;
          }
        }
      } else if (p.x + tune.playerWidth >= lip - 6) {
        wantJump = true;
      }
    } else {
      settle = 0;
    }

    const pressed = wantJump && !jumpHeld && p.grounded;
    if (pressed) jumpHeld = true;
    else if (jumpHeld && (p.grounded || p.vy > 0)) jumpHeld = false;
    return { dir, jumpHeld: jumpHeld || pressed, jumpPressed: pressed };
  };
}

describe('the route can be cleared', () => {
  it('a patient player clears it with no vent hits', () => {
    const r = play(makeBot({ patient: true, stopBeforeJumps: false }), 60);
    expect(r.state.mode).toBe('cleared');
    expect(r.state.run.hits).toBe(0);
    expect(r.everInsideSolid).toBe(false);
    expect(r.minTop).toBeGreaterThan(0);
    expect(r.seconds).toBeLessThan(30);
  });

  it('every jump works from a standstill: no running start is required', () => {
    const r = play(makeBot({ patient: true, stopBeforeJumps: true }), 60);
    expect(r.state.mode).toBe('cleared');
    expect(r.state.run.hits).toBe(0);
  });

  it('a player who never waits is hit at most once and still finishes', () => {
    const r = play(makeBot({ patient: false, stopBeforeJumps: false }), 60);
    expect(r.state.mode).toBe('cleared');
    expect(r.state.run.hits).toBeLessThanOrEqual(1);
  });

  it('holding Right from every possible vent timing never needs more than one retry', () => {
    // Start beside the waiting area at each step of the cycle and just run.
    let worst = 0;
    for (let offset = 0; offset < 180; offset++) {
      const state = createState(LEVEL, TUNE);
      state.player.x = LEVEL.vent.waitZone.x - 40;
      for (let i = 0; i < offset; i++) step(state, { dir: 0, jumpHeld: false, jumpPressed: false }, LEVEL, TUNE);
      for (let i = 0; i < 60 * 20 && state.mode !== 'cleared'; i++) {
        step(state, { dir: 1, jumpHeld: false, jumpPressed: false }, LEVEL, TUNE);
      }
      expect(state.mode).toBe('cleared');
      worst = Math.max(worst, state.run.hits);
    }
    expect(worst).toBeLessThanOrEqual(1);
  });

  it('missing the shelf is recoverable: from the gap, the counter is one jump away', () => {
    const counter = solidById(LEVEL, 'counter');
    const shelf = solidById(LEVEL, 'shelf');
    const state = createState(LEVEL, TUNE);
    state.player.x = (counter.x + counter.w + shelf.x) / 2 - W / 2;
    for (let i = 0; i < 90; i++) {
      const landed = i > 0 && state.player.grounded;
      step(state, { dir: landed ? 0 : -1, jumpHeld: true, jumpPressed: i === 0 }, LEVEL, TUNE);
    }
    expect(state.player.grounded).toBe(true);
    expect(feet(state, TUNE)).toBe(counter.y);
  });
});

describe('required jumps sit inside the measured envelope', () => {
  const full = measureJump(TUNE, Infinity).apex;
  const tap = measureJump(TUNE, 1).apex;
  const stool = solidById(LEVEL, 'stool');
  const table = solidById(LEVEL, 'table');
  const crate = solidById(LEVEL, 'crate');
  const counter = solidById(LEVEL, 'counter');
  const shelf = solidById(LEVEL, 'shelf');
  const ceiling = solidById(LEVEL, 'low-ceiling');

  const jumps = [
    { name: 'floor to stool', gap: 0, rise: stool.h },
    { name: 'stool to table', gap: table.x - (stool.x + stool.w), rise: table.h - stool.h },
    { name: 'floor to table', gap: 0, rise: table.h },
    { name: 'floor to crate', gap: 0, rise: crate.h },
    { name: 'floor to counter', gap: 0, rise: counter.h },
    { name: 'counter to shelf', gap: shelf.x - (counter.x + counter.w), rise: shelf.h - counter.h },
  ];

  for (const j of jumps) {
    it(`${j.name}: rise ${j.rise} px, gap ${j.gap} px`, () => {
      // At least one tile of spare height and one tile of spare standing reach.
      expect(full - j.rise).toBeGreaterThanOrEqual(16);
      expect(measureReach(TUNE, j.rise, 'standing') - j.gap).toBeGreaterThanOrEqual(16);
    });
  }

  it('the stool and the crate are cleared by the shortest tap', () => {
    expect(tap - stool.h).toBeGreaterThanOrEqual(8);
    expect(tap - crate.h).toBeGreaterThanOrEqual(8);
  });

  it('under the low ceiling a bonked jump still clears the crate', () => {
    const headroom = LEVEL.floorY - (ceiling.y + ceiling.h) - H;
    const bonked = measureBonkedJump(TUNE, headroom);
    expect(bonked.apex).toBe(headroom);
    expect(bonked.apex - crate.h).toBeGreaterThanOrEqual(16);
    // Standing on the crate still fits under the ceiling.
    expect(headroom - crate.h).toBeGreaterThanOrEqual(8);
  });

  it('the low ceiling cannot be climbed onto, and the shelf needs the counter', () => {
    const ceilingTop = LEVEL.floorY - ceiling.y;
    expect(ceilingTop - table.h).toBeGreaterThan(full);
    expect(shelf.h).toBeGreaterThan(full);
  });
});
