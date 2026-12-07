// Jump measurements taken from the real 60 Hz simulation. Used by the tests
// and by `npm run measure`; nothing here runs in the game itself.

import type { Level, Solid } from './level';
import { NO_INPUT, createState, feetAboveFloor, step, type SimInput, type SimState } from './sim';
import { DT, type Tunables } from './tunables';

const FAR = 100000;

/** A bare test level: one floor plus any extra solids. No hazards, pickups, or exit in reach. */
export function testLevel(extra: Solid[] = [], floorY = 224, width = 4000): Level {
  return {
    id: 'lab',
    name: 'test',
    width,
    height: 270,
    top: 0,
    floorY,
    solids: [{ id: 'floor', kind: 'floor', x: -64, y: floorY, w: width + 128, h: 64 }, ...extra],
    spawn: { x: 64, y: floorY },
    startMat: { x: 0, y: floorY, w: 0, h: 0 },
    checkpoint: { x: FAR, spawnX: FAR },
    checkpoints: [{ x: FAR, spawnX: FAR }],
    burners: [],
    staticlings: [],
    spills: [],
    doors: [],
    bookCarts: [],
    lifts: [],
    ledges: [],
    countdown: false,
    bell: true,
    hall: null,
    galleria: null,
    vents: [],
    projectors: [],
    atoms: [],
    goggles: [],
    proteins: [],
    coffee: null,
    exit: { x: FAR * 2, y: floorY - 48, w: 32, h: 48 },
    beats: [0, width],
    captions: [],
    decor: {
      jokeBoard: { x: FAR * 3, y: 0, w: 0, h: 0 },
      jokeZone: { from: FAR * 3, to: FAR * 3, hold: FAR * 3 },
      eyePosters: [{ x: FAR * 3, y: 0, w: 0, h: 0 }, { x: FAR * 3, y: 0, w: 0, h: 0 }],
      candyJar: { x: FAR * 3, y: 0 },
      screen: { x: FAR * 3, y: 0, w: 0, h: 0 },
      scalpZone: { from: FAR * 3, to: FAR * 3 },
      pennant: { x: FAR * 3, y: 0 },
      brainBreak: { x: FAR * 3, y: 0, w: 0, h: 0 },
      blackBelt: { x: FAR * 3, y: 0, w: 0, h: 0 },
      doorways: [],
      prep: { from: FAR * 3, to: FAR * 3, hood: FAR * 3, printers: FAR * 3, chem: FAR * 3, pegs: FAR * 3, desk: FAR * 3 },
    },
  };
}

export interface JumpTrace {
  apex: number; // px above takeoff
  framesToApex: number;
  timeToApex: number; // s
  airFrames: number;
  airTime: number; // s
}

/**
 * Jump from a standstill on flat ground. `holdFrames` is how many steps the
 * button stays down, counting the press step; 0 means pressed and released
 * between two steps. Infinity is a full held jump.
 */
export function measureJump(tune: Tunables, holdFrames: number): JumpTrace {
  const level = testLevel();
  const state = createState(level, tune);
  let apex = 0;
  let framesToApex = 0;
  let airFrames = 0;
  for (let i = 0; i < 600; i++) {
    const input: SimInput = { dir: 0, jumpPressed: i === 0, jumpHeld: i < holdFrames };
    step(state, input, level, tune);
    const h = feetAboveFloor(state, level, tune);
    if (h > apex + 1e-9) {
      apex = h;
      framesToApex = i + 1;
    }
    if (state.player.grounded) {
      airFrames = i + 1;
      break;
    }
  }
  return { apex, framesToApex, timeToApex: framesToApex * DT, airFrames, airTime: airFrames * DT };
}

export type Takeoff = 'standing' | 'running' | 'runningLate';

const LEDGE = 600; // right edge of the takeoff platform
const TOP = 160; // takeoff surface height in the reach rig

function reachRig(gap: number, rise: number): Level {
  return testLevel(
    [
      { id: 'takeoff', kind: 'counter', x: 0, y: TOP, w: LEDGE, h: 400 },
      { id: 'landing', kind: 'ledge', x: LEDGE + gap, y: TOP - rise, w: 400, h: 400 + rise },
    ],
    500,
  );
}

function tryReach(tune: Tunables, gap: number, rise: number, takeoff: Takeoff): boolean {
  const level = reachRig(gap, rise);
  const state = createState(level, tune);
  const p = state.player;
  const place = (x: number): void => {
    p.x = x;
    p.y = TOP - tune.playerHeight;
    p.prevX = p.x;
    p.prevY = p.y;
  };

  let pressAt = 0;
  if (takeoff === 'standing') {
    place(LEDGE - tune.playerWidth); // right edge on the lip, at rest
  } else {
    place(LEDGE - 300);
    // Dry run with no jump to find the press step.
    const probe: SimState = structuredClone(state);
    let lastGrounded = 0;
    let firstAtLip = -1;
    for (let i = 0; i < 400; i++) {
      step(probe, { dir: 1, jumpHeld: false, jumpPressed: false }, level, tune);
      if (probe.player.grounded && probe.player.y + tune.playerHeight === TOP) lastGrounded = i + 1;
      if (firstAtLip < 0 && probe.player.x + tune.playerWidth >= LEDGE) firstAtLip = i + 1;
      if (!probe.player.grounded && probe.player.x > LEDGE) break;
    }
    // 'running': press on the first step after the leading edge reaches the lip.
    // 'runningLate': press on the last step the feet are still on the platform.
    pressAt = takeoff === 'running' ? firstAtLip : lastGrounded;
  }

  let launched = false;
  for (let i = 0; i < 400; i++) {
    const pressed = i === pressAt;
    step(state, { dir: 1, jumpHeld: i >= pressAt, jumpPressed: pressed }, level, tune);
    if (state.events.includes('jump')) launched = true;
    if (launched && p.grounded) {
      return p.y + tune.playerHeight === TOP - rise && p.x + tune.playerWidth > LEDGE + gap;
    }
  }
  return false;
}

/**
 * Widest gap (px between the takeoff lip and the near edge of the landing)
 * that still lands on a platform `rise` px above the takeoff surface.
 * Returns -1 when even a zero gap fails.
 */
export function measureReach(tune: Tunables, rise: number, takeoff: Takeoff): number {
  let best = -1;
  for (let gap = 0; gap <= 200; gap++) {
    if (tryReach(tune, gap, rise, takeoff)) best = gap;
    else if (best >= 0) break;
  }
  return best;
}

/** Highest rise in the air when a ceiling sits `headroom` px above the head. */
export function measureBonkedJump(tune: Tunables, headroom: number): JumpTrace {
  const floorY = 224;
  const level = testLevel(
    [{ id: 'ceiling', kind: 'wall', x: 0, y: floorY - tune.playerHeight - headroom - 64, w: 400, h: 64 }],
    floorY,
  );
  const state = createState(level, tune);
  let apex = 0;
  let framesToApex = 0;
  let airFrames = 0;
  for (let i = 0; i < 600; i++) {
    step(state, { dir: 0, jumpPressed: i === 0, jumpHeld: true }, level, tune);
    const h = feetAboveFloor(state, level, tune);
    if (h > apex + 1e-9) {
      apex = h;
      framesToApex = i + 1;
    }
    if (state.player.grounded) {
      airFrames = i + 1;
      break;
    }
  }
  return { apex, framesToApex, timeToApex: framesToApex * DT, airFrames, airTime: airFrames * DT };
}

export { NO_INPUT };
