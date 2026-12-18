// Level 5, "The Staff Office": the office behind the cafeteria's service
// door, laid out on the 16 px tile grid like the other levels. Edit the
// numbers in PLAN to move or resize things. Horizontal positions are in
// tiles; "on" is how far the surface under a thing is above the floor, in px.
//
// Three things are new here.
//   Copiers are solid machines he climbs over. Their lids are always safe.
//   Out of a copier's side tray comes a paper burst: a low band of flying
//   paper on a safe-warn-active cycle, like a vent's plume turned on its side.
//   It reaches the floor and the desks beside the copier, never its lid.
//   File carts stop at each end of their patrol, and show a lamp and rattle
//   before they set off again.
//   The shared copier at the end is jammed, and it rolls about its end of the
//   room on its own, throwing paper out of one side or the other at random.
//   He climbs a pair of filing cabinets, then up to a high wall shelf that the
//   copier rolls under, and drops onto its lid as it passes. Each landing
//   throws him off again; three clear the jam and unlock the exit.
//
// Desks, copiers, carts, cabinets and the door take their sizes from the
// Level 5 sprite pack as cut for the game (see scripts/cut-level5.py and
// pack.ts), so what is drawn is what can be stood on or what hurts.

import { ATOM_HOVER, POSTER_KINDS, roomSolids, withDrops, type AtomKind, type Caption, type Level, type PaperJetDef, type RoamerDef, type PosterKind, type Solid, type TopDef } from './level';
import { STRINGS, type Lang, type StringKey } from './strings';
import { VIEW } from './tunables';

const T = VIEW.tile;

/** A desk: the picture's width, how far the top he stands on is in from each side, and how high that top is. */
export const DESK = { w: 62, inset: 2, high: 34, thick: 6 } as const;
/** A copier: solid, and its lid is always safe. Its side trays stick out `tray` px each side of the box, at the height of the burst. */
export const COPIER = { w: 38, h: 48, tray: 11 } as const;
/** The shared copier at the end of the level: jammed, it rolls about on its own. */
export const BIG = { w: 88, h: 110 } as const;
/** Landings on its lid that clear the jam. */
export const JAM_HITS = 3;
/** The platform he jumps onto it from: two filing cabinets side by side, a top he walks past in front of, like a desk. */
export const PLATFORM = { w: 70, high: 62 } as const;
/**
 * The high shelf over the jammed copier's nearest stops: a full jump up from the cabinets, and just clear of the copier's
 * lid, so the copier rolls under it. He waits up there out of reach of its paper and drops onto the lid as it passes.
 */
export const LOFT = { high: 120 } as const;
/** A filing cabinet: solid, too tall to jump onto from the floor. A desk is the step up. */
export const FILER = { w: 35, h: 62 } as const;
/** A paper burst's band: how far out of the side of its copier it reaches, and from how high to how high above the copier's base. */
export const JET = { len: 96, low: 18, high: 42 } as const;
export const BIG_JET = { len: 96, low: 50, high: 74 } as const;

/** Centre of an atom that only a full jump from the cabinet under it reaches, in px above that cabinet's top. */
export const HIGH_ATOM = 110;
/** Centre of a gold atom over a desk, in px above the desk's top: a full jump from the desk reaches it, and no jump from the floor does. */
export const DESK_ATOM = 100;

/** Surfaces, in px above the floor. */
export const ON = { floor: 0, desk: DESK.high, filer: FILER.h, copier: COPIER.h, big: BIG.h } as const;

/** The words on the office's walls. A test keeps them inside what the pixel font can draw. */
export const OFFICE_WORDS = {
  office: ['STAFF OFFICE', 'OFICINA DEL PERSONAL'],
  jam: ['PAPER JAM', 'ATASCO'],
  school: ['FAIR VERONA HIGH SCHOOL', 'FAIR VERONA HIGH SCHOOL'],
} as const;

/** The hand-made signs and notes in the office, in each language: lines top to bottom. A test keeps them inside the pixel font. */
export const OFFICE_NOTES = {
  en: {
    staffMenu: ['STAFF', 'MENU'],
    color: ['I PRINT', 'B&W +', 'COLOR'],
    bw: ['I PRINT', 'B&W', 'ONLY'],
    subs: ['SUBSTITUTE', 'FOLDERS', 'HERE'],
    thank: ['IF YOU CAN', 'READ THIS,', 'THANK A', 'TEACHER'],
    welcome: ['WELCOME'],
  },
  es: {
    staffMenu: ['MENÚ DEL', 'PERSONAL'],
    color: ['IMPRIMO', 'B/N +', 'COLOR'],
    bw: ['IMPRIMO', 'SOLO', 'B/N'],
    subs: ['CARPETAS', 'PARA', 'SUPLENTES'],
    thank: ['SI PUEDES', 'LEER ESTO,', 'DALE LAS', 'GRACIAS A', 'UN MAESTRO'],
    welcome: ['BIENVENIDOS'],
  },
} as const satisfies Record<Lang, Record<string, readonly string[]>>;
export type OfficeNotes = (typeof OFFICE_NOTES)[Lang];

