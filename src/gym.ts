// Level 6, "Full Court" (title to be confirmed): the gymnasium past the staff
// office, laid out on the 16 px tile grid like the other levels. Edit the
// numbers in PLAN to move or resize things. Horizontal positions are in tiles;
// "on" is how far a surface is above the floor, in px.
//
// What is new here is the ball launcher. It hangs on the wall with its barrel
// 120 px up and fires along the floor toward him. Each ball leaves the barrel
// at the top of an arc, touches the floor three times 128 px apart, and drops
// into a catch net 384 px away as the next one leaves. Its place is a formula
// of the clock. A ring on the floor lights before each landing, and the
// launcher shows an amber triangle before each shot. The two painted boxes
// between the landings are where the ball is above his head.
//
// Tiers are one-way tops: he walks under them and jumps up through them. Low
// and high tiers (52 and 104 px) are steps. Top tiers (136 px) are over the
// highest a ball goes, so they are a high road over a launcher's span.
// Pull-out bleachers come and go as in the galleria.

import { ATOM_HOVER, roomSolids, withDrops, type AtomKind, type BallLauncherDef, type Caption, type Level, type TopDef } from './level';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** A tier: one-way, its top `on` px up. Its picture is the pack's steel bleacher frame, 64 px to a section. */
export const TIER = { w: 64, thick: 6, low: 52, high: 104, top: 136 } as const;
/** The scoreboard balcony: a one-way deck that holds the first check-in. */
export const BALCONY = { w: 96, high: 52 } as const;
/** A pull-out bleacher's ledge, at the height of a low tier or a top tier. */
export const PULL = { low: 52, top: 136 } as const;
/** A ball launcher hangs with its barrel's centre line this high, so its ball leaves at the top of an arc. */
export const BARREL_UP = 120;
/** A launcher's span, in tiles: barrel to net. */
export const SPAN_TILES = 24;
/** Painted safe box and floor ring widths, px. */
export const SAFE_BOX = 48;
export const RETICLE = 40;
/** An atom over a top tier or a high pull-out, in px above it: low enough that walking the high road takes it. */
export const TOP_ATOM = 60;
/** A gold atom over a pull-out or a step, in px above it: a full jump reaches it, a walk does not. */
export const HIGH_ATOM = 100;

/** How far above the top of the view the gym's ceiling is: a full jump from a top tier takes his head up to 38 px out of sight. */
export const CEILING_ABOVE = 80;

/** Surfaces, in px above the floor. */
export const ON = { floor: 0, low: TIER.low, high: TIER.high, top: TIER.top, balcony: BALCONY.high } as const;

