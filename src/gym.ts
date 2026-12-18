// Level 6, "Full Court" (title to be confirmed): the gymnasium past the staff
// office, laid out on the 16 px tile grid like the other levels. Edit the
// numbers in PLAN to move or resize things. Horizontal positions are in tiles;
// "on" is how far a surface is above the floor, in px.
//
// What is new here is the ball launcher. It hangs on the wall with its barrel
// 120 px up and fires along the floor toward him. Each ball leaves the barrel
// at the top of an arc, touches the floor three times 128 px apart, and drops
// into a catch net 384 px away as the next one leaves. Its place is a formula
// of the clock. The launcher shows an amber triangle before each shot. Midway
// between two landings the ball is over his head: those are the safe spots,
// and nothing marks them.
//
// Tiers are bleacher sections, one-way tops: he walks under them and jumps up
// through them. Low and high tiers (52 and 104 px) are steps; an upper row
// (148 px) is the last step up to the running track.
//
// The running track (192 px) is a second storey: a deck along the back wall,
// over the highest a ball goes, so it is the high road over a launcher's span.
// It runs most of the room: over the first span, over the second, and from
// beat 6 over the twins, with a climb up to it in beats 1, 4 and 6 and gaps
// that drop him back to the floor. So each span has two ways across: the floor,
// under the balls, or the track, past runners: Staticlings that run laps on it
// at several times a walker's speed. The room is taller than one screen, and
// the view climbs once he is on the upper row or the track. Pull-out bleachers
// come and go as in the galleria; the ones over beat 6's span carry the track
// across a gap. Nothing on the wall marks where the ball lands.

import { ATOM_HOVER, roomSolids, taskBox, withDrops, type AtomKind, type BallLauncherDef, type Caption, type Level, type TopDef } from './level';
import type { StringKey } from './strings';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** A tier: one-way, its top `on` px up. Its picture is the pack's steel bleacher frame, 64 px to a section. */
export const TIER = { w: 64, thick: 6, low: 52, high: 104, upper: 148 } as const;
/** The running track: a one-way deck along the back wall, this high, with a rail along its front. */
export const TRACK = { on: 192, thick: 8 } as const;
/** The scoreboard balcony: a one-way deck that holds the first check-in. */
export const BALCONY = { w: 96, high: 52 } as const;
/** A pull-out bleacher's ledge, at the height of a low tier or the running track. */
export const PULL = { low: 52, top: TRACK.on } as const;
/** A ball launcher hangs with its barrel's centre line this high, so its ball leaves at the top of an arc. */
export const BARREL_UP = 120;
/** A launcher's span, in tiles: barrel to net. */
export const SPAN_TILES = 24;
/** A runner on the track, px/s: nearly three times a walker, a little slower than he runs. */
export const RUNNER = 96;
/** The safe spot between landings and a landing's width, px (nothing is painted there: tests use them). */
export const SAFE_BOX = 48;
export const RETICLE = 40;
/** An atom over the running track or a high pull-out, in px above it: low enough that walking the high road takes it. */
export const TOP_ATOM = 60;
/** A main atom on a step under the track, in px above it: under the deck, and still a hop up. */
export const UNDER_TRACK = 62;
/** A gold atom over a pull-out or a step, in px above it: a full jump reaches it, a walk does not. */
export const HIGH_ATOM = 100;

/**
 * The room's height. The ceiling is this far above the floor: a full jump from the track does not reach it.
 * The view climbs only once his feet are more than CAMERA_LIFT px up, so from the floor, the steps and the
 * balcony the court stays in view; on the track it shows the deck and the tops of the balls' arcs.
 */
export const CEILING_UP = 324;
export const ROOF_UP = 334; // the top of the view's reach: the ceiling and its lights
export const CAMERA_LIFT = 100;

/** Surfaces, in px above the floor. */
export const ON = { floor: 0, low: TIER.low, high: TIER.high, upper: TIER.upper, track: TRACK.on, balcony: BALCONY.high } as const;

/** The words in the gymnasium. A test keeps them inside what the pixel font can draw. */
export const GYM_WORDS = {
  gym: ['GYMNASIUM', 'GIMNASIO'],
  home: ['HOME', 'LOCAL'],
  guest: ['GUEST', 'VISITA'],
  school: ['FAIR VERONA', 'FAIR VERONA'],
  laps: ['8 LAPS = 1 MILE', '8 VUELTAS = 1 MILLA'],
  track: ['RUNNING TRACK', 'PISTA'],
  pennants: ['FV', '87', 'FV', '94', 'FV'],
} as const;