/** The banner over the wall TV: it is bilingual, so both lines show in either language. */
export const TV_BANNER = ['MULTILINGUAL SERVICES', 'SERVICIOS MULTILINGÜES'] as const;

/** A poster's lines in a language: its title, then two lines. */
export function posterLines(lang: Lang): Record<PosterKind, readonly string[]> {
  const out = {} as Record<PosterKind, readonly string[]>;
  for (const k of POSTER_KINDS) out[k] = STRINGS[lang][`poster${k[0]!.toUpperCase()}${k.slice(1)}` as StringKey].split('|');
  return out;
}

type JetPlan = { dir: -1 | 1; offset: number };

const PLAN = {
  name: 'The Staff Office',
  widthTiles: 384,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 40, 88, 140, 196, 250, 312, 372],

  desks: [
    { id: 'D1', x: 12 }, // beat 1: a desk to practise on
    { id: 'D2', x: 30 },
    { id: 'D3', x: 44 }, // beat 2: the mail room
    { id: 'D4', x: 49 },
    { id: 'D5', x: 64.5 }, // in the first burst's reach: its gold atom is timed
    { id: 'D6', x: 110 }, // beat 3: three desks over the second cart
    { id: 'D7', x: 114.25 },
    { id: 'D8', x: 118.5 },
    { id: 'D9', x: 142 }, // beat 4: the Coffee desk
    { id: 'D10', x: 159.5 }, // a desk each side of the first copier room's copier
    { id: 'D11', x: 173 },
    { id: 'D12', x: 199 }, // beat 5: steps between the filing cabinets
    { id: 'D13', x: 206.5 },
    { id: 'D14', x: 214 },
    { id: 'D15', x: 266.5 }, // beat 6: copy alley, copier top to copier top
    { id: 'D16', x: 274.75 },
    { id: 'D17', x: 335 }, // the step up to the platform by the jammed copier
  ],

  filers: [
    { id: 'F1', x: 203.25 },
    { id: 'F2', x: 210.75 },
    { id: 'F3', x: 218.25 },
  ],

  // Copiers stand on the floor. Each burst comes out of one side.
  copiers: [
    { id: 'C1', x: 70, jets: [{ dir: -1, offset: 0.4 }] as JetPlan[] }, // the burst alone, seen from safe floor
    { id: 'C2', x: 168, jets: [{ dir: -1, offset: 2.9 }, { dir: 1, offset: 1.3 }] as JetPlan[] }, // the first copier room
    { id: 'C3', x: 262, jets: [{ dir: -1, offset: 2.2 }, { dir: 1, offset: 0 }] as JetPlan[] }, // copy alley: half a period apart
    { id: 'C4', x: 284, jets: [{ dir: -1, offset: 1.6 }, { dir: 1, offset: 0.4 }] as JetPlan[] },
  ],

  // The jammed copier rolls with its left edge anywhere from `from` to `to`. Every other stop is within
  // `near` tiles of `from`, a jump from the platform. The platform's right edge is 34 px short of `from`.
  big: { id: 'BIG', from: 345.5, to: 367, start: 356, near: 3, seed: 0x5eed05 },
  platform: { x: 339 },
  // The high shelf: from just past the cabinets to a little short of the copier's nearest stops' right side,
  // so whenever it stands near, its lid sticks out past the shelf's end.
  loft: { from: 344, to: 349 },

  // Stop-start file carts. Each travels 144 px (11 tiles of lane, less its own width),
  // so its loop is 6.4 s: two burst cycles. `start` is the end it stands at first,
  // `dir` the way it will leave, `offset` how far into its loop it is.
  carts: [
    { id: 'K1', from: 92, start: 'left', offset: 0 }, // beat 3: alone, in an open aisle
    { id: 'K2', from: 109.5, start: 'right', offset: 1.2 }, // under the row of desks
    { id: 'K3', from: 147, start: 'left', offset: 2.4 }, // beat 4: the aisle before the copier room
    { id: 'K4', from: 179, start: 'right', offset: 0.6 }, // and after it
    { id: 'K5', from: 270.75, start: 'left', offset: 2.9 }, // copy alley: between the copiers
    { id: 'K6', from: 293.5, start: 'right', offset: 4.2 },
    { id: 'K7', from: 318, start: 'left', offset: 1.0 }, // on the approach to the shared copier
  ] as { id: string; from: number; start: 'left' | 'right'; offset: number }[],

  // A Staticling walks between tiles `from` and `to` on the surface `on` px up.
  staticlings: [
    { id: 'Z1', on: ON.floor, from: 22, to: 29, start: 26, dir: -1 },
    { id: 'Z2', on: ON.floor, from: 205.5, to: 210.75, start: 207.5, dir: 1 }, // in the gap under a desk between two cabinets
    { id: 'Z3', on: ON.floor, from: 213, to: 218.25, start: 216, dir: -1 },
    { id: 'Z4', on: ON.floor, from: 230, to: 236, start: 233, dir: -1 },
    { id: 'Z5', on: ON.floor, from: 240, to: 246, start: 242, dir: 1 },
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1 }[],

  // Check-ins: after the carts, and after copy alley.
  checkpoints: [134, 308],

  // x is the atom's centre in tiles; `on` is the surface under it, in px above the floor.
  atoms: [
    { kind: 'main', beat: 1, x: 8, on: ON.floor },
    { kind: 'main', beat: 1, x: 10.5, on: ON.floor },
    { kind: 'main', beat: 1, x: 14, on: ON.desk },
    { kind: 'main', beat: 1, x: 19, on: ON.floor },
    { kind: 'main', beat: 1, x: 32, on: ON.desk },
    { kind: 'main', beat: 1, x: 37, on: ON.floor },

    { kind: 'main', beat: 2, x: 46, on: ON.desk },
    { kind: 'main', beat: 2, x: 51, on: ON.desk },
    { kind: 'main', beat: 2, x: 56, on: ON.floor },
    { kind: 'main', beat: 2, x: 61, on: ON.floor },
    { kind: 'bonus', beat: 2, x: 66.5, on: ON.desk, height: DESK_ATOM }, // over the desk in the burst's reach
    { kind: 'main', beat: 2, x: 71.8, on: ON.copier },
    { kind: 'bonus', beat: 2, x: 70.6, on: ON.copier, height: HIGH_ATOM },
    { kind: 'main', beat: 2, x: 78, on: ON.floor },
    { kind: 'main', beat: 2, x: 83, on: ON.floor },

    { kind: 'main', beat: 2, x: 87.5, on: ON.floor },
    { kind: 'bonus', beat: 3, x: 97.5, on: 32, height: 104 }, // over the first cart's lane: from the cart's top
    { kind: 'main', beat: 3, x: 108.5, on: ON.floor },
    { kind: 'main', beat: 3, x: 125, on: ON.floor },
    { kind: 'main', beat: 3, x: 129, on: ON.floor },

    { kind: 'main', beat: 3, x: 139, on: ON.floor },
    { kind: 'main', beat: 4, x: 145.5, on: ON.floor },
    { kind: 'bonus', beat: 4, x: 161.5, on: ON.desk, height: DESK_ATOM },
    { kind: 'main', beat: 4, x: 169.2, on: ON.copier },
    { kind: 'bonus', beat: 4, x: 169.9, on: ON.copier, height: HIGH_ATOM },
    { kind: 'bonus', beat: 4, x: 175, on: ON.desk, height: DESK_ATOM },
    { kind: 'main', beat: 4, x: 192.5, on: ON.floor },
    { kind: 'main', beat: 4, x: 194.5, on: ON.floor },

    { kind: 'bonus', beat: 5, x: 200.9, on: ON.desk, height: DESK_ATOM },
    { kind: 'bonus', beat: 5, x: 204.4, on: ON.filer, height: HIGH_ATOM },
    { kind: 'bonus', beat: 5, x: 211.9, on: ON.filer, height: HIGH_ATOM },
    { kind: 'bonus', beat: 5, x: 219.4, on: ON.filer, height: HIGH_ATOM },
    { kind: 'main', beat: 5, x: 229, on: ON.floor },
    { kind: 'main', beat: 5, x: 238.25, on: ON.floor },
    { kind: 'main', beat: 5, x: 248, on: ON.floor },

    { kind: 'main', beat: 6, x: 254, on: ON.floor },
    { kind: 'main', beat: 6, x: 263.8, on: ON.copier },
    { kind: 'bonus', beat: 6, x: 268.5, on: ON.desk, height: DESK_ATOM },
    { kind: 'bonus', beat: 6, x: 277.6, on: ON.desk, height: DESK_ATOM },
    { kind: 'main', beat: 6, x: 285.8, on: ON.copier },
    { kind: 'main', beat: 6, x: 306, on: ON.floor },

    { kind: 'main', beat: 7, x: 314, on: ON.floor },
    { kind: 'main', beat: 7, x: 330.5, on: ON.floor },
    { kind: 'main', beat: 8, x: 373, on: ON.floor }, // past the jammed copier's reach, before the door
    { kind: 'bonus', beat: 7, x: 341.2, on: PLATFORM.high, height: HIGH_ATOM }, // over the platform: a full jump from it
    { kind: 'main', beat: 8, x: 375, on: ON.floor },
    { kind: 'main', beat: 8, x: 377, on: ON.floor },

    { kind: 'main', beat: 8, x: 374, on: ON.floor },
    { kind: 'main', beat: 8, x: 376, on: ON.floor },
  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee floats over the desk before the first copier room: `x` is its tile.
  coffee: { x: 145, on: ON.desk },
  // One pair of Safety Goggles (Nick, Dec 18: one per level, where the enemies are thickest): on the floor
  // in the middle of the second copier room, between its paper bursts and file carts.
  goggles: [{ x: 272.5, on: ON.floor }],
  // A protein bar after the first check-in, well away from the goggles: it refills the life bar.
  proteins: [{ x: 139, on: ON.floor }],

  // The service door out to the gymnasium corridor.
  exit: { x: 378, wide: 3, high: 5 },

  decor: {
    entry: 2,
    signs: [
      { x: 6, words: 'office' },
      { x: 358, words: 'jam' },
      { x: 300, words: 'school' },
    ] as { x: number; words: 'office' | 'jam' | 'school' }[],
    // Wall pieces sit between the dado and the ceiling. A test keeps every one clear of the others and of anything tall in front of it.
    boards: [36, 101, 186, 244, 313],
    keys: [23, 152, 228],
    slots: [
      { x: 42, w: 10 },
      { x: 84, w: 6 },
    ],
    // The room as it really looks (Nick's photos, Dec 17). None of it is solid; it stands back against the wall.
    bricks: [
      { from: 150, to: 197 }, // the first copier room
      { from: 252, to: 296 }, // copy alley
    ],
    tvs: [126],
    fridges: [22.5], // clear of the floor atoms either side
    cabinets: [{ x: 316, w: 7 }], // behind the last cart's lane, clear of every atom (Nick's review: one by the filing cabinets read as a top to stand on)
    trees: [289],
    notes: [
      { x: 9, note: 'subs' },
      { x: 254, note: 'thank' },
    ] as { x: number; note: 'subs' | 'thank' }[],
    welcome: [272],
    stained: [352],
    copierSigns: { C1: 'color', C2: 'bw', C3: 'color', C4: 'bw' } as Record<string, 'color' | 'bw'>,
    posters: [
      { x: 15, kind: 'wash' },
      { x: 30, kind: 'teamwork' },
      { x: 58, kind: 'jam' }, // by the first copier
      { x: 94, kind: 'lunch' },
      { x: 113, kind: 'hang' },
      { x: 141, kind: 'synergy' },
      { x: 163, kind: 'persevere' }, // in the first copier room
      { x: 177, kind: 'bcn' }, // the training nobody has started
      { x: 197, kind: 'lift' }, // over the filing cabinets
      { x: 216, kind: 'believe' },
      { x: 237, kind: 'cuts' },
      { x: 267, kind: 'inbox' }, // copy alley
      { x: 291, kind: 'teamwork' },
      { x: 327, kind: 'jam' }, // the approach to the shared copier: still zero
    ] as { x: number; kind: PosterKind }[],
  },
};

