import { describe, expect, it } from 'vitest';
import { InputState, actionForKey } from '../src/input';
import { measureJump, testLevel } from '../src/measure';
import { createState, feetAboveFloor, step } from '../src/sim';
import { TUNE } from '../src/tunables';

describe('key mapping', () => {
  it('maps only the three gameplay actions', () => {
    expect(actionForKey('ArrowLeft')).toBe('left');
    expect(actionForKey('KeyA')).toBe('left');
    expect(actionForKey('ArrowRight')).toBe('right');
    expect(actionForKey('KeyD')).toBe('right');
    expect(actionForKey('Space')).toBe('jump');
    expect(actionForKey('KeyW')).toBe('jump');
    expect(actionForKey('ArrowUp')).toBe('jump');
    expect(actionForKey('ArrowDown')).toBeUndefined();
    expect(actionForKey('KeyS')).toBeUndefined();
    expect(actionForKey('ShiftLeft')).toBeUndefined();
  });
});

describe('independent pointers', () => {
  it('a direction and jump can be held together by two touches', () => {
    const input = new InputState();
    input.pointerDown(11, 'right');
    input.pointerDown(12, 'jump');
    expect(input.dir).toBe(1);
    expect(input.isHeld('jump')).toBe(true);
  });

  it('releasing jump leaves the direction held, and the reverse', () => {
    const input = new InputState();
    input.pointerDown(11, 'right');
    input.pointerDown(12, 'jump');
    input.pointerUp(12);
    expect(input.dir).toBe(1);
    expect(input.isHeld('jump')).toBe(false);

    input.pointerDown(13, 'jump');
    input.pointerUp(11);
    expect(input.dir).toBe(0);
    expect(input.isHeld('jump')).toBe(true);
  });

  it('a cancelled pointer releases only its own control', () => {
    const input = new InputState();
    input.pointerDown(1, 'left');
    input.pointerDown(2, 'jump');
    input.pointerUp(1); // pointercancel is routed to the same call
    expect(input.dir).toBe(0);
    expect(input.isHeld('jump')).toBe(true);
    input.pointerUp(2);
    expect(input.isHeld('jump')).toBe(false);
  });

  it('releasing an unknown pointer changes nothing', () => {
    const input = new InputState();
    input.pointerDown(1, 'right');
    input.pointerUp(99);
    expect(input.dir).toBe(1);
  });

  it('sliding one thumb from Left to Right switches direction without touching jump', () => {
    const input = new InputState();
    input.pointerDown(1, 'left');
    input.pointerDown(2, 'jump');
    input.takeJumpPress();
    input.pointerMove(1, 'right');
    expect(input.dir).toBe(1);
    expect(input.isHeld('left')).toBe(false);
    expect(input.isHeld('jump')).toBe(true);
    expect(input.takeJumpPress()).toBe(false);
  });

  it('two jump touches: lifting one keeps jump held', () => {
    const input = new InputState();
    input.pointerDown(1, 'jump');
    input.pointerDown(2, 'jump');
    input.pointerUp(1);
    expect(input.isHeld('jump')).toBe(true);
    input.pointerUp(2);
    expect(input.isHeld('jump')).toBe(false);
  });
});

describe('jump presses', () => {
  it('one press is reported exactly once', () => {
    const input = new InputState();
    input.keyDown('Space');
    expect(input.takeJumpPress()).toBe(true);
    expect(input.takeJumpPress()).toBe(false);
    expect(input.isHeld('jump')).toBe(true);
  });

  it('key auto-repeat is not a new press', () => {
    const input = new InputState();
    input.keyDown('Space');
    input.takeJumpPress();
    input.keyDown('Space', true);
    input.keyDown('Space'); // duplicate keydown without the repeat flag
    expect(input.takeJumpPress()).toBe(false);
  });

  it('a touch jump while a jump key is held counts as a fresh press', () => {
    const input = new InputState();
    input.keyDown('KeyW');
    input.takeJumpPress();
    input.pointerDown(5, 'jump');
    expect(input.takeJumpPress()).toBe(true);
  });

  it('a tap that starts and ends between two steps is still seen', () => {
    const input = new InputState();
    input.pointerDown(5, 'jump');
    input.pointerUp(5);
    const sample = input.sample();
    expect(sample.jumpPressed).toBe(true);
    expect(sample.jumpHeld).toBe(false);
  });
});

