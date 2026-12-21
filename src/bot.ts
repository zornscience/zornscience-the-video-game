// A scripted player for tests and for the browser check. It plays through
// the same step() as a person does and only ever produces Left/Right/Jump.
//
// It walks right, jumps onto whatever blocks it, jumps a spill or a
// Staticling in its way, lands on book carts and rides one across a wet floor,
// and hops for the atoms its route wants. At each "gate" (a spot that is always safe to stand on) it
// copies the game state, plays ahead to the next gate, and only sets off when
// that rehearsal takes no hit. Because the simulation is deterministic, the
// real run then matches the rehearsal step for step.

import { capsuleLanded, fightOn } from './brassfight';
import { surgeHurtRect } from './surges';
import { LEDGE_SIZE, boomRect, bookCartRect, cartSpeed, ledgeRect, trayRect, type Level, type LevelId, type LiftDef } from './level';
import { NO_INPUT, createState, jamCleared, roamerLid, staticlingRect, step, type SimInput, type SimState } from './sim';
import { VIEW, gravity, jumpSpeed, type Tunables } from './tunables';

export interface BotRoute {
  name: string;
  atoms: 'none' | 'main' | 'all';
  coffee: boolean; // hop for the mug
  shortHops?: boolean; // jump a wet floor only as far as its width asks, so atoms beyond it are left alone
  carefulHops?: boolean; // leave a pickup for after the next gate when a hop for it now would carry him past that gate
  highAtoms?: boolean; // stop under a wanted atom that only a full jump from this spot reaches, and jump straight up
  ledgeSteps?: boolean; // climb by the bleachers, and wait for the Cardboard Champion to fold when a wanted atom is over it
  tables?: boolean | readonly string[]; // climb onto table tops and cross from one to the next: all of them, or only these
  strict?: boolean; // a rehearsal that picks up an atom this route does not want is no good
  snugClimbs?: boolean; // climb furniture up to 50 px high with a part-held jump that only just clears it, so an atom over its top is left alone
  lipJumps: Record<string, number>; // solid id -> frames to hold Jump when leaving its right edge
  moves?: readonly BotMove[]; // set jumps from one surface to the next, in route order (the gymnasium's tiers and pull-outs)
  skipLifts?: readonly string[]; // lifts this route walks past (the basement's optional pipe run)
  gates: number[]; // px, player centre, in route order
}

/**
 * A set jump. On the surface `on` px above the floor, with his centre at tile `at`, he jumps for tile `aim`.
 * With `stop` he first stands still on that spot; with `ledge` he also waits there until that pull-out has just come fully out.
 */
export interface BotMove {
  at: number;
  on: number;
  aim: number;
  hold?: number; // frames of Jump; a full jump by default
  stop?: boolean;
  ledge?: string;
}

export interface BotMemory {
  gate: number; // index of the next gate to stop at
  hold: number; // frames left to keep Jump down
  holdDir: 0 | 1; // which way to steer while it is down
  prevJump: boolean;
  aim: number; // px: where he is steering his centre to in this jump, -1 when he just holds right
  move: number; // index of the next set jump in the route's moves
  plan: JamPlan | null; // a jump at the jammed copier's end of the office, played out step by step exactly as it was rehearsed
}

/** A jump in the jammed copier's room: Jump held for `hold` steps, steering for `aim` until a landing on the copier throws him. */
export interface JamPlan {
  hold: number;
  aim: number;
  t: number;
  latch: number; // landings on the copier when the jump started
}

export interface BotInput {
  dir: -1 | 0 | 1;
  jump: boolean;
}

const T = VIEW.tile;
const FULL = 30; // frames; longer than the rise, so a full jump
const SURGE_LEAD = 0.12; // s: he jumps a surge when it is this long from reaching him
const SURGE_SETTLE = 20; // steps after a surge jump lands that the rehearsal goes on, standing still
const HOP_HOLD = 8; // frames of Jump for a hop off a basement tier that peaks under the catwalk
const TOP_RISE = 44; // px: the highest table top he jumps up onto
const HOP_REACH = 64; // px: a little more than a running tap of Jump carries him
const tiles = (list: number[]): number[] => list.map((x) => x * T);

// Gates stand clear of every plume, cart lane, flame, spill and Staticling beat.
const LOWER_GATES = tiles([
  29, 62.5, 80.5, 130.5, 156.5, 167, 199.5, 221, 244.5, 269, 287.5, 300, 309.5, 323, 329, 357.5, 371.25, 374.75, 381.5, 404.5, 414, 433.5, 454, 464.5, 487.5,
]);
const BENCH_ROW = { T11: 10, T12: 10, T15: 10 }; // table to table, over a spill or a vent

/** Ground route. Minimal jumps, no atoms; takes the Coffee through the vent-and-cart lane. */
export const ROUTE_ZERO: BotRoute = {
  name: 'zero atoms, with Coffee',
  atoms: 'none',
  coffee: true,
  strict: true,
  lipJumps: { T3: 10, ...BENCH_ROW },
  gates: LOWER_GATES,
};

/** Ground route collecting the 25 main atoms, without the Coffee. */
export const ROUTE_MAIN: BotRoute = {
  name: 'main route, no Coffee',
  atoms: 'main',
  coffee: false,
  lipJumps: { T3: 10, ...BENCH_ROW },
  gates: LOWER_GATES,
};

/** Every detour: all 40 atoms, upper shelves, without the Coffee. */
export const ROUTE_ALL: BotRoute = {
  name: 'all 40 atoms, upper shelves',
  atoms: 'all',
  coffee: false,
  lipJumps: { T3: 10, T4: FULL, T5: FULL, C1: FULL, SH3: 9, SH4: 1, T9: FULL, ...BENCH_ROW, C3: FULL, C4: FULL, T8: FULL },
  gates: tiles([
    29, 62.5, 80.5, 130.5, 138, 156.5, 167, 199.5, 221, 244.5, 269, 287.5, 300, 309.5, 323, 329, 357.5, 371.25, 374.75, 381.5, 404.5, 414, 433.5, 454, 464.5, 472.5, 487.5,
  ]),
};

// ---- Level 2: the locker hall ----
// Gates stand clear of every door, cart lane, wet floor and Staticling beat.
// Two of them are on furniture beside a cart lane: the trophy case and the last bin.
const HALL_GATES = tiles([
  25.5, 56.5, 71, 93.5, 111.75, 120, 139, 156, 162, 182, 200, 206.5, 218, 226.5, 233, 250, 255, 276, 282.5, 295.5, 304.5, 312.5, 330, 348, 360, 365.75,
  389.5, 407.25, 415, 420, 426,
]);

/** Hall, ground route. No atoms; rides the first wide wet floor and takes the Coffee into the long hall. */
export const HALL_ZERO: BotRoute = {
  name: 'hall: zero atoms, with Coffee',
  atoms: 'none',
  coffee: true,
  shortHops: true,
  lipJumps: {},
  gates: HALL_GATES,
};

/** Hall, ground route collecting the main atoms, without the Coffee: both wide wet floors are ridden. */
export const HALL_MAIN: BotRoute = {
  name: 'hall: main route, no Coffee',
  atoms: 'main',
  coffee: false,
  lipJumps: {},
  gates: HALL_GATES,
};

/** Hall, every detour: all the atoms, the shelves, the two over the cart lanes, without the Coffee. */
export const HALL_ALL: BotRoute = {
  name: 'hall: all atoms, shelves and cart tops',
  atoms: 'all',
  coffee: false,
  lipJumps: { N2: FULL, C1: FULL, SH2: 1, C2: FULL },
  gates: HALL_GATES,
};

// ---- Level 3: the galleria ----
// Gates stand clear of every steam grille and Staticling beat. Lifts need none:
// he waits for a lift wherever one is the way on.
// Two are on the benches under the bleachers. The work yard needs none: yardDetour takes him through it.
const GALLERIA_GATES = tiles([
  40, 60.5, 67, 76.5, 90.5, 95.5, 119.5, 125, 136, 144.75, 150.5, 176.5, 186.5, 204.5, 210.5, 213, 219.5, 224.5, 229.25, 239, 244.75, 251, 263, 272.75, 278.5, 285.5, 291, 300.5,
  316,
]);

/** Galleria, the plain way through. No atoms; takes the Coffee through the three grilles. */
export const GALLERIA_ZERO: BotRoute = {
  name: 'galleria: zero atoms, with Coffee',
  atoms: 'none',
  coffee: true,
  carefulHops: true,
  lipJumps: {},
  gates: GALLERIA_GATES,
};

/** Galleria, collecting the main atoms, without the Coffee. */
export const GALLERIA_MAIN: BotRoute = {
  name: 'galleria: main route, no Coffee',
  atoms: 'main',
  coffee: false,
  carefulHops: true,
  lipJumps: {},
  gates: GALLERIA_GATES,
};

/** Galleria, every detour: the shelf, the pedestal, both bleachers and landings, and the Cardboard Champion, without the Coffee. */
export const GALLERIA_ALL: BotRoute = {
  name: 'galleria: all atoms, bleachers, landings and the Champion',
  atoms: 'all',
  coffee: false,
  carefulHops: true,
  highAtoms: true,
  ledgeSteps: true,
  lipJumps: { P1: FULL },
  gates: GALLERIA_GATES,
};

