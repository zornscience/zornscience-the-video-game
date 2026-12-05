// Level 1, "The Demo Went Fine", laid out on the 16 px tile grid.
// Edit the numbers in LAB to move or resize things. Horizontal positions and
// sizes are in tiles; "high" and "above" are tiles above the floor.

import type { StringKey } from './strings';
import { VIEW } from './tunables';

const T = VIEW.tile;

export type SolidKind = 'floor' | 'wall' | 'stool' | 'table' | 'counter' | 'ledge';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Solid extends Rect {
  id: string;
  kind: SolidKind;
}

export interface Caption {
  from: number; // px, player centre
  to: number;
  keys: StringKey; // shown to keyboard players
  touch: StringKey; // shown once a touch has been seen
  joke?: boolean; // show the Joke of the Day here instead
}

/** Wall art that takes part in a joke. Nothing here can be stood on or touched. */
export interface Decor {
  jokeBoard: Rect;
  jokeZone: { from: number; to: number; hold: number }; // px, player centre: where the joke is read, and how far on it stays up for its minimum time
  eyePosters: [Rect, Rect]; // the atom poster and the flask poster
  candyJar: Point; // bottom centre
  screen: Rect; // the pull-down projector screen
  scalpZone: { from: number; to: number };
  pennant: Point; // top centre
  brainBreak: Rect;
  blackBelt: Rect;
}

export interface VentDef {
  id: string;
  x: number;
  w: number;
  plumeHeight: number;
  offset: number; // seconds into the safe-warn-active cycle at the start of an attempt
  waitZone: Rect | null; // marked safe standing area, drawn on the floor
}

export interface ProjectorDef {
  id: string;
  xMin: number; // the cart's body stays between xMin and xMax
  xMax: number;
  startX: number; // left edge of the parked cart
  dir: -1 | 1; // direction of its first charge
  wakeX: number; // the cart starts its cycle once the player's centre passes this
}

/** A Bunsen burner standing on a table or counter. Its flame comes and goes on a fixed cycle. */
export interface BurnerDef {
  id: string;
  x: number; // centre
  baseY: number; // the surface it stands on
  offset: number; // seconds into the safe-warn-active cycle at the start of an attempt
}

/** A Staticling walking back and forth along one surface. */
export interface StaticlingDef {
  id: string;
  y: number; // the surface it walks on
  xMin: number; // its body stays between xMin and xMax
  xMax: number;
  startX: number; // left edge at the start of an attempt
  dir: -1 | 1;
}

/** A puddle on the floor. */
export interface SpillDef {
  id: string;
  x: number;
  w: number;
}

export interface CheckpointDef {
  x: number; // stamped when the player's centre passes this
  spawnX: number;
}

export type AtomKind = 'main' | 'bonus';

