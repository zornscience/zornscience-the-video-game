// What a level is made of, and Level 1, "The Demo Went Fine", laid out on the
// 16 px tile grid. Level 2 is in hall.ts and Level 3 in galleria.ts; levels.ts
// lists them in order.
// Edit the numbers in LAB to move or resize things. Horizontal positions and
// sizes are in tiles; "high" and "above" are tiles above the floor.

import type { StringKey } from './strings';
import { SIM_HZ, VIEW } from './tunables';

const T = VIEW.tile;

export type SolidKind = 'floor' | 'wall' | 'stool' | 'table' | 'counter' | 'ledge' | 'bench' | 'bin' | 'case' | 'locker' | 'planter' | 'pedestal' | 'deck' | 'barrier' | 'belt' | 'steel' | 'cabinet' | 'stack' | 'copier' | 'filer' | 'launcher' | 'scaffold' | 'steps' | 'island' | 'stone';
export type LevelId = 'lab' | 'hall' | 'galleria' | 'lunch' | 'office' | 'gym' | 'auditorium' | 'fieldhouse' | 'basement';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Solid extends Rect {
  id: string;
  kind: SolidKind;
}

export interface Caption {
  from: number; // px, player centre
  to: number;
  keys: StringKey; // shown to keyboard players
  touch: StringKey; // shown once a touch has been seen
  joke?: boolean; // show the Joke of the Day here instead
  rush?: StringKey; // shown instead once the late rush has started
  atOrBelow?: number; // a low caption only: shown while his feet are at or below this y
  takesOver?: readonly StringKey[]; // caption-lane messages that end when he gets here, so this hint is read in time
  locked?: StringKey; // shown instead while the exit is still locked (Level 5)
  lockedFor?: number; // with locked: shown only while this challenge target is still to do
  missing?: boolean; // with locked: names every challenge target still to do, and where
}

/** Wall art that takes part in a joke. Nothing here can be stood on or touched. */
export interface Decor {
  jokeBoard: Rect;
  jokeZone: { from: number; to: number; hold: number }; // px, player centre: where the joke is read, and how far on it stays up for its minimum time
  eyePosters: [Rect, Rect]; // the atom poster and the flask poster
  candyJar: Point; // bottom centre
  screen: Rect; // the pull-down projector screen
  scalpZone: { from: number; to: number };
  pennant: Point; // top centre
  brainBreak: Rect;
  blackBelt: Rect;
  /** The doorways between rooms, by their centre in px. He walks straight through; the wall over each is solid (doorwayHeads). */
  doorways: number[];
  /** The teacher prep area between the two classrooms: no windows or back counter, its own furniture along the wall. */
  prep: PrepDecor;
}

/** The prep area's wall furniture, by left edge in px. All of it is scenery. */
export interface PrepDecor {
  from: number;
  to: number;
  hood: number; // the fume hood, with the mini basketball hoop on its sash
  printers: number; // two 3D printer tents on a drawer cabinet
  chem: number; // the chemical storage door
  pegs: number; // the drying peg rack over the sink counter
  desk: number; // the teacher's desk, its wall shelves and chair
}

export interface VentDef {
  id: string;
  x: number;
  w: number;
  plumeHeight: number;
  offset: number; // seconds into the safe-warn-active cycle at the start of an attempt
  waitZone: Rect | null; // marked safe standing area, drawn on the floor
  baseY?: number; // the surface the grille is set into, when that is not the level's floor
  /**
   * A volley zone (Level 8): the same cycle over a mezzanine gap, but what hurts is the volleyball itself, lobbed
   * across the gap by a ball machine at its left lip while the zone is active (volleyBallRect), not the whole plume.
   */
  volley?: boolean;
}

export interface ProjectorDef {
  id: string;
  xMin: number; // the cart's body stays between xMin and xMax
  xMax: number;
  startX: number; // left edge of the parked cart
  dir: -1 | 1; // direction of its first charge
  wakeX: number; // the cart begins patrolling once the player enters the encounter
  pairedVents?: readonly string[]; // grilles that alternate with the cart
}

/** A Bunsen burner standing on a table or counter. Its flame comes and goes on a fixed cycle. */
export interface BurnerDef {
  id: string;
  x: number; // centre
  baseY: number; // the surface it stands on
  offset: number; // seconds into the safe-warn-active cycle at the start of an attempt
}

export type StaticlingThrow = 'stopper' | 'paper-plane' | 'meatball' | 'jello'; // the last two are the cafeteria's food fight

/** A Staticling walking back and forth along one surface. */
export interface StaticlingDef {
  id: string;
  y: number; // the surface it walks on
  xMin: number; // its body stays between xMin and xMax
  xMax: number;
  startX: number; // left edge at the start of an attempt
  dir: -1 | 1;
  speed?: number; // px/s; tune.staticSpeed when unset (the gym's runners are faster)
  throws?: StaticlingThrow;
  /**
   * A Staticling that is not there at the start. When his centre first reaches
   * `trigger` (px), a ceiling tile over its `startX` rattles for `tune.dropCue`,
   * then it drops from `from` (the y of its feet as it leaves the ceiling) to
   * its surface `y`, and walks its beat from there like any other.
   */
  drop?: { from: number; trigger: number; portal: boolean }; // portal: it comes out of a static portal in midair, not a ceiling tile
}

/** A puddle on the floor. */
export interface SpillDef {
  id: string;
  x: number;
  w: number;
}

/**
 * A free-standing locker. Its body is furniture (a solid with the same id in
 * `solids`); its door swings out to the right of the body on a fixed cycle.
 */
export interface LockerDoorDef {
  id: string;
  x: number; // left edge of the locker's body
  offset: number; // seconds into the shut-rattle-open cycle at the start of an attempt
}

/** The locker's body, in px. It matches the sprite pack's locker frames: 27 wide, cap 41 above the floor. */
export const LOCKER = { w: 27, h: 41 } as const;

/** A book cart rolling back and forth along its lane. */
export interface BookCartDef {
  id: string;
  xMin: number; // the cart's body stays between xMin and xMax
  xMax: number;
  startX: number; // left edge at the start of an attempt
  dir: -1 | 1;
  rider: boolean; // a Staticling rides it during the late rush
  /**
   * A stop-start cart (Level 5): it stops for `tune.cartDwell` at each end of
   * its patrol and shows a cue before it sets off again. Without this it rolls
   * without stopping, as in Levels 2 and 4. A stop-start cart's `startX` is
   * one end of its patrol, where it is stopped at the start of an attempt, and
   * `dir` is the way it will leave; `offset` is how many seconds into its
   * stop-roll-stop-roll loop it is at that moment.
   */
  stops?: {
    offset: number;
    /** Seconds stopped at each end, when not `tune.cartDwell`. */
    dwell?: number;
    /** No rattle before it sets off: the Field House's carts give no warning (Nick, Dec 6). */
    quiet?: boolean;
  };
  /** px/s, when not `tune.bookCartSpeed`. */
  speed?: number;
  /** Its hurt box, when not `tune.bookCartWidth` x `tune.bookCartHeight`. */
  size?: { w: number; h: number };
  /**
   * An equipment cart (Level 8): it hurts on touch and is never ridden. He
   * jumps over it; landing on top is the same as touching it.
   */
  equipment?: boolean;
  /**
   * Staticlings riding on top of an equipment cart (Level 8), side by side. They
   * hurt like the cart does; they never get off, but landing on one from above stomps it flat. See crewRects.
   */
  crew?: number;
  /**
   * A ferry (Level 2's wide wet floors): it waits at its left end, `xMin`,
   * until he is standing on it, then carries him across and comes back for
   * the next time. A late player is never sent round a whole extra lap.
   */
  waits?: boolean;
}

/**
 * A paper burst (Level 5): a copier's side tray throws a volley of paper out
 * sideways on a safe-warn-active cycle, like a vent's plume turned on its
 * side. x, y, w, h is the band that hurts while it is active, and nothing
 * else. `copier` is the solid it comes out of; `dir` the way it fires.
 */
export interface PaperJetDef extends Rect {
  id: string;
  copier: string;
  dir: -1 | 1;
  offset: number; // seconds into the safe-warn-active cycle at the start of an attempt
}

/**
 * The jammed copier (Level 5): it rolls about its stretch of floor on its own and throws paper out of one side or the
 * other at random, with the same amber warning as every burst. Its body is scenery he walks in front of; its lid is a
 * top he lands on. Each landing knocks the jam loose a little and throws him off, away from the platform he jumped
 * from, so he has to climb back up and jump again. `hits` landings clear the jam.
 */
export interface RoamerDef {
  id: string;
  xMin: number; // px: the range of its left edge
  xMax: number;
  startX: number;
  near: number; // px past xMin: every other trip ends somewhere in here, within a jump of the platform
  w: number;
  h: number; // its lid is h px above the floor
  band: { len: number; low: number; high: number }; // its bursts: how far out of its side, and from how high to how high above the floor
  away: -1 | 1; // the way a landing throws him off
  seed: number;
}

/** What clearing the jam switches off: these bursts go safe and stay safe, and these carts park at the end they are heading for. */
export interface JamDef {
  jets: readonly string[];
  carts: readonly string[];
  room: { from: number; to: number }; // px, player centre: where the jam chip shows
  hits: number; // landings on the jammed copier that clear it
}