// ---- Level 4: the cafeteria ----
// Gates stand clear of every Staticling beat, spill and grille. None is on a
// belt: the ones in the tray returns are the steel counters, which do not move.
const LUNCH_GATES = tiles([
  35, 45, 56, 69.5, 90, 115.6, 137, 142.25, 150.75, 171.8, 190.1, 206.25, 218.75, 233.25, 246.75, 255, 262, 284.56, 319.2, 341.75, 355, 360.25, 371,
]);
/** Up on the table tops nothing reaches him, so the route over them has no need of the gates in the aisle underneath. */
const LUNCH_AISLE_GATES = new Set(tiles([69.5, 233.25, 246.75, 341.75]));

/** Cafeteria, the aisle. No atoms; takes the Coffee from the steel counter. */
export const LUNCH_ZERO: BotRoute = {
  name: 'cafeteria: zero atoms, with Coffee',
  atoms: 'none',
  coffee: true,
  shortHops: true,
  carefulHops: true,
  strict: true,
  lipJumps: {},
  gates: LUNCH_GATES,
};

/** Cafeteria, the aisle and the belts, collecting the main atoms, without the Coffee. */
export const LUNCH_MAIN: BotRoute = {
  name: 'cafeteria: main route, no Coffee',
  atoms: 'main',
  coffee: false,
  shortHops: true,
  carefulHops: true,
  strict: true,
  lipJumps: {},
  gates: LUNCH_GATES,
};

/** Cafeteria, every detour: all the table tops and the jump between the belts, without the Coffee. */
export const LUNCH_ALL: BotRoute = {
  name: 'cafeteria: all atoms, over the table tops',
  atoms: 'all',
  coffee: false,
  shortHops: true,
  carefulHops: true,
  highAtoms: true,
  tables: true,
  lipJumps: { B4: FULL },
  gates: LUNCH_GATES.filter((x) => !LUNCH_AISLE_GATES.has(x)),
};

// ---- Level 5: the staff office ----
// Gates stand clear of every burst's band, cart lane and Staticling beat. Copier
// lids are gates: nothing reaches them. So are the filing cabinets' tops, the
// desk over the cart in copy alley, and the third latch.
const OFFICE_GATES = tiles([
  15, 38, 60, 71.2, 86, 90.5, 107.5, 123.5, 137, 146, 160, 169.2, 177.5, 191.5, 197, 204.6, 211.85, 219.35, 228, 238, 248, 253, 263.2, 276.25, 285.2, 305.5, 310,
  316.5, 330.5, 334.5,
]);

/** Office, the floor and the copier lids. No atoms; takes the Coffee from the desk. */
export const OFFICE_ZERO: BotRoute = {
  name: 'office: zero atoms, with Coffee',
  atoms: 'none',
  coffee: true,
  shortHops: true,
  carefulHops: true,
  tables: ['D9', 'D15', 'D16'],
  strict: true,
  snugClimbs: true,
  lipJumps: { F1: 1, F2: 1 },
  gates: OFFICE_GATES,
};

/** Office, collecting the main atoms, without the Coffee. */
export const OFFICE_MAIN: BotRoute = {
  name: 'office: main route, no Coffee',
  atoms: 'main',
  coffee: false,
  highAtoms: true,
  shortHops: true,
  carefulHops: true,
  tables: ['D15', 'D16'],
  strict: true,
  snugClimbs: true,
  lipJumps: { F1: 1, F2: 1 },
  gates: OFFICE_GATES,
};

/** Office, every detour: the desks in the bursts' reach, the cabinet tops and the shared copier's lid, without the Coffee. */
export const OFFICE_ALL: BotRoute = {
  name: 'office: all atoms, desks, cabinets and the shared copier',
  atoms: 'all',
  coffee: false,
  shortHops: true,
  carefulHops: true,
  highAtoms: true,
  tables: true,
  lipJumps: { F1: 1, F2: 1 },
  gates: OFFICE_GATES,
};

// ---- Level 6: the gymnasium ----
// Gates are the safe spots: plain floor clear of every span and Staticling
// beat, the safe spots between landings, and the tiers. Past a launcher's
// barrel is safe: its ball only goes the other way. Up on the track the safe
// spots are each piece's ends, clear of its runner's laps. The gate at 99.25,
// not 99, leaves room for the hop for the floor atom at 97 whatever step he
// passes 95.5 on (carefulHops skips a hop that close to the next gate).
const GYM_FLOOR_GATES = tiles([
  22, 34, 49, 60, 68, 79, 86, 99.25, 116, 125, 135, 146, 156, 164, 175, 180, 199, 213.5, 225.5, 236.5, 244.5, 255, 266, 274, 284.5, 297, 302, 312, 320, 329.5,
]);
/** The main and high routes stop on T2 before its walk-off, on the observation tier, and on T10. */
const GYM_UP_GATES = tiles([
  17.5, 34, 49, 60, 68, 79, 86, 99.25, 116, 125, 143.8, 156, 164, 175, 180, 199, 213.5, 225.5, 236.5, 244.5, 253.8, 266, 274, 284.5, 297, 302, 312, 320, 329.5,
]);
const LOW = 52;
const HIGH = 104;
const UPPER = 148;
const TRACK = 192;
/** The high road takes the track wherever it is: R2's end over the pull-outs, R3 with its runner, and from R6 on over the twins. */
const GYM_ALL_GATES = tiles([
  17.5, 34, 49, 60, 68, 79, 86, 99.25, 116, 125, 143.8, 171.5, 175, 180, 199, 213.5, 225.5, 236.5, 244.5, 253.8, 266, 274, 278.5, 297, 302, 312, 320, 329.5,
]);
const GYM_TRACK_GATES = tiles([17.5, 41.5, 48, 82, 86, 99, 116, 125, 143.8, 171.5, 180, 199, 213.5, 225.5, 236.5, 244.5, 253.8, 266, 274, 278.5, 293.8, 300.5, 332.5]);
/** Beat 1's steps, the balcony and the observation tier, the equipment room's zigzag, and beat 6's steps. */
const GYM_STEPS = {
  beat1: [
    { at: 9.2, on: 0, aim: 11.5 },
    { at: 13.3, on: LOW, aim: 16 },
  ],
  beat4: [
    { at: 126.2, on: 0, aim: 128.3 },
    { at: 132.3, on: LOW, aim: 137.6 },
    { at: 139.6, on: LOW, aim: 142 },
  ],
  beat5: [
    { at: 200.2, on: 0, aim: 202 },
    { at: 204.3, on: LOW, aim: 207.5 },
    { at: 214.5, on: LOW, aim: 219.5 }, // the rise takes E3's atom on the way
    { at: 226.5, on: LOW, aim: 231.2 }, // and E5's
  ],
  beat6: [
    { at: 244.8, on: 0, aim: 246.8 },
    { at: 248.9, on: LOW, aim: 251.5 },
  ],
} satisfies Record<string, BotMove[]>;

/** Gymnasium, the floor: no atoms, no Coffee. Under every tier, through every box, over every Staticling. */
export const GYM_ZERO: BotRoute = {
  name: 'gym: zero atoms, the floor',
  atoms: 'none',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  gates: GYM_FLOOR_GATES,
};

/** Gymnasium, the floor route: the steps for the main atoms and the boxes across every span, without the Coffee. */
export const GYM_MAIN: BotRoute = {
  name: 'gym: main route, the floor, no Coffee',
  atoms: 'main',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  moves: [...GYM_STEPS.beat1, ...GYM_STEPS.beat4, ...GYM_STEPS.beat5, ...GYM_STEPS.beat6],
  gates: GYM_UP_GATES,
};

/** Gymnasium, the high route: all atoms, the pull-outs over the Staticlings, the top tiers and the pull-outs over the boxes, with the Coffee. */
export const GYM_ALL: BotRoute = {
  name: 'gym: all atoms, the high road, with Coffee',
  atoms: 'all',
  coffee: true,
  carefulHops: true,
  lipJumps: {},
  moves: [
    ...GYM_STEPS.beat1,
    // Beat 3: onto X2 as it comes out, up for its atom, across to X3, up for its atom.
    { at: 100.3, on: 0, aim: 103.2, ledge: 'X2' },
    { at: 103.5, on: LOW, aim: 103.5, stop: true },
    { at: 105.3, on: LOW, aim: 109.9, ledge: 'X3' },
    { at: 110.5, on: LOW, aim: 110.5, stop: true },
    ...GYM_STEPS.beat4,
    // Beat 4: up and back from the observation tier to the upper row, then up on to the running track,
    // across its gap, over the jogger, and off its end on to the equipment room's first step.
    { at: 143.5, on: HIGH, aim: 138.5, stop: true },
    { at: 138.5, on: UPPER, aim: 142.5, stop: true },
    { at: 172, on: TRACK, aim: 177.5 },
    ...GYM_STEPS.beat5,
    ...GYM_STEPS.beat6,
    // Beat 6: up and back to the upper row, on to the track, and over the span on the pull-outs.
    { at: 253, on: HIGH, aim: 247.5, stop: true },
    { at: 247.5, on: UPPER, aim: 251.5, stop: true },
    { at: 262.6, on: TRACK, aim: 265.6, ledge: 'P1' },
    { at: 266.7, on: TRACK, aim: 273.75, ledge: 'P2' },
    { at: 275, on: TRACK, aim: 278 },
  ],
  gates: GYM_ALL_GATES,
};

