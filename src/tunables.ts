// Every number a designer is likely to tune lives in this file or in level.ts.
// Times are in seconds, distances in logical pixels (480 x 270 view).

export const SIM_HZ = 60;
export const DT = 1 / SIM_HZ;

export const VIEW = {
  width: 480,
  height: 270,
  tile: 16,
} as const;

export interface Tunables {
  // Horizontal movement
  maxSpeed: number; // px/s
  groundAccel: number; // px/s^2 while a direction is held on the ground
  groundDecel: number; // px/s^2 with no direction held on the ground
  airAccel: number; // px/s^2 while a direction is held in the air
  airDecel: number; // px/s^2 with no direction held in the air

  // Jump. Gravity and launch speed are derived from height and time to apex.
  jumpHeight: number; // px, full held jump
  timeToApex: number; // s, full held jump
  jumpCutSpeed: number; // px/s, upward speed kept after an early release
  minJumpTime: number; // s of full-speed rise every jump gets, however short the tap
  maxFallSpeed: number; // px/s
  coyoteTime: number; // s after leaving a ledge when a jump still starts
  jumpBuffer: number; // s before landing when a press is remembered

  // Player collision box
  playerWidth: number;
  playerHeight: number;

  // Vent cycle
  ventSafe: number; // s
  ventWarn: number; // s
  ventActive: number; // s

  // After a wipeout, control returns this many seconds later.
  respawnDelay: number;

  // Life bar. A hit costs one segment; the last one is a wipeout.
  health: number; // segments in a full bar
  hurtRecovery: number; // s of protection after losing a segment
  hurtFlinch: number; // s the hit pose shows
  hurtPop: number; // px/s upward when a hit lands
  hurtPush: number; // px/s away from whatever hit him

  // Bunsen burner: the same safe-warn-active cycle as a vent, on a table top.
  burnerSafe: number; // s
  burnerWarn: number; // s
  burnerActive: number; // s
  burnerFlameWidth: number;
  burnerFlameHeight: number;

  // Staticling: walks back and forth along its surface. Landing on it grounds it.
  staticWidth: number;
  staticHeight: number;
  staticSpeed: number; // px/s
  stompBounce: number; // px/s upward after landing on one

  // Spill: a puddle on the floor that hurts feet standing in it.
  spillDepth: number; // px of the damaging strip above the floor

  // Runaway Projector
  projectorRoll: number; // s of patrol before it can cue again
  projectorWarn: number; // s leaning back with the focus cone showing
  projectorRecover: number; // s stopped after a charge
  projectorRollSpeed: number; // px/s
  projectorChargeSpeed: number; // px/s
  projectorRange: number; // forward sight range in px
  projectorRearRange: number; // shorter range for turning to face the player
  projectorRise: number; // highest perch from which a player can bait a charge
  projectorChargeReach: number; // maximum distance the body can travel in one charge
  projectorVentDelay: number; // s after a charge before paired grilles can resume
  projectorWidth: number;
  projectorHeight: number;

  // Locker door: the same safe-warn-active cycle as a vent. Open, it stands out
  // beside its locker: its top can be stood on, and the rest of it hurts. The
  // size is the sprite pack's open door.
  doorSafe: number; // s shut
  doorWarn: number; // s rattling
  doorOpen: number; // s swung out
  doorWidth: number;
  doorHeight: number;

  // Book cart: rolls back and forth along its lane. Its top can be stood on; its sides bump.
  // The size is the sprite pack's cart: the shelves and the books on them.
  bookCartSpeed: number; // px/s
  bookCartWidth: number;
  bookCartHeight: number;
  riderGather: number; // s of warning before a Staticling that boards a cart can hurt

  // Lifts: platforms that travel between two stops, waiting at each.
  liftSpeed: number; // px/s
  liftDwell: number; // s at each stop
  bleacherCycle: readonly number[]; // s in each phase: retracted, cue, half out, fully out, half out again
  championCycle: readonly number[]; // s in each phase: dry, damp, flop, folded, drying