type TierPlan = { id: string; x: number; wide: number; on: number };

const PLAN = {
  name: 'Full Court',
  widthTiles: 345,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 35, 85, 135, 200, 245, 295],

  // Launchers: x is the barrel's mouth in tiles. All fire toward him. Each span's net is
  // SPAN_TILES to the left; its rings are 4, 12 and 20 tiles from the barrel, its boxes 8 and 16.
  launchers: [
    { id: 'B1', x: 76, offset: 0 }, // beat 2: alone
    { id: 'B2', x: 172, offset: 1.1 }, // beat 4: under the top tiers
    { id: 'B3', x: 282, offset: 2.2 }, // beat 6: under the pull-outs
    { id: 'B4', x: 328, offset: 0.4 }, // beat 7: twins, half a cycle apart
    { id: 'B5', x: 328, offset: 1.9 },
  ],

  tiers: [
    // Beat 1: the steps taught on safe floor. Up 52, up 104, walk off; or up and back to the upper row, and on to the track.
    { id: 'T1', x: 10, wide: 4, on: ON.low },
    { id: 'T2', x: 15, wide: 4, on: ON.high },
    { id: 'U0', x: 10.5, wide: 3, on: ON.upper }, // over T1
    // Beat 4: the observation tier at the door, the upper row over the low step, then the running track over the span.
    { id: 'T3', x: 136.5, wide: 4, on: ON.low },
    { id: 'T4', x: 141, wide: 4, on: ON.high },
    { id: 'U1', x: 137, wide: 3, on: ON.upper }, // over T3: a jump up and back from T4, then a jump up and on to the track
    // Beat 5: the equipment room. Low and high steps over three Staticlings.
    { id: 'E1', x: 201, wide: 4, on: ON.low },
    { id: 'E2', x: 206.5, wide: 4, on: ON.high },
    { id: 'E3', x: 213, wide: 4, on: ON.low },
    { id: 'E4', x: 218.5, wide: 4, on: ON.high },
    { id: 'E5', x: 225, wide: 4, on: ON.low },
    { id: 'E6', x: 230.5, wide: 4, on: ON.high }, // the Coffee
    // Beat 6: the same climb to the track, which the pull-outs carry over the span.
    { id: 'T9', x: 245.5, wide: 4, on: ON.low },
    { id: 'T10', x: 250.5, wide: 4, on: ON.high }, // walking off its end lands short of the first ring
    { id: 'U2', x: 246, wide: 3, on: ON.upper }, // over T9
  ] as TierPlan[],

  // The running track: x and the end in tiles. Gaps between its pieces are 3 tiles: a running jump crosses one,
  // and walking off drops him to safe floor (in beat 6 the pull-outs bridge the wider gap). It starts over the
  // high step of each climb (beats 1, 4 and 6), so the upper row is the step up to it.
  track: [
    { id: 'R1', x: 14, to: 43 }, // beat 1: from the first climb
    { id: 'R2', x: 46, to: 84 }, // beat 2: over all of B1's span; its end drops him before the pull-outs
    { id: 'R3', x: 140.5, to: 173 }, // beat 4: over all of B2's span
    { id: 'R4', x: 176, to: 181 }, // past a gap just past B2's barrel
    { id: 'R5', x: 250, to: 263.5 }, // beat 6: up to the first pull-out
    { id: 'R6', x: 276, to: 295 }, // after the second; dropping through its gap lands before the twins
    { id: 'R7', x: 299, to: 334 }, // beat 7: over the twins' span; its end drops him by the backstage door
  ],

  // The scoreboard balcony, and the first check-in on it.
  balcony: { x: 127, on: ON.balcony },

  // Pull-out bleachers: x is the wall mount's right edge in tiles; the ledge slides out to the right.
  pulls: [
    { id: 'X1', x: 90, on: PULL.low, offset: 0 }, // beat 3: over plain floor
    { id: 'X2', x: 101.5, on: PULL.low, offset: 0.6 }, // over a Staticling
    { id: 'X3', x: 108.5, on: PULL.low, offset: 4.2 }, // over another, out 1.4 s after X2
    { id: 'P1', x: 266 - 31 / T, on: PULL.top, offset: 1.0 }, // beat 6: the track's gap, over the far box
    { id: 'P2', x: 274 - 31 / T, on: PULL.top, offset: 4.6 }, // over the near box, out 1.4 s after P1
  ],

  staticlings: [
    { id: 'Z1', on: ON.floor, from: 25, to: 31, start: 28, dir: -1 }, // clear of where a walk off T2 lands
    { id: 'Z2', on: ON.floor, from: 101, to: 107, start: 104, dir: 1 }, // under X2
    { id: 'Z3', on: ON.floor, from: 108.5, to: 113.5, start: 111, dir: -1 }, // under X3, clear of where a walk off it lands
    { id: 'Z4', on: ON.floor, from: 204, to: 210, start: 206, dir: 1 },
    { id: 'Z5', on: ON.floor, from: 216, to: 222, start: 220, dir: -1 },
    { id: 'Z6', on: ON.floor, from: 228, to: 234, start: 231, dir: 1 },
    { id: 'Z7', on: ON.floor, from: 286.5, to: 291.5, start: 289, dir: -1 }, // clear of where a short fall off R4's end lands
    // Runners: Staticlings running laps on the track, fast. Each piece keeps 3 tiles clear at each end,
    // where he lands from a climb or a gap and where he stands before the next one.
    { id: 'Z8', on: ON.track, from: 146, to: 170, start: 160, dir: -1, speed: RUNNER },
    { id: 'Z9', on: ON.track, from: 280, to: 292, start: 286, dir: -1, speed: RUNNER },
    { id: 'Z10', on: ON.track, from: 19, to: 40, start: 30, dir: -1, speed: RUNNER },
    { id: 'Z11', on: ON.track, from: 50, to: 80, start: 70, dir: -1, speed: RUNNER },
    { id: 'Z12', on: ON.track, from: 302, to: 331, start: 312, dir: -1, speed: RUNNER },
    { id: 'Z13', on: ON.track, from: 302, to: 331, start: 324, dir: 1, speed: RUNNER },
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1; speed?: number }[],

  // The challenge (Nick, Dec 18): three hoops on the wall, each a full jump over the floor, to score before the
  // doors unlock. Each hangs over floor that every way through crosses (the track too comes down in beats 3 and
  // 5), clear of the spans, the Staticlings' beats and the floor atoms: a jump straight up under one takes no atom.
  // All three are behind him well before the door, so the Brassman still waits there and dashes out as usual.
  // x is the rim's centre in tiles.
  hoops: [
    { x: 124, where: 'whereHoopBalcony' }, // just before the scoreboard balcony
    { x: 188, where: 'whereHoopTrack' }, // where the track comes down, past the second launcher
    { x: 239.5, where: 'whereHoopEquipment' }, // between the equipment room and the second check-in
  ] as { x: number; where: StringKey }[],

  // Check-ins: on the scoreboard balcony, and on the floor after the equipment room.
  checkpoints: [
    { x: 131, on: ON.balcony },
    { x: 243, on: ON.floor },
  ],

  // x is the atom's centre in tiles; `on` is the surface under it, in px above the floor.
  atoms: [
    { kind: 'main', beat: 1, x: 7, on: ON.floor },
    { kind: 'main', beat: 1, x: 12, on: ON.low },
    { kind: 'main', beat: 1, x: 17, on: ON.high, height: UNDER_TRACK },
    { kind: 'main', beat: 1, x: 22.5, on: ON.floor }, // a walk off T2 falls through it
    { kind: 'main', beat: 1, x: 33, on: ON.floor },

    { kind: 'main', beat: 2, x: 39, on: ON.floor },
    { kind: 'main', beat: 2, x: 45, on: ON.floor },
    { kind: 'main', beat: 2, x: 60, on: ON.floor }, // in the far box
    { kind: 'main', beat: 2, x: 68, on: ON.floor }, // in the near box
    { kind: 'main', beat: 2, x: 81, on: ON.floor },

    { kind: 'main', beat: 3, x: 87.5, on: ON.floor },
    { kind: 'main', beat: 3, x: 97, on: ON.floor },
    { kind: 'bonus', beat: 3, x: 103.5, on: PULL.low, height: HIGH_ATOM },
    { kind: 'bonus', beat: 3, x: 110.5, on: PULL.low, height: HIGH_ATOM },
    { kind: 'main', beat: 3, x: 120, on: ON.floor },
    { kind: 'main', beat: 3, x: 129, on: ON.balcony },

    { kind: 'main', beat: 4, x: 138.5, on: ON.low },
    { kind: 'main', beat: 4, x: 143, on: ON.high, height: UNDER_TRACK }, // on the observation tier, on both ways across
    { kind: 'bonus', beat: 4, x: 150, on: ON.track, height: TOP_ATOM },
    { kind: 'bonus', beat: 4, x: 168.5, on: ON.track, height: TOP_ATOM }, // past the jogger
    { kind: 'bonus', beat: 4, x: 174.5, on: ON.track, height: TOP_ATOM + 14 }, // over the gap: the jump across takes it
    { kind: 'main', beat: 4, x: 186, on: ON.floor }, // where the track comes down, past the launcher
    { kind: 'main', beat: 4, x: 190, on: ON.floor },
    { kind: 'main', beat: 4, x: 194, on: ON.floor },

    { kind: 'main', beat: 5, x: 203, on: ON.low },
    { kind: 'bonus', beat: 5, x: 210, on: ON.high }, // at the far end of each high step, clear of the jump up to it
    { kind: 'main', beat: 5, x: 215, on: ON.low },
    { kind: 'bonus', beat: 5, x: 222, on: ON.high },
    { kind: 'main', beat: 5, x: 227, on: ON.low },
    { kind: 'bonus', beat: 5, x: 234, on: ON.high },
    { kind: 'main', beat: 5, x: 238, on: ON.floor },
    { kind: 'main', beat: 5, x: 241, on: ON.floor },

    { kind: 'main', beat: 6, x: 245, on: ON.floor },
    { kind: 'main', beat: 6, x: 247.5, on: ON.low },
    { kind: 'main', beat: 6, x: 252.5, on: ON.high, height: UNDER_TRACK },
    { kind: 'bonus', beat: 6, x: 258.5, on: ON.track, height: TOP_ATOM },
    { kind: 'bonus', beat: 6, x: 266, on: PULL.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 6, x: 274, on: PULL.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 6, x: 279, on: ON.track, height: TOP_ATOM },
    { kind: 'main', beat: 7, x: 300, on: ON.floor }, // where both roads come down, before the twins

    { kind: 'main', beat: 7, x: 302.5, on: ON.floor },
    { kind: 'main', beat: 7, x: 312, on: ON.floor }, // in the far box
    { kind: 'main', beat: 7, x: 320, on: ON.floor }, // in the near box
    { kind: 'main', beat: 7, x: 335, on: ON.floor }, // past the twins' barrel, before the door
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee on the last step of the equipment room.
  coffee: { x: 232, on: ON.high },
  // One pair of Safety Goggles (Nick, Dec 18: one per level, where the enemies are thickest): on the floor of
  // the equipment room, between the first two of its three Staticlings.
  goggles: [{ x: 211.5, on: ON.floor }],
  // A protein bar after the first check-in, away from the goggles: it refills the life bar.
  proteins: [{ x: 150, on: ON.floor }],

  // The backstage door, on the floor at the far end.
  exit: { x: 340, on: ON.floor, wide: 3, high: 6 },

  // Scenery. Nothing here is collision. A test keeps each piece clear of the tiers, the track, the launchers, the nets and the doors.
  decor: {
    entry: 2,
    hoops: [] as number[], // no scenery hoops: every hoop on the wall is one to score (see `hoops` above)
    pads: [
      { x: 0, w: 35 },
      { x: 85, w: 50 },
      { x: 200, w: 45 },
    ],
    banks: [
      { x: 88, w: 2 },
      { x: 99.5, w: 2 },
      { x: 106.5, w: 2 },
    ],
    scoreboards: [60, 216, 316], // high on the wall, over the track
    banners: [44, 100, 176, 268, 330], // pennants hanging from the roof beams
    lapSigns: [145, 289], // over the track: how many laps make a mile
    school: 112, // the FAIR VERONA sign
  },
};