/**
 * Gymnasium, the running track wherever there is one: up in beat 1 over the first span, down before the pull-outs,
 * up again in beat 4, the floor of the equipment room, up in beat 6, and over the twins to the door. Past every runner.
 * Not one of the three routes the game keeps: the tests use it to show the track is a way through on its own.
 */
export const GYM_TRACK: BotRoute = {
  name: 'gym: the running track, every piece of it',
  atoms: 'none',
  coffee: false,
  lipJumps: {},
  moves: [
    ...GYM_STEPS.beat1,
    { at: 17.5, on: HIGH, aim: 12, stop: true },
    { at: 12, on: UPPER, aim: 16, stop: true },
    { at: 41.5, on: TRACK, aim: 47.5 },
    ...GYM_STEPS.beat4,
    { at: 143.5, on: HIGH, aim: 138.5, stop: true },
    { at: 138.5, on: UPPER, aim: 142.5, stop: true },
    { at: 172, on: TRACK, aim: 177.5 },
    ...GYM_STEPS.beat6,
    { at: 253, on: HIGH, aim: 247.5, stop: true },
    { at: 247.5, on: UPPER, aim: 251.5, stop: true },
    { at: 262.6, on: TRACK, aim: 265.6, ledge: 'P1' },
    { at: 266.7, on: TRACK, aim: 273.75, ledge: 'P2' },
    { at: 275, on: TRACK, aim: 278 },
    { at: 294, on: TRACK, aim: 300.5 },
  ],
  gates: GYM_TRACK_GATES,
};

// ---- Level 7: the auditorium ----
// Gates are the safe spots: stage floor clear of every flat and Staticling
// beat, and the bays between flats. Every route climbs all three catwalks:
// the spotlights are the way out. Booms and flats are timed by the rehearsal.
const FH_GATES = tiles([57, 107, 140, 146.4, 186, 197, 210, 226, 231, 244, 266, 275, 286, 297, 301, 306.6, 327.5, 334.3, 351]);
const FH_DECK = 104;
const FH_LOW = 52;
/** Up the stairs to each mezzanine, and across each gap. */
const FH_MOVES: BotMove[] = [
  { at: 87.8, on: 0, aim: 90.5 }, // onto S1
  { at: 90.8, on: FH_LOW, aim: 93.8 }, // S1 to M1
  { at: 107.2, on: FH_DECK, aim: 114.5 }, // across the first gap
  { at: 189.8, on: 0, aim: 192.5 }, // onto S3
  { at: 193, on: FH_LOW, aim: 196.5 }, // S3 to M3
  { at: 210.2, on: FH_DECK, aim: 217.5 }, // across gap Z1
  { at: 301.4, on: 0, aim: 303.8, hold: 7 }, // a hop onto island I2
  { at: 342.2, on: 0, aim: 345.2 }, // onto the low mezzanine
  { at: 351.2, on: FH_LOW, aim: 358.2 }, // across gap Z2
];

/** Field House, no atoms: the same stairs and decks as the atom routes, no Coffee. Every route beats the coach to the door. */
export const FH_ZERO: BotRoute = {
  name: 'fieldhouse: zero atoms',
  atoms: 'none',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  moves: FH_MOVES,
  gates: FH_GATES,
};

/** Field House, the main route: the same way, hopping for every main atom. */
export const FH_MAIN: BotRoute = {
  name: 'fieldhouse: main route, no Coffee',
  atoms: 'main',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  moves: FH_MOVES,
  gates: FH_GATES,
};

/** Field House, everything: full jumps for the gold atoms, with the Coffee. */
export const FH_ALL: BotRoute = {
  name: 'fieldhouse: all atoms, with Coffee',
  atoms: 'all',
  coffee: true,
  highAtoms: true,
  carefulHops: true,
  lipJumps: {},
  moves: FH_MOVES,
  gates: FH_GATES,
};

const AUD_GATES = tiles([22, 36, 50, 64, 80, 119, 128, 136, 146, 157.5, 195, 231, 245, 256, 265, 274, 310]);
const RISE = 52;
/** Up to each catwalk, and across the prop room's risers. */
const AUD_MOVES: BotMove[] = [
  { at: 91.2, on: RISE, aim: 93.5 }, // W2's top tread to C1
  { at: 158.8, on: 0, aim: 162 }, // onto R1
  { at: 166.6, on: RISE, aim: 169.8 }, // R1 to C2
  { at: 196.8, on: 0, aim: 199.8 }, // onto P1
  { at: 204.7, on: RISE, aim: 211.2 }, // P1 to P2, over Z4
  { at: 216.7, on: RISE, aim: 223.2 }, // P2 to P3, over Z5
  { at: 274.8, on: 0, aim: 277.8 }, // onto R2
  { at: 282.6, on: RISE, aim: 285.2 }, // R2 to C3
];

/** Auditorium, no atoms: the steps, the catwalks for the spotlights, the risers, no Coffee. */
export const AUD_ZERO: BotRoute = {
  name: 'auditorium: zero atoms',
  atoms: 'none',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  moves: AUD_MOVES.filter((m) => m.at < 190 || m.at > 270), // the prop room on the floor, under the risers, over the Staticlings
  gates: AUD_GATES,
};

/** Auditorium, the main route: the same way, hopping for every main atom. */
export const AUD_MAIN: BotRoute = {
  name: 'auditorium: main route, no Coffee',
  atoms: 'main',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  moves: AUD_MOVES,
  gates: AUD_GATES,
};

/** Auditorium, everything: full jumps for the gold atoms over the risers and catwalks, with the Coffee. */
export const AUD_ALL: BotRoute = {
  name: 'auditorium: all atoms, with Coffee',
  atoms: 'all',
  coffee: true,
  carefulHops: true,
  highAtoms: true,
  lipJumps: {},
  moves: AUD_MOVES,
  gates: AUD_GATES,
};

// ---- Level 9: the basement ----
// Gates are safe floor between Staticling beats, on the landing either side of its vent, on the pipe run either side of
// its vent, and at the chamber door. Every route rides both lifts; the chamber has its own plan (brassDecide).
const BS_GATES = tiles([29, 46.5, 54.6, 60.6, 73, 80.5, 91, 108, 121, 130, 141, 155, 170, 186, 196.9, 206, 219]);
/** Onto the shelves and the catwalk for the gold atoms up there. */
const BS_SHELVES: BotMove[] = [
  { at: 34.1, on: 0, aim: 36.5 }, // onto the low shelf S1
  { at: 38.1, on: 52, aim: 42 }, // S1 to the tall S2
  { at: 54.6, on: 0, aim: 57 }, // onto S3
  { at: 58.6, on: 52, aim: 62.5 }, // S3 to the tall S4
  { at: 169.6, on: 0, aim: 172 }, // onto the low shelf S5 in the old stone
  { at: 173.4, on: 52, aim: 177.5 }, // S5 to the catwalk C1
  { at: 205.6, on: 0, aim: 208 }, // onto the low shelf S6 before the chamber door
  { at: 209.4, on: 52, aim: 213 }, // S6 to the tall S7
];

/** Basement, no atoms, no Coffee: the floor past the hatches, then the bullfight. */
export const BS_ZERO: BotRoute = {
  name: 'basement: zero atoms',
  atoms: 'none',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  gates: BS_GATES,
  skipLifts: ['L2'],
};

/** Basement, the main route: the floor past the hatches, hopping for every main atom, then the bullfight. */
export const BS_MAIN: BotRoute = {
  name: 'basement: main route',
  atoms: 'main',
  coffee: false,
  strict: true,
  carefulHops: true,
  lipJumps: {},
  gates: BS_GATES,
  skipLifts: ['L2'],
};

/** Basement, everything: the tall shelves, the pipe run, the catwalk, the Coffee in the chamber. */
export const BS_ALL: BotRoute = {
  name: 'basement: all atoms',
  atoms: 'all',
  coffee: true,
  highAtoms: true,
  carefulHops: true,
  lipJumps: {},
  moves: BS_SHELVES,
  gates: BS_GATES,
};

/** The three routes for each level: no atoms, the main route, and everything. */
export const ROUTES: Record<LevelId, { zero: BotRoute; main: BotRoute; all: BotRoute }> = {
  lab: { zero: ROUTE_ZERO, main: ROUTE_MAIN, all: ROUTE_ALL },
  hall: { zero: HALL_ZERO, main: HALL_MAIN, all: HALL_ALL },
  galleria: { zero: GALLERIA_ZERO, main: GALLERIA_MAIN, all: GALLERIA_ALL },
  lunch: { zero: LUNCH_ZERO, main: LUNCH_MAIN, all: LUNCH_ALL },
  office: { zero: OFFICE_ZERO, main: OFFICE_MAIN, all: OFFICE_ALL },
  gym: { zero: GYM_ZERO, main: GYM_MAIN, all: GYM_ALL },
  auditorium: { zero: AUD_ZERO, main: AUD_MAIN, all: AUD_ALL },
  fieldhouse: { zero: FH_ZERO, main: FH_MAIN, all: FH_ALL },
  basement: { zero: BS_ZERO, main: BS_MAIN, all: BS_ALL },
};