  // Tray belts (Level 4)
  beltSpeed: number; // px/s a tray belt carries him, and a tray
  trayWidth: number;
  trayHeight: number;
  trayAway: number; // s a tray is out of sight between two trips along its belt

  // Paper bursts (Level 5): the same safe-warn-active cycle as a vent, fired sideways out of a copier.
  jetSafe: number; // s
  jetWarn: number; // s
  jetActive: number; // s
  jetRecover: number; // s the spent sheets drift down after a burst (they hurt nothing)

  // The jammed copier (Level 5): it rolls about, stands, and fires its bursts (jetWarn, jetActive) at random.
  roamSpeed: number; // px/s while it rolls
  roamWait: readonly [number, number]; // s it stands at a stop, shortest and longest
  roamSafe: readonly [number, number]; // s between one burst and the next warning, shortest and longest
  roamFirstSafe: number; // s before its first warning in an attempt
  roamShake: number; // s it shudders after a landing: it stands still, and its next burst waits at least roamSafe[0] more
  knockUp: number; // px/s upward a landing on it throws him
  knockSpeed: number; // px/s sideways, away from the platform
  knockLock: number; // s his Left and Right do nothing while he is thrown

  // Stop-start file carts (Level 5): a cart with a dwell stops at each end of its patrol.
  cartDwell: number; // s stopped at each end
  cartCue: number; // s at the end of each stop when its lamp and rattle say it is about to go

  // Ball launchers (Level 6). A ball's place is a formula of the clock: no physics, nothing to reset.
  ballSize: number; // px, the hurt box is this square
  ballHeight: number; // px from the floor to the ball's lower edge at the top of each arc
  ballBounce: number; // s from one floor contact to the next
  ballFlight: number; // s from the barrel to the bin: half an arc down from the barrel, then whole arcs, the last one ending in the bin
  ballSpeed: number; // px/s sideways
  ballPeriod: number; // s between shots; at most one ball per launcher is in the air, and none for the last ballPeriod - ballFlight
  ballWarn: number; // s the launcher's amber triangle shows before a shot, and a reticle lights before its landing

  // Drop flats and lighting booms (Level 7). A flat's cycle: up, cue, drop, down, winch.
  flatCycle: readonly number[]; // s in each phase
  flatWidth: number; // px, its painted panel: what hurts
  flatHeight: number;
  flatUp: number; // px from the stage to its lower edge while it is up
  boomSpeed: number; // px/s along its catwalk
  boomWidth: number; // px, the whole rig as drawn
  boomHeight: number;

  // Staticlings that drop through the ceiling
  dropCue: number; // s the ceiling tile rattles before it lets go
  dropGravity: number; // px/s^2 while it falls

  // Countdown levels
  noticeTime: number; // s before the bell when the announcement is made
  rushTime: number; // s before the bell when the late rush starts

  // Pickups and rules
  goggleRecovery: number; // s of protection after the goggles absorb a hit
  coffeeTime: number; // s of extra speed
  coffeeSpeed: number; // px/s top speed while it lasts
  startLives: number; // extra lives in reserve at the start of an attempt
  atomPoints: number;
  atomsPerLife: number;
  maxLives: number; // extra lives in reserve never go above this; a milestone at the cap pays lifeBonus points instead
  lifeBonus: number;
  atomHalf: number; // half-size of an atom's pickup box, px
  bellTime: number; // s of active play before the tardy bell rings on its own

  // Camera
  cameraDeadZone: number; // px, half-width around the look target
  cameraLookAhead: number; // px ahead of the facing direction
  cameraLookSpeed: number; // px/s, how fast the look-ahead swings around
  cameraMaxSpeed: number; // px/s, cap on camera travel
  cameraRiseSpeed: number; // px/s, how fast the view follows him up or down in a tall room
  cameraHeadroom: number; // px kept clear above his head in a tall room
}

