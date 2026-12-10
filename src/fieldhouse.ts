// Level 8, "Field House": the indoor track past the auditorium's loading dock,
// laid out on the 16 px tile grid like the other levels. Edit the numbers in
// PLAN to move or resize things. Horizontal positions are in tiles; "on" is
// how far a surface is above the track, in px.
//
// The equipment cart is a book cart that is quicker (100 px/s), lower (32 x 24)
// and stops for 0.6 s at each end of a 240 px run: a 6.0 s lap, two vent
// cycles. It is never ridden. It gives no warning before it sets off.
//
// Vents are the lab's: the same 3.0 s cycle, a purple plume, no warning. A
// volley zone is a vent over a mezzanine gap, drawn as a volleyball arcing
// through the gap while it is active.
//
// The challenge: the maintenance hatch has three padlocks. The custodian's
// three keys hang on hooks up on the mezzanines, one past each volleyball gap
// or up a stair. He takes one by walking into it. With all three, the hatch
// opens. A fall through a gap lands on plain floor or a hurdle island.

import { FIELDHOUSE_ANCHORS } from './fieldhousepack';
import { ATOM_HOVER, roomSolids, withDrops, type AtomKind, type BookCartDef, type Caption, type Level, type Solid, type TopDef, type VentDef } from './level';
import type { StringKey } from './strings';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** A mezzanine: a one-way deck this high, drawn as the pack's deck sections. */
export const DECK = { on: 104, low: 52, thick: 6, section: FIELDHOUSE_ANCHORS.deck.w } as const;
/** A stair landing up to the mezzanine: a one-way top, a 52 px jump from the track. */
export const STAIR = { on: 52, w: 48, thick: 6 } as const;
/** A hurdle island: a solid block, an easy hop. */
export const ISLAND = { w: 80, h: 28 } as const;
/** The equipment cart: its hurt box, speed, run and stop. */
export const CART = { w: 32, h: 24, speed: 100, run: 240, dwell: 0.6 } as const;
/** A floor vent's grille, and how tall its plume hurts. */
export const VENT = { w: 40, plume: 72 } as const;
/** A volley zone: the air over a gap, from 8 px above the deck line up 96 px. */
export const VOLLEY = { lift: 8, h: 96 } as const;
/** A gold atom over a deck or the floor, in px above it: a full jump reaches it, a walk or a hop does not. */
export const HIGH_ATOM = 100;
/** The ceiling, the top of the view's reach and how the view climbs: as in the auditorium. */
export const CEILING_UP = 260;
export const ROOF_UP = 270;
export const CAMERA_LIFT = 104;
/** A key on its hook: the box he walks into, its bottom this far above the deck. */
export const KEY = { w: 12, h: 16, up: 30 } as const;

/** Surfaces, in px above the track. */
export const ON = { floor: 0, stair: STAIR.on, island: ISLAND.h, deck: DECK.on, low: DECK.low } as const;

/** The words in the Field House. A test keeps them inside what the pixel font can draw. */
export const FIELDHOUSE_WORDS = {
  house: ['FIELD HOUSE', 'PABELLÓN'],
  track: ['TRACK IN USE', 'PISTA EN USO'],
  hatch: ['MAINTENANCE', 'MANTENIMIENTO'],
} as const;

type DeckPlan = { id: string; x: number; to: number; on: number };