export function newBotMemory(): BotMemory {
  return { gate: 0, hold: 0, holdDir: 1, prevJump: false, aim: -1, move: 0, plan: null };
}

/** An atom this route wants that only a jump from the top of cart `i` reaches. */
function cartAtom(state: SimState, level: Level, tune: Tunables, route: BotRoute, i: number): { x: number; y: number } | null {
  if (route.atoms !== 'all') return null;
  const def = level.bookCarts[i]!;
  const top = level.floorY - tune.bookCartHeight;
  for (let k = 0; k < level.atoms.length; k++) {
    const a = level.atoms[k]!;
    if (state.atoms[k] || a.x < def.xMin || a.x > def.xMax) continue;
    // An atom over a desk beside the lane belongs to the desk, not the cart.
    if (def.stops && (level.tops ?? []).some((t) => a.x >= t.x && a.x <= t.x + t.w)) continue;
    const up = top - a.y;
    if (up > tune.playerHeight + 30 && up <= tune.playerHeight + tune.jumpHeight) return a;
  }
  return null;
}

/** The wet floor cart `i` is the way across, while its right end has not yet cleared it. */
function wetUnder(state: SimState, level: Level, tune: Tunables, i: number): boolean {
  const def = level.bookCarts[i]!;
  const right = state.carts[i]!.x + tune.bookCartWidth;
  return level.spills.some((sp) => sp.x < def.xMax && sp.x + sp.w > def.xMin && right < sp.x + sp.w + 4);
}

/** How long to hold Jump for a wet floor `w` px wide: a tap for two tiles, a held hop for three, a full jump beyond. */
function holdForSpill(w: number): number {
  if (w <= 2 * T) return 1;
  if (w <= 3 * T) return 9;
  return FULL;
}

/** The lift across a gap from lift `i`, when nothing level with its top stop touches its right edge: the way on is a jump. */
function hopTarget(level: Level, i: number): number {
  const def = level.lifts[i]!;
  const edge = def.x + def.w;
  if (level.solids.some((s) => s.y === def.top && s.x <= edge + 1 && s.x + s.w > edge + 1)) return -1;
  return level.lifts.findIndex((l: LiftDef) => l.x > edge && l.x - edge <= 4 * T);
}

/**
 * The x to stand at for the challenge's next target, when one is a full jump
 * over the surface he is on, close by, with nothing in the way at body height.
 * Null when there is none: a target he walks through needs nothing special.
 */
function taskGoal(state: SimState, level: Level, tune: Tunables, centre: number, feet: number): number | null {
  const task = level.task;
  if (!task || state.task.done) return null;
  for (let i = 0; i < task.targets.length; i++) {
    if (state.task.got[i] || (task.ordered && i !== state.task.n)) continue;
    const r = task.targets[i]!;
    const cx = r.x + r.w / 2;
    const up = feet - (r.y + r.h);
    if (cx - centre < -24 || cx - centre > 40 || up <= tune.playerHeight || up > tune.playerHeight + tune.jumpHeight - 4) continue;
    const lo = Math.min(centre, cx) - tune.playerWidth / 2;
    const hi = Math.max(centre, cx) + tune.playerWidth / 2;
    const blocked = level.solids.some((s) => s.kind !== 'floor' && s.kind !== 'wall' && s.y < feet - 0.5 && s.y + s.h > feet - tune.playerHeight && s.x < hi && s.x + s.w > lo);
    if (!blocked) return cx;
  }
  return null;
}

/**
 * The galleria's hoist switch is on the floor of the work yard, under the
 * gallery's last stretch. Before it is thrown he rides the third well's near
 * lift down and walks to it (and turns back if he is on the stretch by the
 * pit); after, he stands in the far lift's shaft until it picks him up, rides it
 * to the top and walks off onto the gallery. Null leaves him to the usual play.
 */
function yardDetour(state: SimState, level: Level, centre: number, feet: number): BotInput | null {
  const p = state.player;
  if (!p.grounded) return null;
  const d = level.galleria!;
  const yard = d.yard!;
  const well = d.wells.find((w) => w.x === yard.x);
  if (!well) return null;
  const top = d.gallery;
  const inWell = (l: LiftDef): boolean => l.x >= well.x && l.x + l.w <= well.x + well.w;
  const near = level.lifts.findIndex((l) => inWell(l) && l.x === well.x);
  const far = level.lifts.findIndex((l, i) => inWell(l) && i !== near);
  if (near < 0 || far < 0) return null;
  const middle = (i: number): number => level.lifts[i]!.x + level.lifts[i]!.w / 2;
  const inYard = centre > yard.x && centre < yard.x + yard.w;
  if (!state.task.done) {
    const sw = level.task!.targets[0]!;
    // On the gallery's last stretch, the pit ahead and the switch below: back into the well.
    if (Math.abs(feet - top) < 0.5 && centre >= well.x + well.w) return { dir: -1, jump: false };
    if (state.lift === near || state.lift === far) {
      const def = level.lifts[state.lift]!;
      // At the bottom, off and on to the switch; otherwise ride it, wherever it is going.
      if (state.lifts[state.lift]!.y === def.bottom) return { dir: steer(centre, sw.x + sw.w / 2), jump: false };
      return { dir: steer(centre, middle(state.lift)), jump: false };
    }
    if (inYard && feet > top + 1) return { dir: steer(centre, sw.x + sw.w / 2), jump: false };
    return null;
  }
  if (!inYard || feet <= top + 1) return null;
  // Up again by the far lift: on it, ride it to the top (the usual play walks him off it there); off it, stand in its shaft to be picked up.
  return { dir: steer(centre, middle(far)), jump: false };
}

/** Which way to lean to bring his centre over x. */
function steer(centre: number, x: number): -1 | 0 | 1 {
  return x - centre > 3 ? 1 : x - centre < -3 ? -1 : 0;
}

function holdForRise(rise: number): number {
  if (rise <= 16) return 1; // a tap clears a stool
  if (rise <= 32) return 7; // about 45 px
  return FULL;
}

/**
 * A route that did not want the Coffee but drank it on the way past (it hovers
 * where the atoms do) keeps to its usual pace: it lets go of the direction for
 * a step whenever he is going faster than a normal run, so the rest of the
 * route plays out as it was laid out.
 */
function decide(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute, gated: boolean): BotInput {
  const input = decideRaw(state, mem, level, tune, route, gated);
  if (state.coffee.timer > 0 && input.dir !== 0 && input.dir * state.player.vx >= tune.maxSpeed && (!route.coffee || nearMove(state, mem, tune, route))) return { ...input, dir: 0 };
  return input;
}

/**
 * A route that did drink the Coffee still comes up to its next set jump at a normal run, so a hop just
 * before it (for an atom) does not carry him past the spot the jump is made from.
 */
function nearMove(state: SimState, mem: BotMemory, tune: Tunables, route: BotRoute): boolean {
  const m = route.moves?.[mem.move];
  if (!m) return false;
  const ahead = m.at * T - (state.player.x + tune.playerWidth / 2);
  return ahead > 0 && ahead <= 8 * T;
}

