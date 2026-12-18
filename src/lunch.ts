// Level 4, "Lunch Rush": the cafeteria after lunch, laid out on the 16 px tile
// grid like the other levels. Edit the numbers in PLAN to move or resize
// things. Horizontal positions are in tiles; "on" is how far the surface under
// a thing is above the floor, in px (see ON below).
//
// Three things are new here.
//   Table tops are floors from above only: he walks past in front of a table
//   on the aisle, and can jump up onto it. A missed jump is back on the aisle.
//   Tray belts are solid machines whose top carries him while he stands on it.
//   A tray rides each opposing belt round and round. It is low, and it hurts.
//
// Tables, benches, counters and belts take their sizes from the Level 4 sprite
// pack as it is cut for the game (see pack.ts), so what is drawn is exactly
// what can be stood on.

import { ATOM_HOVER, roomSolids, taskBox, withDrops, type AtomKind, type BeltDef, type Caption, type Level, type Solid, type StaticlingThrow, type TopDef, type TrayDef } from './level';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** A table: its picture's width, how far the top he stands on is in from each side, and how high that top is. */
export const TABLE = {
  round: { w: 72, inset: 6 },
  long: { w: 92, inset: 2 },
  high: 34, // the top he stands on
  thick: 6,
  drop: 6, // the picture starts this far above it: a table top is seen a little from above
} as const;
export const LUNCH_BENCH = { w: 68, h: 20 } as const;
export const CABINET = { w: 120, h: 48 } as const;
/** A belt machine is a left end, some middles and a right end. `high` is the belt itself; the back rail stands `rail` above it. */
export const BELT = { left: 67, mid: 76, right: 70, high: 28, rail: 4 } as const;
export const STEEL = { w: 80, h: 28 } as const;
/** A stack of chairs. The box is a little inside the picture: the legs splay. */
export const STACK = { w: 26, h: 44, inset: 3 } as const;
/** A wooden chair against the far wall, as drawn: never in the way, and never behind anything in the aisle. */
export const CHAIR_W = 32;

/** The soup pot by the service door: he walks into it with all four things. */
export const SOUP_POT = { h: 40 } as const;

/** Surfaces, in px above the floor. */
export const ON = { floor: 0, bench: LUNCH_BENCH.h, belt: BELT.high, table: TABLE.high, stack: STACK.h, cabinet: CABINET.h } as const;

/** Centre of an atom that only a full jump from the table under it reaches, in px above that table's top. */
export const HIGH_ATOM = 112;

/** The words painted in the cafeteria. A test keeps them inside what the pixel font can draw. */
export const LUNCH_WORDS = {
  special: ["TODAY'S SPECIAL", 'ESPECIAL DE HOY'],
  trayReturn: ['TRAY RETURN', 'CHAROLAS'],
  service: ['SERVICE', 'SERVICIO'],
} as const;

type LinePart =
  | { belt: string; dir: -1 | 1; mids: number; trays?: { offset: number; rider?: boolean }[] }
  | { steel: string }
  | { gap: number }; // px of bare floor

