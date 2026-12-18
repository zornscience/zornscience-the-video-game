// Level 3, "The Galleria Has a Second Floor?": one tall room. A lower concourse,
// a gallery ten tiles above it, and rope-linked lifts between them, laid out on
// the 16 px tile grid like the lab in level.ts. Edit the numbers in PLAN to
// move or resize things. Horizontal positions and sizes are in tiles; "on" is
// the surface a thing stands on, in tiles above the concourse floor.
//
// The gallery is broken by two open wells. A fall into one lands on the
// concourse, which is always safe there, and both of a well's lifts come down
// to it. Stone piers close the concourse off under the rest of the gallery, so
// the way on is always up.
//
// The lifts, benches, bleachers and the Cardboard Champion take their sizes
// from the Level 3 sprite pack (LIFT_WIDE and GAL_BENCH below, LEDGE_SIZE in
// level.ts), so what is drawn is exactly what can be stood on.

import { ATOM_HOVER, LEDGE_THICKNESS, roomSolids, withDrops, type AtomKind, type Caption, type LedgeKind, type Level, type Solid, type SolidKind } from './level';
import { VIEW } from './tunables';

const T = VIEW.tile;
/** The roof truss's depth, px below the roof (galleriaart.ts draws it): the ceiling a lamp hangs from. */
export const ROOF_TRUSS = 30;

/** Surfaces, in tiles above the concourse floor. */
export const FLOORS = { concourse: 0, landing: 5, gallery: 10, upper: 16 } as const;
const { landing: M, gallery: G, upper: U } = FLOORS;

/** Centre of an atom that only a jump from the top of the thing under it reaches, in px above the surface that thing stands on. */
export const HIGH_ATOM = 140;

/** A lift's deck, in tiles: the pack's lift has a 64 px landing edge. */
export const LIFT_WIDE = 4;

/** A galleria bench, in px: the pack's bench frame is 64 x 30 with its seat one column in and 24 px above its feet. */
export const GAL_BENCH = { w: 62, h: 24, inset: 1 } as const;

/** A bleacher's ledge is this far above the bench that is the step up to it, in px: one comfortable jump. */
const BLEACHER_RISE = 48;

/**
 * The construction zone at the end of the last gallery, in tiles. The gallery
 * runs on to the pit, where the beam hangs out of reach. The hoist's switch is
 * not up there: it is down in the work yard on the concourse, under the
 * gallery's last stretch. The way down and back up is a third well with its own
 * pair of lifts. The yard ends at a pier beside the pit's shaft, so from the
 * switch he looks up through the shaft and sees the beam come down.
 */
export const YARD = { pier: 302, well: 304, wellWide: 9, end: 319 } as const;
/** The construction pit in the last gallery, in tiles: too wide to jump. Falling in is a wipeout. */
export const PIT = { x: 321, wide: 8 } as const;
/** The hoist's switch on its post, on the yard floor: x in tiles (its left edge), size in px. He throws it by walking into it. */
export const HOIST = { x: 315.5, w: 14, h: 36 } as const;
/**
 * The beam: before the switch it hangs `hang` px over the gallery's level, low
 * enough to be seen from the pit's edge and from the yard. It swings down over
 * the pit for `lower` seconds after the switch is thrown, and is then a floor.
 */
export const BEAM = { thick: 8, lower: 1.6, hang: 48 } as const;

/** The few words painted in the galleria. A test keeps them inside what the pixel font can draw. */
export const GALLERIA_WORDS = {
  gym: ['GYMNASIUM', 'GIMNASIO'],
  cafeteria: ['CAFETERIA', 'CAFETERÍA'],
  signs: ['CAFETERIA >', 'CAFETERÍA >'], // the way to the exit, in both languages
  plaque: ['THE', 'BRASSMAN'],
  dust: ['PARDON OUR DUST', 'DISCULPA EL POLVO'], // the construction signs
} as const;

interface Piece {
  id: string;
  kind: SolidKind;
  x: number;
  wide: number;
  high: number; // tiles above the surface it stands on
  on: number;
}