function decideRaw(
  state: SimState,
  mem: BotMemory,
  level: Level,
  tune: Tunables,
  route: BotRoute,
  gated: boolean,
): BotInput {
  if (state.mode !== 'play') {
    mem.hold = 0;
    return { dir: 0, jump: false };
  }
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  const right = p.x + tune.playerWidth;
  const feet = p.y + tune.playerHeight;

  if (mem.hold > 0) {
    mem.hold -= 1;
    return { dir: mem.aim >= 0 ? steer(centre, mem.aim) : mem.holdDir, jump: true };
  }
  mem.holdDir = 1;

  // In the air after a jump for a lift or a ledge: steer for the spot he picked on it.
  if (p.grounded) mem.aim = -1;
  else if (mem.aim >= 0) return { dir: steer(centre, mem.aim), jump: false };

  // A radiation surge coming at him along whatever he stands on (the basement): jump it. A jump is rehearsed first:
  // carrying on the way he was going, straight up, or back. The first that nothing hurts in, and that takes no atom
  // this route leaves alone, is the one he makes. If none will do, he backs off a step and looks again.
  if (level.surges && p.grounded && !mem.prevJump) {
    const closing = Math.max(60, level.surges.speed + p.vx); // px/s
    const near = state.surges.some((sg) => {
      const r = surgeHurtRect(sg.y, sg.x);
      const gap = r.x - right;
      return r.y < feet && r.y + r.h > p.y && gap >= 0 && gap <= closing * SURGE_LEAD;
    });
    if (near) {
      // Up on a top (a shelf, the landing, the catwalk, the pipes), straight up first: it keeps him on it.
      const up = feet < level.floorY - 1;
      for (const dx of p.vx > 20 && !up ? [400, 0, -400] : [0, -400, 400]) {
        if (!surgeJumpSafe(state, level, tune, route, centre + dx)) continue;
        mem.hold = FULL - 1;
        mem.aim = Math.max(0, centre + dx);
        return { dir: steer(centre, mem.aim), jump: true };
      }
      return { dir: -1, jump: false };
    }
  }

  // So does the jammed copier's end of the office, until the jam is cleared.
  if (mem.plan && mem.plan.t > 2 && p.grounded) mem.plan = null;
  if (mem.plan) return planInput(state, mem.plan, tune);
  if (level.roamer && !jamCleared(state, level) && centre >= level.roamer.xMin - JAM_ZONE) return jamDecide(state, mem, level, tune, route);

  // The Brassman's chamber has its own plan.
  if (level.brass && centre >= level.brass.room.from + 24) return brassDecide(state, mem, level, tune, route.coffee === true);
  // The galleria's work yard: down to the hoist's switch and back up.
  if (level.galleria?.yard && level.task?.kind === 'hoist') {
    const d = yardDetour(state, level, centre, feet);
    if (d) return d;
  }
  if (p.grounded && state.lift >= 0 && !route.skipLifts?.includes(level.lifts[state.lift]!.id)) {
    const def = level.lifts[state.lift]!;
    const ls = state.lifts[state.lift]!;
    const j = hopTarget(level, state.lift);
    if (j >= 0) {
      // The way on is the other lift of the pair. Stand at this one's edge and
      // jump once a full jump is sure to come down on that one.
      const spot = def.x + def.w - 9;
      if (centre < spot - 2) return { dir: 1, jump: false };
      const other = state.lifts[j]!;
      const speed = other.phase === 'up' ? tune.liftSpeed : other.phase === 'down' ? -tune.liftSpeed : 0;
      const g = gravity(tune);
      const v = jumpSpeed(tune) - speed; // closing speed at launch: how fast he rises relative to it
      const higher = feet - other.y; // how far its surface is above his feet
      const peak = (v * v) / (2 * g) - higher; // how far over it the top of the jump passes
      const air = peak > 0 ? (v + Math.sqrt(2 * g * peak)) / g : 0;
      const need = level.lifts[j]!.x - right + 10;
      if (!mem.prevJump && peak >= 8 && tune.maxSpeed * air - 14 >= need) {
        mem.hold = FULL - 1;
        mem.aim = level.lifts[j]!.x + level.lifts[j]!.w / 2;
        return { dir: 1, jump: true };
      }
      return { dir: 0, jump: false };
    }
    // Riding: keep to the middle until it reaches its upper stop.
    if (ls.y !== def.top) return { dir: steer(centre, def.x + def.w / 2), jump: false };
  }
  // A lift is the way on from here, and it is somewhere else: wait at the edge of its shaft.
  if (p.grounded && state.lift < 0) {
    for (let i = 0; i < level.lifts.length; i++) {
      const def = level.lifts[i]!;
      if (route.skipLifts?.includes(def.id)) continue;
      if (def.top !== feet && def.bottom !== feet) continue;
      if (def.x - right < -2 || def.x - right > 10) continue;
      if (state.lifts[i]!.y !== feet) return { dir: 0, jump: false };
    }
  }

  // On a book cart he has a reason to stay on: a wet floor underneath, or an atom only its top reaches.
  for (let i = 0; i < state.carts.length; i++) {
    const r = bookCartRect(level, tune, state.carts[i]!.x);
    const mid = r.x + r.w / 2;
    const atom = cartAtom(state, level, tune, route, i);
    if (!atom && !wetUnder(state, level, tune, i)) continue;
    if (state.riding === i) {
      // Under the atom: jump straight up. Otherwise stand still and be carried.
      if (atom && Math.abs(atom.x - centre) <= 4 && !mem.prevJump) {
        mem.hold = FULL - 1;
        mem.holdDir = 0;
        return { dir: 0, jump: true };
      }
      return { dir: 0, jump: false };
    }
    // Coming down over it (after a jump, or a bounce off its rider): steer for the middle of its top.
    if (!p.grounded && feet <= r.y + 2 && Math.abs(mid - centre) < 40) {
      return { dir: mid - centre > 3 ? 1 : mid - centre < -3 ? -1 : 0, jump: false };
    }
  }

  const gateX = route.gates[mem.gate];
  if (gateX !== undefined && p.grounded && centre >= gateX - 4) {
    if (gated && !rehearse(state, mem, level, tune, route)) return { dir: 0, jump: false };
    mem.gate += 1;
  }

  // Jump needs a released frame between presses.
  if (!p.grounded || mem.prevJump) return { dir: 1, jump: false };

  // The level's challenge: a target a full jump over this surface. Stand under it and jump straight up.
  const goal = taskGoal(state, level, tune, centre, feet);
  if (goal !== null) {
    if (Math.abs(goal - centre) > 3) return { dir: steer(centre, goal), jump: false };
    if (Math.abs(p.vx) > 12) return { dir: 0, jump: false };
    mem.hold = FULL - 1;
    mem.holdDir = 0;
    mem.aim = goal;
    return { dir: 0, jump: true };
  }

  // Set jumps: the next one whose spot he is at, on its surface.
  let moveAhead = Infinity; // x of the next set jump just ahead on this surface: a pickup at or past it is left to that jump
  const moves = route.moves ?? [];
  for (let k = mem.move; k < moves.length; k++) {
    const m = moves[k]!;
    if (Math.abs(feet - (level.floorY - m.on)) > 0.5) continue;
    const x = m.at * T;
    const waits = m.stop === true || m.ledge !== undefined;
    if (x - centre > 0 && x - centre <= 48) moveAhead = Math.min(moveAhead, x);
    if (centre < x - (waits ? 40 : 3) || centre > x + 16) continue;
    if (waits) {
      if (Math.abs(centre - x) > 3) return { dir: steer(centre, x), jump: false };
      if (Math.abs(p.vx) > 12) return { dir: 0, jump: false };
      if (m.ledge !== undefined) {
        const i = level.ledges.findIndex((l) => l.id === m.ledge);
        const ls = state.ledges[i]!;
        if (ls.phase !== 3 || ls.t > 40) return { dir: 0, jump: false };
      }
    }
    mem.move = k + 1;
    mem.hold = (m.hold ?? FULL) - 1;
    mem.aim = m.aim * T;
    return { dir: steer(centre, mem.aim), jump: true };
  }

  if (route.ledgeSteps) {
    // On a bleacher: walk to its far end and jump for the landing beyond it.
    if (state.ledge >= 0 && level.ledges[state.ledge]!.kind === 'bleacher') {
      const r = ledgeRect(level.ledges[state.ledge]!, 3)!;
      if (right < r.x + r.w - 2) return { dir: 1, jump: false };
      const landing = level.solids.find((s) => s.y < feet && feet - s.y <= 40 && s.x >= right - 2 && s.x - right < 60);
      mem.hold = FULL - 1;
      mem.aim = landing ? landing.x + 13 : -1;
      return { dir: 1, jump: true };
    }
    for (let i = 0; i < level.ledges.length; i++) {
      const def = level.ledges[i]!;
      const ls = state.ledges[i]!;
      if (def.kind === 'bleacher') {
        // On the bench beside a bleacher: wait at the bench's end until the bleacher has just slid out, then jump up to it.
        const rise = feet - def.y;
        const under = level.solids.find((s) => s.kind === 'bench' && s.y === feet && centre > s.x && p.x < s.x + s.w);
        if (!under || rise < 30 || rise > 56 || def.x - (under.x + under.w) < 0 || def.x - (under.x + under.w) > 40) continue;
        if (right < under.x + under.w - 1) return { dir: 1, jump: false };
        if (ls.phase !== 3 || ls.t > 20) return { dir: 0, jump: false };
        mem.hold = FULL - 1;
        mem.aim = def.x + 30;
        return { dir: 1, jump: true };
      }
      // The Cardboard Champion, with a wanted atom over it: wait beside it until the drip has just folded it, then jump onto its wings.
      if (feet !== def.y || state.ledge >= 0) continue;
      const atom = level.atoms.find((a, k) => !state.atoms[k] && Math.abs(a.x - def.x) < 24 && a.y < def.y - LEDGE_SIZE.championHigh - tune.playerHeight);
      const spot = def.x - 46;
      if (!atom || centre < spot - 40 || centre > def.x + 40) continue;
      if (Math.abs(centre - spot) > 3) return { dir: steer(centre, spot), jump: false };
      if (ls.phase !== 3 || ls.t > 6) return { dir: 0, jump: false };
      mem.hold = FULL - 1;
      mem.aim = atom.x - 5;
      return { dir: 1, jump: true };
    }
  }

  const tables = route.tables;
  const tops = tables ? (level.tops ?? []).filter((t) => !(level.roamer && (t.kind === 'shelf' || t.kind === 'loft')) && (tables === true || tables.includes(t.id))) : [];
  const on = tops.find((t) => t.y === feet && right > t.x && p.x < t.x + t.w);
  if (route.tables) {
    if (on) {
      // A wanted atom over this table that a running hop would not do for: one only a full jump reaches,
      // or one over the far end, where a running hop would carry him off. Stop under it and jump on the spot.
      const nearEnd = right + HOP_REACH > on.x + on.w;
      const atom = level.atoms.find((a, k) => {
        const up = feet - a.y;
        if (state.atoms[k] || a.x <= on.x || a.x >= on.x + on.w || Math.abs(a.x - centre) > 48 || up <= tune.playerHeight) return false;
        if (route.atoms === 'none' || (route.atoms === 'main' && a.kind !== 'main')) return false;
        return up <= tune.playerHeight + 30 ? nearEnd : up <= tune.playerHeight + tune.jumpHeight - 4;
      });
      if (atom) {
        if (Math.abs(atom.x - centre) > 3) return { dir: steer(centre, atom.x), jump: false };
        if (Math.abs(p.vx) > 12) return { dir: 0, jump: false };
        mem.hold = feet - atom.y > tune.playerHeight + 30 ? FULL - 1 : 0;
        mem.aim = atom.x; // and stay under it on the way down
        return { dir: 0, jump: true };
      }
      // At the end of a table with something taller just past it (a filing cabinet): jump up onto that,
      // and come down under a wanted atom over it if there is one.
      const taller = level.solids.find((s) => s.kind !== 'floor' && s.kind !== 'wall' && s.y < on.y && on.y - s.y <= 32 && s.x >= on.x + on.w && s.x - (on.x + on.w) <= T);
      if (taller && right >= on.x + on.w - 1) {
        const high = level.atoms.find((a, k) => !state.atoms[k] && a.x > taller.x && a.x < taller.x + taller.w && taller.y - a.y > tune.playerHeight + 30);
        mem.hold = FULL - 1;
        mem.aim = high ? high.x - 6 : taller.x + 12;
        return { dir: 1, jump: true };
      }
      // At the end of a table: jump for the next one, when there is one within a jump.
      const next = tops.find((t) => t.y === on.y && t.x > on.x && t.x - (on.x + on.w) <= 4.5 * T);
      if (next && right >= on.x + on.w - 1) {
        mem.hold = FULL - 1;
        mem.aim = next.x + 22;
        return { dir: 1, jump: true };
      }
      // Or for a copier's lid a little higher, within a jump.
      const lid = level.solids.find((s) => s.kind === 'copier' && s.y < on.y && on.y - s.y <= 20 && s.x > on.x && s.x - (on.x + on.w) <= 6 * T);
      if (!next && lid && right >= on.x + on.w - 1) {
        mem.hold = FULL - 1;
        mem.aim = lid.x + lid.w / 2;
        return { dir: 1, jump: true };
      }
    } else {
      // A table just ahead, from the aisle or from the end of a bench: jump up onto it.
      const lip = level.solids.some((s) => s.kind !== 'floor' && s.y === feet && p.x < s.x + s.w && right >= s.x + s.w - 1);
      for (const t of tops) {
        const gap = t.x - right;
        const rise = feet - t.y;
        if (rise <= 0 || rise > TOP_RISE) continue;
        if ((gap >= -1 && gap < 3) || (lip && gap >= 3 && gap < 2.5 * T)) {
          mem.hold = (rise > 32 ? FULL : 9) - 1;
          mem.aim = t.x + 22;
          return { dir: 1, jump: true };
        }
      }
    }
  }

  let hold = 0;
  let stand = false; // jump straight up

  // Something solid directly ahead: jump onto it. With a wanted atom high over it, come down under that atom.
  for (const s of level.solids) {
    if (s.kind === 'floor' || s.kind === 'wall') continue;
    if (s.x >= right - 0.01 && s.x <= right + 2 && s.y < feet && s.y + s.h > p.y) {
      const rise = feet - s.y;
      hold = Math.max(hold, route.snugClimbs && rise > 32 && rise <= 50 ? 9 : holdForRise(rise));
      if (route.highAtoms) {
        const high = level.atoms.find((a, k) => !state.atoms[k] && a.x > s.x && a.x < s.x + s.w && s.y - a.y > tune.playerHeight + 30 && s.y - a.y <= tune.playerHeight + tune.jumpHeight - 4);
        if (high) mem.aim = high.x - 6;
      }
    }
  }

  // A spill or a live Staticling just ahead on this surface: jump it.
  if (hold === 0) {
    if (feet === level.floorY) {
      for (const sp of level.spills) {
        if (sp.x >= right - 2 && sp.x <= right + 4) hold = route.shortHops ? holdForSpill(sp.w) : FULL;
      }
    }
    for (let i = 0; i < level.staticlings.length; i++) {
      const st = state.staticlings[i]!;
      const def = level.staticlings[i]!;
      if (st.grounded || def.y !== feet) continue;
      const r = staticlingRect(def, tune, st.x);
      // A runner coming at him closes fast: jump it from further off.
      const ahead = st.dir === -1 && (def.speed ?? tune.staticSpeed) > tune.staticSpeed ? 40 : 14;
      if (r.x + r.w > p.x && r.x <= right + ahead) hold = FULL;
    }
  }

  // A lighting boom on this catwalk: jump it head-on as it comes, or close behind one rolling away (the rehearsal says when).
  if (hold === 0) {
    for (let i = 0; i < (level.booms ?? []).length; i++) {
      const def = level.booms![i]!;
      if (Math.abs(def.y - feet) > 0.5) continue;
      const b = state.booms[i]!;
      const r = boomRect(def, tune, b.x);
      const gap = r.x - right;
      if (r.x + r.w > p.x && gap <= (b.dir < 0 ? 40 : 8)) hold = FULL;
    }
  }

  // An equipment cart ahead on the track: jump it head-on as it comes, or as he reaches one standing still or rolling away.
  if (hold === 0) {
    for (let i = 0; i < state.carts.length; i++) {
      const def = level.bookCarts[i]!;
      if (!def.equipment) continue;
      const c = state.carts[i]!;
      const r = bookCartRect(level, tune, c.x, def);
      if (feet <= r.y) continue; // up on a deck or the island's top over it: not in his way
      const gap = r.x - right;
      const coming = !c.stopped && c.dir < 0;
      if (r.x + r.w > p.x && gap <= (coming ? 48 : 8)) hold = FULL;
    }
  }

  // Jump a prop flying toward him. A high shot is easier to run under.
  if (hold === 0) {
    for (const { shot } of state.staticlings) {
      if (shot && !shot.lofted && shot.dir === -1 && shot.x >= right && shot.x <= right + 44 && shot.y >= feet - 36 && shot.y < feet) hold = FULL;
    }
  }

  // A tray coming along the belt he is on, or is about to step onto: jump it. One with a rider needs the whole jump.
  if (hold === 0) {
    for (const def of level.trays ?? []) {
      const belt = level.belts![def.belt]!;
      if (belt.y !== feet) continue;
      const r = trayRect(belt, tune, def, state.tick);
      if (r && r.x + r.w > p.x && r.x <= right + (def.rider ? 22 : 14)) hold = def.rider ? FULL : 9;
    }
  }

  // A book cart ahead, with its top (or its rider) at or above his feet: jump
  // so as to come down on the middle of it. From higher furniture he walks off
  // onto it instead, and the rehearsal picks the moment.
  let ferryAim = -1;
  if (hold === 0) {
    const g = gravity(tune);
    const v0 = jumpSpeed(tune);
    for (let i = 0; i < state.carts.length; i++) {
      const c = state.carts[i]!;
      if (state.riding === i || level.bookCarts[i]!.equipment) continue;
      const r = bookCartRect(level, tune, c.x);
      const gap = r.x + r.w / 2 - centre;
      if (gap <= 0 || gap > 200) continue;
      const top = c.rider === 'live' || c.rider === 'gather' ? r.y - tune.staticHeight : r.y;
      const rise = feet - top;
      if (rise <= -4 || rise > tune.jumpHeight - 8) continue;
      // On furniture this route leaves by a jump of its own (the trophy case, for the shelves), the cart is not the way.
      if (level.solids.some((s) => route.lipJumps[s.id] !== undefined && s.y === feet && centre > s.x && p.x < s.x + s.w)) continue;
      // Furniture between him and the cart comes first.
      if (level.solids.some((s) => s.kind !== 'floor' && s.kind !== 'wall' && s.kind !== 'ledge' && s.x >= right - 1 && s.x < r.x && s.y < feet)) continue;
      const air = (v0 + Math.sqrt(v0 * v0 - 2 * g * rise)) / g; // seconds until a full jump comes back down to that height
      // A ferry waiting at its left end for him is not going anywhere until he lands.
      const def = level.bookCarts[i]!;
      const still = def.waits && c.dir === 1 && c.x <= def.xMin;
      if (still) {
        // Jump now and steer for the middle of its top: it is too short to land on at a run.
        hold = FULL;
        ferryAim = r.x + r.w / 2;
      } else if (gap <= (tune.maxSpeed - c.dir * cartSpeed(def, tune)) * air) hold = FULL;
    }
  }

  // Leaving the right edge of a surface this route jumps from.
  if (hold === 0) {
    for (const s of level.solids) {
      const wanted = route.lipJumps[s.id];
      if (wanted === undefined || s.y !== feet) continue;
      if (centre > s.x && p.x < s.x + s.w && right >= s.x + s.w - 1) hold = wanted;
    }
  }

  // A wanted pickup a short hop overhead.
  const nextGate = route.gates[mem.gate];
  const gateFirst = route.carefulHops === true && nextGate !== undefined && nextGate - centre > 4 && nextGate - centre < 56;
  if (hold === 0 && !gateFirst) {
    const overhead = (x: number, y: number): boolean => {
      const dx = x - centre;
      if (x >= moveAhead - 8) return false;
      const up = feet - y;
      return dx >= -4 && dx <= 26 && up > tune.playerHeight && up <= tune.playerHeight + 30;
    };
    if (route.atoms !== 'none') {
      for (let i = 0; i < level.atoms.length; i++) {
        const a = level.atoms[i]!;
        if (state.atoms[i] || (route.atoms === 'main' && a.kind !== 'main')) continue;
        if (overhead(a.x, a.y)) hold = 1;
      }
    }
    if (route.coffee && level.coffee && state.coffee.available && overhead(level.coffee.x, level.coffee.y)) hold = 1;
  }

  // A wanted atom that only a full jump from this spot reaches: jump straight up, so he comes down where he stood.
  if (route.highAtoms && hold === 0) {
    for (let i = 0; i < level.atoms.length; i++) {
      const a = level.atoms[i]!;
      const dx = a.x - centre;
      const up = feet - a.y;
      if (state.atoms[i] || dx < 0 || dx > 12 || up <= tune.playerHeight + 30 || up > tune.playerHeight + tune.jumpHeight - 4) continue;
      if (route.atoms === 'main' && a.kind !== 'main') continue;
      hold = FULL;
      stand = true;
    }
  }

  if (hold > 0) {
    mem.hold = hold - 1;
    mem.holdDir = stand ? 0 : 1;
    if (ferryAim >= 0 && hold === FULL) {
      mem.aim = ferryAim;
      return { dir: steer(centre, ferryAim), jump: true };
    }
    return { dir: mem.holdDir, jump: true };
  }
  return { dir: 1, jump: false };
}