const PLAN = {
  name: 'Lunch Rush',
  widthTiles: 392,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 46, 100, 152, 206, 262, 322, 370],

  benches: [
    { id: 'LB1', x: 18 }, // the step up to the practice table
    { id: 'LB2', x: 58 },
    { id: 'LB3', x: 113.5 }, // the step up to the serving counter
    { id: 'LB4', x: 212 },
  ],

  tables: [
    { id: 'RT1', kind: 'round', x: 24 }, // beat 1: the practice top
    { id: 'LT1', kind: 'long', x: 63.5 }, // beat 2: three in a row
    { id: 'RT2', kind: 'round', x: 72.5 },
    { id: 'LT2', kind: 'long', x: 81 },
    { id: 'RT3', kind: 'round', x: 217.5 }, // beat 5: four in a row
    { id: 'RT4', kind: 'round', x: 225.5 },
    { id: 'LT3', kind: 'long', x: 233.5 },
    { id: 'RT5', kind: 'round', x: 243.6 },
    { id: 'LT4', kind: 'long', x: 339 }, // beat 7: the last two
    { id: 'RT6', kind: 'round', x: 348.875 },
  ] as { id: string; kind: 'round' | 'long'; x: number }[],

  // The serving line: two cabinets end to end make one long counter.
  cabinets: [
    { id: 'SC1', x: 118 },
    { id: 'SC2', x: 125.5 },
  ],

  // Stacks of chairs left in the aisle.
  stacks: [
    { id: 'CS1', x: 93 },
    { id: 'CS2', x: 249 },
    { id: 'CS3', x: 325 },
  ],

  // The tray returns. Each line is laid end to end from x: belts, the steel
  // counters between them, and one stretch of bare floor.
  lines: [
    {
      x: 156,
      parts: [
        { belt: 'B1', dir: 1, mids: 1 }, // with him
        { steel: 'ST1' }, // the Coffee is here
        { belt: 'B2', dir: -1, mids: 1, trays: [{ offset: 2.0 }] }, // against him, and the tray comes back along it
        { steel: 'ST2' },
      ] as LinePart[],
    },
    {
      x: 264,
      parts: [
        { belt: 'B3', dir: -1, mids: 2, trays: [{ offset: 0 }, { offset: 2.65 }] }, // longer, with two trays
        { steel: 'ST3' },
        { belt: 'B4', dir: 1, mids: 1 }, // with him, to a jump
        { gap: 48 },
        { belt: 'B5', dir: -1, mids: 1, trays: [{ offset: 1.0, rider: true }] }, // a Staticling rides this tray
        { steel: 'ST4' },
      ] as LinePart[],
    },
  ],

  // Floor grilles by the kitchen. plume is in px: over the top of a jump, so each is waited out.
  vents: [
    { id: 'V1', x: 139, plume: 72, offset: 0.4, wait: { x: 135.5, wide: 3 } },
    { id: 'V2', x: 143.5, plume: 72, offset: 1.4, wait: null },
    { id: 'V3', x: 257, plume: 72, offset: 0.6, wait: { x: 253.5, wide: 3 } },
    { id: 'V4', x: 357, plume: 72, offset: 0, wait: { x: 353.5, wide: 3 } },
    { id: 'V5', x: 361.5, plume: 72, offset: 1.0, wait: null },
  ] as { id: string; x: number; plume: number; offset: number; wait: { x: number; wide: number } | null }[],

  // Spills (the lab's purple solution and its glassware) on open floor, never under a table: and never where a drop from a table's end lands.
  spills: [
    { id: 'W1', x: 147.5, wide: 2 }, // past the grilles, before the first belt
    { id: 'W2', x: 109.75, wide: 2 }, // after the first check-in, before the step up to the serving counter
  ],

  // Teach one cart in an open aisle. The second patrols in front of the
  // dining tables after check-in, where the upper route clears its rim.
  carts: [
    { id: 'LC1', from: 36.75, to: 44, start: 42, dir: -1, rider: false },
    { id: 'LC2', from: 224.5, to: 232, start: 226.5, dir: 1, rider: false },
  ] as { id: string; from: number; to: number; start: number; dir: -1 | 1; rider: boolean }[],

  // A Staticling walks between tiles `from` and `to` on the surface `on` px up.
  // The ones in the gaps between tables are why the tops are islands; under
  // the tables themselves are the students hiding from the food fight.
  // `throws` is the food it lobs at him as he comes.
  staticlings: [
    { id: 'Z1', on: ON.floor, from: 47, to: 54, start: 50, dir: -1 },
    { id: 'Z2', on: ON.floor, from: 76.75, to: 80.95, start: 78.5, dir: -1, throws: 'meatball' }, // between RT2 and LT2
    { id: 'Z3', on: ON.cabinet, from: 126, to: 131.5, start: 129, dir: -1, throws: 'jello' }, // on the second cabinet of the serving counter
    { id: 'Z4', on: ON.floor, from: 197.5, to: 204, start: 200, dir: -1 },
    { id: 'Z6', on: ON.floor, from: 239.4, to: 243.6, start: 241, dir: 1 }, // between LT3 and RT5
    { id: 'Z7', on: ON.floor, from: 334.6, to: 338.8, start: 336, dir: -1 }, // before the last tables
    { id: 'Z8', on: ON.floor, from: 344.8, to: 349, start: 346.5, dir: 1, throws: 'meatball' }, // between the last two tables
    { id: 'Z9', on: ON.floor, from: 364.5, to: 369, start: 366, dir: 1 },
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1; throws?: StaticlingThrow }[],

  // Check-ins: before the serving line, and after the first tray return.
  checkpoints: [103, 208],

  // x is the atom's centre in tiles; `on` is the surface under it, in px above the floor.
  atoms: [
    { kind: 'main', beat: 1, x: 9, on: ON.floor },
    { kind: 'main', beat: 1, x: 11, on: ON.floor },
    { kind: 'bonus', beat: 1, x: 26.25, on: ON.table }, // over the practice table
    { kind: 'main', beat: 1, x: 33, on: ON.floor },
    { kind: 'main', beat: 1, x: 14, on: ON.floor },

    { kind: 'main', beat: 2, x: 56.25, on: ON.floor },
    { kind: 'bonus', beat: 2, x: 65, on: ON.table },
    { kind: 'bonus', beat: 2, x: 67.75, on: ON.table },
    { kind: 'bonus', beat: 2, x: 74.75, on: ON.table, height: HIGH_ATOM },
    { kind: 'bonus', beat: 2, x: 82.9, on: ON.table },
    { kind: 'main', beat: 2, x: 84.5, on: ON.floor }, // in the aisle, in front of the table
    { kind: 'main', beat: 2, x: 87.5, on: ON.floor },
    { kind: 'main', beat: 3, x: 100.5, on: ON.floor }, // at the check-in

    { kind: 'main', beat: 3, x: 106, on: ON.floor }, // under the tray return on the wall
    { kind: 'main', beat: 3, x: 108, on: ON.floor },
    { kind: 'main', beat: 3, x: 122.5, on: ON.cabinet },
    { kind: 'main', beat: 3, x: 124.4, on: ON.cabinet },
    { kind: 'main', beat: 3, x: 142.25, on: ON.floor }, // between the two grilles
    { kind: 'main', beat: 4, x: 153.5, on: ON.floor }, // past the milk, before the first belt

    { kind: 'main', beat: 4, x: 160, on: ON.belt }, // along the first belt
    { kind: 'main', beat: 4, x: 164, on: ON.belt },
    { kind: 'main', beat: 4, x: 168, on: ON.belt },
    { kind: 'main', beat: 4, x: 191.5, on: ON.belt }, // on the steel counter after the tray

    { kind: 'main', beat: 5, x: 209.25, on: ON.floor },
    { kind: 'main', beat: 5, x: 219, on: ON.floor }, // in the aisle, in front of the table
    { kind: 'bonus', beat: 5, x: 220.5, on: ON.table },
    { kind: 'bonus', beat: 5, x: 227.75, on: ON.table, height: HIGH_ATOM },
    { kind: 'bonus', beat: 5, x: 235.1, on: ON.table, height: HIGH_ATOM },
    { kind: 'bonus', beat: 5, x: 237.6, on: ON.table, height: HIGH_ATOM },
    { kind: 'bonus', beat: 5, x: 245.85, on: ON.table, height: HIGH_ATOM },
    { kind: 'main', beat: 5, x: 259.5, on: ON.floor },

    // None over a belt that runs against him: there the tray has his attention.
    { kind: 'main', beat: 6, x: 285.4, on: ON.belt }, // on the steel counter
    { kind: 'main', beat: 6, x: 289.4, on: ON.belt }, // along the belt that runs with him
    { kind: 'main', beat: 6, x: 292.5, on: ON.belt },
    { kind: 'main', beat: 6, x: 295.6, on: ON.belt },
    { kind: 'bonus', beat: 6, x: 302.9, on: ON.belt, height: HIGH_ATOM }, // at the top of the jump between the belts
    { kind: 'main', beat: 6, x: 320, on: ON.belt }, // on the last steel counter

    { kind: 'main', beat: 7, x: 333.4, on: ON.floor },
    { kind: 'bonus', beat: 7, x: 340.6, on: ON.table },
    { kind: 'bonus', beat: 7, x: 343.1, on: ON.table },
    { kind: 'bonus', beat: 7, x: 351.25, on: ON.table, height: HIGH_ATOM },
    { kind: 'main', beat: 7, x: 360.25, on: ON.floor }, // between the last two grilles

    { kind: 'main', beat: 8, x: 373, on: ON.floor },
    { kind: 'main', beat: 8, x: 375, on: ON.floor },
    { kind: 'main', beat: 8, x: 377, on: ON.floor },
    { kind: 'main', beat: 8, x: 379, on: ON.floor },
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee floats over the steel counter between the first two belts: `x` is its tile.
  coffee: { x: 171.8, on: ON.belt },
  // Safety Goggles past the practice table and after the first check-in; a protein bar before the last tables.
  goggles: [
    { x: 32, on: ON.floor },
    { x: 106, on: ON.floor },
  ],
  proteins: [{ x: 320, on: ON.floor }],

  // The service door.
  exit: { x: 385.5, wide: 3, high: 5 },

  // The soup is missing four things, each a full jump over the surface it is
  // above (px over the floor): the cabinet with a Staticling on it, the counter
  // past the first tray, the counter past the tray with a rider, and the aisle
  // by the last tables. Then the pot by the door, and the door opens.
  soup: {
    food: [
      { id: 'carrot', x: 120, on: ON.cabinet },
      { id: 'cheese', x: 188.6, on: ON.belt },
      { id: 'meatball', x: 317.5, on: ON.belt },
      { id: 'tomato', x: 330.5, on: ON.floor },
    ],
    pot: { x: 381, wide: 2.5 },
  },

  decor: {
    entry: 3,
    shutters: [118.2, 125.7],
    murals: [36, 198, 306],
    // Chairs on the far side of the room, by their left edge.
    chairs: [6, 30.5, 44, 56, 88, 98, 150, 195, 205, 222.5, 240.5, 260, 334.5, 353, 366, 381],
    // Students hiding under the tables from the food fight, by table and which side of its leg.
    hiding: [
      { table: 'RT1', side: -1, look: 0 },
      { table: 'LT1', side: 1, look: 1 },
      { table: 'LT2', side: -1, look: 2 },
      { table: 'LT2', side: 1, look: 3 },
      { table: 'RT3', side: 1, look: 1 },
      { table: 'LT3', side: -1, look: 0 },
      { table: 'LT4', side: 1, look: 2 },
      { table: 'RT6', side: -1, look: 3 },
    ] as { table: string; side: -1 | 1; look: number }[],
    speakers: [21, 100, 152.5, 209, 262, 320, 364],
    // Derrick, the security guard, chases these Staticlings round their patrols (guard.ts). The ceiling ones he runs in to once they land.
    guards: ['Z1', 'Z4', 'Z6', 'Z9'],
  },
};