export const TUNE: Tunables = {
  maxSpeed: 160,
  groundAccel: 2000,
  groundDecel: 2400,
  airAccel: 1600,
  airDecel: 1200,

  jumpHeight: 68,
  timeToApex: 0.34,
  jumpCutSpeed: 140,
  minJumpTime: 0.05,
  maxFallSpeed: 520,
  coyoteTime: 0.1,
  jumpBuffer: 0.117,

  playerWidth: 20,
  playerHeight: 58,

  ventSafe: 1.4,
  ventWarn: 0.65,
  ventActive: 0.95,

  respawnDelay: 0.5,

  health: 3,
  hurtRecovery: 1.5,
  hurtFlinch: 0.3,
  hurtPop: 150,
  hurtPush: 110,

  burnerSafe: 1.3,
  burnerWarn: 0.6,
  burnerActive: 0.8,
  burnerFlameWidth: 10,
  burnerFlameHeight: 40,

  staticWidth: 18,
  staticHeight: 16,
  staticSpeed: 34,
  stompBounce: 250,

  spillDepth: 3,

  projectorRoll: 0.3,
  projectorWarn: 0.55,
  projectorRecover: 1.35,
  projectorRollSpeed: 40,
  projectorChargeSpeed: 260,
  projectorRange: 152,
  projectorRearRange: 96,
  projectorRise: 48,
  projectorChargeReach: 160,
  projectorVentDelay: 0.6,
  projectorWidth: 28,
  projectorHeight: 26,

  doorSafe: 1.6,
  doorWarn: 0.7,
  doorOpen: 0.9,
  doorWidth: 13,
  doorHeight: 36,

  bookCartSpeed: 60,
  bookCartWidth: 32,
  bookCartHeight: 32,
  riderGather: 1.2,

  liftSpeed: 80,
  liftDwell: 1.3,
  bleacherCycle: [1.6, 0.7, 0.25, 2.2, 0.25],
  championCycle: [2.3, 0.7, 0.5, 1.2, 0.8],

  beltSpeed: 60,
  trayWidth: 28,
  trayHeight: 6,
  trayAway: 1.6,

  jetSafe: 1.5,
  jetWarn: 0.75,
  jetActive: 0.95,
  jetRecover: 0.5,

  roamSpeed: 84,
  roamWait: [0.5, 1.3],
  roamSafe: [1.1, 2.6],
  roamFirstSafe: 2.2,
  roamShake: 0.4,
  knockUp: 330,
  knockSpeed: 190,
  knockLock: 0.35,

  cartDwell: 0.8,
  cartCue: 0.6,

  ballSize: 16,
  ballHeight: 112,
  ballBounce: 1.0,
  ballFlight: 2.5,
  ballSpeed: 128,
  ballPeriod: 3.0,
  ballWarn: 0.6,

  flatCycle: [1.5, 0.7, 0.25, 0.7, 0.45],
  flatWidth: 80,
  flatHeight: 41.5,
  flatUp: 96,
  boomSpeed: 80,
  boomWidth: 54,
  boomHeight: 32,

  dropCue: 0.45,
  dropGravity: 900,

  noticeTime: 60,
  rushTime: 25,

  goggleRecovery: 1.0,
  coffeeTime: 6,
  coffeeSpeed: 210,
  startLives: 3,
  atomPoints: 100,
  atomsPerLife: 100, // Nick, Dec 11: a running count across the levels; every 100 atoms is an extra life
  maxLives: 9,
  lifeBonus: 500,
  atomHalf: 6,
  bellTime: 180,

  cameraDeadZone: 24,
  cameraLookAhead: 56,
  cameraLookSpeed: 140,
  cameraMaxSpeed: 420,
  cameraRiseSpeed: 300,
  cameraHeadroom: 24,
};

export function gravity(t: Tunables): number {
  return (2 * t.jumpHeight) / (t.timeToApex * t.timeToApex);
}

export function jumpSpeed(t: Tunables): number {
  return (2 * t.jumpHeight) / t.timeToApex;
}

export function frames(seconds: number): number {
  return Math.max(1, Math.round(seconds * SIM_HZ));
}