/** The words in the gymnasium. A test keeps them inside what the pixel font can draw. */
export const GYM_WORDS = {
  gym: ['GYMNASIUM', 'GIMNASIO'],
  home: ['HOME', 'LOCAL'],
  guest: ['GUEST', 'VISITA'],
  school: ['FAIR VERONA', 'FAIR VERONA'],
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
    // Beat 1: the steps taught on safe floor. Up 52, up 104, walk off.
    { id: 'T1', x: 10, wide: 4, on: ON.low },
    { id: 'T2', x: 15, wide: 4, on: ON.high },
    // Beat 4: the observation tier at the door, then up over the span.
    { id: 'T3', x: 136.5, wide: 4, on: ON.low },
    { id: 'T4', x: 141, wide: 4, on: ON.high },
    { id: 'T5', x: 146.5, wide: 4, on: ON.top }, // walking off its end lands in the far box
    { id: 'T6', x: 154.5, wide: 4, on: ON.top }, // walking off its end lands in the near box
    // Beat 5: the equipment room. Low and high steps over three Staticlings.
    { id: 'E1', x: 201, wide: 4, on: ON.low },
    { id: 'E2', x: 206.5, wide: 4, on: ON.high },
    { id: 'E3', x: 213, wide: 4, on: ON.low },
    { id: 'E4', x: 218.5, wide: 4, on: ON.high },
    { id: 'E5', x: 225, wide: 4, on: ON.low },
    { id: 'E6', x: 230.5, wide: 4, on: ON.high }, // the Coffee
    // Beat 6: up to the high road, which the pull-outs carry over the span.
    { id: 'T9', x: 245.5, wide: 4, on: ON.low },
    { id: 'T10', x: 250.5, wide: 4, on: ON.high }, // walking off its end lands short of the first ring
    { id: 'T11', x: 256.5, wide: 4, on: ON.top }, // walking off its end lands in the far box
    { id: 'T12', x: 277, wide: 4, on: ON.top }, // after the pull-outs, short of the launcher
    // Beat 7: steps up from the far end of the twin span to the backstage door.
    { id: 'T13', x: 331, wide: 4, on: ON.low },
    { id: 'T14', x: 336, wide: 8, on: ON.high },
  ] as TierPlan[],

  // The scoreboard balcony, and the first check-in on it.
  balcony: { x: 127, on: ON.balcony },

  // Pull-out bleachers: x is the wall mount's right edge in tiles; the ledge slides out to the right.
  pulls: [
    { id: 'X1', x: 90, on: PULL.low, offset: 0 }, // beat 3: over plain floor
    { id: 'X2', x: 101.5, on: PULL.low, offset: 0.6 }, // over a Staticling
    { id: 'X3', x: 108.5, on: PULL.low, offset: 4.2 }, // over another, out 1.4 s after X2
    { id: 'P1', x: 266 - 31 / T, on: PULL.top, offset: 1.0 }, // beat 6: over the far box
    { id: 'P2', x: 274 - 31 / T, on: PULL.top, offset: 4.6 }, // over the near box, out 1.4 s after P1
  ],

  staticlings: [
    { id: 'Z1', on: ON.floor, from: 25, to: 31, start: 28, dir: -1 }, // clear of where a walk off T2 lands
    { id: 'Z2', on: ON.floor, from: 101, to: 107, start: 104, dir: 1 }, // under X2
    { id: 'Z3', on: ON.floor, from: 108.5, to: 113.5, start: 111, dir: -1 }, // under X3, clear of where a walk off it lands
    { id: 'Z4', on: ON.floor, from: 204, to: 210, start: 206, dir: 1 },
    { id: 'Z5', on: ON.floor, from: 216, to: 222, start: 220, dir: -1 },
    { id: 'Z6', on: ON.floor, from: 228, to: 234, start: 231, dir: 1 },
    { id: 'Z7', on: ON.floor, from: 288.5, to: 294, start: 291, dir: -1 },
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1 }[],

  // Check-ins: on the scoreboard balcony, and on the floor after the equipment room.
  checkpoints: [
    { x: 131, on: ON.balcony },
    { x: 243, on: ON.floor },
  ],

  // x is the atom's centre in tiles; `on` is the surface under it, in px above the floor.
  atoms: [
    { kind: 'main', beat: 1, x: 7, on: ON.floor },
    { kind: 'main', beat: 1, x: 12, on: ON.low },
    { kind: 'main', beat: 1, x: 17, on: ON.high },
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
    { kind: 'main', beat: 4, x: 143, on: ON.high }, // on the observation tier, on both ways across
    { kind: 'bonus', beat: 4, x: 148.5, on: ON.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 4, x: 155.5, on: ON.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 4, x: 157.5, on: ON.top, height: TOP_ATOM },
    { kind: 'main', beat: 4, x: 164, on: ON.floor }, // in the near box, where the high road comes down
    { kind: 'main', beat: 4, x: 180, on: ON.floor },
    { kind: 'main', beat: 4, x: 190, on: ON.floor },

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
    { kind: 'main', beat: 6, x: 252.5, on: ON.high },
    { kind: 'bonus', beat: 6, x: 258.5, on: ON.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 6, x: 266, on: PULL.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 6, x: 274, on: PULL.top, height: TOP_ATOM },
    { kind: 'bonus', beat: 6, x: 279, on: ON.top, height: TOP_ATOM },
    { kind: 'main', beat: 6, x: 286.5, on: ON.floor }, // where both roads come down past the launcher

    { kind: 'main', beat: 7, x: 299, on: ON.floor },
    { kind: 'main', beat: 7, x: 312, on: ON.floor }, // in the far box
    { kind: 'main', beat: 7, x: 320, on: ON.floor }, // in the near box
    { kind: 'main', beat: 7, x: 333, on: ON.low },
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee on the last step of the equipment room.
  coffee: { x: 232, on: ON.high },
  // Safety Goggles along the floor, and a protein bar: it refills the life bar.
  goggles: [
    { x: 20, on: ON.floor },
    { x: 150, on: ON.floor },
  ],
  proteins: [{ x: 198, on: ON.floor }],

  // The backstage door, on the high tier at the far end.
  exit: { x: 340, on: ON.high, wide: 3, high: 6 },

  decor: {
    entry: 2,
    hoops: [28, 122, 196, 240, 302],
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
    scoreboards: [60, 168, 316],
    pa: 222,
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
    plain(116, 135, 'hintGymCheckpoint'),
    plain(135, 146, 'hintHighRoad'),
    plain(146, 174, 'hintBallAgain'),
    plain(174, 200, 'hintBallPast2'),
    plain(200, 212, 'hintEquipment'),
    plain(212, 224, 'paGym'),
    plain(224, 238, 'hintGymCoffee'),
    plain(238, 246, 'hintGymCheckpoint2'),
    plain(246, 257, 'hintRally'),
    plain(257, 284, 'hintRallyPulls'),
    plain(284, 296, 'hintRallyPast'),
    plain(296, 329, 'hintTwins'),
    { ...plain(329, 345, 'hintGymExit'), to: Infinity },
  ];

  const tops: TopDef[] = [
    ...plan.tiers.map((t) => ({ id: t.id, kind: 'tier' as const, x: px(t.x), y: at(t.on), w: px(t.wide), h: TIER.thick })),
    { id: 'BAL', kind: 'balcony', x: px(plan.balcony.x), y: at(plan.balcony.on), w: BALCONY.w, h: TIER.thick },
  ];

  const launchers: BallLauncherDef[] = plan.launchers.map((l) => ({ id: l.id, x: px(l.x), dir: -1, offset: l.offset }));

  const d = plan.decor;
  return {
    id: 'gym',
    name: plan.name,
    width,
    height: VIEW.height,
    top: 0,
    ceiling: -CEILING_ABOVE,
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
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir })),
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
    gym: {
      entry: px(d.entry),
      hoops: d.hoops.map(px),
      pads: d.pads.map((p) => ({ x: px(p.x), w: px(p.w) })),
      banks: d.banks.map((b) => ({ x: px(b.x), w: px(b.w) })),
      scoreboards: d.scoreboards.map(px),
      pa: px(d.pa),
    },
  };
}

// Some of the floor Staticlings come down through the ceiling as he nears them.
export const GYM: Level = withDrops(buildGym(), { Z4: 9, Z7: 9 });