export function buildLunch(plan: typeof PLAN = PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` px above the floor. */
  const at = (on: number): number => floorY - on;

  const plain = (from: number, to: number, key: Caption['keys']): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 15, 'hintLunchStart'), from: -Infinity, locked: 'hintSoup' },
    plain(15, 31, 'hintLunchTable'),
    plain(31, 46, 'hintLunchCart'),
    plain(46, 57, 'hintLunchStatic'),
    plain(57, 86, 'hintIslands'),
    plain(86, 100, 'hintStack'),
    plain(100, 104, 'hintLunchCheckpoint'),
    plain(104, 112, 'hintTrayLoop'),
    plain(112, 133, 'hintServe'),
    plain(133, 146, 'hintDishSteam'),
    plain(146, 169.3, 'hintBeltWith'),
    // The first tray is met within a second or two of the first ride. Its warning starts on the
    // counter that does not move and ends the first-ride line there; on the belt itself it also
    // ends the Coffee's line, picked up over the counter, so the jump is asked for before the tray.
    { ...plain(169.3, 174.4, 'hintTrayAhead'), takesOver: ['toastBelt'] },
    { ...plain(174.4, 187.6, 'hintBeltAgainst'), takesOver: ['toastBelt', 'toastCoffee'] },
    plain(187.6, 206, 'hintTrayPast'),
    plain(206, 211, 'hintLunchCheckpoint2'),
    plain(211, 246, 'hintIslands2'),
    plain(246, 262, 'hintSteamAgain'),
    plain(262, 282, 'hintRush'),
    plain(282, 300.5, 'hintBeltJump'),
    plain(300.5, 322, 'hintTrayRider'), // from the floor between the belts, where he can stop and read it
    plain(322, 351, 'hintLastTables'),
    plain(351, 370, 'hintLastSteam'),
    { ...plain(370, 392, 'hintServiceExit'), to: Infinity, locked: 'hintSoupLocked' },
  ];

  const solids: Solid[] = [];
  for (const b of plan.benches) solids.push({ id: b.id, kind: 'bench', x: px(b.x), y: at(LUNCH_BENCH.h), w: LUNCH_BENCH.w, h: LUNCH_BENCH.h });
  for (const c of plan.cabinets) solids.push({ id: c.id, kind: 'cabinet', x: px(c.x), y: at(CABINET.h), w: CABINET.w, h: CABINET.h });
  for (const s of plan.stacks) solids.push({ id: s.id, kind: 'stack', x: px(s.x) + STACK.inset, y: at(STACK.h), w: STACK.w, h: STACK.h });

  const belts: BeltDef[] = [];
  const trays: TrayDef[] = [];
  for (const line of plan.lines) {
    let x = px(line.x);
    for (const part of line.parts) {
      if ('gap' in part) {
        x += part.gap;
      } else if ('steel' in part) {
        solids.push({ id: part.steel, kind: 'steel', x, y: at(STEEL.h), w: STEEL.w, h: STEEL.h });
        x += STEEL.w;
      } else {
        const w = BELT.left + part.mids * BELT.mid + BELT.right;
        solids.push({ id: part.belt, kind: 'belt', x, y: at(BELT.high), w, h: BELT.high });
        for (const [k, t] of (part.trays ?? []).entries()) trays.push({ id: `${part.belt}-${k + 1}`, belt: belts.length, offset: t.offset, rider: t.rider === true });
        belts.push({ id: part.belt, x, w, y: at(BELT.high), dir: part.dir });
        x += w;
      }
    }
  }

  const tops = plan.tables.map((t): TopDef => {
    const size = TABLE[t.kind];
    return { id: t.id, kind: t.kind, x: px(t.x) + size.inset, y: at(TABLE.high), w: size.w - 2 * size.inset, h: TABLE.thick };
  });

  const d = plan.decor;
  /** True where nothing in the aisle (furniture, hazards, the check-ins, the pot or the door) is within 10 px of this stretch. */
  const clearOfAisle = (x: number, w: number): boolean => {
    const spans: { x: number; w: number }[] = [
      ...solids,
      ...plan.tables.map((t) => ({ x: px(t.x), w: TABLE[t.kind].w })),
      ...plan.spills.map((s) => ({ x: px(s.x), w: px(s.wide) })),
      ...plan.vents.map((v) => ({ x: px(v.x), w: 2 * T })),
      ...plan.carts.map((c) => ({ x: px(c.from), w: px(c.to - c.from) })),
      ...plan.staticlings.filter((z) => z.on === ON.floor).map((z) => ({ x: px(z.from), w: px(z.to - z.from) })),
      ...plan.checkpoints.map((c) => ({ x: px(c) - 8, w: 32 })),
      { x: px(plan.soup.pot.x), w: px(plan.soup.pot.wide) },
      { x: px(plan.exit.x), w: px(plan.exit.wide) },
      { x: px(d.entry) - 48, w: 96 },
    ];
    return !spans.some((r) => x < r.x + r.w + 10 && x + w > r.x - 10);
  };
  return {
    id: 'lunch',
    name: plan.name,
    width,
    height: VIEW.height,
    top: 0,
    floorY,
    solids: [...roomSolids(width, floorY), ...solids],
    spawn: { x: px(plan.spawnTile), y: floorY },
    startMat: { x: px(plan.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(plan.checkpoints[0]!), spawnX: px(plan.checkpoints[0]! + 1) },
    checkpoints: plan.checkpoints.map((tile) => ({ x: px(tile), spawnX: px(tile + 1) })),
    vents: plan.vents.map((v) => ({
      id: v.id,
      x: px(v.x),
      w: 2 * T,
      plumeHeight: v.plume,
      offset: v.offset,
      waitZone: v.wait ? { x: px(v.wait.x), y: floorY, w: px(v.wait.wide), h: 4 } : null,
    })),
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir, ...(z.throws ? { throws: z.throws } : {}) })),
    spills: plan.spills.map((s) => ({ id: s.id, x: px(s.x), w: px(s.wide) })),
    doors: [],
    bookCarts: plan.carts.map((c) => ({ id: c.id, xMin: px(c.from), xMax: px(c.to), startX: px(c.start), dir: c.dir, rider: c.rider })),
    lifts: [],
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
    coffee: { x: px(plan.coffee.x), y: at(plan.coffee.on) - ATOM_HOVER },
    countdown: false,
    bell: false,
    exit: { x: px(plan.exit.x), y: floorY - px(plan.exit.high), w: px(plan.exit.wide), h: px(plan.exit.high) },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    decor: null,
    hall: null,
    galleria: null,
    task: {
      kind: 'soup',
      ordered: false,
      targets: plan.soup.food.map((f) => ({ id: f.id, ...taskBox(px(f.x), at(f.on)) })),
      finish: { x: px(plan.soup.pot.x), y: floorY - SOUP_POT.h, w: px(plan.soup.pot.wide), h: SOUP_POT.h },
      room: { from: -Infinity, to: Infinity },
    },
    belts,
    trays,
    tops,
    lunch: {
      entry: px(d.entry),
      shutters: d.shutters.map(px),
      menus: [px(d.shutters[d.shutters.length - 1]!) + 57], // one board, over the second hatch, clear of the atoms on the first
      murals: d.murals.map(px),
      // A chair against the far wall is kept only where nothing in the aisle stands in front of it.
      chairs: d.chairs.filter((x) => clearOfAisle(px(x), CHAIR_W)).map((x) => ({ x: px(x), kind: 'wood' as const })),
      hiding: d.hiding.map((h) => {
        const t = plan.tables.find((table) => table.id === h.table)!;
        const size = TABLE[t.kind];
        // Round tables stand on one leg in the middle, long ones on two: a student crouches beside the one, between the two.
        return { x: px(t.x) + size.w / 2 + h.side * (t.kind === 'round' ? 19 : 13), dir: (-h.side) as -1 | 1, look: h.look };
      }),
      signs: plan.lines.map((line) => px(line.x) + 90),
      speakers: d.speakers.map(px),
      guards: [...d.guards],
    },
  };
}

// Three of the aisle's Staticlings come down through the ceiling tiles as he nears them.
export const LUNCH: Level = withDrops(buildLunch(), { Z1: 9, Z4: 9, Z9: 9 });
