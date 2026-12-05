import { describe, expect, it } from 'vitest';
import { LEVEL, solidById } from '../src/level';
import { createState, feetAboveFloor } from '../src/sim';
import { TUNE, VIEW } from '../src/tunables';
import { feet, run } from './helpers';

const W = TUNE.playerWidth;
const H = TUNE.playerHeight;

function at(x: number, feetY: number = LEVEL.floorY) {
  const state = createState(LEVEL, TUNE);
  state.player.x = x;
  state.player.y = feetY - H;
  return state;
}

describe('solid collisions on the route', () => {
  it('standing still stays exactly on the floor', () => {
    const state = createState(LEVEL, TUNE);
    const { x, y } = state.player;
    run(state, LEVEL, TUNE, 240);
    expect(state.player.x).toBe(x);
    expect(state.player.y).toBe(y);
    expect(state.player.grounded).toBe(true);
    expect(feet(state, TUNE)).toBe(LEVEL.floorY);
  });

  it('the left wall stops the player at the edge of the level', () => {
    const state = createState(LEVEL, TUNE);
    run(state, LEVEL, TUNE, 180, () => ({ dir: -1 }));
    expect(state.player.x).toBe(0);
    expect(state.player.vx).toBe(0);
  });

  it('walking without jumping is blocked by the stool', () => {
    const state = createState(LEVEL, TUNE);
    const stool = solidById(LEVEL, 'stool');
    run(state, LEVEL, TUNE, 300, () => ({ dir: 1 }));
    expect(state.player.x + W).toBe(stool.x);
    expect(state.player.vx).toBe(0);
    expect(state.player.grounded).toBe(true);
  });

  it('a jump lands on top of the stool, flush with its surface', () => {
    const stool = solidById(LEVEL, 'stool');
    const state = at(stool.x - W);
    run(state, LEVEL, TUNE, 90, (i) => ({ dir: i < 12 ? 1 : 0, jumpPressed: i === 0, jumpHeld: i < 3 }));
    expect(state.player.grounded).toBe(true);
    expect(feet(state, TUNE)).toBe(stool.y);
    expect(state.player.x + W).toBeGreaterThan(stool.x);
  });

  it('the low ceiling stops a full jump at exactly the headroom', () => {
    const ceiling = solidById(LEVEL, 'low-ceiling');
    const headroom = LEVEL.floorY - (ceiling.y + ceiling.h) - H;
    const state = at(ceiling.x + 8);
    let maxRise = 0;
    let bonked = false;
    let minTop = Infinity;
    run(state, LEVEL, TUNE, 120, (i) => ({ jumpPressed: i === 0, jumpHeld: true }), (s) => {
      maxRise = Math.max(maxRise, feetAboveFloor(s, LEVEL, TUNE));
      minTop = Math.min(minTop, s.player.y);
      if (s.events.includes('bonk')) bonked = true;
      return false;
    });
    expect(bonked).toBe(true);
    expect(maxRise).toBe(headroom);
    expect(minTop).toBe(ceiling.y + ceiling.h);
    expect(state.player.grounded).toBe(true);
    expect(feet(state, TUNE)).toBe(LEVEL.floorY);
  });

  it('the side of the shelf unit cannot be entered from the floor', () => {
    const shelf = solidById(LEVEL, 'shelf');
    const state = at(shelf.x - W - 40);
    let maxRight = 0;
    run(state, LEVEL, TUNE, 300, (i) => ({ dir: 1, jumpPressed: i < 200 && i % 50 === 10, jumpHeld: true }), (s) => {
      maxRight = Math.max(maxRight, s.player.x + W);
      return false;
    });
    expect(maxRight).toBe(shelf.x);
    expect(feet(state, TUNE)).toBe(LEVEL.floorY);
  });

  it('a fall at terminal speed lands on the shelf instead of passing through', () => {
    const shelf = solidById(LEVEL, 'shelf');
    const state = at(shelf.x + 20, shelf.y - 2000);
    state.player.grounded = false;
    state.player.coyote = 0;
    state.player.vy = TUNE.maxFallSpeed;
    run(state, LEVEL, TUNE, 600, () => ({}), (s) => s.player.grounded);
    expect(state.player.grounded).toBe(true);
    expect(feet(state, TUNE)).toBe(shelf.y);
  });

  it('a full jump from the highest surface stays inside the view', () => {
    const shelf = solidById(LEVEL, 'shelf');
    const state = at(shelf.x + 20, shelf.y);
    let minTop = Infinity;
    run(state, LEVEL, TUNE, 60, (i) => ({ jumpPressed: i === 0, jumpHeld: true }), (s) => {
      minTop = Math.min(minTop, s.player.y);
      return false;
    });
    expect(minTop).toBeGreaterThan(8);
    expect(LEVEL.height).toBe(VIEW.height);
  });
});
