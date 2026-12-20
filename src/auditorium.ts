// Level 8, "Cue the Chaos": the auditorium stage past the Field House's
// far door (it came after the gym until Nick moved it last, Dec 17), laid out on the 16 px tile grid like the other levels. Edit
// the numbers in PLAN to move or resize things. Horizontal positions are in
// tiles; "on" is how far a surface is above the stage, in px.
//
// What is new here is the drop flat: painted scenery hanging from the fly loft
// that drops to the stage, rests, and is winched back up, on one fixed beat
// (tune.flatCycle). It gives no warning: like the vents, its rhythm is learned
// by watching it. Nothing is painted on the stage under it. The gaps between
// flats ("bays") are never touched by one.
//
// The lighting booms are wheeled light stands rolling back and forth on two of
// the catwalks. They hurt on touch, and a full jump clears one.
//
// The challenge: the stage lights are out. Three spotlights hang over the
// three catwalks, each a full jump above its deck. Switch on all three, in any
// order, and the exit (a creepy old door down to the basement) unlocks. Catwalks never pass over a flat, so
// a flat never drops through the deck he is standing on.

import { AUDITORIUM_ANCHORS } from './auditoriumpack';
import { ATOM_HOVER, roomSolids, taskBox, withDrops, type AtomKind, type BoomDef, type Caption, type DropFlatDef, type Level, type Solid, type TopDef } from './level';
import type { StringKey } from './strings';
import { TUNE, VIEW } from './tunables';

const T = VIEW.tile;

/** A riser: a one-way platform on legs, its lit top this high. Its width is the pack's art at that height. */
export const RISER = { on: 52, w: AUDITORIUM_ANCHORS.riser.w, thick: 6 } as const;
/** A catwalk: a one-way truss deck this high, hung from the fly loft, drawn in sections this long. Each catwalk is a whole number of sections. */
export const CATWALK = { on: 104, thick: 6, section: AUDITORIUM_ANCHORS.catwalk.w } as const;
/** Wing steps: four solid treads up to this height, where the pack's art draws them. */
export const STEPS = { up: AUDITORIUM_ANCHORS.steps.treads[3]!.up, w: AUDITORIUM_ANCHORS.steps.w, treads: AUDITORIUM_ANCHORS.steps.treads } as const;
/** A gold atom over a riser or a catwalk, in px above it: a full jump reaches it, a walk or a hop does not. */
export const HIGH_ATOM = 100;
/** The ceiling he bonks on, in px above the stage: out of reach of a full jump from a catwalk (his head gets to 130). */
export const CEILING_UP = 260;
/** The top of the view's reach. A full jump from a catwalk lifts the view so his head and the spotlight stay on screen. */
export const ROOF_UP = 270;
/** Standing on a catwalk keeps the stage in view: the view climbs only while he is in the air above one. */
export const CAMERA_LIFT = 104;

/** Surfaces, in px above the stage. */
export const ON = { floor: 0, riser: RISER.on, steps: STEPS.up, catwalk: CATWALK.on } as const;

/** The words in the auditorium. A test keeps them inside what the pixel font can draw. */
export const AUDITORIUM_WORDS = {
  stage: ['STAGE LEFT'],
  quiet: ['QUIET PLEASE'],
  school: ['FAIR VERONA'],
  check: ['TECH CHECK'],
  basement: ['BASEMENT'], // on the old door's tag; never a wall sign
} as const;

type SurfacePlan = { id: string; x: number; on: number };

