// The movement-test route, laid out on the 16 px tile grid.
// Edit the numbers in ROUTE to move or resize things. Horizontal positions and
// sizes are in tiles; "high" is tiles above the floor.

import { VIEW } from './tunables';

const T = VIEW.tile;

export type SolidKind =
  | 'floor'
  | 'wall'
  | 'stool'
  | 'table'
  | 'crate'
  | 'counter'
  | 'shelf'
  | 'bulkhead';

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
  keys: string; // shown to keyboard players
  touch: string; // shown once a touch has been seen
}

export interface Level {
  width: number;
  height: number;
  floorY: number;
  solids: Solid[];
  spawn: { x: number; y: number };
  startMat: Rect;
  vent: {
    x: number;
    w: number;
    plumeHeight: number;
    waitZone: Rect; // safe standing area drawn on the floor
    respawnX: number; // where a vent hit puts the player back
  };
  exit: Rect;
  captions: Caption[];
}

// ---- Editable layout -------------------------------------------------------

const ROUTE = {
  widthTiles: 72,
  floorRow: 14, // floor surface sits at row 14 (y = 224)
  spawnTile: 3,

  stool: { x: 10, wide: 2, high: 1 },
  table: { x: 14, wide: 5, high: 2 },

  // Hanging cabinet: its underside is `clearance` tiles above the floor.
  lowCeiling: { x: 23, wide: 9, clearance: 4, thick: 4 },
  crate: { x: 26, wide: 2, high: 1 },

  counter: { x: 36, wide: 4, high: 3 },
  shelf: { x: 42, wide: 5, high: 6 },

  waitZone: { x: 54, wide: 3 },
  vent: { x: 60, wide: 2, plumeHeightPx: 72 },

  exit: { x: 68, wide: 2, high: 3 },
};

// ---- Builder ----------------------------------------------------------------

function onFloor(
  id: string,
  kind: SolidKind,
  floorY: number,
  p: { x: number; wide: number; high: number },
): Solid {
  return { id, kind, x: p.x * T, y: floorY - p.high * T, w: p.wide * T, h: p.high * T };
}

export function buildLevel(route: typeof ROUTE = ROUTE): Level {
  const width = route.widthTiles * T;
  const height = VIEW.height;
  const floorY = route.floorRow * T;
  const wall = 32;

  const solids: Solid[] = [
    { id: 'floor', kind: 'floor', x: -wall, y: floorY, w: width + wall * 2, h: height - floorY + 32 },
    { id: 'wall-left', kind: 'wall', x: -wall, y: -200, w: wall, h: floorY + 200 },
    { id: 'wall-right', kind: 'wall', x: width, y: -200, w: wall, h: floorY + 200 },
    onFloor('stool', 'stool', floorY, route.stool),
    onFloor('table', 'table', floorY, route.table),
    {
      id: 'low-ceiling',
      kind: 'bulkhead',
      x: route.lowCeiling.x * T,
      y: floorY - (route.lowCeiling.clearance + route.lowCeiling.thick) * T,
      w: route.lowCeiling.wide * T,
      h: route.lowCeiling.thick * T,
    },
    onFloor('crate', 'crate', floorY, route.crate),
    onFloor('counter', 'counter', floorY, route.counter),
    onFloor('shelf', 'shelf', floorY, route.shelf),
  ];

  const waitZone: Rect = {
    x: route.waitZone.x * T,
    y: floorY,
    w: route.waitZone.wide * T,
    h: 4,
  };

  const exit: Rect = {
    x: route.exit.x * T,
    y: floorY - route.exit.high * T,
    w: route.exit.wide * T,
    h: route.exit.high * T,
  };

  const ventX = route.vent.x * T;
  const shelfX = route.shelf.x * T;
  const ceilX = route.lowCeiling.x * T;
  const counterX = route.counter.x * T;

  const captions: Caption[] = [
    {
      from: -Infinity,
      to: route.stool.x * T - 40,
      keys: 'Arrows or A / D to move. Space, W or Up to jump.',
      touch: 'Hold LEFT or RIGHT with one thumb. JUMP with the other.',
    },
    {
      from: route.stool.x * T - 40,
      to: ceilX - 40,
      keys: 'Tap jump for a short hop. Hold it for a higher jump.',
      touch: 'Tap JUMP for a short hop. Hold it for a higher jump.',
    },
    {
      from: ceilX - 40,
      to: counterX - 56,
      keys: 'Low ceiling. A short hop clears the crate.',
      touch: 'Low ceiling. A short hop clears the crate.',
    },
    {
      from: counterX - 56,
      to: shelfX + route.shelf.wide * T - 24,
      keys: 'Up the counter, then hold jump to reach the shelf.',
      touch: 'Up the counter, then hold JUMP to reach the shelf.',
    },
    {
      from: shelfX + route.shelf.wide * T - 24,
      to: ventX + route.vent.wide * T + 8,
      keys: 'Vent ahead. Rising chevrons warn. Cross while the grate is flat.',
      touch: 'Vent ahead. Rising chevrons warn. Cross while the grate is flat.',
    },
    {
      from: ventX + route.vent.wide * T + 8,
      to: Infinity,
      keys: 'The door is the exit.',
      touch: 'The door is the exit.',
    },
  ];

  return {
    width,
    height,
    floorY,
    solids,
    spawn: { x: route.spawnTile * T, y: floorY },
    startMat: { x: (route.spawnTile - 1) * T, y: floorY, w: 3 * T, h: 4 },
    vent: {
      x: ventX,
      w: route.vent.wide * T,
      plumeHeight: route.vent.plumeHeightPx,
      waitZone,
      respawnX: waitZone.x + 8,
    },
    exit,
    captions,
  };
}

export const LEVEL: Level = buildLevel();

export function solidById(level: Level, id: string): Solid {
  const s = level.solids.find((x) => x.id === id);
  if (!s) throw new Error(`No solid named ${id}`);
  return s;
}

/** Damaging footprint of the plume while the vent is active. */
export function plumeRect(level: Level): Rect {
  const inset = 3;
  return {
    x: level.vent.x + inset,
    y: level.floorY - level.vent.plumeHeight,
    w: level.vent.w - inset * 2,
    h: level.vent.plumeHeight,
  };
}
