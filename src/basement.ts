// Level 9, "The Basement Below": the way down under the Field House to the
// Brassman's chamber, laid out on the 16 px tile grid like the other levels.
// Edit the numbers in PLAN to move or resize things. Horizontal positions are
// in tiles; "on" is how far a surface is above the floor, in px.
//
// Shelves, two service lifts, steam vents, two service hatches (the hall's
// locker door with basement art) and four Staticlings, then the darker old stone:
// more shelves and a hanging catwalk to climb (Nick, Dec 18: "it's empty"). All
// the way to the chamber door, radiation surges shoot in from the right at the
// height he is moving at (surges.ts; Nick, Dec 18): jump them. No pits: any fall
// lands on a floor with a way back up.
//
// The chamber is the last 30 tiles, exactly one view wide, so the camera stops
// with all of it on screen. Since Dec 14 it is an arena: Mr. Zorn changes into
// his dobok, FIGHT!, and he kicks the Brassman three times while it recovers
// from its rocket punches (see brassfight.ts). The third kick knocks the
// capsule loose; taking it ends the level.

import { BASEMENT_ANCHORS } from './basementpack';
import { ATOM_HOVER, LOCKER, roomSolids, withDrops, type AtomKind, type BrassDef, type Caption, type Level, type LiftDef, type LockerDoorDef, type Solid, type TopDef, type VentDef } from './level';
import type { StringKey } from './strings';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** A shelf unit's top plank: low ones 52 px up, tall ones 104. Their width is the pack's shelf at that height. */
export const SHELF = { low: { on: 52, w: 56 }, tall: { on: 104, w: 108 }, thick: 6 } as const;
/** A pipe ledge: a one-way top on the wall, as long as the pack's pipe section. */
export const PIPE = { w: 96, thick: 6, art: BASEMENT_ANCHORS.pipe } as const;
/** A service lift: 4 tiles of platform. */
export const LIFT_WIDE = 4;
/** A catwalk hung from the ceiling: the pack's catwalk, exactly its width, reached from a low shelf, not from the floor. */
export const CATWALK = { w: 184, on: 96 } as const;
/** A raised stone landing a lift sets him down on: higher than a jump. */
export const LANDING = { on: 80 } as const;
/** A steam vent: the lab's grille and cycle, steam instead of gas. */
export const VENT = { w: 40, plume: 72 } as const;
/** A gold atom over a surface, in px above it: a full jump reaches it, a walk or a hop does not. */
export const HIGH_ATOM = 100;

/** The chamber, in px from its left wall (outline section 3). */
export const CHAMBER = {
  wide: 480,
  // The side tiers are solid stone from the floor up: their inner faces are the walls the Brassman charges into.
  // The right one runs on to the chamber's end wall.
  tier: { on: 52, left: [16, 84], right: [396, 464], rightBase: 480 },
  // Where a charge stops: its body 20 px short of a face, so the charging art's
  // reach (19 px past the body) just meets the stone, and he is safe on a tier
  // even hanging 19 px over its edge.
  track: { min: 104, max: 336 },
  brass: { w: 40, h: 76 },
  coffee: 430, // centre of the Coffee, over the right tier, across the arena from the door (Nick, Dec 18)
  sill: 5, // tiles of stone step outside the chamber door, as high as the tier: the doorway
  arch: 240,
} as const;
/** The capsule's box once it is knocked loose onto the floor. */
export const CAPSULE = { w: 12, h: 14 } as const;

/** Surfaces, in px above the floor. */
export const ON = { floor: 0, low: SHELF.low.on, tall: SHELF.tall.on, landing: LANDING.on, pipe: 104, tier: CHAMBER.tier.on, catwalk: CATWALK.on } as const;

type ShelfPlan = { x: number; tall: boolean };