export const FIELDHOUSE_PLAN = {
  name: 'Field House',
  widthTiles: 368,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 35, 90, 145, 190, 265, 300],

  // Equipment carts: the run's left end in tiles. Each rolls CART.run px, stopping CART.dwell s at each end.
  // offset is s into its stop-roll-stop-roll loop at the start of an attempt; it starts at its left end, heading right.
  carts: [
    { id: 'C1', from: 60, offset: 0 }, // beat 2: alone on the straight, the safe spot before it
    { id: 'C2', from: 216.25, offset: 1.5 }, // beat 5: its run starts 4 px past the island's right face
    { id: 'C3', from: 308.25, offset: 0 }, // beat 7: the same, past island I2
  ],

  // Floor vents: x is the grille's left edge in tiles. offset as in the lab: s into safe-warn-active.
  vents: [
    { id: 'V1', x: 152, offset: 0 }, // beat 4: one after the other, half a cycle apart
    { id: 'V2', x: 158, offset: 1.5 },
    { id: 'V3', x: 197, offset: 0.75 }, // beat 5, under the mezzanine
    { id: 'V4', x: 202, offset: 0 },
    { id: 'V5', x: 206.5, offset: 1.5 },
    { id: 'V6', x: 330.5, offset: 0 }, // beat 7: opposed, a bay between
    { id: 'V7', x: 337, offset: 1.5 },
  ],

  // Volley zones: x is the gap's left edge in tiles; the gap is 5 tiles (80 px).
  volleys: [
    { id: 'Z1', x: 211, on: ON.deck, offset: 0 },
    { id: 'Z2', x: 352, on: ON.low, offset: 0.75 },
  ],

  // Hurdle islands: x is the left edge in tiles.
  islands: [
    { id: 'I1', x: 211 }, // under gap Z1: a fall through it lands here
    { id: 'I2', x: 303 },
  ],

  // Stairs and decks: x and `to` in tiles.
  stairs: [
    { id: 'S1', x: 89, to: 92, on: ON.stair }, // beat 3: up to the first mezzanine
    { id: 'S2', x: 114, to: 117, on: ON.stair }, // under M2: back up after a fall through the gap
    { id: 'S3', x: 191, to: 194, on: ON.stair }, // beat 5: up to the infield balcony
  ] as DeckPlan[],
  decks: [
    { id: 'M1', x: 92, to: 108, on: ON.deck },
    { id: 'M2', x: 113, to: 129, on: ON.deck }, // the first key
    { id: 'M3', x: 195, to: 211, on: ON.deck },
    { id: 'M4', x: 216, to: 232, on: ON.deck }, // the second key
    { id: 'L1', x: 344, to: 352, on: ON.low },
    { id: 'L2', x: 357, to: 362, on: ON.low }, // the third key
  ] as DeckPlan[],

  // The keys: centre in tiles, on the named deck. `where` names it in the hints.
  keys: [
    { x: 124, on: 'M2', where: 'whereKeyMezz' },
    { x: 228, on: 'M4', where: 'whereKeyInfield' },
    { x: 360, on: 'L2', where: 'whereKeyLow' },
  ] as { x: number; on: string; where: StringKey }[],

  staticlings: [
    { id: 'Z1', on: ON.floor, from: 166, to: 171, start: 168, dir: -1 },
    { id: 'Z2', on: ON.floor, from: 177, to: 182, start: 180, dir: 1 },
    { id: 'Z3', on: ON.floor, from: 246, to: 251, start: 248, dir: -1 },
    { id: 'Z4', on: ON.floor, from: 268, to: 272, start: 270, dir: 1 }, // the rack row
    { id: 'Z5', on: ON.floor, from: 279, to: 283, start: 281, dir: -1 },
    { id: 'Z6', on: ON.floor, from: 290, to: 294, start: 292, dir: 1 },
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1 }[],

  // Check-ins: the lap-timer post, twice.
  checkpoints: [140, 297],

  // x is the atom's centre in tiles; `on` is the surface under it, in px above the track.
  atoms: [
    { kind: 'main', beat: 1, x: 7, on: ON.floor },
    { kind: 'main', beat: 1, x: 12, on: ON.floor },
    { kind: 'main', beat: 1, x: 18, on: ON.floor },
    { kind: 'main', beat: 1, x: 24, on: ON.floor },
    { kind: 'main', beat: 1, x: 30, on: ON.floor },

    { kind: 'main', beat: 2, x: 40, on: ON.floor },
    { kind: 'main', beat: 2, x: 46, on: ON.floor },
    { kind: 'main', beat: 2, x: 54, on: ON.floor }, // the safe spot
    { kind: 'main', beat: 2, x: 81, on: ON.floor },
    { kind: 'main', beat: 2, x: 86, on: ON.floor },

    { kind: 'main', beat: 3, x: 97, on: ON.deck },
    { kind: 'bonus', beat: 3, x: 99.5, on: ON.deck, height: HIGH_ATOM },
    { kind: 'main', beat: 3, x: 103, on: ON.deck },
    { kind: 'main', beat: 3, x: 119, on: ON.deck },
    { kind: 'bonus', beat: 3, x: 125.5, on: ON.deck, height: HIGH_ATOM },
    { kind: 'main', beat: 3, x: 127, on: ON.deck },

    { kind: 'main', beat: 4, x: 147, on: ON.floor },
    { kind: 'main', beat: 4, x: 156, on: ON.floor }, // in the bay between the vents
    { kind: 'main', beat: 4, x: 163, on: ON.floor },
    { kind: 'main', beat: 4, x: 174, on: ON.floor }, // between the two Staticlings
    { kind: 'main', beat: 4, x: 186, on: ON.floor },

    { kind: 'main', beat: 5, x: 198, on: ON.deck },
    { kind: 'main', beat: 5, x: 202, on: ON.deck },
    { kind: 'bonus', beat: 5, x: 205, on: ON.deck, height: HIGH_ATOM },
    { kind: 'main', beat: 5, x: 207, on: ON.deck },
    { kind: 'main', beat: 5, x: 219.5, on: ON.deck },
    { kind: 'bonus', beat: 5, x: 222.75, on: ON.deck, height: HIGH_ATOM },
    { kind: 'main', beat: 5, x: 226, on: ON.deck },
    { kind: 'bonus', beat: 5, x: 218, on: ON.deck, height: HIGH_ATOM },
    { kind: 'bonus', beat: 5, x: 231, on: ON.deck, height: HIGH_ATOM },

    { kind: 'main', beat: 6, x: 256, on: ON.floor },
    { kind: 'bonus', beat: 6, x: 260, on: ON.floor, height: HIGH_ATOM },
    { kind: 'bonus', beat: 6, x: 263.5, on: ON.floor, height: HIGH_ATOM },
    { kind: 'main', beat: 6, x: 275.5, on: ON.floor }, // between Z4 and Z5
    { kind: 'main', beat: 6, x: 286.5, on: ON.floor }, // between Z5 and Z6
    { kind: 'main', beat: 6, x: 298, on: ON.floor },

    { kind: 'main', beat: 7, x: 307.2, on: ON.island },
    { kind: 'bonus', beat: 7, x: 305.5, on: ON.island, height: HIGH_ATOM },
    { kind: 'main', beat: 7, x: 335.5, on: ON.floor }, // in the bay between V6 and V7
    { kind: 'bonus', beat: 7, x: 334, on: ON.floor, height: HIGH_ATOM }, // over the bay: a full jump straight up
    { kind: 'main', beat: 7, x: 348, on: ON.low },
    { kind: 'bonus', beat: 7, x: 346, on: ON.low, height: HIGH_ATOM },
    { kind: 'main', beat: 7, x: 358.5, on: ON.low },
    { kind: 'bonus', beat: 7, x: 361.5, on: ON.low, height: HIGH_ATOM },
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee in the rack row. Safety Goggles and a protein bar along the track.
  coffee: { x: 283, on: ON.floor },
  goggles: [
    { x: 9, on: ON.floor },
    { x: 236, on: ON.floor },
  ] as { x: number; on: number; hover?: number }[],
  proteins: [{ x: 142, on: ON.floor }],

  // The maintenance hatch, set into the track at the far end.
  exit: { x: 364, wide: 2, high: 2 },
  hatch: 363, // the hatch art's left edge, tiles: 4 tiles wide

  // Scenery. Nothing here is collision.
  decor: {
    windows: [4, 16, 28, 40, 64, 76, 136, 148, 240, 252, 312, 324, 348],
    racks: [266, 276.5, 287],
    banners: [
      { x: 25, words: 'house' },
      { x: 73, words: 'track' },
      { x: 357.5, words: 'hatch' },
    ] as { x: number; words: 'house' | 'track' | 'hatch' }[],
  },
};

