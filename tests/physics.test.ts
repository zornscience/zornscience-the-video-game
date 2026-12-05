import { describe, expect, it } from 'vitest';
import { measureJump, testLevel } from '../src/measure';
import { createState, feetAboveFloor, step } from '../src/sim';
import { TUNE, frames } from '../src/tunables';
import { run } from './helpers';

const BUFFER = frames(TUNE.jumpBuffer);
const COYOTE = frames(TUNE.coyoteTime);

describe('jump height', () => {
  it('a full held jump matches the tuned height and time to apex', () => {
    const full = measureJump(TUNE, Infinity);
    expect(full.apex).toBeGreaterThan(TUNE.jumpHeight - 0.5);
    expect(full.apex).toBeLessThanOrEqual(TUNE.jumpHeight + 0.01);
    expect(Math.abs(full.timeToApex - TUNE.timeToApex)).toBeLessThanOrEqual(1 / 60);
  });

  it('a tap is a short hop, well under half the full jump', () => {
    const tap = measureJump(TUNE, 1);
    expect(tap.apex).toBeGreaterThan(20);
    expect(tap.apex).toBeLessThan(TUNE.jumpHeight / 2);
  });

  it('press and release inside one step gives the same hop as a one-step tap', () => {
    expect(measureJump(TUNE, 0).apex).toBeCloseTo(measureJump(TUNE, 1).apex, 6);
  });

  it('holding longer never gives a lower jump', () => {
    let previous = 0;
    for (let hold = 0; hold <= 24; hold++) {
      const apex = measureJump(TUNE, hold).apex;
      expect(apex).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = apex;
    }
    expect(previous).toBeCloseTo(measureJump(TUNE, Infinity).apex, 6);
  });

  it('there is no second jump in the air', () => {
    const level = testLevel();
    const state = createState(level, TUNE);
    let jumps = 0;
    run(state, level, TUNE, 60, (i) => ({ jumpPressed: i === 0 || i === 12 || i === 25, jumpHeld: true }), (s) => {
      if (s.events.includes('jump')) jumps += 1;
      return s.player.grounded;
    });
    expect(jumps).toBe(1);
  });
});

/** Drop the player from `height` px and return the step on which it lands. */
function landingStep(height: number): number {
  const level = testLevel();
  const state = createState(level, TUNE);
  state.player.y -= height;
  state.player.grounded = false;
  state.player.coyote = 0;
  return run(state, level, TUNE, 300, () => ({}), (s) => s.player.grounded);
}

function dropWithPress(height: number, pressStep: number, releaseStep: number) {
  const level = testLevel();
  const state = createState(level, TUNE);
  state.player.y -= height;
  state.player.grounded = false;
  state.player.coyote = 0;
  let jumped = false;
  let landed = false;
  let apexAfterLanding = 0;
  for (let i = 1; i <= 300; i++) {
    step(
      state,
      { dir: 0, jumpPressed: i === pressStep, jumpHeld: i >= pressStep && i < releaseStep },
      level,
      TUNE,
    );
    if (state.events.includes('land')) {
      if (landed) break;
      landed = true;
    }
    if (landed && state.events.includes('jump')) jumped = true;
    if (jumped) apexAfterLanding = Math.max(apexAfterLanding, feetAboveFloor(state, level, TUNE));
    if (landed && !jumped && i > pressStep + 20) break;
  }
  return { jumped, apexAfterLanding };
}

describe('jump buffer', () => {
  const height = 60;
  const L = landingStep(height);

  it('a press up to the buffer length before landing still jumps', () => {
    for (let early = 1; early < BUFFER; early++) {
      expect(dropWithPress(height, L - early, 999).jumped, `pressed ${early} steps early`).toBe(true);
    }
  });

  it('a press earlier than the buffer is forgotten', () => {
    expect(dropWithPress(height, L - BUFFER, 999).jumped).toBe(false);
    expect(dropWithPress(height, L - BUFFER - 3, 999).jumped).toBe(false);
  });

  it('a buffered press still held at landing gives the full jump', () => {
    const r = dropWithPress(height, L - 4, 999);
    expect(r.jumped).toBe(true);
    expect(r.apexAfterLanding).toBeCloseTo(measureJump(TUNE, Infinity).apex, 6);
  });

  it('a buffered press released before landing gives the short hop', () => {
    const tap = measureJump(TUNE, 1).apex;
    for (const [press, release] of [
      [L - 4, L - 2],
      [L - 5, L - 4],
      [L - 2, L - 1],
      [L - 1, L],
    ] as const) {
      const r = dropWithPress(height, press, release);
      expect(r.jumped, `press ${press} release ${release}`).toBe(true);
      expect(r.apexAfterLanding).toBeCloseTo(tap, 6);
    }
  });
});

describe('coyote time', () => {
  // Platform ends at x = 300. Walk right off it.
  const level = testLevel([{ id: 'ledge', kind: 'counter', x: 0, y: 160, w: 300, h: 64 }]);

  function walkOff(pressAfterLeaving: number) {
    const state = createState(level, TUNE);
    state.player.x = 240;
    state.player.y = 160 - TUNE.playerHeight;
    let leftAt = -1;
    let jumped = false;
    for (let i = 1; i <= 200; i++) {
      const press = leftAt > 0 && i === leftAt + pressAfterLeaving;
      step(state, { dir: 1, jumpPressed: press, jumpHeld: press }, level, TUNE);
      if (leftAt < 0 && !state.player.grounded) leftAt = i;
      if (state.events.includes('jump')) jumped = true;
      if (leftAt > 0 && i > leftAt + pressAfterLeaving + 2) break;
    }
    return jumped;
  }

  it('a jump still starts for the coyote window after walking off a ledge', () => {
    for (let late = 1; late <= COYOTE; late++) {
      expect(walkOff(late), `pressed ${late} steps after leaving`).toBe(true);
    }
  });

  it('a jump after the coyote window does nothing', () => {
    expect(walkOff(COYOTE + 1)).toBe(false);
    expect(walkOff(COYOTE + 5)).toBe(false);
  });

  it('coyote time is not available after a real jump', () => {
    const flat = testLevel();
    const state = createState(flat, TUNE);
    let jumps = 0;
    run(state, flat, TUNE, 40, (i) => ({ jumpPressed: i === 0 || i === 2, jumpHeld: true }), (s) => {
      if (s.events.includes('jump')) jumps += 1;
      return false;
    });
    expect(jumps).toBe(1);
  });
});

describe('horizontal movement', () => {
  it('reaches top speed and never exceeds it', () => {
    const level = testLevel();
    const state = createState(level, TUNE);
    let top = 0;
    run(state, level, TUNE, 120, () => ({ dir: 1 }), (s) => {
      top = Math.max(top, Math.abs(s.player.vx));
      return false;
    });
    expect(top).toBeCloseTo(TUNE.maxSpeed, 6);
  });

  it('stops within a few pixels when the direction is released', () => {
    const level = testLevel();
    const state = createState(level, TUNE);
    run(state, level, TUNE, 60, () => ({ dir: 1 }));
    const x = state.player.x;
    run(state, level, TUNE, 60);
    expect(state.player.vx).toBe(0);
    expect(state.player.x - x).toBeLessThan(8);
  });
});