/**
 * A level's unlock challenge (Levels 1, 3 and 4), like the office's jam: the
 * exit stays locked until it is done. Each target is a box he touches. With
 * `ordered`, only the lit one (the next in the list) counts; with `window`,
 * once the first is touched the rest must follow within that many seconds or
 * they all go dark again. With `finish`, touching it after every target
 * completes the task. Done targets, like atoms, stay done after a wipeout.
 */
export type TaskKind = 'hdmi' | 'hoist' | 'soup' | 'spot' | 'hoops';
export interface TaskTarget extends Rect {
  id: string;
  /** Where it is, for the hints that name a target still to do (Level 1's HDMI switches). */
  where?: StringKey;
}
export interface TaskDef {
  kind: TaskKind;
  targets: TaskTarget[];
  ordered: boolean;
  window?: number;
  finish?: Rect;
  /** A floor from above only, there once the task has been done for `bridgeAfter` seconds (the galleria's beam). */
  bridge?: Rect;
  bridgeAfter?: number;
  /** px: how far above the bridge it hangs before the task is done (the galleria's beam, in plain view over the pit). */
  hang?: number;
  /** Falling into one of these is a wipeout at once, whatever is left of the life bar. */
  pits?: Rect[];
  room: { from: number; to: number }; // px, player centre: where the task's chip shows
}

/**
 * A race (the Field House, Nick, Dec 18). The cross-country coach waits in the
 * ready position at a start line just ahead of Mr. Zorn and sets off the step
 * Mr. Zorn's centre crosses it. He runs
 * the track at a steady pace from `from` to `to` (centres, px) in `seconds`,
 * passing behind everything in play: nothing stops him, and he never touches
 * Mr. Zorn. If he reaches `to` before Mr. Zorn is through the exit, the race
 * is lost and the level starts over, as the hall does at the tardy bell. A
 * wipeout does not stop him.
 */
export interface RaceDef {
  /** px: the start line painted across the track. The race starts when Mr. Zorn's centre crosses it (Nick, Dec 18). */
  line: number;
  from: number;
  to: number;
  seconds: number;
}

/** A stretch of a level whose room is drawn in the cool palette (Level 1's dark classroom, see tint.ts): px. */
export interface CoolZone {
  from: number;
  to: number;
}

/** The staff office's scenery (Level 5). Nothing here is collision; x values are px. */
export interface OfficeDecor {
  entry: number; // centre of the service door he came in by
  signs: { x: number; words: 'office' | 'school' }[]; // centre of each sign on the wall
  boards: number[]; // left edge of each bulletin board
  keys: number[]; // left edge of each key rack and PA speaker
  slots: { x: number; w: number }[]; // banks of mail slots on the wall
  posters: { x: number; kind: PosterKind }[]; // centre of each poster: HR notices and not-quite-inspirational ones
  // The look of Fair Verona's real staff office (Nick's photos, Dec 17):
  bricks: { from: number; to: number }[]; // white brick accent walls in dark wood frames, string lights along the top
  tvs: number[]; // left edge of each wall TV
  fridges: number[]; // left edge of each staff fridge
  cabinets: { x: number; w: number }[]; // oak storage cabinets standing against the wall
  trees: number[]; // centre of each little Christmas tree
  notes: { x: number; note: 'thank' }[]; // left edge of each small sign: Thank a Teacher
  copierSigns: Record<string, 'color' | 'bw'>; // the hand-made sign taped to each copier
}

/** The posters on the staff office's walls. Each has a line of words in strings.ts (poster + its name). */
export const POSTER_KINDS = ['teamwork', 'persevere', 'hang', 'synergy', 'believe', 'inbox', 'wash', 'bcn', 'jam', 'lift', 'lunch', 'cuts'] as const;
export type PosterKind = (typeof POSTER_KINDS)[number];
/** HR notices are printed on white with a coloured header; the rest are black-framed "inspirational" prints. */
export const HR_POSTERS: readonly PosterKind[] = ['wash', 'bcn', 'jam', 'lift', 'lunch', 'cuts'];

/**
 * A ball launcher (Level 6). It is mounted on the wall with its barrel's mouth
 * at x and fires along the floor in direction dir. Its ball leaves the barrel
 * at the top of an arc, touches the floor twice, and comes down a third time,
 * one more even arc on, into the ball bin 320 px away (Nick, Dec 21: no
 * stopping in the air over the bin). Half a second later the next one leaves.
 * Where the ball is, and whether the warning or a reticle is lit, is a formula
 * of the clock alone.
 */
export interface BallLauncherDef {
  id: string;
  x: number; // the barrel's mouth, px
  dir: -1 | 1;
  offset: number; // s into its cycle at tick 0
}

/** The gymnasium's scenery (Level 6). Nothing here is collision; x values are px. */
export interface GymDecor {
  banks: { x: number; w: number }[]; // folded bleacher banks against the wall
  lapSigns: number[]; // centre of each laps-to-a-mile sign over the running track
}

/** The phases of a ball's flight, all from the same clock. */
export interface BallTune {
  ballSize: number;
  ballHeight: number;
  ballBounce: number;
  ballFlight: number;
  ballSpeed: number;
  ballPeriod: number;
  ballWarn: number;
}

/** Seconds since launcher `def` last fired, at simulation step `tick`. */
export function ballAge(def: BallLauncherDef, tune: BallTune, tick: number): number {
  const p = tune.ballPeriod;
  return ((((tick / 60 + def.offset) % p) + p) % p);
}

/** The ball bin at the end of each span, logical px: drawn by gymart, and its rim hides the ball going in. */
export const BALL_BIN = { w: 36, h: 28 } as const;

/** The y the ball is hidden below on its last arc, as it goes into the bin: the drawing and the hurt box both stop here. */
export function binRimY(floorY: number): number {
  return floorY - BALL_BIN.h + 1;
}

/** True while the ball is on its last arc, coming down into the bin. */
export function ballIntoBin(def: BallLauncherDef, tune: BallTune, tick: number): boolean {
  return ballAge(def, tune, tick) > tune.ballFlight - tune.ballBounce / 2;
}

/** Where its ball is drawn at step `tick` (all of it, even the part under the bin's rim), or null between shots. */
export function ballSprite(def: BallLauncherDef, tune: BallTune, floorY: number, tick: number): Rect | null {
  const tl = ballAge(def, tune, tick);
  if (tl >= tune.ballFlight) return null;
  const cx = def.x + def.dir * tune.ballSpeed * tl;
  const u = ((((tl / tune.ballBounce + 0.5) % 1) + 1) % 1) - 0.5; // -0.5 to 0.5, zero at the top of an arc
  const lower = tune.ballHeight * (1 - 4 * u * u);
  const s = tune.ballSize;
  return { x: cx - s / 2, y: floorY - lower - s, w: s, h: s };
}

/**
 * Its ball's hurt box at step `tick`: the part of it that shows. On its last arc that is only what is above the bin's
 * rim, and once it is all below the rim, or between its landing in the bin and the next shot, it is null.
 */
export function ballRect(def: BallLauncherDef, tune: BallTune, floorY: number, tick: number): Rect | null {
  const r = ballSprite(def, tune, floorY, tick);
  if (!r || !ballIntoBin(def, tune, tick)) return r;
  const rim = binRimY(floorY);
  if (r.y >= rim) return null;
  return { ...r, h: Math.min(r.h, rim - r.y) };
}

/** How far the ball travels in one shot, barrel to ball bin: it comes down into the bin where the next landing would be. */
export function ballSpan(tune: BallTune): number {
  return tune.ballSpeed * tune.ballFlight;
}

/** Centres of the places the ball touches the floor before the bin, px from the barrel along dir, and when (s after the shot). */
export function ballLandings(tune: BallTune): { at: number; t: number }[] {
  const out: { at: number; t: number }[] = [];
  for (let t = tune.ballBounce / 2; t < tune.ballFlight - 1e-9; t += tune.ballBounce) out.push({ at: tune.ballSpeed * t, t });
  return out;
}

/** Centres of the safe boxes painted between the landings, px from the barrel: where the ball is at the top of an arc. */
export function safeBoxes(tune: BallTune): number[] {
  const out: number[] = [];
  for (let t = tune.ballBounce; t < tune.ballFlight - 1e-9; t += tune.ballBounce) out.push(tune.ballSpeed * t);
  return out;
}

/** True for the last `ballWarn` seconds before launcher `def` fires. */
export function launcherWarning(def: BallLauncherDef, tune: BallTune, tick: number): boolean {
  return ballAge(def, tune, tick) >= tune.ballPeriod - tune.ballWarn - 1e-9;
}

/** True for the `ballWarn` seconds before the ball touches the floor at landing `i` (0, 1 from the barrel; 2 is the bin). */
export function reticleLit(def: BallLauncherDef, tune: BallTune, tick: number, i: number): boolean {
  const land = tune.ballBounce / 2 + i * tune.ballBounce;
  const p = tune.ballPeriod;
  const until = (((land - ballAge(def, tune, tick)) % p) + p) % p; // s until the next landing there
  return until <= tune.ballWarn + 1e-9;
}

/**
 * A drop flat (Level 7): a painted scenery flat hanging from the fly loft over
 * the stage. On a fixed cycle it waits up, drops to the stage, rests there and
 * is winched back up. It is never solid. It hurts only while it is dropping,
 * down or rising, with the rectangle it is drawn at.
 */
export interface DropFlatDef {
  id: string;
  x: number; // left edge of its painted panel, px
  offset: number; // s into its up-cue-drop-down-winch cycle at the start of an attempt
}