const PLAN = {
  name: 'Cue the Chaos',
  widthTiles: 330,
  floorRow: 14,
  spawnTile: 3,
  beatStarts: [0, 36, 80, 130, 195, 245, 310],

  // Flats: x is the panel's left edge in tiles; each is tune.flatWidth (5 tiles) wide.
  // offset is s into the cycle at the start of an attempt: a flat drops (2.2 - offset) mod 3.6 s in.
  flats: [
    { id: 'F1', x: 56, offset: 0 }, // beat 2: alone, with room before it to watch a whole cycle
    { id: 'F2', x: 138, offset: 0 }, // beat 4: a pair on opposite beats, 1.8 s apart, a 96 px bay between
    { id: 'F3', x: 149, offset: 1.8 },
    { id: 'F4', x: 234, offset: 0.6 }, // beat 5: past the prop room, a bay each side
    { id: 'F5', x: 249, offset: 0 }, // beat 6: three in a row, each dropping 1.2 s after the one before, 64 px bays
    { id: 'F6', x: 258, offset: 2.4 },
    { id: 'F7', x: 267, offset: 1.2 },
  ],

  // Wing steps: x is the left edge in tiles. Four solid treads, up to 52 px.
  steps: [
    { id: 'W1', x: 11 }, // beat 1: taught on safe floor
    { id: 'W2', x: 84 }, // beat 3: up to the first catwalk
  ],

  // Risers: x is the left edge in tiles.
  risers: [
    { id: 'R1', x: 160, on: ON.riser }, // beat 4: up to the second catwalk
    { id: 'P1', x: 198, on: ON.riser }, // beat 5: the prop room
    { id: 'P2', x: 210, on: ON.riser },
    { id: 'P3', x: 222, on: ON.riser }, // the Coffee
    { id: 'R2', x: 276, on: ON.riser }, // beat 6: up to the third catwalk
  ] as SurfacePlan[],

  // Catwalks: x is the left edge in tiles, `sections` how many truss sections long.
  catwalks: [
    { id: 'C1', x: 92, sections: 3 }, // beat 3: nothing on it, over two Staticlings
    { id: 'C2', x: 168, sections: 3 }, // beat 4: boom L1
    { id: 'C3', x: 284, sections: 3 }, // beat 6: boom L2
  ],

  // Booms: each rolls a 140 px run of its catwalk, `from` its left end in tiles.
  booms: [
    { id: 'L1', on: 'C2', from: 172, start: 178, dir: -1 },
    { id: 'L2', on: 'C3', from: 288, start: 290, dir: 1 },
  ] as { id: string; on: string; from: number; start: number; dir: -1 | 1 }[],

  // The spotlights: centre in tiles, over the named catwalk. `where` names it in the hints.
  spots: [
    { x: 112, on: 'C1', where: 'whereSpotRigging' },
    { x: 189.5, on: 'C2', where: 'whereSpotScene' },
    { x: 305.5, on: 'C3', where: 'whereSpotCurtain' },
  ] as { x: number; on: string; where: StringKey }[],

  staticlings: [
    { id: 'Z1', on: ON.floor, from: 27, to: 32, start: 29, dir: -1 },
    { id: 'Z2', on: ON.floor, from: 96, to: 102, start: 99, dir: 1 }, // under C1
    { id: 'Z3', on: ON.floor, from: 104, to: 110, start: 107, dir: -1 },
    { id: 'Z4', on: ON.floor, from: 205.5, to: 209.5, start: 207, dir: 1 }, // between the prop room's risers
    { id: 'Z5', on: ON.floor, from: 217.5, to: 221.5, start: 219, dir: -1 },
    { id: 'Z6', on: ON.floor, from: 223, to: 228, start: 225, dir: 1 }, // under P3
    { id: 'Z7', on: ON.floor, from: 316, to: 321, start: 318, dir: -1 },
    // Nick, Dec 20: the auditorium comes eighth but was the second easiest level. Three more on the open stage.
    { id: 'Z8', on: ON.floor, from: 33, to: 38, start: 35, dir: -1 }, // past Z1, before the first flat
    { id: 'Z9', on: ON.floor, from: 170, to: 175, start: 172, dir: 1 }, // the open stage before the prop room
    { id: 'Z10', on: ON.floor, from: 285, to: 290, start: 287, dir: -1 }, // after the row of flats
  ] as { id: string; on: number; from: number; to: number; start: number; dir: -1 | 1 }[],

  // Check-ins: the stage manager's booth, twice. The booth is about 8 tiles wide: the second sits in the bay between F4 and F5.
  checkpoints: [126, 243.5],

  // x is the atom's centre in tiles; `on` is the surface under it, in px above the stage.
  atoms: [
    { kind: 'main', beat: 1, x: 5, on: ON.floor },
    { kind: 'main', beat: 1, x: 7, on: ON.floor },
    { kind: 'main', beat: 1, x: 9, on: ON.floor }, // before the steps: nothing is over the steps or where he drops off them
    { kind: 'main', beat: 1, x: 23, on: ON.floor }, // short of Z1: none is where a jump over it goes

    { kind: 'main', beat: 2, x: 42.5, on: ON.floor },
    { kind: 'main', beat: 2, x: 46, on: ON.floor },
    { kind: 'main', beat: 2, x: 52, on: ON.floor },
    { kind: 'main', beat: 2, x: 59, on: ON.floor }, // under F1: a hop while it is up
    { kind: 'main', beat: 2, x: 66, on: ON.floor },
    { kind: 'main', beat: 2, x: 69.5, on: ON.floor },
    { kind: 'main', beat: 2, x: 74, on: ON.floor },

    { kind: 'main', beat: 3, x: 81.5, on: ON.floor },
    { kind: 'main', beat: 3, x: 98, on: ON.catwalk },
    { kind: 'main', beat: 3, x: 101, on: ON.catwalk },
    { kind: 'bonus', beat: 3, x: 104.5, on: ON.catwalk, height: HIGH_ATOM },
    { kind: 'bonus', beat: 3, x: 107, on: ON.catwalk, height: HIGH_ATOM },
    { kind: 'main', beat: 3, x: 122, on: ON.floor }, // clear of where a walk off C1 comes down
    { kind: 'main', beat: 3, x: 124.5, on: ON.floor },

    { kind: 'main', beat: 4, x: 131, on: ON.floor },
    { kind: 'main', beat: 4, x: 133.5, on: ON.floor },
    { kind: 'main', beat: 4, x: 146, on: ON.floor }, // in the centre bay
    { kind: 'main', beat: 4, x: 148, on: ON.floor },
    { kind: 'main', beat: 4, x: 151.5, on: ON.floor }, // under F3
    { kind: 'bonus', beat: 4, x: 163.5, on: ON.riser, height: HIGH_ATOM },
    { kind: 'bonus', beat: 4, x: 170.5, on: ON.catwalk, height: HIGH_ATOM }, // short of the boom's run
    { kind: 'bonus', beat: 4, x: 185.5, on: ON.catwalk, height: HIGH_ATOM }, // past it
    { kind: 'main', beat: 4, x: 187, on: ON.catwalk }, // past it, a hop up
    { kind: 'bonus', beat: 4, x: 191, on: ON.catwalk, height: HIGH_ATOM }, // past the spotlight

    // The prop room's risers: each main atom is where a jump from the one before comes down.
    { kind: 'main', beat: 5, x: 201.5, on: ON.riser },
    { kind: 'bonus', beat: 5, x: 204, on: ON.riser, height: HIGH_ATOM },
    { kind: 'main', beat: 5, x: 213, on: ON.riser },
    { kind: 'bonus', beat: 5, x: 216, on: ON.riser, height: HIGH_ATOM },
    { kind: 'main', beat: 5, x: 225, on: ON.riser },
    { kind: 'main', beat: 5, x: 231.5, on: ON.floor }, // in the bay before F4
    { kind: 'main', beat: 5, x: 240, on: ON.floor },

    { kind: 'main', beat: 6, x: 246.5, on: ON.floor },
    { kind: 'main', beat: 6, x: 256, on: ON.floor }, // in the first bay
    { kind: 'main', beat: 6, x: 265, on: ON.floor }, // in the second
    { kind: 'main', beat: 6, x: 270, on: ON.floor }, // under F7
    { kind: 'bonus', beat: 6, x: 279, on: ON.riser, height: HIGH_ATOM },
    { kind: 'bonus', beat: 6, x: 286.5, on: ON.catwalk, height: HIGH_ATOM }, // short of the boom's run
    { kind: 'bonus', beat: 6, x: 302, on: ON.catwalk, height: HIGH_ATOM }, // past it
    { kind: 'main', beat: 6, x: 303.5, on: ON.catwalk }, // past it, a hop up
    { kind: 'bonus', beat: 6, x: 307, on: ON.catwalk, height: HIGH_ATOM }, // past the spotlight

  ] as { kind: AtomKind; beat: number; x: number; on: number; height?: number }[],

  // Coffee on the open stage floor past the first Staticling (Nick, Dec 18: where he runs through open space).
  coffee: { x: 38, on: ON.floor },
  // One pair of Safety Goggles (Nick, Dec 18: one per level, where the enemies are thickest): on the prop
  // room floor, between the Staticlings under its risers.
  goggles: [{ x: 213.5, on: ON.floor }] as { x: number; on: number; hover?: number }[],
  // A protein bar under the second flat pair, away from the goggles: it refills the life bar.
  proteins: [{ x: 157.5, on: ON.floor }],

  // The creepy old door down to the basement, at the far end.
  exit: { x: 325, wide: 4, high: 6 },

  // Scenery. Nothing here is collision. A test keeps it clear of the flats, catwalks and doors.
  decor: {
    entry: 1.5,
    // Full-height bays of the grand curtain, 13 tiles wide, each where the wall is clear: no flat, catwalk, booth, sign or door in front.
    curtains: [39, 66, 309.5],
    battens: [
      { x: 30, w: 24 },
      { x: 120, w: 14 },
      { x: 196, w: 32 },
    ],
    ropes: [2, 132],
    signs: [
      { x: 7, words: 'stage' },
      { x: 33, words: 'quiet' },
    ] as { x: number; words: 'stage' | 'quiet' }[],
    // Mr. Hoyt rehearsing near the end of the level (Nick, Dec 19: later than the second curtain bay, where he was):
    // on the open stage under the far end of the third catwalk, past its boom's run, into the last curtain bay and
    // short of the last Staticling. He is well under the deck (it is 104 px up), and applauds Mr. Zorn as he
    // lights the last spotlight overhead. from and to are where his hips go, in tiles.
    hoyt: { from: 302.5, to: 312.5 },
    // The Instructional Playbook presenter, Dr. Riley (Nick, Dec 18 and 19), once in the level: on a low stage in the
    // first curtain bay, his pull-down screen centred on that curtain behind him. `curtain` is the bay (one of
    // `curtains`); `spot` is where his hips stand, in tiles, a little left of centre so the slide stays clear of him.
    presenter: { curtain: 39, spot: 43.75 },
  },
};