/**
 * The kick battle. Stand on the floor with his back to the stone face of the
 * tier on his side of the Brassman. It walks up and winds up a rocket punch:
 * the moment it rears back, jump up onto that tier, and the punch slams it into
 * the stone below him. While it is stunned, jump off the tier right over it and
 * come down against its back: the kick lands and he bounces clear (touching it
 * any other way hurts). Now the other tier is the one on his side. Three kicks.
 * Then over to the capsule on the floor: taking it ends the level. On a route
 * that wants the Coffee, he takes it on the right tier when he is up there.
 */
function brassDecide(state: SimState, mem: BotMemory, level: Level, tune: Tunables, wantCoffee: boolean): BotInput {
  const def = level.brass!;
  const b = state.brass!;
  const p = state.player;
  const room = def.room.from;
  const rel = p.x + tune.playerWidth / 2 - room; // his centre, from the chamber's left wall
  const up = level.floorY - (p.y + tune.playerHeight); // his feet above the floor
  const go = (x: number): BotInput => ({ dir: steer(rel, x), jump: false });
  const leap = (dir: -1 | 1, aim: number): BotInput => {
    if (mem.prevJump || !p.grounded) return { dir, jump: false };
    mem.hold = FULL - 1;
    mem.aim = room + aim;
    return { dir, jump: true };
  };
  const TL = { from: 16, to: 84 };
  const TR = { from: 396, to: 464 };
  const STAND = 16; // his centre this far out from a tier's face: his back to the stone
  const onFloor = up < 1;
  const onTier = Math.abs(up - 52) < 1;
  const bx = b.x + def.w / 2 - room;
  const left = rel < bx; // the side of it he is on: he fights from that side's tier
  const spot = left ? TL.to + STAND : TR.from - STAND;

  // The Coffee floats over the right tier, just over his head: a hop takes it in passing.
  const cup = level.coffee;
  if (wantCoffee && cup && state.coffee.available && onTier && p.grounded && !mem.prevJump && Math.abs(rel - (cup.x - room)) < 12) {
    mem.hold = HOP_HOLD - 1;
    mem.aim = cup.x + (p.vx >= 0 ? 24 : -24); // on the way he was going
    return { dir: p.vx >= 0 ? 1 : -1, jump: true };
  }

  if (b.capsule === 'loose') {
    // Out cold: down onto the floor and over to the capsule once it has landed.
    if (!capsuleLanded(b)) return { dir: 0, jump: false };
    const at = b.capX - room;
    if (onFloor) return go(at);
    return go(rel < 240 ? TL.to + 12 : TR.from - 12);
  }
  if (b.intro < 0) return go(60); // on in over the sill, onto the left tier: the fight opens
  if (!fightOn(b)) return { dir: 0, jump: false }; // the change and FIGHT!: he cannot move anyway

  // The Coffee, on a route that wants it, once he is up on its tier while it waits for him.
  if (wantCoffee && cup && state.coffee.available && b.phase === 'idle' && onTier && (rel > 240) === (cup.x - room > 240)) return go(cup.x - room + 8);

  if (b.phase === 'recover') {
    // The opening: over it from the tier, down against its back. The kick is his own.
    const over: -1 | 1 = bx > rel ? 1 : -1;
    const behind = Math.sign(rel - bx) === -b.dir;
    if (onFloor && behind) return go(bx);
    if (!onTier || !p.grounded) return { dir: 0, jump: false };
    const edge = over === 1 ? TL.to - 8 : TR.from + 8;
    if (Math.abs(rel - edge) > 3) return go(edge);
    return leap(over, bx + over * 40);
  }
  if (b.phase === 'windup' || b.phase === 'punch') {
    // Up out of its reach: from his spot by the face, onto the tier.
    if (!onFloor) return { dir: 0, jump: false };
    if (Math.abs(rel - spot) > 6) return go(spot);
    return leap(left ? -1 : 1, left ? TL.to - 24 : TR.from + 24);
  }
  // Waiting for it to come at him: on the floor, back to the stone.
  if (onTier) {
    if (b.phase === 'reel') return { dir: 0, jump: false };
    return go(rel < 240 ? TL.to + 12 : TR.from - 12);
  }
  return go(spot);
}