/** The phases of a flat's cycle, in order. Their lengths are `flatCycle` in the tunables. */
export const FLAT_PHASES = ['up', 'cue', 'drop', 'down', 'winch'] as const;
export type FlatPhase = (typeof FLAT_PHASES)[number];

/** How a flat is sized and how high it hangs. */
export interface FlatTune {
  flatWidth: number;
  flatHeight: number; // the painted panel: the hook and chains above it are not part of it
  flatUp: number; // px from the stage to its lower edge while it is up
  flatCycle: readonly number[];
}

/** How far the flat's lower edge is above the stage, `t` steps into phase `phase` (an index into FLAT_PHASES). */
export function flatLift(tune: FlatTune, phase: number, t: number): number {
  const len = Math.max(1, Math.round(tune.flatCycle[phase]! * SIM_HZ));
  const k = Math.min(1, t / len);
  switch (FLAT_PHASES[phase]) {
    case 'drop':
      return tune.flatUp * (1 - k * k); // it falls, faster as it goes
    case 'down':
      return 0;
    case 'winch':
      return tune.flatUp * k; // hauled back up at a steady pace
    default:
      return tune.flatUp;
  }
}

/** The flat's painted panel at that moment, which is also what hurts while it is dropping, down or rising. */
export function flatRect(def: DropFlatDef, tune: FlatTune, floorY: number, phase: number, t: number): Rect {
  const lower = flatLift(tune, phase, t);
  return { x: def.x, y: floorY - lower - tune.flatHeight, w: tune.flatWidth, h: tune.flatHeight };
}

/** True in the phases a flat can hurt: dropping, down and being winched up. */
export function flatHurts(phase: number): boolean {
  const p = FLAT_PHASES[phase];
  return p === 'drop' || p === 'down' || p === 'winch';
}

/**
 * A lighting boom (Level 7): a wheeled light stand that rolls back and forth
 * along a catwalk, like a book cart on the floor. It is not solid: it hurts on
 * touch, and a full jump clears it.
 */
export interface BoomDef {
  id: string;
  y: number; // the catwalk it rolls on
  xMin: number; // its body stays between xMin and xMax
  xMax: number;
  startX: number; // left edge at the start of an attempt
  dir: -1 | 1;
}

/** The box a boom is drawn from, with its left edge at x: wheels to lamp, less a pixel or two of outline. Not all of it hurts. */
export function boomRect(def: BoomDef, tune: { boomWidth: number; boomHeight: number }, x: number): Rect {
  return { x: x + 3, y: def.y - tune.boomHeight + 2, w: tune.boomWidth - 6, h: tune.boomHeight - 2 };
}

/**
 * The parts of the boom's art that are drawn, in px from the top left of its 54 x 32 frame with the lamp
 * to the right, each less its outline: the rolling base, the mast, the arm and the lamp. The space under
 * the arm, between the mast and the lamp, is empty, so a jump up through the catwalk there is not hit.
 * A Staticling rides the base behind the mast; it is drawn, so it hurts too.
 */
export const BOOM_PARTS: readonly Rect[] = [
  { x: 1, y: 19, w: 28, h: 13 }, // base and wheels
  { x: 14, y: 4, w: 5, h: 15 }, // mast
  { x: 19, y: 2, w: 23, h: 4 }, // arm
  { x: 41, y: 1, w: 12, h: 14 }, // lamp
  { x: 1, y: 5, w: 13, h: 14 }, // the Staticling riding the base, behind the mast (BOOM_RIDER): it hurts until stomped flat
];

/** Which of BOOM_PARTS is the Staticling riding the base: landing on it from above stomps it flat, like any Staticling. */
export const BOOM_RIDER_PART = BOOM_PARTS.length - 1;

/** The Staticling that rides each boom: its feet on the base behind the mast, in the boom's frame, drawn this much smaller than a walking one. */
export const BOOM_RIDER = { x: 7.5, feet: 19, scale: 0.55 } as const;

/**
 * What hurts on a boom with its left edge at x: its drawn parts, mirrored when it rolls left (the art flips to lead
 * with the lamp). With riderDown its Staticling has been stomped flat and is left out.
 */
export function boomHurtRects(def: BoomDef, tune: { boomWidth: number; boomHeight: number }, x: number, dir: number, riderDown = false): Rect[] {
  const top = def.y - tune.boomHeight;
  const parts = riderDown ? BOOM_PARTS.slice(0, BOOM_RIDER_PART) : BOOM_PARTS;
  return parts.map((p) => ({ x: x + (dir < 0 ? tune.boomWidth - p.x - p.w : p.x), y: top + p.y, w: p.w, h: p.h }));
}

/** The body of the Staticling riding a boom with its left edge at x: the box a stomp has to come down on. */
export function boomRiderRect(def: BoomDef, tune: { boomWidth: number; boomHeight: number }, x: number, dir: number): Rect {
  return boomHurtRects(def, tune, x, dir)[BOOM_RIDER_PART]!;
}

/** The Field House's scenery (Level 8). Nothing here is collision; x values are px. */
export interface FieldhouseDecor {
  windows: number[]; // left edge of each atrium window panel
  racks: number[]; // left edge of each equipment rack against the wall
  banners: { x: number; words: 'house' | 'track' | 'stage' }[]; // centre of each sign
  notices: number[]; // centre of each "no food or drink" notice
}

/** The auditorium's scenery (Level 7). Nothing here is collision; x values are px. */
/**
 * The Brassman's chamber (Level 9): the room between two walls at the end of
 * the level. The Brassman charges across its floor into the side tiers' stone
 * faces; after the third crash it is out cold and the capsule rolls loose on the
 * floor; the station that holds the 1958 box is on the wall by the door. x values are px.
 */
export interface BrassDef {
  room: { from: number; to: number }; // the chamber's floor, wall to wall: he is "on the chamber floor" with his feet on it between these
  door: number; // passing this (his centre) the first time in an attempt wakes the Brassman: the awakening scene
  track: { min: number; max: number }; // the left edge of its body stays between these: 20 px short of each side tier's face
  startX: number; // left edge at the start of an attempt
  w: number;
  h: number;
  capsule: { w: number; h: number }; // the capsule's box once it is knocked loose onto the floor: taking it ends the level
  floor: { from: number; to: number }; // the open arena floor between the side tiers' faces, px from room.from
}

/** Radiation surges along the basement floor (Level 9, surges.ts). x values are px, times s, speed px/s. */
export interface SurgeDef {
  from: number; // they start once his centre is past this
  until: number; // and stop for good once it reaches this: the chamber door
  spawnMax: number; // a surge never appears right of this: the stone sill outside the chamber door
  every: number; // s between surges
  first: number; // s from going live to the first
  speed: number; // px/s, right to left
}

/** The basement's scenery (Level 9). Nothing here is collision; x values are px. */
export interface BasementDecor {
  shelves: { x: number; tall: boolean }[]; // left edge of each shelf unit: its top plank is a one-way top
  pipes: { x: number; on: number }[]; // left edge of each pipe ledge, and its top's height above the floor
  lamps: number[]; // centre of each caged utility lamp on the wall
  steps: number; // left edge of the wide stone steps he came down by
  arch: number; // centre of the copper-rimmed arch on the chamber's back wall
  roughFrom: number; // from here on the wall is rougher stone
  chamber: number; // the chamber's left wall, with the doorway in it
}

export interface AuditoriumDecor {
  entry: number; // centre of the backstage door he came in by
  curtains: number[]; // left edge of each bay of the grand curtain, hung the full height of the upstage wall to the stage
  battens: { x: number; w: number }[]; // pipes in the fly loft with dark stage lights on them
  ropes: number[]; // left edge of each fly rail of ropes and sandbags on the wall
  signs: { x: number; words: 'stage' | 'quiet' }[]; // centre of each sign on the wall
  hoyt?: { from: number; to: number }; // the stretch of stage Mr. Hoyt paces while he rehearses (hoyt.ts): where his hips go
  presenter?: { spot: number; screen: number; stage: { x: number; w: number } }; // the Instructional Playbook presenter (presenter.ts): where his hips stand, the centre of his screen, and the low stage he stands on
}

/** Scenery for the locker hall. Nothing here can be stood on or touched. */
export interface HallDecor {
  recesses: { x: number; w: number }[]; // classroom doorways set back into the wall
  banner: Rect; // FAIR VERONA HIGH SCHOOL
  poster: Rect; // BRASSMEN: BUILT TO STAND STILL
  champion: number; // centre of the Cardboard Champion poster
  signs: number[]; // centre of each hanging wayfinding sign
  wetSigns: number[]; // centre of the floor sign beside each wet floor
}

export interface CheckpointDef {
  x: number; // stamped when the player's centre passes this
  spawnX: number;
  /** The surface it stands on, when that is not the level's floor: it is stamped only from there or above, and he comes back there. */
  surfaceY?: number;
  /** With surfaceY: the right edge of that surface. Past it, he is no longer on it, so it is not stamped from there. */
  surfaceTo?: number;
}

/**
 * A lift: a platform that travels straight up and down between two stops on a
 * fixed cycle. It is a floor from above and nothing from below or from the
 * side. Lifts come in pairs joined by a rope: both travel the same distance,
 * and one starts at the top while the other starts at the bottom, so one
 * always rises as the other sinks.
 */
export interface LiftDef {
  id: string;
  x: number; // left edge
  w: number;
  top: number; // y of its surface at the upper stop
  bottom: number; // y of its surface at the lower stop
  startsUp: boolean; // at the upper stop when an attempt starts
  pair: string; // the id of the lift on the other end of its rope
}