export interface AtomDef {
  id: string;
  kind: AtomKind;
  beat: number; // 1 to 5
  x: number; // centre
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Level {
  name: string;
  width: number;
  height: number;
  floorY: number;
  solids: Solid[];
  spawn: Point; // feet position at the entrance
  startMat: Rect;
  checkpoint: CheckpointDef; // the attendance station: the first of `checkpoints`
  checkpoints: CheckpointDef[]; // every checkpoint, left to right
  vents: VentDef[];
  projectors: ProjectorDef[];
  burners: BurnerDef[];
  staticlings: StaticlingDef[];
  spills: SpillDef[];
  atoms: AtomDef[];
  goggles: Point | null; // centre of the pickup
  coffee: Point | null;
  exit: Rect;
  beats: number[]; // px where each beat starts, plus the level's right edge
  captions: Caption[];
  decor: Decor;
}

// ---- Editable layout -------------------------------------------------------

const ATOM_HOVER = 74; // px from a surface to an atom's centre: just over his head, so a short hop reaches it and walking does not

interface Block {
  id: string;
  kind: SolidKind;
  x: number;
  wide: number;
  high: number;
}

const LAB = {
  name: 'The Demo Went Fine',
  widthTiles: 276,
  floorRow: 14, // floor surface sits at row 14 (y = 224)
  spawnTile: 3,
  beatStarts: [0, 58, 118, 159, 215],

  // Stools are 1 tile high, tables 2, counters 3. Ledges float; "high" is
  // their top surface. No required jump rises more than 3 tiles. He is a little
  // over 3.5 tiles tall, so a ledge starts 3 tiles clear of the furniture he
  // jumps from, and nothing he must jump onto stands under one.
  blocks: [
    // Beat 1: lab entry. Safe stool and table jumps.
    { id: 'S1', kind: 'stool', x: 14, wide: 2, high: 1 },
    { id: 'T1', kind: 'table', x: 26, wide: 5, high: 2 },
    { id: 'S2', kind: 'stool', x: 41, wide: 2, high: 1 },
    { id: 'T2', kind: 'table', x: 45, wide: 5, high: 2 },
    // Beat 2: floor vents. Table-to-table crossing, first optional ledge.
    { id: 'T3', kind: 'table', x: 78, wide: 5, high: 2 },
    { id: 'T4', kind: 'table', x: 87, wide: 5, high: 2 },
    { id: 'SH1', kind: 'ledge', x: 95, wide: 8, high: 5 },
    // Beat 3: attendance and projector.
    { id: 'T5', kind: 'table', x: 128, wide: 5, high: 2 },
    { id: 'SH2', kind: 'ledge', x: 136, wide: 9, high: 5 },
    { id: 'T6', kind: 'table', x: 154, wide: 5, high: 2 },
    // Beat 4: reagent racks. Lower lane with a vent and a cart, or three upper ledges.
    { id: 'C1', kind: 'counter', x: 165, wide: 6, high: 3 },
    { id: 'SH3', kind: 'ledge', x: 174, wide: 5, high: 6 },
    { id: 'SH4', kind: 'ledge', x: 181, wide: 5, high: 6 },
    { id: 'SH5', kind: 'ledge', x: 188, wide: 5, high: 6 },
    { id: 'T7', kind: 'table', x: 197, wide: 5, high: 2 },
    // Beat 5: bell-schedule sprint.
    { id: 'S3', kind: 'stool', x: 220, wide: 2, high: 1 },
    { id: 'T8', kind: 'table', x: 235, wide: 5, high: 2 },
    { id: 'SH6', kind: 'ledge', x: 243, wide: 9, high: 5 },
    { id: 'C2', kind: 'counter', x: 259, wide: 4, high: 3 },
  ] as Block[],

  // plume is in px. The table-to-table vent reaches above the jump arc, so
  // every vent is waited out, never jumped.
  vents: [
    { id: 'V1', x: 66, wide: 2, plume: 72, offset: 0, wait: { x: 61, wide: 3 } },
    { id: 'V2', x: 84, wide: 2, plume: 112, offset: 0.5, wait: null },
    { id: 'V3', x: 182, wide: 2, plume: 72, offset: 1.0, wait: null },
    { id: 'V4', x: 205, wide: 2, plume: 72, offset: 0, wait: null },
    { id: 'V5', x: 230, wide: 2, plume: 72, offset: 1.5, wait: null },
  ],

  // A cart's lane runs between two pieces of furniture, from tile `from` to
  // tile `to`. It parks at `start` until the player passes `wake`.
  projectors: [
    { id: 'P1', from: 133, to: 154, start: 138, wake: 122 },
    { id: 'P2', from: 171, to: 197, start: 176, wake: 160 },
    { id: 'P3', from: 240, to: 259, start: 245, wake: 229 },
  ],

  checkpointTile: 120,

  // x is the atom's centre in tiles; above is the surface under it.
  atoms: [
    { id: 'a1', kind: 'main', beat: 1, x: 9.5, above: 0 },
    { id: 'a2', kind: 'main', beat: 1, x: 22.5, above: 0 },
    { id: 'a3', kind: 'main', beat: 1, x: 37.5, above: 0 },
    { id: 'a4', kind: 'main', beat: 1, x: 55.5, above: 0 },

    { id: 'a5', kind: 'main', beat: 2, x: 72.5, above: 0 },
    { id: 'b1', kind: 'bonus', beat: 2, x: 98.5, above: 5 },
    { id: 'b2', kind: 'bonus', beat: 2, x: 101, above: 5 },
    { id: 'a6', kind: 'main', beat: 2, x: 108.5, above: 0 },
    { id: 'a7', kind: 'main', beat: 2, x: 114.5, above: 0 },

    { id: 'b3', kind: 'bonus', beat: 3, x: 140, above: 5 },
    { id: 'b4', kind: 'bonus', beat: 3, x: 142.5, above: 5 },
    { id: 'a8', kind: 'main', beat: 3, x: 149, above: 0 },
    { id: 'a9', kind: 'main', beat: 3, x: 150.5, above: 0 },
    { id: 'a10', kind: 'main', beat: 3, x: 152, above: 0 },

    { id: 'a11', kind: 'main', beat: 4, x: 163, above: 0 },
    { id: 'b5', kind: 'bonus', beat: 4, x: 176.5, above: 6 },
    { id: 'b6', kind: 'bonus', beat: 4, x: 183.5, above: 6 },
    { id: 'b7', kind: 'bonus', beat: 4, x: 190.5, above: 6 },
    { id: 'a12', kind: 'main', beat: 4, x: 210.5, above: 0 },
    { id: 'a13', kind: 'main', beat: 4, x: 213.5, above: 0 },

    { id: 'a14', kind: 'main', beat: 5, x: 225.5, above: 0 },
    { id: 'b8', kind: 'bonus', beat: 5, x: 247, above: 5 },
    { id: 'b9', kind: 'bonus', beat: 5, x: 249.5, above: 5 },
    { id: 'a15', kind: 'main', beat: 5, x: 254.5, above: 0 },
    { id: 'a16', kind: 'main', beat: 5, x: 256.5, above: 0 },
  ] as { id: string; kind: AtomKind; beat: number; x: number; above: number }[],

  // Safety Goggles sit at chest height on the table before the first cart.
  goggles: { x: 130.5, above: 2, hover: 38 },
  // Coffee sits a short hop above the counter before the vent-and-cart lane.
  coffee: { x: 169.75, above: 3, hover: 74 },

  exit: { x: 270, wide: 2, high: 4 },

  // Wall art for the jokes, in tiles across and px down the wall. All of it
  // sits above head height and clear of every ledge, atom and plume.
  decor: {
    jokeBoard: { x: 5, wide: 5.5, top: 46, tall: 62 },
    jokeFrom: 5.5, // the joke shows in the caption lane from here to the first stool hint
    atomPoster: { x: 1.5, wide: 2.5, top: 54, tall: 46 },
    flaskPoster: { x: 11.25, wide: 2.5, top: 54, tall: 46 },
    candyJarX: 17.25,
    pennantX: 21,
    brainBreak: { x: 60.5, wide: 4, top: 60, tall: 28 },
    // The projector screen hangs over the quiet stretch before the attendance station.
    screen: { x: 104.5, wide: 7.5, top: 38, tall: 66 },
    scalpFrom: 105.5,
    scalpTo: 112,
    blackBelt: { x: 113.5, wide: 3, top: 62, tall: 30 },
  },
};

export const LEDGE_THICKNESS = 12;

/** The long counter along the back wall is scenery; its worktop is this far above the floor line, in px. */
export const BACK_COUNTER_TOP = 36;

// ---- Builder ----------------------------------------------------------------

function blockToSolid(b: Block, floorY: number): Solid {
  const top = floorY - b.high * T;
  if (b.kind === 'ledge') return { id: b.id, kind: b.kind, x: b.x * T, y: top, w: b.wide * T, h: LEDGE_THICKNESS };
  return { id: b.id, kind: b.kind, x: b.x * T, y: top, w: b.wide * T, h: b.high * T };
}

export function buildLevel(lab: typeof LAB = LAB): Level {
  const width = lab.widthTiles * T;
  const height = VIEW.height;
  const floorY = lab.floorRow * T;
  const wall = 32;

  const solids: Solid[] = [
    { id: 'floor', kind: 'floor', x: -wall, y: floorY, w: width + wall * 2, h: height - floorY + 32 },
    { id: 'wall-left', kind: 'wall', x: -wall, y: -200, w: wall, h: floorY + 200 },
    { id: 'wall-right', kind: 'wall', x: width, y: -200, w: wall, h: floorY + 200 },
    ...lab.blocks.map((b) => blockToSolid(b, floorY)),
  ];

  const px = (tile: number): number => tile * T;
  const block = (id: string): Block => {
    const b = lab.blocks.find((x) => x.id === id);
    if (!b) throw new Error(`No block named ${id}`);
    return b;
  };

  const captions: Caption[] = [
    { from: -Infinity, to: px(lab.decor.jokeFrom), keys: 'hintMoveKeys', touch: 'hintMoveTouch' },
    { from: px(lab.decor.jokeFrom), to: px(11), keys: 'jokeLabel', touch: 'jokeLabel', joke: true },
    { from: px(11), to: px(34), keys: 'hintHopKeys', touch: 'hintHopTouch' },
    { from: px(34), to: px(58), keys: 'hintAtoms', touch: 'hintAtoms' },
    { from: px(58), to: px(76), keys: 'hintVent', touch: 'hintVent' },
    { from: px(76), to: px(93), keys: 'hintVentTables', touch: 'hintVentTables' },
    { from: px(93), to: px(116), keys: 'hintDetour', touch: 'hintDetour' },
    { from: px(116), to: px(126), keys: 'hintCheckpoint', touch: 'hintCheckpoint' },
    { from: px(126), to: px(134), keys: 'hintGoggles', touch: 'hintGoggles' },
    { from: px(134), to: px(159), keys: 'hintProjector', touch: 'hintProjector' },
    { from: px(159), to: px(172), keys: 'hintCoffee', touch: 'hintCoffee' },
    { from: px(172), to: px(202), keys: 'hintRacks', touch: 'hintRacks' },
    { from: px(202), to: px(263), keys: 'hintSprint', touch: 'hintSprint' },
    { from: px(263), to: Infinity, keys: 'hintExit', touch: 'hintExit' },
  ];

  const wallRect = (d: { x: number; wide: number; top: number; tall: number }): Rect => ({ x: px(d.x), y: d.top, w: px(d.wide), h: d.tall });

  // Referenced so a renamed block fails loudly here rather than in a test.
  block('T5');
  block('C1');

  return {
    name: lab.name,
    width,
    height,
    floorY,
    solids,
    spawn: { x: px(lab.spawnTile), y: floorY },
    startMat: { x: px(lab.spawnTile - 1), y: floorY, w: 3 * T, h: 4 },
    checkpoint: { x: px(lab.checkpointTile), spawnX: px(lab.checkpointTile + 1) },
    checkpoints: [{ x: px(lab.checkpointTile), spawnX: px(lab.checkpointTile + 1) }],
    burners: [],
    staticlings: [],
    spills: [],
    vents: lab.vents.map((v) => ({
      id: v.id,
      x: px(v.x),
      w: px(v.wide),
      plumeHeight: v.plume,
      offset: v.offset,
      waitZone: v.wait ? { x: px(v.wait.x), y: floorY, w: px(v.wait.wide), h: 4 } : null,
    })),
    projectors: lab.projectors.map((p) => ({
      id: p.id,
      xMin: px(p.from),
      xMax: px(p.to),
      startX: px(p.start),
      dir: -1,
      wakeX: px(p.wake),
    })),
    atoms: lab.atoms.map((a) => ({
      id: a.id,
      kind: a.kind,
      beat: a.beat,
      x: px(a.x),
      y: floorY - px(a.above) - ATOM_HOVER,
    })),
    goggles: { x: px(lab.goggles.x), y: floorY - px(lab.goggles.above) - lab.goggles.hover },
    coffee: { x: px(lab.coffee.x), y: floorY - px(lab.coffee.above) - lab.coffee.hover },
    exit: {
      x: px(lab.exit.x),
      y: floorY - px(lab.exit.high),
      w: px(lab.exit.wide),
      h: px(lab.exit.high),
    },
    beats: [...lab.beatStarts.map(px), width],
    captions,
    decor: {
      jokeBoard: wallRect(lab.decor.jokeBoard),
      jokeZone: { from: px(lab.decor.jokeFrom), to: px(11), hold: px(lab.beatStarts[1]!) }, // held to the end of the safe entry beat
      eyePosters: [wallRect(lab.decor.atomPoster), wallRect(lab.decor.flaskPoster)],
      candyJar: { x: px(lab.decor.candyJarX), y: floorY - BACK_COUNTER_TOP }, // standing on the back counter
      screen: wallRect(lab.decor.screen),
      scalpZone: { from: px(lab.decor.scalpFrom), to: px(lab.decor.scalpTo) },
      pennant: { x: px(lab.decor.pennantX), y: 44 },
      brainBreak: wallRect(lab.decor.brainBreak),
      blackBelt: wallRect(lab.decor.blackBelt),
    },
  };
}

export const LEVEL: Level = buildLevel();

export function solidById(level: Level, id: string): Solid {
  const s = level.solids.find((x) => x.id === id);
  if (!s) throw new Error(`No solid named ${id}`);
  return s;
}

/** Damaging footprint of a vent's plume while it is active. */
export function plumeRect(level: Level, vent: VentDef): Rect {
  const inset = 3;
  return {
    x: vent.x + inset,
    y: level.floorY - vent.plumeHeight,
    w: vent.w - inset * 2,
    h: vent.plumeHeight,
  };
}

/** Damaging footprint of a burner's flame while it is lit. */
export function flameRect(tune: { burnerFlameWidth: number; burnerFlameHeight: number }, burner: BurnerDef): Rect {
  return {
    x: burner.x - tune.burnerFlameWidth / 2,
    y: burner.baseY - tune.burnerFlameHeight,
    w: tune.burnerFlameWidth,
    h: tune.burnerFlameHeight,
  };
}

/** The strip of a spill that hurts: feet on the floor inside it. */
export function spillRect(level: Level, tune: { spillDepth: number }, spill: SpillDef): Rect {
  const inset = 2;
  return { x: spill.x + inset, y: level.floorY - tune.spillDepth, w: spill.w - inset * 2, h: tune.spillDepth };
}

/** Pickup boxes for the goggles and the coffee mug, centred on their points. */
export function gogglesRect(p: Point): Rect {
  return { x: p.x - 8, y: p.y - 5, w: 16, h: 10 };
}

export function coffeeRect(p: Point): Rect {
  return { x: p.x - 6, y: p.y - 7, w: 12, h: 14 };
}