export type AuditoriumPlan = typeof PLAN;

export function buildAuditorium(plan: AuditoriumPlan = PLAN): Level {
  const width = plan.widthTiles * T;
  const floorY = plan.floorRow * T;
  const px = (tile: number): number => tile * T;
  /** y of the surface `on` px above the stage. */
  const at = (on: number): number => floorY - on;

  const catwalk = (id: string): { x: number; w: number } => {
    const c = plan.catwalks.find((k) => k.id === id);
    if (!c) throw new Error(`No catwalk named ${id}`);
    return { x: px(c.x), w: c.sections * CATWALK.section };
  };

  const plain = (from: number, to: number, key: StringKey): Caption => ({ from: px(from), to: px(to), keys: key, touch: key });
  const captions: Caption[] = [
    { ...plain(0, 10, 'hintAudStart'), from: -Infinity },
    plain(10, 20, 'hintSteps'),
    plain(20, 32, 'hintAudStatic'),
    plain(32, 40, 'hintAudCoffee'),
    plain(40, 62, 'hintFlat'),
    plain(62, 80, 'hintFlatPast'),
    plain(80, 92, 'hintSpotFirst'),
    { ...plain(92, 118, 'hintCatwalk'), locked: 'hintSpotHere', lockedFor: 0 },
    plain(118, 132, 'hintAudCheckpoint'),
    plain(132, 158, 'hintFlatPair'),
    plain(158, 170, 'hintBoom'),
    { ...plain(170, 195, 'hintBoomJump'), locked: 'hintSpotHere', lockedFor: 1 },
    plain(195, 212, 'hintProps'),
    plain(212, 232, 'paAuditorium'),
    plain(232, 246, 'hintAudCheckpoint2'),
    plain(246, 274, 'hintFlatRow'),
    plain(274, 284, 'hintBoom2'),
    { ...plain(284, 310, 'hintBoomJump'), locked: 'hintSpotHere', lockedFor: 2 },
    { ...plain(310, 330, 'hintAudExit'), to: Infinity, locked: 'hintSpotLocked', missing: true },
  ];

  // Wing steps: solid treads, each from where the art draws it to the right-hand end, as high as its lit top.
  const solids: Solid[] = [...roomSolids(width, floorY)];
  for (const s of plan.steps) {
    STEPS.treads.forEach((tr, i) => {
      solids.push({ id: `${s.id}-${i + 1}`, kind: 'steps', x: px(s.x) + tr.x, y: at(tr.up), w: STEPS.w - tr.x, h: tr.up });
    });
  }

  const tops: TopDef[] = [
    ...plan.risers.map((r) => ({ id: r.id, kind: 'riser' as const, x: px(r.x), y: at(r.on), w: RISER.w, h: RISER.thick })),
    ...plan.catwalks.map((c) => ({ id: c.id, kind: 'catwalk' as const, ...catwalk(c.id), y: at(CATWALK.on), h: CATWALK.thick })),
  ];

  const flats: DropFlatDef[] = plan.flats.map((f) => ({ id: f.id, x: px(f.x), offset: f.offset }));
  const booms: BoomDef[] = plan.booms.map((b) => {
    catwalk(b.on);
    const run = 140; // the stretch of deck it rolls along, px
    return { id: b.id, y: at(CATWALK.on), xMin: px(b.from), xMax: px(b.from) + run + TUNE.boomWidth, startX: px(b.start), dir: b.dir };
  });

  const d = plan.decor;
  return {
    id: 'auditorium',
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
    vents: [],
    projectors: [],
    burners: [],
    staticlings: plan.staticlings.map((z) => ({ id: z.id, y: at(z.on), xMin: px(z.from), xMax: px(z.to), startX: px(z.start), dir: z.dir })),
    spills: [],
    doors: [],
    bookCarts: [],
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
      kind: 'spot',
      ordered: false,
      targets: plan.spots.map((s, i) => ({ id: `S${i + 1}`, where: s.where, ...taskBox(px(s.x), at(CATWALK.on)) })),
      room: { from: px(plan.beatStarts[2]!), to: width },
    },
    flats,
    booms,
    auditorium: {
      entry: px(d.entry),
      curtains: d.curtains.map(px),
      battens: d.battens.map((b) => ({ x: px(b.x), w: px(b.w) })),
      ropes: d.ropes.map(px),
      signs: d.signs.map((s) => ({ x: px(s.x), words: s.words })),
      hoyt: { from: px(d.hoyt.from), to: px(d.hoyt.to) },
      presenter: {
        spot: px(d.presenter.spot),
        screen: px(d.presenter.curtain) + AUDITORIUM_ANCHORS.curtain.w / 2,
        stage: { x: px(d.presenter.curtain), w: AUDITORIUM_ANCHORS.curtain.w },
      },
    },
  };
}

// Two of the floor Staticlings come down through the fly loft as he nears them.
export const AUDITORIUM: Level = withDrops(buildAuditorium(), { Z4: 9, Z7: 9, Z9: 9, Z10: 9 });