/** Rehearse a full jump steering for `aim`: true if nothing hurts him, he takes no atom the route leaves alone, and (without a climbing plan) he lands at the height he left. */
function surgeJumpSafe(state: SimState, level: Level, tune: Tunables, route: BotRoute, aim: number): boolean {
  const s = structuredClone(state);
  for (let i = 0; i < 50; i++) {
    const held = i < FULL;
    step(s, { dir: steer(s.player.x + tune.playerWidth / 2, aim), jumpHeld: held, jumpPressed: i === 0 }, level, tune);
    if (hurtBy(s.events) || s.mode !== 'play') return false;
    for (let k = 0; k < level.atoms.length; k++) {
      if (!s.atoms[k] || state.atoms[k]) continue;
      if (route.atoms === 'none' || (route.atoms === 'main' && level.atoms[k]!.kind !== 'main')) return false;
    }
    // On a route with no climbing plan he comes down on the surface he jumped from: up on a shelf it has no plan for,
    // with an atom over its top that the route leaves alone, he could be stuck.
    if (i > 4 && s.player.grounded) {
      if (route.moves === undefined && Math.abs(s.player.y - state.player.y) >= 1) return false;
      // And nothing gets him in the moment after he lands (a Staticling just down from the pipes, the next surge).
      for (let k = 0; k < SURGE_SETTLE; k++) {
        step(s, NO_INPUT, level, tune);
        if (hurtBy(s.events) || s.mode !== 'play') return false;
      }
      return true;
    }
  }
  return true;
}

// ---- The jammed copier ----
// He gets up onto the platform (a full jump from the floor, straight up), waits at its right end, and jumps for the
// copier's lid when a rehearsal says the jump lands on it and nothing hurts him for a while after. Every move in the
// room is rehearsed first: a walk, a wait, a jump. Of the moves he would like, the first that is safe is the one he makes.

const JAM_ZONE = 11.5 * T; // px left of the copier's range where this plan takes over
const LOOK = 48; // steps a walk or a wait is rehearsed for

function hurtBy(events: readonly string[]): boolean {
  return events.some((e) => e === 'shield' || e === 'hurt' || e === 'wipeout' || e === 'gameover');
}

/** The next step of a planned jump. Clears the plan when he is down again. */
function planInput(state: SimState, plan: JamPlan, tune: Tunables): BotInput {
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  const jump = plan.t < plan.hold;
  const dir = state.latch > plan.latch ? 0 : steer(centre, plan.aim);
  plan.t += 1;
  return { dir, jump };
}

