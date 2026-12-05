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

  // After a vent hit, control returns this many seconds later.
  respawnDelay: number;

  // Camera
  cameraDeadZone: number; // px, half-width around the look target
  cameraLookAhead: number; // px ahead of the facing direction
  cameraLookSpeed: number; // px/s, how fast the look-ahead swings around
  cameraMaxSpeed: number; // px/s, cap on camera travel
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

  playerWidth: 14,
  playerHeight: 30,

  ventSafe: 1.4,
  ventWarn: 0.65,
  ventActive: 0.95,

  respawnDelay: 0.5,

  cameraDeadZone: 24,
  cameraLookAhead: 56,
  cameraLookSpeed: 140,
  cameraMaxSpeed: 420,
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