export const BASEMENT_PLAN = {
  name: 'The Basement Below',
  widthTiles: 255,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 30, 70, 112, 170, 215, 225],

  // Shelf units: x is the left edge in tiles. Each top plank is a one-way top.
  shelves: [
    { x: 35, tall: false },
    { x: 40, tall: true },
    { x: 55.5, tall: false },
    { x: 60.5, tall: true },
    // In the old stone (Nick, Dec 18): a low shelf up to the catwalk, and a low and a tall pair before the chamber door.
    { x: 170.5, tall: false },
    { x: 206.5, tall: false },
    { x: 210.5, tall: true }, // clear of the check-in's fuse box on the wall by the door
  ] as ShelfPlan[],
  // Catwalks: x is the left edge in tiles. Its deck is a one-way top; from the low shelf beside it a jump reaches it.
  catwalks: [{ x: 175 }] as { x: number }[],

  // Service lifts: x is the left edge in tiles, `on` the top stop in px above the floor.
  // L1 sets him down on the stone landing; L2 takes him up to the pipe run. Neither is needed to come back down.
  lifts: [
    { id: 'L1', x: 74, on: LANDING.on, up: false },
    { id: 'L2', x: 112, on: 104, up: true },
  ],
  // The stone landing beside L1: solid from the floor up, too high to jump.
  landing: { x: 78, to: 97 },
  // Pipe ledges, left to right along the wall from L2: one long run at 104 px.
  pipes: [116, 122, 128, 134, 140, 146] as number[],

  // Steam vents: x is the grille's left edge in tiles; `on` the surface it is set in. offset as in the lab.
  vents: [
    { id: 'V1', x: 86.5, on: LANDING.on, offset: 0 }, // on the landing
    { id: 'V2', x: 125, on: 104, offset: 1.5 }, // on the pipe run
    { id: 'V3', x: 145, on: 0, offset: 0.75 }, // on the floor under the pipes
  ],
  // Service hatches: the hall's locker door. x is the body's left edge in tiles.
  hatches: [
    { id: 'H1', x: 124, offset: 1.6 },
    { id: 'H2', x: 135, offset: 0 },
  ],

  staticlings: [
    { id: 'Z1', on: ON.floor, from: 48, to: 53, start: 50, dir: -1 },
    { id: 'Z2', on: ON.floor, from: 62, to: 67, start: 65, dir: 1 },
    { id: 'Z3', on: ON.floor, from: 188, to: 193, start: 190, dir: -1 }, // past the old stone: the last two before the chamber
    { id: 'Z4', on: ON.floor, from: 199, to: 204, start: 202, dir: 1 },
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1 }[],

  // Check-ins: one past the landing, one at the chamber door.
  checkpoints: [106, 218.5], // the second at the chamber door, just short of its sill

  // x is the atom's centre in tiles; `on` the surface under it, in px above the floor.
  atoms: [
    { kind: 'main', beat: 1, x: 8, on: ON.floor },
    { kind: 'main', beat: 1, x: 14, on: ON.floor },
    { kind: 'main', beat: 1, x: 20, on: ON.floor },
    { kind: 'main', beat: 1, x: 26, on: ON.floor },

    { kind: 'main', beat: 2, x: 30.8, on: ON.floor }, // a row of three before the shelves
    { kind: 'main', beat: 2, x: 32.2, on: ON.floor },
    { kind: 'main', beat: 2, x: 33.6, on: ON.floor },
    { kind: 'bonus', beat: 2, x: 44, on: ON.tall }, // on the first tall shelf
    { kind: 'main', beat: 2, x: 56.5, on: ON.floor }, // under the low shelf S3, or walked through on its top
    { kind: 'bonus', beat: 2, x: 64.5, on: ON.tall }, // on the second
    { kind: 'main', beat: 2, x: 69, on: ON.floor },

    { kind: 'main', beat: 3, x: 70.4, on: ON.floor },
    { kind: 'main', beat: 3, x: 81, on: ON.landing },
    { kind: 'main', beat: 3, x: 93, on: ON.landing },
    { kind: 'main', beat: 3, x: 102.5, on: ON.floor },

    { kind: 'main', beat: 4, x: 104, on: ON.floor },
    { kind: 'main', beat: 4, x: 105.5, on: ON.floor },
    { kind: 'bonus', beat: 4, x: 143, on: ON.pipe, height: HIGH_ATOM }, // up on the pipe run
    { kind: 'bonus', beat: 4, x: 146, on: ON.pipe, height: HIGH_ATOM },
    { kind: 'bonus', beat: 4, x: 149, on: ON.pipe, height: HIGH_ATOM },
    { kind: 'main', beat: 4, x: 158, on: ON.floor }, // past the pipes, where both ways meet
    { kind: 'main', beat: 4, x: 162, on: ON.floor },
    { kind: 'main', beat: 4, x: 166, on: ON.floor },

    { kind: 'main', beat: 5, x: 172, on: ON.floor }, // over the low shelf's top: a hop from the floor, or walked through up there
    { kind: 'bonus', beat: 5, x: 178.5, on: ON.catwalk }, // up on the catwalk
    { kind: 'main', beat: 5, x: 174.7, on: ON.floor }, // between the shelf and the catwalk: a hop from the floor, or on the jump up
    { kind: 'bonus', beat: 5, x: 184, on: ON.catwalk },
    { kind: 'main', beat: 5, x: 197.5, on: ON.floor }, // between Z3 and Z4
    { kind: 'main', beat: 5, x: 208.5, on: ON.floor }, // over the low shelf before the door
    { kind: 'bonus', beat: 5, x: 215.5, on: ON.tall }, // on the tall one
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Radiation surges along the floor (Nick, Dec 18), from just past the stairs to the chamber door. Times in s, speed px/s.
  surges: { fromTile: 12, every: 1.6, first: 1, speed: 170 },

  // No Safety Goggles anywhere in the basement (Nick, Dec 17). A protein bar on the tall shelf by the chamber door; the Coffee is in the chamber (CHAMBER.coffee).
  goggles: [] as { x: number; on: number }[],
  proteins: [{ x: 212, on: ON.tall }], // up on the tall shelf by the door

  // Scenery. Nothing here is collision.
  decor: {
    lamps: [12, 28, 50, 76, 100, 118, 150, 166, 200, 222],
    steps: 0,
    roughFrom: 170,
  },
};