export function buildOffice(plan: typeof PLAN = PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` px above the floor. */
  const at = (on: number): number => floorY - on;

  const plain = (from: number, to: number, key: Caption['keys']): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 16, 'hintOfficeStart'), from: -Infinity },
    plain(16, 40, 'hintOfficeDesk'),
    plain(40, 55, 'hintOfficeMail'),
    plain(55, 72.5, 'hintBurst'),
    plain(72.5, 86, 'hintBurstPast'),
    plain(86, 107, 'hintFileCart'),
    plain(107, 124, 'hintCartDesks'),
    plain(124, 136, 'hintOfficeCheckpoint'),
    plain(136, 146.5, 'hintOfficeCoffee'),
    plain(146.5, 159.5, 'hintCartBeforeCopier'),
    plain(159.5, 172.5, 'hintCopierRoom'),
    plain(172.5, 196, 'hintCopierRoomPast'),
    plain(196, 222, 'hintFilers'),
    plain(222, 250, 'hintOfficeStatic'),
    plain(250, 260, 'hintAlley'),
    plain(260, 290, 'hintAlleyOffbeat'),
    plain(290, 306, 'hintAlleyCart'),
    plain(306, 316, 'hintOfficeCheckpoint2'),
    plain(316, 330, 'hintSharedApproach'),
    plain(330, 341, 'hintSharedCopier'),
    plain(341, 352, 'hintJamHits'),
    { ...plain(352, 372, 'hintJamPast'), locked: 'hintJamLocked' },
    { ...plain(372, 384, 'hintOfficeExit'), to: Infinity, locked: 'hintJamLocked' },
  ];

  const solids: Solid[] = [];
  const jets: PaperJetDef[] = [];
  const addCopier = (id: string, x: number, w: number, h: number, band: { len: number; low: number; high: number }, plans: JetPlan[]): void => {
    solids.push({ id, kind: 'copier', x, y: at(h), w, h });
    for (const j of plans) {
      jets.push({
        id: `${id}${j.dir < 0 ? 'L' : 'R'}`,
        copier: id,
        dir: j.dir,
        offset: j.offset,
        x: j.dir < 0 ? x - band.len : x + w,
        y: at(band.high),
        w: band.len,
        h: band.high - band.low,
      });
    }
  };
  for (const c of plan.copiers) addCopier(c.id, px(c.x), COPIER.w, COPIER.h, JET, c.jets);
  for (const f of plan.filers) solids.push({ id: f.id, kind: 'filer', x: px(f.x), y: at(FILER.h), w: FILER.w, h: FILER.h });

  const tops: TopDef[] = plan.desks.map((d) => ({ id: d.id, kind: 'desk', x: px(d.x) + DESK.inset, y: at(DESK.high), w: DESK.w - 2 * DESK.inset, h: DESK.thick }));
  // The platform: two cabinets' tops, a jump short of the jammed copier's nearest stops.
  const platform: TopDef = { id: 'P1', kind: 'shelf', x: px(plan.platform.x), y: at(PLATFORM.high), w: PLATFORM.w, h: DESK.thick };
  tops.push(platform);
  tops.push({ id: 'P2', kind: 'loft', x: px(plan.loft.from), y: at(LOFT.high), w: px(plan.loft.to - plan.loft.from), h: DESK.thick });
  const roamer: RoamerDef = {
    id: plan.big.id,
    xMin: px(plan.big.from),
    xMax: px(plan.big.to),
    startX: px(plan.big.start),
    near: px(plan.big.near),
    w: BIG.w,
    h: BIG.h,
    band: BIG_JET,
    away: 1,
    seed: plan.big.seed,
  };

  const bookCarts = plan.carts.map((c) => {
    const xMin = px(c.from);
    const xMax = xMin + 176;
    const left = c.start === 'left';
    return { id: c.id, xMin, xMax, startX: left ? xMin : xMax - 32, dir: (left ? 1 : -1) as -1 | 1, rider: false, stops: { offset: c.offset } };
  });

  const d = plan.decor;
  return {
    id: 'office',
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
    vents: [],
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
    tops,
    jets,
    roamer,
    jam: {
      jets: [],
      carts: ['K7'],
      room: { from: px(316), to: width },
      hits: JAM_HITS,
    },
    office: {
      entry: px(d.entry),
      signs: d.signs.map((s) => ({ x: px(s.x), words: s.words })),
      boards: d.boards.map(px),
      keys: d.keys.map(px),
      slots: d.slots.map((s) => ({ x: px(s.x), w: px(s.w) })),
      bricks: d.bricks.map((b) => ({ from: px(b.from), to: px(b.to) })),
      tvs: d.tvs.map(px),
      fridges: d.fridges.map(px),
      cabinets: d.cabinets.map((c) => ({ x: px(c.x), w: px(c.w) })),
      trees: d.trees.map(px),
      notes: d.notes.map((n) => ({ x: px(n.x), note: n.note })),
      welcome: d.welcome.map(px),
      stained: d.stained.map(px),
      copierSigns: d.copierSigns,
      posters: d.posters.map((p) => ({ x: px(p.x), kind: p.kind })),
    },
  };
}

// Some of the floor Staticlings come down through the ceiling as he nears them.
export const OFFICE: Level = withDrops(buildOffice(), { Z4: 9, Z5: 9 });