export function buildGym(plan: typeof PLAN = PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` px above the floor. */
  const at = (on: number): number => floorY - on;

  const plain = (from: number, to: number, key: Caption['keys']): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 8, 'hintGymStart'), from: -Infinity },
    plain(8, 20, 'hintTier'),
    plain(20, 35, 'hintGymStatic'),
    plain(35, 51, 'hintBall'),
    plain(51, 78, 'hintBallBoxes'),
    plain(78, 86, 'hintBallPast'),
    plain(86, 99, 'hintBleacher'),
    plain(99, 116, 'hintBleacherStatic'),
    { ...plain(116, 135, 'hintGymCheckpoint'), locked: 'hintHoopHere', lockedFor: 0 },
    plain(135, 146, 'hintHighRoad'),
    plain(146, 174, 'hintBallAgain'),
    { ...plain(174, 200, 'hintBallPast2'), locked: 'hintHoopHere', lockedFor: 1 },
    plain(200, 212, 'hintEquipment'),
    plain(212, 224, 'paGym'),
    plain(224, 238, 'hintGymCoffee'),
    { ...plain(238, 246, 'hintGymCheckpoint2'), locked: 'hintHoopHere', lockedFor: 2 },
    plain(246, 257, 'hintRally'),
    plain(257, 284, 'hintRallyPulls'),
    plain(284, 296, 'hintRallyPast'),
    plain(296, 329, 'hintTwins'),
    { ...plain(329, 345, 'hintGymExit'), to: Infinity, locked: 'hintHoopsLocked', missing: true },
  ];

  const tops: TopDef[] = [
    ...plan.tiers.map((t) => ({ id: t.id, kind: 'tier' as const, x: px(t.x), y: at(t.on), w: px(t.wide), h: TIER.thick })),
    { id: 'BAL', kind: 'balcony', x: px(plan.balcony.x), y: at(plan.balcony.on), w: BALCONY.w, h: TIER.thick },
    ...plan.track.map((r) => ({ id: r.id, kind: 'track' as const, x: px(r.x), y: at(TRACK.on), w: px(r.to - r.x), h: TRACK.thick })),
  ];

  const launchers: BallLauncherDef[] = plan.launchers.map((l) => ({ id: l.id, x: px(l.x), dir: -1, offset: l.offset }));

  const d = plan.decor;
  return {
    id: 'gym',
    name: plan.name,
    width,
    height: VIEW.height,
    top: at(ROOF_UP), // the view climbs as far as the roof beams
    ceiling: at(CEILING_UP),
    cameraLift: CAMERA_LIFT,
    floorY,
    solids: roomSolids(width, floorY),
    spawn: { x: px(plan.spawnTile), y: floorY },
    startMat: { x: px(plan.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(plan.checkpoints[0]!.x), spawnX: px(plan.checkpoints[0]!.x + 0.5), surfaceY: at(plan.checkpoints[0]!.on) },
    // The balcony's check-in is stamped only over the balcony itself.
    checkpoints: plan.checkpoints.map((c) => ({
      x: px(c.x),
      spawnX: px(c.x + (c.on ? 0.5 : 1)),
      ...(c.on ? { surfaceY: at(c.on), surfaceTo: px(plan.balcony.x) + BALCONY.w } : {}),
    })),
    vents: [],
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir, ...(z.speed ? { speed: z.speed } : {}) })),
    spills: [],
    doors: [],
    bookCarts: [],
    lifts: [],
    ledges: plan.pulls.map((p) => ({ id: p.id, kind: 'bleacher', x: px(p.x), y: at(p.on), offset: p.offset })),
    atoms: plan.atoms.map((a, i) => ({
      id: `${a.kind === 'main' ? 'a' : 'b'}${plan.atoms.slice(0, i + 1).filter((o) => o.kind === a.kind).length}`,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: at(a.on) - (a.height ?? ATOM_HOVER),
    })),
    goggles: plan.goggles.map((g) => ({ x: px(g.x), y: at(g.on) - ATOM_HOVER })),
    proteins: plan.proteins.map((g) => ({ x: px(g.x), y: at(g.on) - ATOM_HOVER })),
    coffee: { x: px(plan.coffee.x), y: at(plan.coffee.on) - ATOM_HOVER },
    countdown: false,
    bell: false,
    exit: { x: px(plan.exit.x), y: at(plan.exit.on) - px(plan.exit.high), w: px(plan.exit.wide), h: px(plan.exit.high) },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    decor: null,
    hall: null,
    galleria: null,
    tops,
    launchers,
    task: {
      kind: 'hoops',
      ordered: false,
      targets: plan.hoops.map((h, i) => ({ id: `H${i + 1}`, where: h.where, ...taskBox(px(h.x), floorY) })),
      room: { from: 0, to: width },
    },
    gym: {
      entry: px(d.entry),
      hoops: d.hoops.map(px),
      pads: d.pads.map((p) => ({ x: px(p.x), w: px(p.w) })),
      banks: d.banks.map((b) => ({ x: px(b.x), w: px(b.w) })),
      scoreboards: d.scoreboards.map(px),
      banners: d.banners.map(px),
      lapSigns: d.lapSigns.map(px),
      school: px(d.school),
    },
  };
}

// Two of the floor Staticlings in the equipment room come down out of a static portal as he nears them
// (the gym's ceiling is out of sight from the floor). None drops through the running track.
export const GYM: Level = withDrops(buildGym(), { Z4: 9, Z6: 9 });