describe('direction priority', () => {
  it('the newest direction wins while both are held, and the older one returns', () => {
    const input = new InputState();
    input.keyDown('ArrowLeft');
    input.keyDown('ArrowRight');
    expect(input.dir).toBe(1);
    input.keyUp('ArrowRight');
    expect(input.dir).toBe(-1);
    input.keyDown('KeyD');
    input.keyDown('KeyA');
    expect(input.dir).toBe(-1);
  });

  it('three overlapping presses: releasing the newest falls back to the newest still held', () => {
    // Regression: A, then D, then Left Arrow; release Left Arrow. D is now the
    // newest held direction, so the answer is right, not a stale left.
    const input = new InputState();
    input.keyDown('KeyA');
    expect(input.dir).toBe(-1);
    input.keyDown('KeyD');
    expect(input.dir).toBe(1);
    input.keyDown('ArrowLeft');
    expect(input.dir).toBe(-1);
    input.keyUp('ArrowLeft');
    expect(input.dir).toBe(1);
    input.keyUp('KeyD');
    expect(input.dir).toBe(-1);
    input.keyUp('KeyA');
    expect(input.dir).toBe(0);
  });

  it('three overlapping presses, mirrored and released out of order', () => {
    const input = new InputState();
    input.keyDown('KeyD');
    input.keyDown('KeyA');
    input.keyDown('ArrowRight');
    input.keyUp('KeyA'); // the middle press goes first
    expect(input.dir).toBe(1);
    input.keyUp('ArrowRight');
    expect(input.dir).toBe(1); // D is still down
    input.keyUp('KeyD');
    expect(input.dir).toBe(0);
  });

  it('press order is shared between keys and touches', () => {
    const input = new InputState();
    input.keyDown('KeyA');
    input.pointerDown(1, 'right');
    input.keyDown('ArrowLeft');
    expect(input.dir).toBe(-1);
    input.keyUp('ArrowLeft');
    expect(input.dir).toBe(1); // the touch is newer than A
    input.pointerUp(1);
    expect(input.dir).toBe(-1);

    input.pointerDown(2, 'right');
    input.pointerDown(3, 'left');
    input.keyDown('KeyD');
    input.keyUp('KeyD');
    expect(input.dir).toBe(-1); // pointer 3 is newer than pointer 2 and A
    input.pointerUp(3); // cancel is routed here too
    expect(input.dir).toBe(1);
  });

  it('a thumb sliding to the other pad counts as a new press', () => {
    const input = new InputState();
    input.pointerDown(1, 'left');
    input.keyDown('KeyD');
    expect(input.dir).toBe(1);
    input.pointerMove(1, 'right');
    input.pointerMove(1, 'left'); // slid back: now the newest press
    expect(input.dir).toBe(-1);
    input.pointerUp(1);
    expect(input.dir).toBe(1);
  });

  it('jump presses never change the direction order', () => {
    const input = new InputState();
    input.keyDown('KeyA');
    input.keyDown('KeyD');
    input.keyDown('Space');
    input.pointerDown(9, 'jump');
    expect(input.dir).toBe(1);
    input.keyUp('KeyD');
    expect(input.dir).toBe(-1);
  });

  it('auto-repeat of an older key does not make it the newest', () => {
    const input = new InputState();
    input.keyDown('KeyA');
    input.keyDown('KeyD');
    input.keyDown('KeyA', true);
    input.keyDown('KeyA');
    expect(input.dir).toBe(1);
  });
});

describe('cleanup on focus loss', () => {
  it('clearAll drops every key, pointer and pending press', () => {
    const input = new InputState();
    input.keyDown('ArrowRight');
    input.keyDown('Space');
    input.pointerDown(1, 'left');
    input.pointerDown(2, 'jump');
    input.clearAll();
    expect(input.sample()).toEqual({ dir: 0, jumpHeld: false, jumpPressed: false });
  });

  it('stays cleared: repeats from a key still physically down do not re-press', () => {
    const input = new InputState();
    input.keyDown('ArrowRight');
    input.keyDown('Space');
    input.clearAll();
    for (let i = 0; i < 20; i++) {
      input.keyDown('ArrowRight', true);
      input.keyDown('Space', true);
    }
    expect(input.sample()).toEqual({ dir: 0, jumpHeld: false, jumpPressed: false });
  });

  it('stays cleared: moves from a touch that was down before the clear are ignored', () => {
    const input = new InputState();
    input.pointerDown(1, 'left');
    input.clearAll();
    input.pointerMove(1, 'right');
    input.pointerMove(1, 'left');
    expect(input.dir).toBe(0);
    input.pointerUp(1); // the late release is harmless
    expect(input.dir).toBe(0);
  });

  it('a fresh press after the clear works normally', () => {
    const input = new InputState();
    input.keyDown('ArrowRight');
    input.clearAll();
    input.keyUp('ArrowRight');
    input.keyDown('ArrowRight');
    expect(input.dir).toBe(1);
    input.pointerDown(3, 'jump');
    expect(input.sample().jumpPressed).toBe(true);
  });
});

describe('input driving the simulation', () => {
  it('hold Right with one touch, tap Jump with another: keeps running through a short hop', () => {
    const level = testLevel();
    const state = createState(level, TUNE);
    const input = new InputState();
    input.pointerDown(1, 'right');
    for (let i = 0; i < 30; i++) step(state, input.sample(), level, TUNE);
    expect(state.player.vx).toBe(TUNE.maxSpeed);

    input.pointerDown(2, 'jump');
    step(state, input.sample(), level, TUNE);
    input.pointerUp(2);
    let apex = 0;
    let minSpeed = Infinity;
    for (let i = 0; i < 60 && !state.player.grounded; i++) {
      step(state, input.sample(), level, TUNE);
      apex = Math.max(apex, feetAboveFloor(state, level, TUNE));
      minSpeed = Math.min(minSpeed, state.player.vx);
    }
    expect(apex).toBeCloseTo(measureJump(TUNE, 1).apex, 6);
    expect(minSpeed).toBe(TUNE.maxSpeed);
    expect(input.dir).toBe(1);

    // Cancel the direction touch: movement stops and stays stopped.
    input.pointerUp(1);
    for (let i = 0; i < 30; i++) step(state, input.sample(), level, TUNE);
    expect(state.player.vx).toBe(0);
  });
});
