// Level 2, "Three-Minute Passing Period": the blue-locker hall from the lab to
// the galleria doors, laid out on the 16 px tile grid like the lab in level.ts.
// Edit the numbers in HALL_PLAN to move or resize things. Horizontal positions
// and sizes are in tiles; "high" and "above" are tiles above the floor.

import {
  ATOM_HOVER,
  blockToSolid,
  roomSolids,
  type AtomKind,
  type Block,
  type Caption,
  type Level,
} from './level';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** Centre of an atom that only a jump from a book cart's top reaches, in px above the floor. */
export const CART_ATOM_HEIGHT = 140;

/** The few words painted on the hall's walls. A test keeps them inside what the pixel font can draw. */
export const HALL_WORDS = {
  banner: 'FAIR VERONA HIGH SCHOOL',
  team: 'BRASSMEN',
  motto: ['BUILT TO', 'STAND STILL'],
  signs: ['GALLERIA >', 'GALERÍA >'], // the way to the exit, in both languages
} as const;

const HALL_PLAN = {
  name: 'Three-Minute Passing Period',
  widthTiles: 446,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 48, 108, 160, 244, 282, 350, 406],

  // Benches are 1 tile high, bins 2, trophy cases 3. Shelves float; "high" is
  // their top surface. The spacing between a case and its shelves is the lab's.
  blocks: [
    // Beat 1: hall entry. Safe bench and bin jumps.
    { id: 'B1', kind: 'bench', x: 14, wide: 3, high: 1 },
    { id: 'N1', kind: 'bin', x: 27, wide: 2, high: 2 },
    { id: 'B2', kind: 'bench', x: 38, wide: 3, high: 1 },
    // Beat 2: locker doors. One alone, then three in a wave, then the first shelf detour.
    { id: 'N2', kind: 'bin', x: 95, wide: 2, high: 2 },
    { id: 'SH1', kind: 'ledge', x: 100, wide: 8, high: 5 },
    // Beat 3: the first book cart and the first wet floor.
    { id: 'B3', kind: 'bench', x: 150, wide: 3, high: 1 },
    // Beat 4: the Express Hall Pass and a long clear hall. No furniture.
    // Beat 5: a wet floor too wide to jump. Ride the cart, or take the shelves.
    { id: 'C1', kind: 'case', x: 252, wide: 6, high: 3 },
    { id: 'SH2', kind: 'ledge', x: 261, wide: 5, high: 6 },
    { id: 'SH3', kind: 'ledge', x: 268, wide: 5, high: 6 },
    // Beat 6: a Staticling, two doors out of step, a cart, and the last shelf detour.
    { id: 'C2', kind: 'case', x: 332, wide: 5, high: 3 },
    { id: 'SH4', kind: 'ledge', x: 340, wide: 6, high: 6 },
    // Beat 7: the final locker-and-book-cart crossing.
    { id: 'N3', kind: 'bin', x: 368, wide: 2, high: 2 },
    // Beat 8: the galleria doors.
    { id: 'B5', kind: 'bench', x: 430, wide: 3, high: 1 },
  ] as Block[],

  // A door's cycle is 3.2 s. The three in beat 2 are each 0.8 s behind the one
  // before, which is the time it takes to run the 8 tiles between them: set off
  // as the first one shuts and the other two shut as he reaches them.
  doors: [
    { id: 'D1', x: 58, offset: 0, wait: { x: 53, wide: 3 } },
    { id: 'D2', x: 74, offset: 0, wait: null },
    { id: 'D3', x: 82, offset: 2.4, wait: null },
    { id: 'D4', x: 90, offset: 1.6, wait: null },
    { id: 'D5', x: 299, offset: 0.4, wait: null },
    { id: 'D6', x: 306, offset: 2.0, wait: null },
    { id: 'D7', x: 363, offset: 1.2, wait: null },
    { id: 'D8', x: 393, offset: 0, wait: null },
    { id: 'D9', x: 422, offset: 0.8, wait: null },
  ] as { id: string; x: number; offset: number; wait: { x: number; wide: number } | null }[],

  // A cart's lane runs from tile `from` to tile `to`. No furniture stands in a
  // lane. K3 and K4 carry a Staticling once the late rush starts.
  bookCarts: [
    { id: 'K1', from: 120, to: 136, start: 126, dir: -1, rider: false },
    { id: 'K2', from: 258, to: 274, start: 258, dir: 1, rider: false },
    { id: 'K3', from: 314, to: 328, start: 320, dir: -1, rider: true },
    { id: 'K4', from: 370, to: 386, start: 370, dir: 1, rider: true },
  ] as { id: string; from: number; to: number; start: number; dir: -1 | 1; rider: boolean }[],

  // Wet floors. Four tiles needs the jump held; eight cannot be jumped.
  spills: [
    { id: 'W1', x: 142, wide: 4 },
    { id: 'W2', x: 261, wide: 8 },
    { id: 'W3', x: 373, wide: 8 },
  ],

  staticlings: [
    { id: 'Z1', on: 'floor', from: 285, to: 292, start: 288, dir: -1 },
    { id: 'Z2', on: 'floor', from: 408, to: 414, start: 411, dir: 1 },
  ] as { id: string; on: string; from: number; to: number; start: number; dir: -1 | 1 }[],

  // One check-in, after the long clear hall.
  checkpointTile: 242,

  // x is the atom's centre in tiles; above is the surface under it. `height`
  // instead puts the centre that many px above the floor: over a cart lane,
  // where only a jump from the cart's top reaches.
  atoms: [
    { id: 'a1', kind: 'main', beat: 1, x: 9.5, above: 0 },
    { id: 'a2', kind: 'main', beat: 1, x: 22.5, above: 0 },
    { id: 'a3', kind: 'main', beat: 1, x: 34.5, above: 0 },
    { id: 'a4', kind: 'main', beat: 1, x: 45.5, above: 0 },

    { id: 'a5', kind: 'main', beat: 2, x: 66.5, above: 0 },
    { id: 'a6', kind: 'main', beat: 2, x: 70.5, above: 0 },
    { id: 'a7', kind: 'main', beat: 2, x: 86.5, above: 0 },
    { id: 'b1', kind: 'bonus', beat: 2, x: 103.5, above: 5 },
    { id: 'b2', kind: 'bonus', beat: 2, x: 106, above: 5 },

    { id: 'a8', kind: 'main', beat: 3, x: 110, above: 0 },
    { id: 'b3', kind: 'bonus', beat: 3, x: 128, height: CART_ATOM_HEIGHT },
    { id: 'a9', kind: 'main', beat: 3, x: 138.5, above: 0 },
    { id: 'a10', kind: 'main', beat: 3, x: 156.5, above: 0 },

    { id: 'a11', kind: 'main', beat: 4, x: 171, above: 0 },
    { id: 'a12', kind: 'main', beat: 4, x: 180, above: 0 },
    { id: 'a13', kind: 'main', beat: 4, x: 189, above: 0 },
    { id: 'a14', kind: 'main', beat: 4, x: 198, above: 0 },
    { id: 'a15', kind: 'main', beat: 4, x: 207, above: 0 },
    { id: 'a16', kind: 'main', beat: 4, x: 216, above: 0 },
    { id: 'a17', kind: 'main', beat: 4, x: 225, above: 0 },
    { id: 'a18', kind: 'main', beat: 4, x: 234, above: 0 },

    { id: 'a19', kind: 'main', beat: 5, x: 248.5, above: 0 },
    { id: 'b4', kind: 'bonus', beat: 5, x: 263.5, above: 6 },
    { id: 'b5', kind: 'bonus', beat: 5, x: 270.5, above: 6 },
    { id: 'a20', kind: 'main', beat: 5, x: 279.5, above: 0 },

    { id: 'a21', kind: 'main', beat: 6, x: 302.5, above: 0 },
    { id: 'b6', kind: 'bonus', beat: 6, x: 321, height: CART_ATOM_HEIGHT },
    { id: 'b7', kind: 'bonus', beat: 6, x: 342, above: 6 },
    { id: 'b8', kind: 'bonus', beat: 6, x: 344, above: 6 },
    { id: 'a22', kind: 'main', beat: 6, x: 348.5, above: 0 },

    { id: 'a23', kind: 'main', beat: 7, x: 352.5, above: 0 },
    { id: 'a24', kind: 'main', beat: 7, x: 389.5, above: 0 },
    { id: 'a25', kind: 'main', beat: 7, x: 397.5, above: 0 },
    { id: 'a26', kind: 'main', beat: 7, x: 403.5, above: 0 },

    { id: 'a27', kind: 'main', beat: 8, x: 436.5, above: 0 },
  ] as { id: string; kind: AtomKind; beat: number; x: number; above?: number; height?: number }[],

  // The Express Hall Pass floats in a doorway at the head of the long clear hall.
  pass: { x: 165, hover: ATOM_HOVER },
  // Coffee floats in the doorway before the final crossing.
  coffee: { x: 357, hover: ATOM_HOVER },

  exit: { x: 440, wide: 3, high: 4 },

  // Scenery, in tiles across and px down the wall.
  decor: {
    recessWide: 3,
    recesses: [20, 165, 200, 246, 357, 400],
    banner: { x: 3.5, wide: 9.5, top: 44, tall: 18 },
    poster: { x: 109.5, wide: 8, top: 46, tall: 80 },
    signs: [50, 160, 246, 352, 432],
    wetSigns: [140.75, 259.5, 371.5],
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
    plain(8, 48, 'hintHallJump'),
    plain(48, 67, 'hintDoor'),
    plain(67, 93, 'hintDoorWave'),
    plain(93, 107, 'hintHallDetour'),
    plain(107, 113, 'hintPoster'),
    plain(113, 134, 'hintCart'),
    plain(134, 152, 'hintWet'),
    plain(152, 168, 'hintPass'),
    plain(168, 236, 'hintStraight'),
    plain(236, 247, 'hintHallCheckpoint'),
    plain(247, 278, 'hintRide'),
    plain(278, 292, 'hintStatic'),
    plain(292, 307, 'hintDoorPair'),
    plain(307, 330, 'hintCartAgain', 'hintCartRider'),
    plain(330, 350, 'hintCaseShelf'),
    plain(350, 359, 'hintHallCoffee'),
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
    floorY,
    solids: [...roomSolids(width, floorY), ...plan.blocks.map((b) => blockToSolid(b, floorY))],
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
    })),
    spills: plan.spills.map((sp) => ({ id: sp.id, x: px(sp.x), w: px(sp.wide) })),
    doors: plan.doors.map((door) => ({
      id: door.id,
      x: px(door.x) + 1, // the door hangs inside its one-tile locker
      offset: door.offset,
      waitZone: door.wait ? { x: px(door.wait.x), y: floorY, w: px(door.wait.wide), h: 4 } : null,
    })),
    bookCarts: plan.bookCarts.map((c) => ({
      id: c.id,
      xMin: px(c.from),
      xMax: px(c.to),
      startX: px(c.start),
      dir: c.dir,
      rider: c.rider,
    })),
    atoms: plan.atoms.map((a) => ({
      id: a.id,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: a.height !== undefined ? floorY - a.height : floorY - px(a.above ?? 0) - ATOM_HOVER,
    })),
    goggles: null,
    coffee: { x: px(plan.coffee.x), y: floorY - plan.coffee.hover },
    pass: { x: px(plan.pass.x), y: floorY - plan.pass.hover },
    countdown: true,
    exit: { x: px(plan.exit.x), y: floorY - px(plan.exit.high), w: px(plan.exit.wide), h: px(plan.exit.high) },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    decor: null,
    hall: {
      recesses: d.recesses.map((centre) => ({ x: px(centre - d.recessWide / 2), w: px(d.recessWide) })),
      banner: { x: px(d.banner.x), y: d.banner.top, w: px(d.banner.wide), h: d.banner.tall },
      poster: { x: px(d.poster.x), y: d.poster.top, w: px(d.poster.wide), h: d.poster.tall },
      signs: d.signs.map(px),
      wetSigns: d.wetSigns.map(px),
    },
  };
}

export const HALL: Level = buildHall();