/** Rehearse a jump plan, then `after` steps standing still. The landings gained, or -1 if anything hurt him. */
function tryPlan(state: SimState, mem: BotMemory, level: Level, tune: Tunables, plan: JamPlan, after: number): { gained: number; feet: number } | null {
  const s = structuredClone(state);
  const pl = { ...plan };
  let prev = mem.prevJump;
  for (let i = 0; i < 150; i++) {
    const inp = planInput(s, pl, tune);
    step(s, { dir: inp.dir, jumpHeld: inp.jump, jumpPressed: inp.jump && !prev }, level, tune);
    prev = inp.jump;
    if (hurtBy(s.events)) return null;
    if (pl.t > 2 && s.player.grounded) break;
  }
  if (!s.player.grounded) return null;
  const feet = s.player.y + tune.playerHeight;
  for (let i = 0; i < after; i++) {
    step(s, { dir: 0, jumpHeld: false, jumpPressed: false }, level, tune);
    if (hurtBy(s.events)) return null;
  }
  return { gained: s.latch - state.latch, feet };
}

/** Rehearse holding one direction (0: standing) for LOOK steps. True if nothing hurts him. */
function safeHold(state: SimState, level: Level, tune: Tunables, dir: -1 | 0 | 1): boolean {
  const s = structuredClone(state);
  for (let i = 0; i < LOOK; i++) {
    step(s, { dir, jumpHeld: false, jumpPressed: false }, level, tune);
    if (hurtBy(s.events)) return false;
  }
  return true;
}

/** Of the directions he would like to hold, in order, the first that is safe; the last one if none is. */
function firstSafe(state: SimState, level: Level, tune: Tunables, dirs: (-1 | 0 | 1)[]): BotInput {
  for (const dir of dirs) if (safeHold(state, level, tune, dir)) return { dir, jump: false };
  return { dir: dirs[dirs.length - 1]!, jump: false };
}

function startPlan(mem: BotMemory, plan: JamPlan, state: SimState, tune: Tunables): BotInput {
  mem.plan = plan;
  return planInput(state, plan, tune);
}

function jamDecide(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): BotInput {
  const p = state.player;
  if (!p.grounded) return { dir: 0, jump: false };
  mem.plan = null;
  const def = level.roamer!;
  const pad = (level.tops ?? []).find((t) => t.kind === 'shelf')!;
  const centre = p.x + tune.playerWidth / 2;
  const feet = p.y + tune.playerHeight;
  const onPad = Math.abs(feet - pad.y) < 0.5 && p.x + tune.playerWidth > pad.x && p.x < pad.x + pad.w;
  const away = (d: -1 | 0 | 1): -1 | 0 | 1 => (d === 0 ? -1 : (-d as -1 | 1));
  const loft = (level.tops ?? []).find((t) => t.kind === 'loft');
  const onLoft = !!loft && Math.abs(feet - loft.y) < 0.5 && p.x + tune.playerWidth > loft.x && p.x < loft.x + loft.w;

  if (loft && onLoft) {
    // On the high shelf: wait at its right end, and hop off onto the lid when a rehearsal says the hop lands there.
    const spot = loft.x + loft.w - tune.playerWidth / 2 - 1;
    if (centre < spot - 3) return firstSafe(state, level, tune, [1, 0, -1]);
    if (!mem.prevJump) {
      const lid = roamerLid(def, level.floorY, state.roamer!.x);
      for (const hold of [1, FULL]) {
        const plan: JamPlan = { hold, aim: lid.x + lid.w / 2, t: 0, latch: state.latch };
        const r = tryPlan(state, mem, level, tune, plan, 30);
        if (r && r.gained > 0) return startPlan(mem, plan, state, tune);
      }
    }
    return firstSafe(state, level, tune, [0, -1]);
  }

  if (onPad) {
    // A wanted atom over the platform: jump straight up for it, when that is safe.
    const atom = level.atoms.findIndex((a, k) => !state.atoms[k] && a.x > pad.x && a.x < pad.x + pad.w && (route.atoms === 'all' || (route.atoms === 'main' && a.kind === 'main')));
    if (atom >= 0 && !mem.prevJump) {
      const ax = level.atoms[atom]!.x;
      if (Math.abs(centre - ax) > 3) return firstSafe(state, level, tune, [steer(centre, ax), 0, -1]);
      const plan: JamPlan = { hold: FULL, aim: ax, t: 0, latch: state.latch };
      const r = tryPlan(state, mem, level, tune, plan, 20);
      if (r && Math.abs(r.feet - pad.y) < 0.5) return startPlan(mem, plan, state, tune);
      return firstSafe(state, level, tune, [0, -1, 1]);
    }
    const spot = pad.x + pad.w - tune.playerWidth / 2 - 1;
    if (centre < spot - 3) return firstSafe(state, level, tune, [1, 0, -1]);
    if (loft && !mem.prevJump) {
      // Up onto the high shelf, when the jump lands there and nothing hurts him for a while after.
      const plan: JamPlan = { hold: FULL, aim: loft.x + 24, t: 0, latch: state.latch };
      const r = tryPlan(state, mem, level, tune, plan, 20);
      if (r && Math.abs(r.feet - loft.y) < 0.5) return startPlan(mem, plan, state, tune);
    }
    if (!loft && !mem.prevJump) {
      const lid = roamerLid(def, level.floorY, state.roamer!.x);
      const plan: JamPlan = { hold: FULL, aim: lid.x + lid.w / 2, t: 0, latch: state.latch };
      const r = tryPlan(state, mem, level, tune, plan, 30);
      if (r && r.gained > 0) return startPlan(mem, plan, state, tune);
    }
    return firstSafe(state, level, tune, [0, -1, 1]);
  }

  // On the floor (or the desk): under the platform's middle, then straight up onto it.
  const target = pad.x + pad.w / 2;
  if (Math.abs(centre - target) > 3) {
    const d = steer(centre, target);
    return firstSafe(state, level, tune, [d, 0, away(d)]);
  }
  if (!mem.prevJump && Math.abs(p.vx) < 12) {
    const plan: JamPlan = { hold: FULL, aim: target, t: 0, latch: state.latch };
    const r = tryPlan(state, mem, level, tune, plan, 24);
    if (r && Math.abs(r.feet - pad.y) < 0.5) return startPlan(mem, plan, state, tune);
  }
  return firstSafe(state, level, tune, [0, -1, 1]);
}

/** Play a copy of the game ahead to the next gate. True if nothing touched the bot unprotected. */
function rehearse(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): boolean {
  const s = structuredClone(state);
  const unwanted = (): number =>
    route.atoms === 'none' ? s.atomCount : route.atoms === 'main' ? level.atoms.filter((a, i) => s.atoms[i] && a.kind !== 'main').length : 0;
  const before = route.strict ? unwanted() : 0;
  const m: BotMemory = { gate: mem.gate + 1, hold: 0, holdDir: 1, prevJump: mem.prevJump, aim: mem.aim, move: mem.move, plan: mem.plan && { ...mem.plan } };
  const target = route.gates[mem.gate + 1] ?? Infinity;
  for (let i = 0; i < 1800; i++) {
    step(s, toSimInput(decide(s, m, level, tune, route, false), m), level, tune);
    for (const e of s.events) if (e === 'shield' || e === 'hurt' || e === 'wipeout' || e === 'gameover') return false;
    if (route.strict && unwanted() > before) return false;
    if (s.mode === 'cleared') return true;
    if (s.player.grounded && s.player.x + tune.playerWidth / 2 >= target - 4) return true;
  }
  return false;
}

function toSimInput(input: BotInput, mem: BotMemory): SimInput {
  const pressed = input.jump && !mem.prevJump;
  mem.prevJump = input.jump;
  return { dir: input.dir, jumpHeld: input.jump, jumpPressed: pressed };
}

/** What the bot holds down for the coming step. */
export function botInput(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): BotInput {
  const input = decide(state, mem, level, tune, route, true);
  mem.prevJump = input.jump;
  return input;
}

/** The same decision, already turned into simulation input. For tests that drive step() directly. */
export function botStep(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): SimInput {
  const before = mem.prevJump;
  const input = decide(state, mem, level, tune, route, true);
  const pressed = input.jump && !before;
  mem.prevJump = input.jump;
  return { dir: input.dir, jumpHeld: input.jump, jumpPressed: pressed };
}

export interface DryRun {
  cleared: boolean;
  timeTicks: number;
  atoms: number;
  score: number;
  lives: number;
  wipeouts: number;
}

/** Play a route start to finish with no page involved. The browser check compares a real run against this. */
export function botDryRun(level: Level, tune: Tunables, route: BotRoute, lives: number = tune.startLives): DryRun {
  const s = createState(level, tune, lives);
  const mem = newBotMemory();
  for (let i = 0; i < 60 * 180 && s.mode !== 'cleared' && s.mode !== 'gameover'; i++) {
    step(s, botStep(s, mem, level, tune, route), level, tune);
  }
  return {
    cleared: s.mode === 'cleared',
    timeTicks: s.run.ticks,
    atoms: s.atomCount,
    score: s.score,
    lives: s.lives,
    wipeouts: s.wipeouts,
  };
}
