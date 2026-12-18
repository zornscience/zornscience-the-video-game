// Level 2, "One-Minute Passing Period": the blue-locker hall from the lab to
// the galleria doors, laid out on the 16 px tile grid like the lab in level.ts.
// Edit the numbers in HALL_PLAN to move or resize things. Horizontal positions
// and sizes are in tiles; "high" and "above" are tiles above the floor.
//
// The lockers, book carts and benches take their sizes from the Level 2 sprite
// pack (LOCKER in level.ts, the door and cart sizes in tunables.ts, HALL_BENCH
// below), so what is drawn is exactly what can be stood on or bumped into.

import {
  ATOM_HOVER,
  blockToSolid,
  roomSolids,
  withDrops,
  type AtomKind,
  type Block,
  type Caption,
  type Level,
  type Solid,
  type StaticlingThrow,
  LOCKER,
} from './level';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** Seconds on the hall's clock: the tardy bell rings, and the level starts over, after this much play. */
export const HALL_BELL = 60;
/** Seconds before the hall's bell for the announcement and the late rush: the shared cues, scaled to its shorter clock. */
export const HALL_NOTICE = 30;
export const HALL_RUSH = 15;

/** Centre of an atom that only a jump from a book cart's top reaches, in px above the floor. */
export const CART_ATOM_HEIGHT = 140;

/** A hall bench, in px: the pack's bench frame is 46 x 20 with its seat one row down and one column in. */
export const HALL_BENCH = { w: 44, h: 19, inset: 1 } as const;

/** A hall shelf is this thick, in px: thinner than the lab's, so there is headroom under it for a rider on a book cart. */
export const HALL_LEDGE = 8;

/** Top of a shelf that hangs over a cart lane, in tiles above the floor: the cart, a standing rider, and the shelf's thickness. */
const OVER_CART = (32 + 58 + HALL_LEDGE) / T;

/** The few words painted on the hall's walls. A test keeps them inside what the pixel font can draw. */
export const HALL_WORDS = {
  banner: 'FAIR VERONA HIGH SCHOOL',
  team: 'BRASSMEN',
  motto: ['BUILT TO', 'STAND STILL'],
  signs: ['GALLERIA >', 'GALERÍA >'], // the way to the exit, in both languages
} as const;