export type FieldhousePlan = typeof FIELDHOUSE_PLAN;

export function buildFieldhouse(plan: FieldhousePlan = FIELDHOUSE_PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` px above the track. */
  const at = (on: number): number => floorY - on;

  const deck = (id: string): DeckPlan => {
    const d = plan.decks.find((k) => k.id === id);
    if (!d) throw new Error(`No deck named ${id}`);
    return d;
  };

  const plain = (from: number, to: number, key: StringKey): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 12, 'hintFhStart'), from: -Infinity },
    plain(12, 35, 'hintFhTrack'),
    plain(35, 60, 'hintFastCart'),
    plain(60, 88, 'hintFastCartPast'),
    plain(88, 108, 'hintGap'),
    { ...plain(108, 132, 'hintKeyHook'), locked: 'hintKeyHere', lockedFor: 0 },
    plain(132, 146, 'hintFhCheckpoint'),
    plain(146, 164, 'hintFhVents'),
    plain(164, 188, 'hintFhStatic'),
    plain(188, 211, 'hintBalcony'),
    { ...plain(211, 234, 'hintVolley'), locked: 'hintKeyHere', lockedFor: 1 },
    plain(234, 264, 'hintIsland'),
    plain(264, 280, 'hintRackRow'),
    plain(280, 290, 'hintFhCoffee'),
    plain(290, 300, 'hintFhCheckpoint2'),
    plain(300, 326, 'hintLastLap'),
    plain(326, 344, 'hintFhVentPair'),
    { ...plain(344, 362, 'hintLowDeck'), locked: 'hintKeyHere', lockedFor: 2 },
    { ...plain(362, 368, 'hintFhExit'), to: Infinity, locked: 'hintKeysLocked', missing: true },
  ];

  const solids: Solid[] = [...roomSolids(width, floorY)];
  for (const i of plan.islands) solids.push({ id: i.id, kind: 'island', x: px(i.x), y: at(ISLAND.h), w: ISLAND.w, h: ISLAND.h });

  const tops: TopDef[] = [
    ...plan.stairs.map((s) => ({ id: s.id, kind: 'stair' as const, x: px(s.x), y: at(s.on), w: px(s.to - s.x), h: STAIR.thick })),
    ...plan.decks.map((d) => ({ id: d.id, kind: 'mezzanine' as const, x: px(d.x), y: at(d.on), w: px(d.to - d.x), h: DECK.thick })),
  ];

  const bookCarts: BookCartDef[] = plan.carts.map((c) => ({
    id: c.id,
    xMin: px(c.from),
    xMax: px(c.from) + CART.run + CART.w,
    startX: px(c.from),
    dir: 1,
    rider: false,
    stops: { offset: c.offset, dwell: CART.dwell, quiet: true },
    speed: CART.speed,
    size: { w: CART.w, h: CART.h },
    equipment: true,
  }));

  const vents: VentDef[] = [
    ...plan.vents.map((v) => ({ id: v.id, x: px(v.x), w: VENT.w, plumeHeight: VENT.plume, offset: v.offset, waitZone: null })),
    ...plan.volleys.map((v) => ({ id: v.id, x: px(v.x), w: 5 * T, plumeHeight: VOLLEY.h, offset: v.offset, waitZone: null, baseY: at(v.on) - VOLLEY.lift, volley: true })),
  ];

  const d = plan.decor;
  return {
    id: 'fieldhouse',
    name: plan.name,
    width,
    height: VIEW.height,
    top: at(ROOF_UP),
    ceiling: at(CEILING_UP),
    cameraLift: CAMERA_LIFT,
    floorY,
    solids,
    spawn: { x: px(plan.spawnTile), y: floorY },
    startMat: { x: px(plan.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(plan.checkpoints[0]!), spawnX: px(plan.checkpoints[0]! + 1) },
    checkpoints: plan.checkpoints.map((c) => ({ x: px(c), spawnX: px(c + 1) })),
    vents,
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir })),
    spills: [],
    doors: [],
    bookCarts,
    lifts: [],
    ledges: [],
    atoms: plan.atoms.map((a, i) => ({
      id: `${a.kind === 'main' ? 'a' : 'b'}${plan.atoms.slice(0, i + 1).filter((o) => o.kind === a.kind).length}`,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: at(a.on) - (a.height ?? ATOM_HOVER),
    })),
    goggles: plan.goggles.map((g) => ({ x: px(g.x), y: at(g.on) - (g.hover ?? ATOM_HOVER) })),
    proteins: plan.proteins.map((g) => ({ x: px(g.x), y: at(g.on) - ATOM_HOVER })),
    coffee: { x: px(plan.coffee.x), y: at(plan.coffee.on) - ATOM_HOVER },
    countdown: false,
    bell: false,
    exit: { x: px(plan.exit.x), y: at(0) - px(plan.exit.high), w: px(plan.exit.wide), h: px(plan.exit.high) },
    beats: [...plan.beatStarts.map(px), width],
    captions,
    decor: null,
    hall: null,
    galleria: null,
    tops,
    task: {
      kind: 'keys',
      ordered: false,
      targets: plan.keys.map((k, i) => {
        const surface = at(deck(k.on).on);
        return { id: `K${i + 1}`, where: k.where, x: px(k.x) - KEY.w / 2, y: surface - KEY.up - KEY.h, w: KEY.w, h: KEY.h };
      }),
      room: { from: px(plan.beatStarts[2]!), to: width },
    },
    fieldhouse: {
      windows: d.windows.map(px),
      racks: d.racks.map(px),
      banners: d.banners.map((b) => ({ x: px(b.x), words: b.words })),
      hatch: px(plan.hatch),
    },
  };
}

// Two of the floor Staticlings come down from the roof trusses as he nears them.
export const FIELDHOUSE: Level = withDrops(buildFieldhouse(), { Z3: 9, Z6: 9 });