export type BasementPlan = typeof BASEMENT_PLAN;

export function buildBasement(plan: BasementPlan = BASEMENT_PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` px above the floor. */
  const at = (on: number): number => floorY - on;
  const room = width - CHAMBER.wide; // the chamber's left wall, px
  const c = (rel: number): number => room + rel; // a chamber x, px

  const plain = (from: number, to: number, key: StringKey): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 12, 'paBasement'), from: -Infinity },
    plain(12, 30, 'hintBsStairs'),
    plain(30, 70, 'hintBsShelves'),
    plain(70, 98, 'hintBsLift'),
    plain(98, 111, 'hintBsCheckpoint'),
    plain(111, 152, 'hintBsPipes'),
    plain(152, 186, 'hintBsStone'),
    plain(186, 214, 'hintBsStatic'),
    plain(214, 225, 'hintBsDoor'),
    { ...plain(225, 255, 'hintBrass1'), to: Infinity },
  ];

  const shelf = (s: ShelfPlan) => (s.tall ? SHELF.tall : SHELF.low);
  const tops: TopDef[] = [
    ...plan.shelves.map((s, i) => ({ id: `S${i + 1}`, kind: 'shelf' as const, x: px(s.x), y: at(shelf(s).on), w: shelf(s).w, h: SHELF.thick })),
    ...plan.pipes.map((x, i) => ({ id: `P${i + 1}`, kind: 'pipe' as const, x: px(x), y: at(ON.pipe), w: PIPE.w, h: PIPE.thick })),
    ...plan.catwalks.map((c, i) => ({ id: `C${i + 1}`, kind: 'catwalk' as const, x: px(c.x), y: at(CATWALK.on), w: CATWALK.w, h: SHELF.thick })),
    { id: 'TL', kind: 'tier', x: c(CHAMBER.tier.left[0]), y: at(CHAMBER.tier.on), w: CHAMBER.tier.left[1] - CHAMBER.tier.left[0], h: SHELF.thick },
    { id: 'TR', kind: 'tier', x: c(CHAMBER.tier.right[0]), y: at(CHAMBER.tier.on), w: CHAMBER.tier.right[1] - CHAMBER.tier.right[0], h: SHELF.thick },
  ];

  const solids: Solid[] = [
    ...roomSolids(width, floorY),
    { id: 'ST1', kind: 'stone', x: px(plan.landing.x), y: at(LANDING.on), w: px(plan.landing.to - plan.landing.x), h: LANDING.on },
    // The stone sill outside the chamber door: as high as the tier inside, which it runs on into.
    // The tiers' stone bases: the walls the Brassman charges into.
    { id: 'TLB', kind: 'stone', x: c(CHAMBER.tier.left[0]), y: at(CHAMBER.tier.on), w: CHAMBER.tier.left[1] - CHAMBER.tier.left[0], h: CHAMBER.tier.on },
    { id: 'TRB', kind: 'stone', x: c(CHAMBER.tier.right[0]), y: at(CHAMBER.tier.on), w: CHAMBER.tier.rightBase - CHAMBER.tier.right[0], h: CHAMBER.tier.on },
    { id: 'SILL', kind: 'stone', x: room - px(CHAMBER.sill) + CHAMBER.tier.left[0], y: at(CHAMBER.tier.on), w: px(CHAMBER.sill), h: CHAMBER.tier.on },
    ...plan.hatches.map((h): Solid => ({ id: h.id, kind: 'locker', x: px(h.x), y: floorY - LOCKER.h, w: LOCKER.w, h: LOCKER.h })),
  ];

  const lifts: LiftDef[] = plan.lifts.map((l) => ({ id: l.id, x: px(l.x), w: px(LIFT_WIDE), top: at(l.on), bottom: floorY, startsUp: l.up, pair: l.id }));
  const doors: LockerDoorDef[] = plan.hatches.map((h) => ({ id: h.id, x: px(h.x), offset: h.offset }));
  const vents: VentDef[] = plan.vents.map((v) => ({ id: v.id, x: px(v.x), w: VENT.w, plumeHeight: VENT.plume, offset: v.offset, waitZone: null, ...(v.on ? { baseY: at(v.on) } : {}) }));

  const brass: BrassDef = {
    room: { from: room, to: width },
    door: room,
    track: { min: c(CHAMBER.track.min), max: c(CHAMBER.track.max) },
    startX: c(CHAMBER.track.max),
    w: CHAMBER.brass.w,
    h: CHAMBER.brass.h,
    capsule: { w: CAPSULE.w, h: CAPSULE.h },
    floor: { from: CHAMBER.tier.left[1], to: CHAMBER.tier.right[0] },
  };

  const d = plan.decor;
  return {
    id: 'basement',
    name: plan.name,
    width,
    height: VIEW.height,
    top: 0,
    floorY,
    solids,
    spawn: { x: px(plan.spawnTile), y: floorY },
    startMat: { x: px(plan.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(plan.checkpoints[0]!), spawnX: px(plan.checkpoints[0]! + 1) },
    checkpoints: plan.checkpoints.map((k) => ({ x: px(k), spawnX: px(k + 1) })),
    vents,
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir })),
    spills: [],
    doors,
    bookCarts: [],
    lifts,
    ledges: [],
    atoms: plan.atoms.map((a, i) => ({
      id: `${a.kind === 'main' ? 'a' : 'b'}${plan.atoms.slice(0, i + 1).filter((o) => o.kind === a.kind).length}`,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: at(a.on) - (a.height ?? ATOM_HOVER),
    })),
    goggles: plan.goggles.map((g) => ({ x: px(g.x), y: at(g.on) - ATOM_HOVER })),
    proteins: plan.proteins.map((g) => ({ x: px(g.x), y: at(g.on) - ATOM_HOVER })),
    coffee: { x: c(CHAMBER.coffee), y: at(CHAMBER.tier.on) - ATOM_HOVER },
    countdown: false,
    bell: false,
    // No way out: taking the capsule ends the level (sim.ts; Nick, Dec 12). This box only marks the chamber's far wall, and is never drawn.
    exit: { x: width - T, y: floorY - CHAMBER.brass.h, w: T, h: CHAMBER.brass.h },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    decor: null,
    hall: null,
    galleria: null,
    tops,
    brass,
    surges: {
      from: px(plan.surges.fromTile),
      until: room,
      spawnMax: room - px(CHAMBER.sill) + CHAMBER.tier.left[0],
      every: plan.surges.every,
      first: plan.surges.first,
      speed: plan.surges.speed,
    },
    basement: {
      shelves: plan.shelves.map((s) => ({ x: px(s.x), tall: s.tall })),
      pipes: plan.pipes.map((x) => ({ x: px(x), on: ON.pipe })),
      lamps: d.lamps.map(px),
      steps: px(d.steps),
      arch: c(CHAMBER.arch),
      roughFrom: px(d.roughFrom),
      chamber: room,
    },
  };
}

// The last two Staticlings before the chamber come down from the pipes overhead as he nears them.
export const BASEMENT: Level = withDrops(buildBasement(), { Z3: 9, Z4: 9 });