const HALL_PLAN = {
  name: 'One-Minute Passing Period',
  widthTiles: 446,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 48, 108, 160, 244, 282, 350, 406],

  // Benches are the pack's bench (HALL_BENCH, a little over a tile high) whatever
  // "wide" and "high" say here; bins are 2 tiles high, trophy cases 3. Shelves
  // float; "high" is their top surface. The spacing between a case and its
  // shelves is the lab's.
  blocks: [
    // Beat 1: hall entry. Safe bench and bin jumps.
    { id: 'B1', kind: 'bench', x: 14, wide: 3, high: 1 },
    { id: 'N1', kind: 'bin', x: 27, wide: 2, high: 2 },
    { id: 'B2', kind: 'bench', x: 38, wide: 3, high: 1 },
    // Beat 2: lockers. One alone, then three in a row, then the first shelf detour.
    { id: 'N2', kind: 'bin', x: 95, wide: 2, high: 2 },
    { id: 'SH1', kind: 'ledge', x: 100, wide: 8, high: 5 },
    // Beat 3: the first book cart and the first wet floor.
    { id: 'B3', kind: 'bench', x: 148, wide: 3, high: 1 },
    // Beat 4: the Coffee and unevenly spaced wet-floor hurdles.
    // Beat 5: a wet floor too wide to jump. Ride the cart, or take the shelves.
    { id: 'C1', kind: 'case', x: 252, wide: 6, high: 3 },
    // These two hang 2 px higher than the others, so a rider on the cart below just clears them.
    { id: 'SH2', kind: 'ledge', x: 261, wide: 5, high: OVER_CART },
    { id: 'SH3', kind: 'ledge', x: 268, wide: 5, high: OVER_CART },
    // Beat 6: a Staticling, two doors out of step, a cart, and the last shelf detour.
    { id: 'C2', kind: 'case', x: 332, wide: 5, high: 3 },
    { id: 'SH4', kind: 'ledge', x: 340, wide: 6, high: 6 },
    // Beat 7: the final locker-and-book-cart crossing.
    // A wide bin: room to wait on, clear of the cart and of anything riding it.
    { id: 'N3', kind: 'bin', x: 367, wide: 3, high: 2 },
    // Beat 8: the galleria doors.
    { id: 'B5', kind: 'bench', x: 430, wide: 3, high: 1 },
  ] as Block[],

  // Free-standing lockers. x is the left edge of the body; the door swings out
  // to its right. A door's cycle is 3.2 s. The three in beat 2 are each 0.8 s
  // behind the one before, so their doors open one after another down the row.
  doors: [
    { id: 'D1', x: 58, offset: 0 },
    { id: 'D2', x: 74, offset: 0 },
    { id: 'D3', x: 82, offset: 2.4 },
    { id: 'D4', x: 90, offset: 1.6 },
    { id: 'D5', x: 301, offset: 0.4 },
    { id: 'D6', x: 309, offset: 2.15 },
    { id: 'D7', x: 362, offset: 1.2 },
    { id: 'D8', x: 393, offset: 0 },
    { id: 'D9', x: 422, offset: 0.8 },
    // Added after the first playtest: one before the Coffee, one late in the long hall,
    // one on the far side of the first wide wet floor, and one that makes the last locker a pair.
    { id: 'D10', x: 158, offset: 1.2 },
    { id: 'D11', x: 229, offset: 0.6 },
    { id: 'D12', x: 278, offset: 1.4 },
    { id: 'D13', x: 416, offset: 0 },
  ] as { id: string; x: number; offset: number }[],

  // A cart's lane runs from tile `from` to tile `to`. No furniture stands in a
  // lane. Every cart carries a Staticling once the late rush starts.
  bookCarts: [
    { id: 'K1', from: 121, to: 136, start: 126, dir: -1, rider: true },
    // K2 and K4 are the only way over the two wide wet floors, so they wait at
    // their left ends for him: missing a cart by a moment must not cost a whole
    // lap (about 7.5 s) of a sixty-second clock.
    { id: 'K2', from: 258, to: 274, start: 258, dir: 1, rider: true, waits: true },
    { id: 'K3', from: 314, to: 328, start: 320, dir: -1, rider: true },
    { id: 'K4', from: 370, to: 386, start: 370, dir: 1, rider: true, waits: true },
  ] as { id: string; from: number; to: number; start: number; dir: -1 | 1; rider: boolean; waits?: boolean }[],

  // Wet floors, left to right. Two tiles is a tap jump; three or four needs the
  // jump held; eight cannot be jumped. W6 lies in a cart lane: ride over it, or
  // jump it while the cart is at the far end.
  spills: [
    { id: 'W1', x: 142, wide: 4 },
    { id: 'W4', x: 184, wide: 2.5 },
    { id: 'W5', x: 200.5, wide: 3 },
    { id: 'W7', x: 220, wide: 3 },
    { id: 'W2', x: 261, wide: 8 },
    { id: 'W6', x: 321.5, wide: 4 },
    { id: 'W3', x: 373, wide: 8 },
    { id: 'W8', x: 404.5, wide: 2 },
  ],

  // Left to right. Two walk the gold-atom shelves; the rest are on open floor.
  staticlings: [
    { id: 'Z3', on: 'floor', from: 30, to: 37, start: 33, dir: -1 },
    { id: 'Z9', on: 'floor', from: 48.5, to: 53.5, start: 51, dir: -1, throws: 'paper-plane' },
    { id: 'Z10', on: 'floor', from: 62, to: 67, start: 64, dir: -1, throws: 'paper-plane' },
    { id: 'Z4', on: 'SH1', from: 100, to: 108, start: 104, dir: 1 },
    { id: 'Z5', on: 'floor', from: 114, to: 119, start: 116, dir: -1 },
    { id: 'Z6', on: 'floor', from: 209, to: 215, start: 212, dir: -1 },
    { id: 'Z1', on: 'floor', from: 285, to: 292, start: 288, dir: -1 },
    { id: 'Z7', on: 'SH4', from: 340, to: 346, start: 343, dir: -1 },
    { id: 'Z8', on: 'floor', from: 397, to: 404, start: 400, dir: 1, throws: 'paper-plane' },
    { id: 'Z2', on: 'floor', from: 408, to: 414, start: 411, dir: 1 },
  ] as { id: string; on: string; from: number; to: number; start: number; dir: -1 | 1; throws?: StaticlingThrow }[],

  // One check-in, after the long clear hall.
  checkpointTile: 242,

  // Atoms on the floor keep clear of the lockers: nobody coming off a locker's
  // top, or jumping onto one, should collect one without meaning to. They also
  // keep out of the jumps over the Staticlings and the small wet floors, so a
  // run that wants no atoms can still be made.
  // x is the atom's centre in tiles; above is the surface under it. `height`
  // instead puts the centre that many px above the floor: over a cart lane,
  // where only a jump from the cart's top reaches.
  atoms: [
    { id: 'a1', kind: 'main', beat: 1, x: 9.5, above: 0 },
    { id: 'a2', kind: 'main', beat: 1, x: 22.5, above: 0 },
    { id: 'a3', kind: 'main', beat: 1, x: 44.5, above: 0 },
    { id: 'a4', kind: 'main', beat: 1, x: 47, above: 0 },

    { id: 'a5', kind: 'main', beat: 2, x: 70, above: 0 },
    { id: 'a6', kind: 'main', beat: 2, x: 71.75, above: 0 },
    { id: 'b1', kind: 'bonus', beat: 2, x: 103.5, above: 5 },
    { id: 'b2', kind: 'bonus', beat: 2, x: 106, above: 5 },

    { id: 'a7', kind: 'main', beat: 3, x: 108.75, above: 0 },
    { id: 'a8', kind: 'main', beat: 3, x: 110.25, above: 0 },
    { id: 'b3', kind: 'bonus', beat: 3, x: 128, height: CART_ATOM_HEIGHT },
    { id: 'a9', kind: 'main', beat: 3, x: 138.5, above: 0 },
    { id: 'a10', kind: 'main', beat: 3, x: 155, above: 0 },

    { id: 'a11', kind: 'main', beat: 4, x: 171, above: 0 },
    { id: 'a12', kind: 'main', beat: 4, x: 174, above: 0 },
    { id: 'a13', kind: 'main', beat: 4, x: 177, above: 0 },
    { id: 'a14', kind: 'main', beat: 4, x: 180, above: 0 },
    { id: 'a15', kind: 'main', beat: 4, x: 193, above: 0 },
    { id: 'a16', kind: 'main', beat: 4, x: 196, above: 0 },
    { id: 'a17', kind: 'main', beat: 4, x: 237.5, above: 0 },
    { id: 'a18', kind: 'main', beat: 4, x: 239.5, above: 0 },

    { id: 'a19', kind: 'main', beat: 5, x: 245, above: 0 },
    { id: 'b4', kind: 'bonus', beat: 5, x: 263.5, above: OVER_CART },
    { id: 'b5', kind: 'bonus', beat: 5, x: 270.5, above: OVER_CART },
    { id: 'a20', kind: 'main', beat: 5, x: 275.5, above: 0 },

    { id: 'a21', kind: 'main', beat: 6, x: 296, above: 0 },
    { id: 'b6', kind: 'bonus', beat: 6, x: 321, height: CART_ATOM_HEIGHT },
    { id: 'b7', kind: 'bonus', beat: 6, x: 342, above: 6 },
    { id: 'b8', kind: 'bonus', beat: 6, x: 344, above: 6 },
    { id: 'a22', kind: 'main', beat: 6, x: 349.5, above: 0 },

    { id: 'a23', kind: 'main', beat: 7, x: 351.5, above: 0 },
    { id: 'a24', kind: 'main', beat: 7, x: 353.5, above: 0 },
    { id: 'a25', kind: 'main', beat: 7, x: 390.9, above: 0 },
    
    { id: 'a26', kind: 'main', beat: 8, x: 436.5, above: 0 },
    { id: 'a27', kind: 'main', beat: 8, x: 438.5, above: 0 },
  ] as { id: string; kind: AtomKind; beat: number; x: number; above?: number; height?: number }[],

  // Coffee floats in a doorway at the head of the long clear hall: a burst of speed for the clock.
  coffee: { x: 165, hover: ATOM_HOVER },
  // One pair of Safety Goggles (Nick, Dec 18: one per level, where the enemies are thickest): in the last
  // doorway, in the final sprint, between two Staticlings, a wet floor and three lockers.
  goggles: [{ x: 400, hover: ATOM_HOVER }],
  // A protein bar in the doorway after the check-in, well away from the goggles.
  proteins: [{ x: 249, hover: ATOM_HOVER }],

  exit: { x: 440, wide: 3, high: 4 },

  // Scenery, in tiles across and px down the wall.
  decor: {
    recessWide: 3,
    recesses: [20, 165, 200, 249, 357, 400],
    banner: { x: 3.5, wide: 16.5, top: 40, tall: 18 }, // cut-out letters, two logical px to the dot
    poster: { x: 109.5, wide: 8, top: 46, tall: 80 },
    champion: 148,
    signs: [50, 160, 246, 352, 432],
    wetSigns: [140.75, 182.75, 199.25, 218.75, 259.5, 320.25, 371.5, 403.25],
  },
};