/** A lift's platform is this thick, in px. Only its top edge matters to play. */
export const LIFT_THICKNESS = 6;

/**
 * A ledge that comes and goes on a fixed cycle, and is a floor from above only
 * while it is out. A bleacher unit slides out of its wall mount: x is the
 * mount's right edge and y the ledge's surface. The Cardboard Champion stands
 * on the floor at (x, y), goes limp when the pipe over it drips, and for a
 * moment its folded wings are a ledge.
 */
export type LedgeKind = 'bleacher' | 'champion';
export interface TimedLedgeDef {
  id: string;
  kind: LedgeKind;
  x: number;
  y: number;
  offset: number; // seconds into its cycle at the start of an attempt
}

/** The phases of each kind's cycle, in order. */
export const LEDGE_CYCLE = {
  bleacher: ['retracted', 'cue', 'mid', 'extended', 'closing'],
  champion: ['dry', 'damp', 'flop', 'folded', 'drying'],
} as const;

/** The pack's sizes: a bleacher's ledge half out and fully out, and the Champion's folded wings and how high they are. */
export const LEDGE_SIZE = { bleacherMid: 41, bleacherFull: 62, championWide: 61, championHigh: 36 } as const;

/** The surface of a timed ledge in phase `phase` of its cycle, or null while there is nothing to stand on. */
export function ledgeRect(def: TimedLedgeDef, phase: number): Rect | null {
  if (def.kind === 'bleacher') {
    if (phase < 2) return null;
    return { x: def.x + 1, y: def.y, w: phase === 3 ? LEDGE_SIZE.bleacherFull : LEDGE_SIZE.bleacherMid, h: LIFT_THICKNESS };
  }
  if (phase < 3) return null;
  return { x: def.x - 30, y: def.y - LEDGE_SIZE.championHigh, w: LEDGE_SIZE.championWide, h: LIFT_THICKNESS };
}

/** Scenery for the galleria. Nothing here can be stood on or touched. */
export interface GalleriaDecor {
  gallery: number; // y of the gallery floor
  pedestal: string; // id of the solid that is the Brassman's empty pedestal
  gym: number; // centre of the GYMNASIUM doorway in the back wall of the concourse
  upper: number; // left edge of the pack's scenic strip, placed once at the top of the atrium
  signs: number[]; // centre of each hanging sign to the cafeteria, over the gallery
  speakers: number[]; // centre of each PA speaker on the gallery wall
  tear: Point; // centre of the fading tear near the exit
  farDoor: number; // x of the doorway on the far gallery
  rails: { x: number; w: number }[]; // guardrails along the back of the gallery
  wells: { x: number; w: number }[]; // the open wells in the gallery floor, pier to pier: their floors are the concourse
  yard?: { x: number; w: number }; // the work yard on the concourse, where the hoist's switch is
  /** The school is under construction: site dressing, all scenery. y is the surface each stands on, or a sheet's or sign's top. */
  construction?: {
    cones: { x: number; y: number; kind: 'cone' | 'barrel' }[];
    stacks: { x: number; y: number }[];
    sheets: { x: number; y: number; w: number; h: number }[];
    tape: { x: number; y: number; w: number }[];
    signs: { x: number; y: number }[];
    lamps: { x: number; y: number; from: number }[]; // y is the lamp's top; its rod hangs from y `from`, a ceiling
  };
}

/**
 * A tray belt: a solid machine whose top carries whoever stands on it, at the
 * belt's speed, towards `dir`. `y` is the surface he stands on; the machine's
 * body is one of the level's solids.
 */
export interface BeltDef {
  id: string;
  x: number;
  w: number;
  y: number;
  dir: -1 | 1;
}

/**
 * A tray going round and round on a belt. It slides out of the hatch at the
 * belt's upstream end, rides the belt to the other end, tips out of sight, and
 * is away for a moment before it comes round again. `offset` is how far into
 * that loop it starts, in seconds. With a rider, a Staticling is sitting on it.
 */
export interface TrayDef {
  id: string;
  belt: number; // index into the level's belts
  offset: number;
  rider: boolean;
}

/** A table top: a floor from above only. He walks past in front of the table, and can jump up onto it. */
export interface TopDef extends Rect {
  id: string;
  kind: 'round' | 'long' | 'desk' | 'tier' | 'balcony' | 'track' | 'catwalk' | 'riser' | 'mezzanine' | 'stair' | 'shelf' | 'pipe' | 'loft';
}

/** The cafeteria's scenery (Level 4). Nothing here is collision; x values are px. */
export interface LunchDecor {
  /** Roller shutters of the closed serving line, by their left edge. */
  shutters: number[];
  /** Menu boards over the serving line, by their centre. */
  menus: number[];
  /** The mural, by its left edge. */
  murals: number[];
  /** TRAY RETURN signs on the wall over each line of belts, by their centre. */
  signs: number[];
  speakers: number[];
  /** The double doors he came in by, by their centre. */
  entry: number;
  /** Where Mr. Zorn's centre sets Derrick, the security guard, running right to left across the screen (guard.ts). */
  dash?: number;
  /** Where Derrick stands at his post near the entrance (body centre), in place of a student on a phone. */
  post?: number;
}

export type AtomKind = 'main' | 'bonus';