const PLAN = {
  name: 'The Galleria Has a Second Floor?',
  widthTiles: 346,
  floorRow: 14,
  top: -240, // px: the roof, a little over a screen above the gallery
  spawnTile: 3,
  beatStarts: [0, 44, 96, 150, 186, 228, 262, 313],

  // Benches are the pack's bench (GAL_BENCH: four tiles wide, a tile and a half
  // high) whatever "wide" and "high" say. Planters and the pedestal are 2 tiles
  // high. No required jump rises more than 2 tiles.
  furniture: [
    // Beat 1: the entry concourse. Bench, planter, shelf.
    { id: 'B1', kind: 'bench', x: 13, wide: 4, high: 1.5, on: 0 },
    { id: 'B2', kind: 'bench', x: 23, wide: 4, high: 1.5, on: 0 },
    { id: 'P1', kind: 'planter', x: 27, wide: 3, high: 2, on: 0 },
    // Beat 2: the empty pedestal, the first steam grille, a planter with a Staticling walking it.
    { id: 'PD', kind: 'pedestal', x: 52, wide: 4, high: 2, on: 0 },
    { id: 'P2', kind: 'planter', x: 78, wide: 5, high: 2, on: 0 },
    // Beat 3: the west gallery. This bench is the step up to the first bleacher.
    { id: 'B4', kind: 'bench', x: 134, wide: 4, high: 1.5, on: G },
    // Beat 5: the east gallery, and a pallet of drywall that is the step up to a gold atom.
    { id: 'B3', kind: 'bench', x: 184.5, wide: 4, high: 1.5, on: G },
    { id: 'PL', kind: 'stack', x: 206.25, wide: 2.5, high: 1.5, on: G },
    // Beat 7: the last gallery, and the bench under the second bleacher.
    { id: 'B5', kind: 'bench', x: 261, wide: 4, high: 1.5, on: G },
  ] as Piece[],

  // Floors and landings: "high" is the top surface, in tiles above the concourse.
  // A deck 20 tiles or longer is a gallery; a shorter one is a steel landing.
  decks: [
    { id: 'SH1', x: 33, wide: 7, high: M }, // the shelf over the entry concourse
    { id: 'GW', x: 114, wide: 46, high: G }, // west gallery
    { id: 'K1', x: 144.5, wide: 9, high: U }, // first maintenance landing, above the west gallery
    // Catch a missed transfer below the main crossing. The right-hand lift
    // comes past this deck on both legs of its cycle.
    { id: 'RW', x: 164, wide: 4, high: M },
    { id: 'GE', x: 172, wide: 62, high: G }, // east gallery
    { id: 'ML', x: 238, wide: 8, high: G }, // the landing in the middle of the second well: it stays put
    { id: 'GF', x: 250, wide: YARD.well - 250, high: G }, // the last gallery, up to the third well
    { id: 'GF3', x: YARD.well + YARD.wellWide, wide: PIT.x - YARD.well - YARD.wellWide, high: G }, // past the well, up to the construction pit
    { id: 'GF2', x: PIT.x + PIT.wide, wide: 346 - PIT.x - PIT.wide, high: G }, // past the pit, to the cafeteria
    { id: 'K2', x: 271.5, wide: 9, high: U },
  ],

  // Solid stone from the concourse floor up to `high`.
  barriers: [
    { id: 'BL', x: 101, wide: 13, high: M }, // the first lift sets him down on top of this
    { id: 'PR0', x: 114, wide: 2, high: G },
    { id: 'PR1', x: 148, wide: 2, high: G }, // the first well, pier to pier
    { id: 'PR2', x: 179, wide: 2, high: G },
    { id: 'PR3', x: 222, wide: 2, high: G }, // the second well
    { id: 'PR4', x: 257, wide: 2, high: G },
    { id: 'PR5', x: YARD.pier, wide: 2, high: G }, // the third well's near side: the work yard starts here
    { id: 'PR6', x: YARD.end, wide: 2, high: G }, // the work yard's far end, beside the pit's shaft
  ],

  // Lifts, in rope-linked pairs. One of each pair starts at the top.
  lifts: [
    { id: 'A', x: 97, low: 0, high: M, up: false, pair: 'B' },
    { id: 'B', x: 110, low: M, high: G, up: true, pair: 'A' },
    { id: 'C', x: 160, low: 0, high: G, up: true, pair: 'D' },
    { id: 'D', x: 168, low: 0, high: G, up: false, pair: 'C' },
    { id: 'E', x: 234, low: 0, high: G, up: true, pair: 'F' },
    { id: 'F', x: 246, low: 0, high: G, up: false, pair: 'E' },
    // The third well, down to the work yard and the hoist's switch.
    { id: 'G', x: YARD.well, low: 0, high: G, up: true, pair: 'H' },
    { id: 'H', x: YARD.well + 5, low: 0, high: G, up: false, pair: 'G' },
  ],

  // Ledges that come and go. A bleacher slides out of its wall mount over the
  // gallery, a jump above the bench beside it; x is the mount.
  ledges: [
    { id: 'X1', kind: 'bleacher', x: 139, on: G, offset: 0 },
    { id: 'X2', kind: 'bleacher', x: 266, on: G, offset: 1.0 },
  ] as { id: string; kind: LedgeKind; x: number; on: number; offset: number }[],

  // Steam grilles. plume is in px: over the top of a jump, so each is waited out.
  // The three before the second well have uneven phase offsets and dry gaps.
  vents: [
    { id: 'V1', x: 64, on: 0, plume: 72, offset: 0, wait: { x: 59, wide: 3 } },
    { id: 'V2', x: 92, on: 0, plume: 72, offset: 1.0, wait: null },
    { id: 'V3', x: 122, on: G, plume: 72, offset: 0.5, wait: null },
    { id: 'VK1', x: 147, on: G, plume: 72, offset: 0.9, wait: null }, // under the first maintenance landing: the plain route has to time it
    { id: 'V4', x: 193, on: G, plume: 72, offset: 0.4, wait: null },
    { id: 'V5', x: 216, on: G, plume: 72, offset: 0, wait: { x: 211.5, wide: 3 } },
    { id: 'V6', x: 221.25, on: G, plume: 72, offset: 1.25, wait: null },
    { id: 'V7', x: 226.5, on: G, plume: 72, offset: 2.05, wait: null },
    { id: 'V8', x: 242, on: G, plume: 72, offset: 1.35, wait: null },
    { id: 'VK2', x: 275, on: G, plume: 72, offset: 1.7, wait: null }, // under the second
    { id: 'V9', x: 288, on: G, plume: 72, offset: 0.3, wait: null },
  ] as { id: string; x: number; on: number; plume: number; offset: number; wait: { x: number; wide: number } | null }[],

  // A Staticling walks between tiles `from` and `to` on the surface `on` tiles up.
  staticlings: [
    { id: 'Z1', on: 0, from: 42, to: 49, start: 46, dir: -1 },
    { id: 'Z2', on: 0, from: 68, to: 75, start: 71, dir: 1 },
    { id: 'Z3', on: 2, from: 78, to: 83, start: 81, dir: -1 }, // on planter P2
    { id: 'Z4', on: M, from: 102.5, to: 107.5, start: 105, dir: -1 },
    { id: 'Z5', on: G, from: 126.5, to: 132.5, start: 129, dir: 1 },
    { id: 'Z6', on: U, from: 146, to: 153.5, start: 150, dir: -1 }, // on maintenance landing K1
    { id: 'Z7', on: G, from: 177.5, to: 183, start: 180, dir: 1 },
    { id: 'Z8', on: G, from: 197.5, to: 203.5, start: 200, dir: -1 },
    { id: 'Z9', on: G, from: 252.5, to: 259, start: 255, dir: 1 },
    { id: 'Z10', on: G, from: 290.5, to: 296.75, start: 293.5, dir: -1 }, // before the third well
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1 }[],

  // Check-ins, both on the gallery: at the top of the first climb, and past the first well.
  checkpoints: [117, 174, 285],

  // x is the atom's centre in tiles; `on` is the surface under it. `height`
  // replaces the usual hover, in px above that surface. Main atoms keep clear of
  // every jump the plain way through has to make, so a run can collect none.
  atoms: [
    { kind: 'main', beat: 1, x: 7, on: 0 },
    { kind: 'main', beat: 1, x: 9, on: 0 },
    { kind: 'main', beat: 1, x: 11, on: 0 },
    { kind: 'main', beat: 1, x: 21, on: 0 },
    { kind: 'bonus', beat: 1, x: 35.5, on: M },
    { kind: 'bonus', beat: 1, x: 38, on: M },

    { kind: 'bonus', beat: 2, x: 55, on: 0, height: HIGH_ATOM }, // over the pedestal
    { kind: 'main', beat: 2, x: 60, on: 0 },
    { kind: 'main', beat: 2, x: 61.5, on: 0 },
    { kind: 'main', beat: 2, x: 88.25, on: 0 },
    { kind: 'main', beat: 2, x: 95.5, on: 0 },

    { kind: 'main', beat: 3, x: 99, on: M }, // over the first lift, when it is up
    { kind: 'main', beat: 3, x: 115.75, on: G },
    { kind: 'main', beat: 3, x: 117.25, on: G },
    { kind: 'bonus', beat: 3, x: 146.5, on: U },
    { kind: 'bonus', beat: 3, x: 149.5, on: U },
    { kind: 'bonus', beat: 4, x: 152.5, on: U }, // the last of the three is past the beat line

    { kind: 'main', beat: 4, x: 155.75, on: G },
    { kind: 'main', beat: 4, x: 157.25, on: G },
    { kind: 'main', beat: 4, x: 172.75, on: G },
    { kind: 'main', beat: 4, x: 174.25, on: G },

    { kind: 'main', beat: 5, x: 196, on: G },
    { kind: 'bonus', beat: 5, x: 207.5, on: G, height: HIGH_ATOM }, // over the drywall pallet
    { kind: 'main', beat: 5, x: 219.5, on: G },
    { kind: 'main', beat: 5, x: 224.5, on: G },
    { kind: 'main', beat: 6, x: 230.25, on: G },
    { kind: 'main', beat: 6, x: 231.75, on: G },

    { kind: 'main', beat: 6, x: 236, on: G }, // over the lift, when it is up
    { kind: 'main', beat: 6, x: 239.5, on: G },
    { kind: 'main', beat: 6, x: 244.75, on: G },
    { kind: 'main', beat: 6, x: 251.25, on: G },

    { kind: 'bonus', beat: 7, x: 273.5, on: U },
    { kind: 'bonus', beat: 7, x: 276, on: U },
    { kind: 'bonus', beat: 7, x: 278.5, on: U },
    { kind: 'main', beat: 7, x: 282.25, on: G },
    { kind: 'main', beat: 7, x: 283.75, on: G },

    { kind: 'main', beat: 8, x: 330.5, on: G }, // past the pit, on the way to the doors
    { kind: 'main', beat: 8, x: 332, on: G },
    { kind: 'main', beat: 8, x: 333.5, on: G },
    { kind: 'main', beat: 8, x: 335, on: G },
    { kind: 'main', beat: 8, x: 336.5, on: G },
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee floats over the waiting spot before the three grilles and the lift beyond them.
  coffee: { x: 213, on: G },
  // One pair of Safety Goggles (Nick, Dec 18: one per level, where the enemies are thickest): on the first
  // gallery, past its Staticling and grille and just short of the kiosk's Staticling and the next grille.
  goggles: [{ x: 141, on: G }],
  // A protein bar on the last gallery, well away from the goggles.
  proteins: [{ x: 298.5, on: G }],

  // The CAFETERIA doors, on the gallery.
  exit: { x: 339, wide: 3, high: 4 },

  decor: {
    gym: 68,
    upper: 141, // the scenic strip is 45 tiles long: it tops the atrium, from the first landing to past the first well
    signs: [128, 197, 268, 292],
    speakers: [120.5, 183, 253, 299],
    tear: { x: 335.5, above: 46 }, // px above the gallery floor
    farDoor: 190,
    // The school is under construction. Scenery only: x in tiles, `on` the surface in tiles, `up` px above it.
    construction: {
      cones: [
        { x: 18, on: 0, kind: 'cone' },
        { x: 19.3, on: 0, kind: 'cone' },
        { x: 31.5, on: 0, kind: 'barrel' },
        { x: 289, on: G, kind: 'cone' },
        { x: 314, on: 0, kind: 'cone' }, // in the work yard
        { x: 317.8, on: 0, kind: 'barrel' },
        { x: 337.6, on: G, kind: 'barrel' },
      ] as { x: number; on: number; kind: 'cone' | 'barrel' }[],
      stacks: [{ x: 85.5, on: 0 }],
      sheets: [
        { x: 58, on: 0, up: 120, w: 60, h: 100 },
        { x: 188.5, on: G, up: 112, w: 72, h: 92 }, // clear of the CAFETERIA sign at 197
      ],
      tape: [
        { x: 286, on: G, up: 16, w: 10 },
        { x: 329, on: G, up: 16, w: 6 },
      ],
      signs: [
        { x: 26, on: 0, up: 124 },
        { x: 317, on: G, up: 112 },
      ],
      // Work lamps. Over a gallery or the pit one hangs on a rod from the roof truss; in the yard, from the gallery's underside.
      lamps: [
        { x: 297.5, on: G, up: 118 },
        { x: 324.5, on: G, up: 118 },
        { x: 316, on: 0, up: 104, under: G },
      ] as { x: number; on: number; up: number; under?: number }[],
    },
  },
};

export function buildGalleria(plan: typeof PLAN = PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` tiles above the concourse. */
  const at = (on: number): number => floorY - px(on);

  const plain = (from: number, to: number, key: Caption['keys']): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 10, 'hintGalStart'), from: -Infinity },
    plain(10, 40, 'hintGalDetour'),
    plain(40, 57, 'hintPedestal'),
    plain(57, 67, 'hintSteam'),
    plain(67, 90, 'hintGalStatic'),
    plain(90, 103, 'hintLift'),
    plain(103, 116, 'hintLiftPair'),
    plain(116, 121, 'hintGalCheckpoint'),
    plain(121, 133, 'hintGallery'),
    plain(133, 150, 'hintLanding'),
    plain(150, 171, 'hintAtrium'),
    plain(171, 177, 'hintGalCheckpoint2'),
    plain(177, 195, 'hintEast'),
    plain(195, 207, 'hintPallet'),
    plain(207, 214, 'hintGalCoffee'),
    plain(214, 232, 'hintCrossing'),
    plain(232, 250, 'hintWell'),
    plain(250, 283, 'hintLastGallery'),
    { ...plain(283, YARD.well + YARD.wellWide, 'hintGalFinal'), locked: 'hintHoist' },
    { ...plain(YARD.well + YARD.wellWide, PIT.x + PIT.wide, 'hintBeam'), locked: 'hintHoistLocked' },
    { ...plain(PIT.x + PIT.wide, 346, 'hintCafeteria'), to: Infinity },
  ];

  const furniture = plan.furniture.map((f): Solid => {
    const base = at(f.on);
    if (f.kind === 'bench') return { id: f.id, kind: f.kind, x: px(f.x) + GAL_BENCH.inset, y: base - GAL_BENCH.h, w: GAL_BENCH.w, h: GAL_BENCH.h };
    return { id: f.id, kind: f.kind, x: px(f.x), y: base - px(f.high), w: px(f.wide), h: px(f.high) };
  });
  const decks = plan.decks.map((d): Solid => ({ id: d.id, kind: 'deck', x: px(d.x), y: at(d.high), w: px(d.wide), h: LEDGE_THICKNESS }));
  const barriers = plan.barriers.map((b): Solid => ({ id: b.id, kind: 'barrier', x: px(b.x), y: at(b.high), w: px(b.wide), h: px(b.high) }));
  const pier = (id: string): number => {
    const b = plan.barriers.find((x) => x.id === id);
    if (!b) throw new Error(`No pier named ${id}`);
    return b.x;
  };

  const d = plan.decor;
  // The open wells in the gallery floor, pier to pier. The third is open from its pier to the gallery's last stretch.
  const wells = [
    { x: px(pier('PR1') + 2), w: px(pier('PR2') - pier('PR1') - 2) },
    { x: px(pier('PR3') + 2), w: px(pier('PR4') - pier('PR3') - 2) },
    { x: px(pier('PR5') + 2), w: px(YARD.wellWide) },
  ];
  /** The work yard on the concourse: the third well's floor and on under the gallery to the pier by the pit. */
  const yard = { x: px(pier('PR5') + 2), w: px(pier('PR6') - pier('PR5') - 2) };

  return {
    id: 'galleria',
    name: plan.name,
    width,
    height: VIEW.height,
    top: plan.top,
    floorY,
    solids: [...roomSolids(width, floorY, plan.top), ...barriers, ...decks, ...furniture],
    spawn: { x: px(plan.spawnTile), y: floorY },
    startMat: { x: px(plan.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(plan.checkpoints[0]!), spawnX: px(plan.checkpoints[0]! + 1), surfaceY: at(G) },
    checkpoints: plan.checkpoints.map((tile) => ({ x: px(tile), spawnX: px(tile + 1), surfaceY: at(G) })),
    vents: plan.vents.map((v) => ({
      id: v.id,
      x: px(v.x),
      w: 2 * T,
      plumeHeight: v.plume,
      offset: v.offset,
      waitZone: v.wait ? { x: px(v.wait.x), y: at(v.on), w: px(v.wait.wide), h: 4 } : null,
      baseY: at(v.on),
    })),
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir })),
    spills: [],
    doors: [],
    bookCarts: [],
    lifts: plan.lifts.map((l) => ({ id: l.id, x: px(l.x), w: px(LIFT_WIDE), top: at(l.high), bottom: at(l.low), startsUp: l.up, pair: l.pair })),
    ledges: plan.ledges.map((l) => ({
      id: l.id,
      kind: l.kind,
      x: px(l.x),
      y: l.kind === 'bleacher' ? at(l.on) - GAL_BENCH.h - BLEACHER_RISE : at(l.on),
      offset: l.offset,
    })),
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
    exit: { x: px(plan.exit.x), y: at(G) - px(plan.exit.high), w: px(plan.exit.wide), h: px(plan.exit.high) },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    // Down in a well the route's hint is about the gallery overhead. This one says how to get back to it.
    // It holds up to the landing's height, which a full jump from the floor does not reach, so hopping does not flip the lane.
    // In the work yard the hint is the switch's, and then the way back up.
    lowCaptions: [
      ...wells.slice(0, 2).map((w): Caption => ({ from: w.x, to: w.x + w.w, keys: 'hintWellFloor', touch: 'hintWellFloor', atOrBelow: at(M) + 1 })),
      { from: yard.x, to: yard.x + yard.w, keys: 'hintYard', touch: 'hintYard', atOrBelow: at(M) + 1 },
    ],
    decor: null,
    hall: null,
    task: {
      kind: 'hoist',
      ordered: false,
      targets: [{ id: 'HOIST', x: px(HOIST.x), y: floorY - HOIST.h, w: HOIST.w, h: HOIST.h }],
      bridge: { x: px(PIT.x) - 6, y: at(G), w: px(PIT.wide) + 12, h: BEAM.thick },
      bridgeAfter: BEAM.lower,
      pits: [{ x: px(PIT.x), y: at(G) + LEDGE_THICKNESS + 8, w: px(PIT.wide), h: floorY - at(G) }],
      room: { from: px(283), to: px(PIT.x + PIT.wide) },
      hang: BEAM.hang,
    },
    galleria: {
      gallery: at(G),
      pedestal: 'PD',
      gym: px(d.gym),
      upper: px(d.upper),
      signs: d.signs.map(px),
      speakers: d.speakers.map(px),
      tear: { x: px(d.tear.x), y: at(G) - d.tear.above },
      farDoor: px(d.farDoor),
      rails: plan.decks.filter((k) => k.high === G).map((k) => ({ x: px(k.x), w: px(k.wide) })),
      wells,
      yard,
      construction: {
        cones: d.construction.cones.map((c) => ({ x: px(c.x), y: at(c.on), kind: c.kind })),
        stacks: d.construction.stacks.map((c) => ({ x: px(c.x), y: at(c.on) })),
        sheets: d.construction.sheets.map((c) => ({ x: px(c.x), y: at(c.on) - c.up, w: c.w, h: c.h })),
        tape: d.construction.tape.map((c) => ({ x: px(c.x), y: at(c.on) - c.up, w: px(c.w) })),
        signs: d.construction.signs.map((c) => ({ x: px(c.x), y: at(c.on) - c.up })),
        // A lamp's rod runs up to the roof truss, or to the underside of the gallery over the yard.
        lamps: d.construction.lamps.map((c) => ({ x: px(c.x), y: at(c.on) - c.up, from: c.under === undefined ? plan.top + ROOF_TRUSS : at(c.under) + LEDGE_THICKNESS })),
      },
    },
  };
}

// Three of the gallery's Staticlings come out of static portals as he nears them.
export const GALLERIA: Level = withDrops(buildGalleria(), { Z5: 9, Z7: 9, Z10: 9 });