export function buildHall(plan: typeof HALL_PLAN = HALL_PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  const block = (id: string): Block => {
    const b = plan.blocks.find((x) => x.id === id);
    if (!b) throw new Error(`No block named ${id}`);
    return b;
  };

  // Each instruction is on screen before the thing it is about: the zone that
  // carries it starts at least six tiles (0.6 s at a run) ahead.
  const plain = (from: number, to: number, key: Caption['keys'], rush?: Caption['keys']): Caption => ({
    from: px(from),
    to: px(to),
    keys: key,
    touch: key,
    ...(rush ? { rush } : {}),
  });
  const captions: Caption[] = [
    { ...plain(0, 8, 'hintHallStart'), from: -Infinity },
    plain(8, 22, 'hintHallJump'),
    plain(22, 41, 'hintHallStatic'),
    plain(41, 48, 'hintPaperPlane'),
    plain(48, 67, 'hintDoor'),
    plain(67, 93, 'hintDoorWave'),
    plain(93, 107, 'hintHallDetour'),
    plain(107, 113, 'hintPoster'),
    plain(113, 134, 'hintCart', 'hintCartRider'),
    plain(134, 152, 'hintWet'),
    plain(152, 168, 'hintHallCoffee'),
    plain(168, 234, 'hintStraight'),
    plain(234, 242, 'hintHallCheckpoint'),
    plain(242, 251, 'hintProtein'),
    plain(251, 270, 'hintRide', 'hintRideRider'),
    plain(270, 292, 'hintLockerStatic'),
    plain(292, 307, 'hintDoorPair'),
    plain(307, 330, 'hintCartAgain', 'hintCartRider'),
    plain(330, 359, 'hintCaseShelf'),
    plain(359, 396, 'hintFinal', 'hintFinalRider'),
    plain(396, 436, 'hintHallSprint'),
    { ...plain(436, 446, 'hintGalleria'), to: Infinity },
  ];

  const d = plan.decor;
  return {
    id: 'hall',
    name: plan.name,
    width,
    height: VIEW.height,
    top: 0,
    floorY,
    solids: [
      ...roomSolids(width, floorY),
      ...plan.blocks.map((b): Solid =>
        b.kind === 'bench'
          ? { id: b.id, kind: b.kind, x: px(b.x) + HALL_BENCH.inset, y: floorY - HALL_BENCH.h, w: HALL_BENCH.w, h: HALL_BENCH.h }
          : b.kind === 'ledge'
            ? { ...blockToSolid(b, floorY), h: HALL_LEDGE }
            : blockToSolid(b, floorY),
      ),
      // A locker's body is furniture; only its door moves.
      ...plan.doors.map((door): Solid => ({ id: door.id, kind: 'locker', x: px(door.x), y: floorY - LOCKER.h, w: LOCKER.w, h: LOCKER.h })),
    ],
    spawn: { x: px(plan.spawnTile), y: floorY },
    startMat: { x: px(plan.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(plan.checkpointTile), spawnX: px(plan.checkpointTile + 1) },
    checkpoints: [{ x: px(plan.checkpointTile), spawnX: px(plan.checkpointTile + 1) }],
    vents: [],
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({
      id: z.id,
      y: z.on === 'floor' ? floorY : floorY - px(block(z.on).high),
      xMin: px(z.from),
      xMax: px(z.to),
      startX: px(z.start),
      dir: z.dir,
      throws: z.throws,
    })),
    spills: plan.spills.map((sp) => ({ id: sp.id, x: px(sp.x), w: px(sp.wide) })),
    doors: plan.doors.map((door) => ({
      id: door.id,
      x: px(door.x),
      offset: door.offset,
    })),
    bookCarts: plan.bookCarts.map((c) => ({
      id: c.id,
      xMin: px(c.from),
      xMax: px(c.to),
      startX: px(c.start),
      dir: c.dir,
      rider: c.rider,
      ...(c.waits ? { waits: true } : {}),
    })),
    atoms: plan.atoms.map((a) => ({
      id: a.id,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: a.height !== undefined ? floorY - a.height : floorY - px(a.above ?? 0) - ATOM_HOVER,
    })),
    goggles: plan.goggles.map((g) => ({ x: px(g.x), y: floorY - g.hover })),
    proteins: plan.proteins.map((g) => ({ x: px(g.x), y: floorY - g.hover })),
    coffee: { x: px(plan.coffee.x), y: floorY - plan.coffee.hover },
    countdown: true,
    bell: true,
    // The demo ate most of the passing period: sixty seconds are left, and a tardy starts the hall over.
    bellTime: HALL_BELL,
    noticeTime: HALL_NOTICE,
    rushTime: HALL_RUSH,
    lifts: [],
    ledges: [],
    galleria: null,
    exit: { x: px(plan.exit.x), y: floorY - px(plan.exit.high), w: px(plan.exit.wide), h: px(plan.exit.high) },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    decor: null,
    hall: {
      recesses: d.recesses.map((centre) => ({ x: px(centre - d.recessWide / 2), w: px(d.recessWide) })),
      banner: { x: px(d.banner.x), y: d.banner.top, w: px(d.banner.wide), h: d.banner.tall },
      poster: { x: px(d.poster.x), y: d.poster.top, w: px(d.poster.wide), h: d.poster.tall },
      champion: px(d.champion),
      signs: d.signs.map(px),
      wetSigns: d.wetSigns.map(px),
    },
  };
}

// Three of the floor Staticlings come down through the ceiling tiles as he nears them.
export const HALL: Level = withDrops(buildHall(), { Z5: 9, Z6: 9, Z1: 9 });