export interface AtomDef {
  id: string;
  kind: AtomKind;
  beat: number; // 1 to 8
  x: number; // centre
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Level {
  id: LevelId;
  name: string;
  width: number;
  height: number;
  /** The ceiling: 0 for a room one screen high, negative for a taller one. The view follows him up to here. */
  top: number;
  /** y of the ceiling he bonks on, when it is not the top of the view: the gymnasium's is out of sight, over the top tiers. */
  ceiling?: number;
  /** In a tall room, how far his feet may rise above the floor before the view climbs with him. 0 by default. */
  cameraLift?: number;
  floorY: number;
  solids: Solid[];
  spawn: Point; // feet position at the entrance
  startMat: Rect;
  checkpoint: CheckpointDef; // the attendance station: the first of `checkpoints`
  checkpoints: CheckpointDef[]; // every checkpoint, left to right
  vents: VentDef[];
  projectors: ProjectorDef[];
  burners: BurnerDef[];
  staticlings: StaticlingDef[];
  spills: SpillDef[];
  doors: LockerDoorDef[];
  bookCarts: BookCartDef[];
  lifts: LiftDef[];
  ledges: TimedLedgeDef[];
  atoms: AtomDef[];
  goggles: Point[]; // centres of the Safety Goggles pickups
  proteins: Point[]; // centres of the protein bars: each refills the life bar
  coffee: Point | null; // the mug: a burst of speed
  /** The clock counts down to the bell, with an announcement, a late rush, and an On Time stamp. */
  countdown: boolean;
  /** The tardy bell rings here: at the exit, or at its time limit. Past the passing period there is no bell. */
  bell: boolean;
  /** Seconds of play before this level's bell rings on its own. Absent: the shared `bellTime` tunable. */
  bellTime?: number;
  /** Seconds before the bell for the announcement and the late rush. Absent: the shared `noticeTime` and `rushTime` tunables. */
  noticeTime?: number;
  rushTime?: number;
  exit: Rect;
  beats: number[]; // px where each beat starts, plus the level's right edge
  captions: Caption[];
  /** Hints for when he is down a floor from the route, such as on the concourse under a well. Where one applies it is shown instead of the route's hint. */
  lowCaptions?: Caption[];
  decor: Decor | null; // the lab's joke props
  hall: HallDecor | null; // the locker hall's scenery
  galleria: GalleriaDecor | null; // the galleria's scenery
  /** Tray belts, the trays on them, and table tops (Level 4). */
  belts?: BeltDef[];
  trays?: TrayDef[];
  tops?: TopDef[];
  lunch?: LunchDecor; // the cafeteria's scenery
  /** Paper bursts, the jammed copier, and what the jam switches off (Level 5). */
  jets?: PaperJetDef[];
  roamer?: RoamerDef;
  jam?: JamDef;
  office?: OfficeDecor; // the staff office's scenery
  /** The unlock challenge (Levels 1, 3 and 4). */
  task?: TaskDef;
  /** A race (the Field House): a runner who must not reach the exit first. See race.ts. */
  race?: RaceDef;
  /** Where the lights go out. */
  cool?: CoolZone;
  /** Ball launchers (Level 6). */
  launchers?: BallLauncherDef[];
  gym?: GymDecor; // the gymnasium's scenery
  /** Drop flats and lighting booms (Level 7). */
  flats?: DropFlatDef[];
  booms?: BoomDef[];
  auditorium?: AuditoriumDecor; // the auditorium's scenery
  fieldhouse?: FieldhouseDecor; // the Field House's scenery
  /** The Brassman's chamber (Level 9). */
  brass?: BrassDef;
  /** Radiation surges along the floor on the way to the chamber (Level 9). */
  surges?: SurgeDef;
  basement?: BasementDecor; // the basement's scenery
  /** The physics teacher pacing a lab table (Level 1, physicsteacher.ts): where his hips go, and the table top he walks on, in px. */
  teacher?: { from: number; to: number; top: number };
}

// ---- Editable layout -------------------------------------------------------

export const ATOM_HOVER = 74; // px from a surface to an atom's centre: just over his head, so a short hop reaches it and walking does not

export interface Block {
  id: string;
  kind: SolidKind;
  x: number;
  wide: number;
  high: number;
}

const LAB = {
  name: 'The Demo Went Fine',
  widthTiles: 503,
  floorRow: 14, // floor surface sits at row 14 (y = 224)
  spawnTile: 3,
  beatStarts: [0, 58, 118, 159, 215, 284, 361, 437],

  // Stools are 1 tile high, tables 2, counters 3. Ledges float; "high" is
  // their top surface. No required jump rises more than 3 tiles. He is a little
  // over 3.5 tiles tall, so a ledge starts 3 tiles clear of the furniture he
  // jumps from, and nothing he must jump onto stands under one.
  blocks: [
    // Beat 1: lab entry. Safe stool and table jumps.
    { id: 'S1', kind: 'stool', x: 14, wide: 2, high: 1 },
    { id: 'T1', kind: 'table', x: 26, wide: 5, high: 2 },
    { id: 'S2', kind: 'stool', x: 41, wide: 2, high: 1 },
    { id: 'T2', kind: 'table', x: 45, wide: 5, high: 2 },
    // Beat 2: floor vents. Table-to-table crossing, first optional ledge.
    { id: 'T3', kind: 'table', x: 78, wide: 5, high: 2 },
    { id: 'T4', kind: 'table', x: 87, wide: 5, high: 2 },
    { id: 'SH1', kind: 'ledge', x: 95, wide: 8, high: 5 },
    // Beat 3: attendance and projector.
    { id: 'T5', kind: 'table', x: 128, wide: 5, high: 2 },
    { id: 'SH2', kind: 'ledge', x: 136, wide: 9, high: 5 },
    { id: 'T6', kind: 'table', x: 154, wide: 5, high: 2 },
    // Beat 4: reagent racks. Lower lane with a vent and a cart, or three upper ledges.
    { id: 'C1', kind: 'counter', x: 165, wide: 6, high: 3 },
    { id: 'SH3', kind: 'ledge', x: 174, wide: 5, high: 6 },
    { id: 'SH4', kind: 'ledge', x: 182, wide: 4, high: 6 },
    { id: 'SH5', kind: 'ledge', x: 188, wide: 5, high: 6 },
    { id: 'T7', kind: 'table', x: 197, wide: 5, high: 2 },
    // Beat 5: Staticlings. One alone on open floor, one after an optional shelf, one on a table top.
    { id: 'T9', kind: 'table', x: 242, wide: 5, high: 2 },
    { id: 'SH7', kind: 'ledge', x: 250, wide: 8, high: 5 },
    { id: 'S4', kind: 'stool', x: 268, wide: 2, high: 1 },
    { id: 'T10', kind: 'table', x: 272, wide: 5, high: 2 },
    // Beat 6: spills and burners. Three tables over a spilled floor, then a long cart lane.
    { id: 'T11', kind: 'table', x: 299, wide: 5, high: 2 },
    { id: 'T12', kind: 'table', x: 307, wide: 5, high: 2 },
    { id: 'T13', kind: 'table', x: 315, wide: 5, high: 2 },
    { id: 'C3', kind: 'counter', x: 327, wide: 4, high: 3 },
    { id: 'SH8', kind: 'ledge', x: 334, wide: 5, high: 6 },
    { id: 'T14', kind: 'table', x: 355, wide: 5, high: 2 },
    // Beat 7: everything together.
    { id: 'T15', kind: 'table', x: 370, wide: 6, high: 2 },
    { id: 'T16', kind: 'table', x: 379, wide: 5, high: 2 },
    { id: 'C4', kind: 'counter', x: 412, wide: 4, high: 3 },
    { id: 'SH10', kind: 'ledge', x: 419, wide: 5, high: 6 },
    { id: 'T17', kind: 'table', x: 431, wide: 5, high: 2 },
    // Beat 8: bell-schedule sprint.
    { id: 'S3', kind: 'stool', x: 442, wide: 2, high: 1 },
    { id: 'T8', kind: 'table', x: 462, wide: 5, high: 2 },
    { id: 'SH6', kind: 'ledge', x: 470, wide: 9, high: 5 },
    { id: 'C2', kind: 'counter', x: 486, wide: 4, high: 3 },
  ] as Block[],

  // plume is in px. The table-to-table vent reaches above the jump arc, so
  // every vent is waited out, never jumped.
  vents: [
    { id: 'V1', x: 66, wide: 2, plume: 72, offset: 0, wait: { x: 61, wide: 3 } },
    { id: 'V2', x: 84, wide: 2, plume: 112, offset: 0.5, wait: null },
    // The projector crosses both grilles. The shelves clear the plumes,
    // but the longer first shelf gap makes that route a deliberate jump.
    { id: 'V3', x: 182, wide: 2, plume: 72, offset: 1.0, wait: null },
    { id: 'VR', x: 191, wide: 1.5, plume: 72, offset: 2.35, wait: null },
    { id: 'V4', x: 205, wide: 2, plume: 72, offset: 0, wait: null },
    { id: 'V6', x: 365, wide: 2, plume: 72, offset: 0.4, wait: null },
    { id: 'V7', x: 376, wide: 2, plume: 112, offset: 1.2, wait: null },
    { id: 'V8', x: 420, wide: 2, plume: 72, offset: 0.8, wait: null },
    { id: 'V5', x: 457, wide: 2, plume: 72, offset: 1.5, wait: null },
  ],

  // A cart's lane runs between two pieces of furniture, from tile `from` to
  // tile `to`. It parks at `start` until the player passes `wake`.
  projectors: [
    { id: 'P1', from: 133, to: 154, start: 138, wake: 122 },
    { id: 'P2', from: 171, to: 197, start: 176, wake: 160, pairedVents: ['V3', 'VR'] },
    { id: 'P4', from: 331, to: 355, start: 336, wake: 320 },
    { id: 'P3', from: 467, to: 486, start: 472, wake: 456 },
  ],

  // A burner stands on the named table or counter, `at` tiles in from its left edge.
  burners: [
    { id: 'B1', on: 'T11', at: 3.25, offset: 0 },
    { id: 'B2', on: 'T13', at: 3.25, offset: 1.1 },
    { id: 'B3', on: 'T15', at: 2.5, offset: 0.5 },
  ],

  // A Staticling walks between tiles `from` and `to` on the named surface
  // (or the floor), starting at `start`.
  staticlings: [
    { id: 'Z1', on: 'floor', from: 224, to: 231, start: 228, dir: -1 },
    { id: 'Z2', on: 'floor', from: 259, to: 266, start: 262, dir: 1 },
    { id: 'Z3', on: 'T10', from: 272, to: 277, start: 275, dir: -1 },
    { id: 'Z4', on: 'floor', from: 391, to: 398, start: 393, dir: 1 },
    { id: 'Z5', on: 'floor', from: 397, to: 402, start: 400, dir: -1 },
    { id: 'Z6', on: 'SH10', from: 419, to: 424, start: 422, dir: -1 },
    { id: 'Z7', on: 'floor', from: 446, to: 452, start: 449, dir: 1, throws: 'stopper' },
    // Keep the first stool and table safe, then introduce the toss in an open aisle.
    { id: 'Z8', on: 'floor', from: 33, to: 39, start: 36, dir: -1, throws: 'stopper' },
    { id: 'Z9', on: 'floor', from: 233, to: 238, start: 236, dir: 1, throws: 'stopper' },
  ] as { id: string; on: string; from: number; to: number; start: number; dir: -1 | 1; throws?: StaticlingThrow }[],

  // Spills lie on the floor. Two tiles is a tap jump, three needs the jump held.
  spills: [
    { id: 'SP1', x: 293, wide: 2 },
    { id: 'SP2', x: 304, wide: 3 },
    { id: 'SP3', x: 312, wide: 3 },
    { id: 'SP4', x: 349, wide: 2 },
    { id: 'SP5', x: 407, wide: 3 },
  ],

  // The attendance station, and a second one where the new threats begin.
  checkpointTile: 120,
  checkpoint2Tile: 280,

  // x is the atom's centre in tiles; above is the surface under it.
  atoms: [
    { id: 'a1', kind: 'main', beat: 1, x: 9.5, above: 0 },
    { id: 'a2', kind: 'main', beat: 1, x: 22.5, above: 0 },
    { id: 'a3', kind: 'main', beat: 1, x: 53.5, above: 0 },
    { id: 'a4', kind: 'main', beat: 1, x: 55.5, above: 0 },

    { id: 'a5', kind: 'main', beat: 2, x: 72.5, above: 0 },
    { id: 'b1', kind: 'bonus', beat: 2, x: 98.5, above: 5 },
    { id: 'b2', kind: 'bonus', beat: 2, x: 101, above: 5 },
    { id: 'a6', kind: 'main', beat: 2, x: 108.5, above: 0 },
    { id: 'a7', kind: 'main', beat: 2, x: 114.5, above: 0 },

    { id: 'b3', kind: 'bonus', beat: 3, x: 140, above: 5 },
    { id: 'b4', kind: 'bonus', beat: 3, x: 142.5, above: 5 },
    { id: 'a8', kind: 'main', beat: 3, x: 149, above: 0 },
    { id: 'a9', kind: 'main', beat: 3, x: 150.5, above: 0 },
    { id: 'a10', kind: 'main', beat: 3, x: 152, above: 0 },

    { id: 'a11', kind: 'main', beat: 4, x: 163, above: 0 },
    { id: 'b5', kind: 'bonus', beat: 4, x: 176.5, above: 6 },
    { id: 'b6', kind: 'bonus', beat: 4, x: 183.5, above: 6 },
    { id: 'b7', kind: 'bonus', beat: 4, x: 190.5, above: 6 },
    { id: 'a12', kind: 'main', beat: 4, x: 210.5, above: 0 },
    { id: 'a13', kind: 'main', beat: 4, x: 213.5, above: 0 },

    { id: 'a17', kind: 'main', beat: 5, x: 219.5, above: 0 },
    { id: 'a18', kind: 'main', beat: 5, x: 239.5, above: 0 },
    { id: 'b10', kind: 'bonus', beat: 5, x: 252.5, above: 5 },
    { id: 'b11', kind: 'bonus', beat: 5, x: 255, above: 5 },
    { id: 'a19', kind: 'main', beat: 5, x: 283.5, above: 0 },

    { id: 'a20', kind: 'main', beat: 6, x: 289.5, above: 0 },
    { id: 'a21', kind: 'main', beat: 6, x: 324.5, above: 0 },
    { id: 'b12', kind: 'bonus', beat: 6, x: 335.5, above: 6 },
    { id: 'b13', kind: 'bonus', beat: 6, x: 337.5, above: 6 },
    { id: 'a22', kind: 'main', beat: 6, x: 343.5, above: 0 },

    { id: 'a23', kind: 'main', beat: 7, x: 363.5, above: 0 },
    { id: 'a24', kind: 'main', beat: 7, x: 387.5, above: 0 },
    { id: 'b14', kind: 'bonus', beat: 7, x: 420.5, above: 6 },
    { id: 'b15', kind: 'bonus', beat: 7, x: 422.5, above: 6 },
    { id: 'a25', kind: 'main', beat: 7, x: 429, above: 0 },

    { id: 'a14', kind: 'main', beat: 8, x: 439.5, above: 0 },
    { id: 'b8', kind: 'bonus', beat: 8, x: 474, above: 5 },
    { id: 'b9', kind: 'bonus', beat: 8, x: 476.5, above: 5 },
    { id: 'a15', kind: 'main', beat: 8, x: 481.5, above: 0 },
    { id: 'a16', kind: 'main', beat: 8, x: 483.5, above: 0 },
  ] as { id: string; kind: AtomKind; beat: number; x: number; above: number }[],

  // One pair of Safety Goggles (Nick, Dec 18: one per level, where the enemies are thickest): at chest height
  // in the prep area, between the first two of its four Staticlings, so he has to walk in among them to get it.
  goggles: [{ x: 231.5, above: 0, hover: 38 }],
  // A protein bar refills the life bar. It stays where it is while the bar is full. It is in the dark
  // classroom, well away from the goggles.
  proteins: [{ x: 362, above: 0, hover: 38 }] as { x: number; above: number; hover: number }[],
  // Coffee sits a short hop above the counter, at the head of the lab's longest run without a table in the way.
  coffee: { x: 169.75, above: 3, hover: 74 },

  exit: { x: 497, wide: 2, high: 4 },

  // The projector is on the wrong input. Three wall switches, each a full jump
  // above the surface named (px above the floor), spread through the stage: one
  // under the first classroom's projector screen, one in the prep area, one by the
  // exit. None is in the dark classroom. Any order; each stays switched once
  // hit, even after a wipeout. The door stays locked till all three are done.
  hdmi: {
    switches: [
      { x: 111, on: 0, where: 'whereHdmiRoom1' }, // classroom 1, under the pull-down projector screen
      { x: 244.5, on: 32, where: 'whereHdmiPrep' }, // the prep area, over the bench
      { x: 488, on: 48, where: 'whereHdmiExit' }, // over the last counter, by the exit
    ] as { x: number; on: number; where: StringKey }[],
    room: 104, // the chip shows from the first switch on
  },

  // The second classroom has its lights out, from its doorway's wall all the
  // way to the exit (Nick, Dec 10: no lit stretch before the door; Dec 12: the
  // dark starts right at the wall's edge, 287.5 + DOORWAY.wall / 2). It is drawn
  // in a cool palette: black walls, teal room (tint.ts). The HDMI switch by the
  // exit, the exit door, hazards and pickups keep their own colours on top.
  cool: { from: 287.75, to: 503 },

  // The physics teacher walks up and down this table top in the first classroom, running his demos (Nick, Dec 18).
  // inset is how far in from each end of the table his hips turn round, in tiles. He is scenery: nothing touches him.
  teacher: { on: 'T2', inset: 0.875 },

  // Rooms: classroom 1, the teacher prep area, classroom 2 (dark). Doorway centres in tiles.
  doorways: [215, 287.5],
  prep: { from: 216.5, to: 286, hood: 219, printers: 227.5, chem: 234, pegs: 258.5, desk: 264 },

  // Wall art for the jokes, in tiles across and px down the wall. All of it
  // sits above head height and clear of every ledge, atom and plume.
  decor: {
    jokeBoard: { x: 5, wide: 5.5, top: 46, tall: 62 },
    jokeFrom: 5.5, // the joke shows in the caption lane from here to the first stool hint
    atomPoster: { x: 1.5, wide: 2.5, top: 54, tall: 46 },
    flaskPoster: { x: 11.25, wide: 2.5, top: 54, tall: 46 },
    candyJarX: 17.25,
    pennantX: 21,
    brainBreak: { x: 60.5, wide: 4, top: 60, tall: 28 },
    // The projector screen hangs over the quiet stretch before the attendance station.
    screen: { x: 104.5, wide: 7.5, top: 38, tall: 56 }, // ends clear of the HDMI switch under it
    scalpFrom: 105.5,
    scalpTo: 112,
    blackBelt: { x: 113.5, wide: 3, top: 62, tall: 30 },
  },
};

export const LEDGE_THICKNESS = 12;

/** The long counter along the back wall is scenery; its worktop is this far above the floor line, in px. */
export const BACK_COUNTER_TOP = 36;

// ---- Builder ----------------------------------------------------------------

export function blockToSolid(b: Block, floorY: number): Solid {
  const top = floorY - b.high * T;
  if (b.kind === 'ledge') return { id: b.id, kind: b.kind, x: b.x * T, y: top, w: b.wide * T, h: LEDGE_THICKNESS };
  return { id: b.id, kind: b.kind, x: b.x * T, y: top, w: b.wide * T, h: b.high * T };
}

/** The floor and the two end walls of a level `width` px long, whose ceiling is at `top`. */
/** The wall between two rooms seen end-on, the open door, and how far over the floor the top of the doorway is (px). */
export const DOORWAY = { wall: 8, door: 30, head: 80 } as const;

/**
 * The wall over each doorway, from above the ceiling down to the top of the
 * doorway: solid, so a jump bonks on its head and he can't jump into it or
 * over it. He walks under it (he is 58 px tall; the doorway is 80).
 */
export function doorwayHeads(doorways: readonly number[], floorY: number, top = 0): Solid[] {
  return doorways.map((cx, i) => ({
    id: `doorway-head-${i + 1}`,
    kind: 'wall' as const,
    x: cx - DOORWAY.wall / 2,
    y: top - 200,
    w: DOORWAY.wall,
    h: floorY - DOORWAY.head - (top - 200),
  }));
}

export function roomSolids(width: number, floorY: number, top = 0): Solid[] {
  const wall = 32;
  return [
    { id: 'floor', kind: 'floor', x: -wall, y: floorY, w: width + wall * 2, h: VIEW.height - floorY + 32 },
    { id: 'wall-left', kind: 'wall', x: -wall, y: top - 200, w: wall, h: floorY - top + 200 },
    { id: 'wall-right', kind: 'wall', x: width, y: top - 200, w: wall, h: floorY - top + 200 },
  ];
}

/** A challenge target a full jump above the surface at `surfaceY`, centred on x: walking or a hop never reaches it. */
export const TASK_BOX = { w: 20, h: 16, clear: 96 } as const;
export function taskBox(x: number, surfaceY: number): Rect {
  return { x: x - TASK_BOX.w / 2, y: surfaceY - TASK_BOX.clear - TASK_BOX.h, w: TASK_BOX.w, h: TASK_BOX.h };
}

export function buildLevel(lab: typeof LAB = LAB): Level {
  const width = lab.widthTiles * T;
  const height = VIEW.height;
  const floorY = lab.floorRow * T;

  const px = (tile: number): number => tile * T;
  const solids: Solid[] = [...roomSolids(width, floorY), ...doorwayHeads(lab.doorways.map(px), floorY), ...lab.blocks.map((b) => blockToSolid(b, floorY))];
  const block = (id: string): Block => {
    const b = lab.blocks.find((x) => x.id === id);
    if (!b) throw new Error(`No block named ${id}`);
    return b;
  };

  const captions: Caption[] = [
    { from: -Infinity, to: px(lab.decor.jokeFrom), keys: 'hintMoveKeys', touch: 'hintMoveTouch' },
    { from: px(lab.decor.jokeFrom), to: px(11), keys: 'jokeLabel', touch: 'jokeLabel', joke: true },
    { from: px(11), to: px(28), keys: 'hintHopKeys', touch: 'hintHopTouch' },
    { from: px(28), to: px(40), keys: 'hintStopper', touch: 'hintStopper' },
    { from: px(40), to: px(58), keys: 'hintAtoms', touch: 'hintAtoms' },
    { from: px(58), to: px(76), keys: 'hintVent', touch: 'hintVent' },
    { from: px(76), to: px(93), keys: 'hintVentTables', touch: 'hintVentTables' },
    { from: px(93), to: px(104), keys: 'hintDetour', touch: 'hintDetour' },
    { from: px(104), to: px(116), keys: 'hintHdmiFirst', touch: 'hintHdmiFirst' },
    { from: px(116), to: px(134), keys: 'hintCheckpoint', touch: 'hintCheckpoint' },
    { from: px(134), to: px(159), keys: 'hintProjector', touch: 'hintProjector' },
    { from: px(159), to: px(172), keys: 'hintCoffee', touch: 'hintCoffee' },
    { from: px(172), to: px(202), keys: 'hintRacks', touch: 'hintRacks' },
    { from: px(202), to: px(216), keys: 'hintOnward', touch: 'hintOnward' },
    { from: px(216), to: px(226), keys: 'hintStatic', touch: 'hintStatic' },
    { from: px(226), to: px(240), keys: 'hintGoggles', touch: 'hintGoggles' },
    { from: px(240), to: px(249), keys: 'hintDetour2', touch: 'hintDetour2', locked: 'hintHdmiPrep', lockedFor: 1 },
    { from: px(249), to: px(258), keys: 'hintDetour2', touch: 'hintDetour2' },
    { from: px(258), to: px(277), keys: 'hintStaticTable', touch: 'hintStaticTable' },
    { from: px(277), to: px(286), keys: 'hintCheckpoint2', touch: 'hintCheckpoint2' },
    // The first puddle is 13 tiles past the station: under a second and a half at a run,
    // less than the station's own line lasts. The jump instruction comes first.
    { from: px(286), to: px(297), keys: 'hintSpill', touch: 'hintSpill', takesOver: ['toastCheckpoint2'] },
    { from: px(297), to: px(305), keys: 'hintBurner', touch: 'hintBurner' },
    { from: px(305), to: px(325), keys: 'hintBenchRow', touch: 'hintBenchRow' },
    { from: px(325), to: px(361), keys: 'hintLaneSpill', touch: 'hintLaneSpill' },
    { from: px(361), to: px(437), keys: 'hintMix', touch: 'hintMix' },
    { from: px(437), to: px(490), keys: 'hintSprint', touch: 'hintSprint', locked: 'hintHdmi', lockedFor: 2 },
    { from: px(490), to: Infinity, keys: 'hintExit', touch: 'hintExit', locked: 'hintHdmiLocked', missing: true },
  ];

  const wallRect = (d: { x: number; wide: number; top: number; tall: number }): Rect => ({ x: px(d.x), y: d.top, w: px(d.wide), h: d.tall });

  // Referenced so a renamed block fails loudly here rather than in a test.
  block('T5');
  block('C1');

  return {
    id: 'lab',
    name: lab.name,
    width,
    height,
    top: 0,
    floorY,
    solids,
    spawn: { x: px(lab.spawnTile), y: floorY },
    startMat: { x: px(lab.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(lab.checkpointTile), spawnX: px(lab.checkpointTile + 1) },
    checkpoints: [lab.checkpointTile, lab.checkpoint2Tile].map((tile) => ({ x: px(tile), spawnX: px(tile + 1) })),
    burners: lab.burners.map((b) => {
      const on = block(b.on);
      return { id: b.id, x: px(on.x + b.at), baseY: floorY - px(on.high), offset: b.offset };
    }),
    staticlings: lab.staticlings.map((z) => ({
      id: z.id,
      y: z.on === 'floor' ? floorY : floorY - px(block(z.on).high),
      xMin: px(z.from),
      xMax: px(z.to),
      startX: px(z.start),
      dir: z.dir,
      throws: z.throws,
    })),
    spills: lab.spills.map((sp) => ({ id: sp.id, x: px(sp.x), w: px(sp.wide) })),
    doors: [],
    bookCarts: [],
    lifts: [],
    ledges: [],
    countdown: false,
    bell: true,
    hall: null,
    galleria: null,
    task: {
      kind: 'hdmi',
      ordered: false,
      targets: lab.hdmi.switches.map((sw, i) => ({ id: `H${i + 1}`, where: sw.where, ...taskBox(px(sw.x), floorY - sw.on) })),
      room: { from: px(lab.hdmi.room), to: width },
    },
    cool: { from: px(lab.cool.from), to: px(lab.cool.to) },
    vents: lab.vents.map((v) => ({
      id: v.id,
      x: px(v.x),
      w: px(v.wide),
      plumeHeight: v.plume,
      offset: v.offset,
      waitZone: v.wait ? { x: px(v.wait.x), y: floorY, w: px(v.wait.wide), h: 4 } : null,
    })),
    projectors: lab.projectors.map((p) => ({
      id: p.id,
      xMin: px(p.from),
      xMax: px(p.to),
      startX: px(p.start),
      dir: -1,
      wakeX: px(p.wake),
      pairedVents: p.pairedVents,
    })),
    atoms: lab.atoms.map((a) => ({
      id: a.id,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: floorY - px(a.above) - ATOM_HOVER,
    })),
    goggles: lab.goggles.map((g) => ({ x: px(g.x), y: floorY - px(g.above) - g.hover })),
    proteins: lab.proteins.map((g) => ({ x: px(g.x), y: floorY - px(g.above) - g.hover })),
    coffee: { x: px(lab.coffee.x), y: floorY - px(lab.coffee.above) - lab.coffee.hover },
    exit: {
      x: px(lab.exit.x),
      y: floorY - px(lab.exit.high),
      w: px(lab.exit.wide),
      h: px(lab.exit.high),
    },
    beats: [...lab.beatStarts.map(px), width],
    captions,
    decor: {
      jokeBoard: wallRect(lab.decor.jokeBoard),
      jokeZone: { from: px(lab.decor.jokeFrom), to: px(11), hold: px(lab.beatStarts[1]!) }, // held to the end of the safe entry beat
      eyePosters: [wallRect(lab.decor.atomPoster), wallRect(lab.decor.flaskPoster)],
      candyJar: { x: px(lab.decor.candyJarX), y: floorY - BACK_COUNTER_TOP }, // standing on the back counter
      screen: wallRect(lab.decor.screen),
      scalpZone: { from: px(lab.decor.scalpFrom), to: px(lab.decor.scalpTo) },
      pennant: { x: px(lab.decor.pennantX), y: 44 },
      brainBreak: wallRect(lab.decor.brainBreak),
      blackBelt: wallRect(lab.decor.blackBelt),
      doorways: lab.doorways.map(px),
      prep: {
        from: px(lab.prep.from),
        to: px(lab.prep.to),
        hood: px(lab.prep.hood),
        printers: px(lab.prep.printers),
        chem: px(lab.prep.chem),
        pegs: px(lab.prep.pegs),
        desk: px(lab.prep.desk),
      },
    },
    teacher: (() => {
      const t = block(lab.teacher.on);
      return { from: px(t.x + lab.teacher.inset), to: px(t.x + t.wide - lab.teacher.inset), top: floorY - t.high * T };
    })(),
  };
}


export function solidById(level: Level, id: string): Solid {
  const s = level.solids.find((x) => x.id === id);
  if (!s) throw new Error(`No solid named ${id}`);
  return s;
}

/** Damaging footprint of a vent's plume while it is active. */
export function plumeRect(level: Level, vent: VentDef): Rect {
  const inset = 3;
  return {
    x: vent.x + inset,
    y: (vent.baseY ?? level.floorY) - vent.plumeHeight,
    w: vent.w - inset * 2,
    h: vent.plumeHeight,
  };
}

/** Damaging footprint of a burner's flame while it is lit. */
export function flameRect(tune: { burnerFlameWidth: number; burnerFlameHeight: number }, burner: BurnerDef): Rect {
  return {
    x: burner.x - tune.burnerFlameWidth / 2,
    y: burner.baseY - tune.burnerFlameHeight,
    w: tune.burnerFlameWidth,
    h: tune.burnerFlameHeight,
  };
}

/** The strip of a spill that hurts: feet on the floor inside it. */
export function spillRect(level: Level, tune: { spillDepth: number }, spill: SpillDef): Rect {
  const inset = 2;
  return { x: spill.x + inset, y: level.floorY - tune.spillDepth, w: spill.w - inset * 2, h: tune.spillDepth };
}

/** The locker's body: furniture, always there. */
export function lockerRect(level: Level, door: LockerDoorDef): Rect {
  return { x: door.x, y: level.floorY - LOCKER.h, w: LOCKER.w, h: LOCKER.h };
}

/** The open locker door, standing out to the right of the body. Its top edge can be stood on; the rest hurts. */
export function doorRect(level: Level, tune: { doorWidth: number; doorHeight: number }, door: LockerDoorDef): Rect {
  return { x: door.x + LOCKER.w, y: level.floorY - tune.doorHeight, w: tune.doorWidth, h: tune.doorHeight };
}

/** A Staticling riding an equipment cart: its hurt box, sitting this far into the cart's top. */
export const CREW = { w: 12, h: 12, sink: 2 } as const;

/** The Staticlings riding an equipment cart at left edge x, spaced evenly along its top. */
export function crewRects(level: Level, tune: { bookCartWidth: number; bookCartHeight: number }, x: number, def: BookCartDef): Rect[] {
  const n = def.crew ?? 0;
  if (n <= 0) return [];
  const { w, h } = cartSize(def, tune);
  const out: Rect[] = [];
  for (let i = 0; i < n; i++) {
    const cx = x + (w * (i + 1)) / (n + 1);
    out.push({ x: cx - CREW.w / 2, y: level.floorY - h - CREW.h + CREW.sink, w: CREW.w, h: CREW.h });
  }
  return out;
}

/** A volleyball's size, logical px. */
export const VOLLEY_BALL = 22;

/**
 * Where a volley zone's ball is, `k` of the way (0 to 1) through its flight: lobbed from the gap's left lip, up to the
 * top of the zone and down to the right lip. Its hurt box is the ball, 3 px in from each side.
 */
export function volleyBallAt(vent: VentDef, base: number, k: number): { x: number; y: number } {
  const d = VOLLEY_BALL;
  return { x: vent.x + 4 + (vent.w - 8 - d) * k, y: base - d - (vent.plumeHeight - d) * 4 * k * (1 - k) };
}

export function volleyBallRect(level: Level, vent: VentDef, k: number): Rect {
  const { x, y } = volleyBallAt(vent, vent.baseY ?? level.floorY, Math.max(0, Math.min(1, k)));
  return { x: x + 3, y: y + 3, w: VOLLEY_BALL - 6, h: VOLLEY_BALL - 6 };
}

/** Body of a book cart at left edge x. Its top edge is the surface he can stand on. */
export function bookCartRect(level: Level, tune: { bookCartWidth: number; bookCartHeight: number }, x: number, def?: BookCartDef): Rect {
  const { w, h } = cartSize(def, tune);
  return { x, y: level.floorY - h, w, h };
}

/** A cart's hurt box size: its own, or the book cart's. */
export function cartSize(def: BookCartDef | undefined, tune: { bookCartWidth: number; bookCartHeight: number }): { w: number; h: number } {
  return def?.size ?? { w: tune.bookCartWidth, h: tune.bookCartHeight };
}

/** A cart's speed in px/s: its own, or the book cart's. */
export function cartSpeed(def: BookCartDef, tune: { bookCartSpeed: number }): number {
  return def.speed ?? tune.bookCartSpeed;
}

/** Body of the Staticling riding a cart at left edge x: standing in the middle of its top. */
export function riderRect(
  level: Level,
  tune: { bookCartWidth: number; bookCartHeight: number; staticWidth: number; staticHeight: number },
  x: number,
): Rect {
  return {
    x: x + (tune.bookCartWidth - tune.staticWidth) / 2,
    y: level.floorY - tune.bookCartHeight - tune.staticHeight,
    w: tune.staticWidth,
    h: tune.staticHeight,
  };
}

/** A lift's platform with its surface at y. */
export function liftRect(lift: LiftDef, y: number): Rect {
  return { x: lift.x, y, w: lift.w, h: LIFT_THICKNESS };
}

/** How many steps a tray's loop takes, and how many of them it is on the belt. */
export function trayLoop(belt: BeltDef, tune: { beltSpeed: number; trayWidth: number; trayAway: number }): { ride: number; period: number } {
  const ride = Math.round(((belt.w + tune.trayWidth) / tune.beltSpeed) * SIM_HZ);
  return { ride, period: ride + Math.max(1, Math.round(tune.trayAway * SIM_HZ)) };
}

/**
 * Where a tray is at `tick`: the part of it that is on the belt, or null while
 * it is away. It is a function of the clock alone, so it never needs resetting.
 */
export function trayRect(
  belt: BeltDef,
  tune: { beltSpeed: number; trayWidth: number; trayHeight: number; trayAway: number },
  def: TrayDef,
  tick: number,
): Rect | null {
  const { ride, period } = trayLoop(belt, tune);
  const t = (((tick + Math.round(def.offset * SIM_HZ)) % period) + period) % period;
  if (t >= ride) return null;
  const gone = (tune.beltSpeed * t) / SIM_HZ;
  const left = belt.dir < 0 ? belt.x + belt.w - gone : belt.x - tune.trayWidth + gone;
  const x0 = Math.max(belt.x, left);
  const x1 = Math.min(belt.x + belt.w, left + tune.trayWidth);
  if (x1 - x0 < 1) return null;
  return { x: x0, y: belt.y - tune.trayHeight, w: x1 - x0, h: tune.trayHeight };
}

/** How far a tray's rider sits down into its tray, in px. */
export const TRAY_RIDER_SINK = 2;

/**
 * The Staticling sitting on the middle of a tray: the part of its body that is
 * over the belt, or null while none of it is. `tray` is the tray's own part on
 * the belt, from trayRect. The rider comes out of the hatch and goes back in
 * with its tray, a sliver at a time, and it is drawn from this same box: what
 * can be seen of it is what can be touched.
 */
export function trayRiderRect(belt: BeltDef, tray: Rect, tune: { trayWidth: number; staticWidth: number; staticHeight: number }): Rect | null {
  // Where the whole tray is, of which `tray` is the part on the belt.
  const left = tray.x > belt.x + 0.01 ? tray.x : tray.x + tray.w - tune.trayWidth;
  const body = left + (tune.trayWidth - tune.staticWidth) / 2;
  const x0 = Math.max(belt.x, body);
  const x1 = Math.min(belt.x + belt.w, body + tune.staticWidth);
  if (x1 - x0 < 1) return null;
  return { x: x0, y: tray.y + TRAY_RIDER_SINK - tune.staticHeight, w: x1 - x0, h: tune.staticHeight - TRAY_RIDER_SINK };
}

/** Which trip along its belt a tray is on at `tick`: it goes up by one each time the tray comes out of its hatch again. */
export function trayTrip(belt: BeltDef, tune: { beltSpeed: number; trayWidth: number; trayAway: number }, def: TrayDef, tick: number): number {
  const { period } = trayLoop(belt, tune);
  return Math.floor((tick + Math.round(def.offset * SIM_HZ)) / period);
}

/**
 * Whether a tray's rider is lying flat: it was stomped at `stompedAt` (-1 for never) and its tray has
 * not yet been round through the hatch. It comes back out whole on the tray's next trip.
 */
export function trayRiderDown(belt: BeltDef, tune: { beltSpeed: number; trayWidth: number; trayAway: number }, def: TrayDef, stompedAt: number, tick: number): boolean {
  return stompedAt >= 0 && trayTrip(belt, tune, def, stompedAt) === trayTrip(belt, tune, def, tick);
}

/** Steps until a tray next starts out of its hatch (0 while it is on the belt). */
export function trayDue(belt: BeltDef, tune: { beltSpeed: number; trayWidth: number; trayAway: number }, def: TrayDef, tick: number): number {
  const { ride, period } = trayLoop(belt, tune);
  const t = (((tick + Math.round(def.offset * SIM_HZ)) % period) + period) % period;
  return t < ride ? 0 : period - t;
}

/** The hint for where he is: a low caption if he is down where one applies, otherwise the route's hint for this stretch. */
export function captionAt(level: Level, centre: number, feetY: number): Caption | undefined {
  const inside = (c: Caption): boolean => centre >= c.from && centre < c.to;
  return level.lowCaptions?.find((c) => inside(c) && feetY >= (c.atOrBelow ?? -Infinity)) ?? level.captions.find(inside);
}

/** Pickup boxes for the goggles, the coffee mug and the protein bar, centred on their points. */
export function proteinRect(p: Point): Rect {
  return { x: p.x - 8, y: p.y - 5, w: 16, h: 10 };
}

export function gogglesRect(p: Point): Rect {
  return { x: p.x - 8, y: p.y - 5, w: 16, h: 10 };
}

export function coffeeRect(p: Point): Rect {
  return { x: p.x - 6, y: p.y - 7, w: 12, h: 14 };
}

/** How far a dropping Staticling's feet are below the ceiling or deck it comes through, as it lets go: its own height and a couple of px. */
export const DROP_GAP = 18;

/** How far below the top of the view a portal opens, px, when the ceiling over a dropper is out of sight. */
export const PORTAL_DROP = 24;

/**
 * Turn some of a level's Staticlings into ceiling droppers. `leads` maps a
 * Staticling's id to how many tiles before the left end of its beat his centre
 * sets it off. It comes through the underside of whatever is over its start
 * (a deck or a shelf more than a body's height up), or through the ceiling.
 */
export function withDrops(level: Level, leads: Record<string, number>): Level {
  for (const id of Object.keys(leads)) {
    const def = level.staticlings.find((z) => z.id === id);
    if (!def) throw new Error(`No Staticling named ${id}`);
    if (def.throws) throw new Error(`${id} throws: a dropper only walks`);
  }
  const staticlings = level.staticlings.map((def): StaticlingDef => {
    const lead = leads[def.id];
    if (lead === undefined) return def;
    const over = dropCeiling(level, def);
    // In a tall room the ceiling may be out of sight from its surface: there it comes out of a portal near the top of the view.
    const viewTop = Math.max(level.top, Math.min(0, def.y - level.floorY + (level.cameraLift ?? 0)));
    const portal = over < viewTop;
    return { ...def, drop: { from: (portal ? viewTop + PORTAL_DROP : over) + DROP_GAP, trigger: def.xMin - lead * T, portal } };
  });
  return { ...level, staticlings };
}

/** The y a dropper over `def`'s start comes through: the lowest underside over it with room for a fall, or the room's top. */
export function dropCeiling(level: Level, def: StaticlingDef): number {
  const x0 = def.startX;
  const x1 = def.startX + 18;
  let y = level.top;
  for (const s of level.solids) {
    if (s.kind === 'wall' || s.kind === 'floor') continue;
    if (s.x >= x1 || s.x + s.w <= x0) continue;
    const under = s.y + s.h;
    if (under <= def.y - 60 && under > y) y = under;
  }
  return y;
}

// Two of the floor Staticlings come down through the ceiling tiles as he nears them.
export const LEVEL: Level = withDrops(buildLevel(), { Z1: 9, Z4: 10 });
