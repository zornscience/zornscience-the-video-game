// The cafeteria after lunch (Level 4): a stone wall of tall windows over a
// tiled dado, a plank floor, the closed serving line, tables, benches, stacks
// of chairs and the tray return. The windows, piers, lights, mural, doors,
// shutters, tables, benches, cabinets, belts, counters and trays are the
// Level 4 sprite pack's frames, cut for the game at art density (two sprite
// pixels to a logical pixel, so they are stamped with put). What the pack has
// no art for is drawn in code here, in the pack's colours: the stone between
// the windows, the tiled dado, the moving slats, the hatch a tray comes out
// of, the signs and the spilled milk. All of it is original art for the
// fictional Fair Verona High School.

import { drawTextCentred, textWidth } from './font';
import { TRAY_RIDER_SINK, trayDue, trayRect, trayRiderRect, type BeltDef, type Level, type Rect, type Solid, type SpillDef } from './level';
import { BELT, LUNCH_WORDS, STACK, TABLE } from './lunch';
import { pack, type PackId } from './pack';
import { C, rect, type Ctx } from './palette';
import { blank, outline, put, put1, px, sprite, wash, type Sprite } from './pix';
import { drawStaticArt, staticWalk } from './staticart';
import { SIM_HZ, VIEW, type Tunables } from './tunables';

const W = VIEW.width;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  stone: '#f1d9ad',
  stoneHi: '#f8e6c2',
  mortar: '#d6bf96',
  ink: '#061633',
  tile: '#8aa69f', // the dado: sage tile, darker than the table tops and the steel so both stand off it
  tileHi: '#9bb5ae',
  grout: '#78948d',
  rail: '#f3dcb0',
  railLo: '#a8926c',
  soffit: '#e7dcca',
  soffitLo: '#c8b89e',
  steel: '#a6adb6',
  steelHi: '#f0f0f0',
  steelLo: '#3f4557',
  slat: '#6f7688',
  milk: '#f6f2e6',
  milkLo: '#cfc8b6',
  milkEdge: '#8d8676',
  lampOff: '#5a3b2a',
  lampOn: '#ffb637',
  lampGlow: '#fff0b0',
  far: '#93aaa5', // what the far side of the room is washed toward
  shade: 'rgba(40, 30, 24, 0.24)',
} as const;

/** How the room is set out, in px. Heights are above the floor unless they say otherwise. */
export const ROOM = {
  dado: 66, // the tiled dado's height
  ceiling: 12, // the soffit along the top of the view
  bay: 216, // a window and the pier after it
  windowW: 160,
  windowTop: 22, // from the top of the view
  pierW: 56,
  lightEvery: 216,
  mural: 150, // top of a mural
  shutter: 90, // a shutter's height: it stands on the floor
  menu: 196, // top of the menu board
  speaker: 150,
  hatch: { w: 20, h: 15 }, // the box a tray comes out of
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

// ---- Pieces drawn in code -----------------------------------------------------------

/** The stone between the windows: coursed blocks, in running bond. 64 x 32, repeating. */
function stone(): Sprite {
  return sprite('lunch:stone', () => {
    const g = blank(64, 32);
    px(g, K.stone, 0, 0, 64, 32);
    for (const y of [0, 16]) {
      px(g, K.mortar, 0, y + 15, 64, 1);
      px(g, K.stoneHi, 0, y, 64, 1);
      for (const x of y === 0 ? [0, 32] : [16, 48]) px(g, K.mortar, x, y, 1, 15);
    }
    return g;
  });
}

/** The dado: square sage tiles under a pale rail. 32 wide, repeating. */
function dado(): Sprite {
  return sprite('lunch:dado', () => {
    const h = ROOM.dado;
    const g = blank(32, h);
    px(g, K.tile, 0, 0, 32, h);
    for (let y = 5; y < h; y += 16) px(g, K.grout, 0, y, 32, 1);
    for (let x = 0; x < 32; x += 16) px(g, K.grout, x, 5, 1, h - 5);
    for (let y = 6; y < h; y += 16) px(g, K.tileHi, 1, y, 31, 1);
    px(g, K.railLo, 0, 4, 32, 1);
    px(g, K.rail, 0, 0, 32, 4);
    px(g, K.stoneHi, 0, 0, 32, 1);
    return g;
  });
}

/** A pack frame pushed back into the room: paler, so it is never taken for something in the aisle. */
function far(id: PackId): Sprite {
  return sprite(`lunch:far:${id}`, () => {
    const src = pack(id);
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    wash(g, id === 'far-tables' ? K.far : '#54769d', id === 'far-tables' ? 0.58 : 0.72);
    return g;
  });
}

/**
 * Dish steam: one of the lab's green clouds with its colour taken out, pale
 * against the stone and still edged in the pack's own dark line. The shapes,
 * the grate, the stripes and the chevrons are the same as on every other floor.
 */
export function steamed(src: Sprite, key: string): Sprite {
  return sprite(`lunch:steam:${key}`, () => {
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, src.width, src.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const hi = Math.max(d[i]!, d[i + 1]!, d[i + 2]!);
      if (hi < 96) continue; // the dark edge stays as drawn
      const t = (hi - 96) / 159;
      d[i] = Math.round(96 + (250 - 96) * t);
      d[i + 1] = Math.round(132 + (253 - 132) * t);
      d[i + 2] = Math.round(158 + (255 - 158) * t);
    }
    g.putImageData(img, 0, 0);
    return g;
  });
}

/** A sign board with one line in each language. */
function board(words: readonly [string, string]): Sprite {
  return sprite(`lunch:board:${words[0]}`, () => {
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const g = blank(w, 23);
    rect(g, K.ink, 0, 0, w, 23);
    rect(g, C.signBrown, 1, 1, w - 2, 21);
    rect(g, K.railLo, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

/** Spilled milk lying on the floor line: 3 px of it stand above the floor, the rest lies on the boards. w x 9. */
function milk(w: number, frame: number): Sprite {
  return sprite(`lunch:milk:${w}:${frame}`, () => {
    const g = blank(w, 9);
    px(g, K.milk, 3, 1, w - 6, 7);
    px(g, K.milk, 1, 3, w - 2, 4);
    px(g, C.white, 4, 1, w - 8, 1);
    px(g, K.milkLo, 2, 6, w - 4, 1);
    // A slow ripple along the top.
    for (let x = 6; x < w - 6; x += 11) {
      const up = (Math.floor(x / 11) + frame) % 2;
      px(g, C.white, x, up ? 0 : 2, 3, 2);
    }
    outline(g, K.milkEdge);
    return g;
  });
}

/** The hatch a tray comes out of: a steel box with a dark mouth towards the belt and a lamp on top. Faces left. */
function hatch(lit: boolean): Sprite {
  return sprite(`lunch:hatch:${lit}`, () => {
    const { w, h } = ROOM.hatch;
    const g = blank(w, h + 5);
    // The lamp: a dome on a collar, amber for the second before a tray comes out.
    px(g, K.ink, w / 2 - 4, 1, 8, 5);
    px(g, K.ink, w / 2 - 3, 0, 6, 1);
    px(g, lit ? K.lampOn : K.lampOff, w / 2 - 3, 1, 6, 4);
    px(g, lit ? K.lampGlow : K.railLo, w / 2 - 2, 1, 2, 2);
    // The box, wider than it is tall, with a rivet in each far corner.
    px(g, K.ink, 0, 5, w, h);
    px(g, K.steel, 1, 6, w - 2, h - 1);
    px(g, K.steelHi, 1, 6, w - 2, 2);
    px(g, K.slat, w - 4, 8, 3, h - 3);
    px(g, K.steelLo, w - 3, 9, 1, 1);
    px(g, K.steelLo, w - 3, h + 2, 1, 1);
    // The mouth towards the belt, hung with rubber strips.
    px(g, K.ink, 1, 10, 10, h - 5);
    for (let x = 2; x < 10; x += 3) px(g, K.steelLo, x, 11, 2, h - 7);
    return g;
  });
}

/** A student crouched under a table: knees hugged, eyes wide over them. Faces right. */
export const STUDENT = { w: 16, h: 21 } as const;

/** Hair, skin, hoodie and its shade for each of the four looks. Original kids of the fictional Fair Verona High. */
const LOOKS = [
  { hair: '#3b2416', skin: '#c98b5e', top: '#d8473f', topLo: '#9c2c28' },
  { hair: '#e0b458', skin: '#f2c9a0', top: '#2f8f8a', topLo: '#1d5f5c' },
  { hair: '#141414', skin: '#8a5a3c', top: '#7b55b8', topLo: '#523882' },
  { hair: '#8c3d1c', skin: '#e8b48c', top: '#e0a531', topLo: '#a5741c' },
] as const;

function student(look: number, cover: boolean): Sprite {
  return sprite(`lunch:student:${look}:${cover}`, () => {
    const L = LOOKS[look % LOOKS.length]!;
    const { w, h } = STUDENT;
    const g = blank(w, h);
    // Shoes and jeans, knees up to the chin.
    px(g, '#2b2f45', 2, h - 3, 5, 3);
    px(g, '#2b2f45', 8, h - 3, 6, 3);
    px(g, '#4b6a9c', 3, h - 9, 11, 6);
    px(g, '#5d7fb5', 9, h - 9, 4, 2);
    // The hoodie, hunched.
    px(g, L.top, 1, h - 13, 9, 10);
    px(g, L.topLo, 1, h - 6, 9, 3);
    // Head, low behind the knees.
    px(g, L.skin, 5, h - 18, 8, 6);
    px(g, L.hair, 4, h - 20, 9, 3);
    px(g, L.hair, 4, h - 18, 2, 4);
    if (cover) {
      // Arms over the head, eyes squeezed shut.
      px(g, L.top, 3, h - 21, 11, 3);
      px(g, L.skin, 12, h - 21, 2, 2);
      px(g, '#2a1c22', 8, h - 15, 2, 1);
      px(g, '#2a1c22', 11, h - 15, 2, 1);
    } else {
      // Arms round the knees, eyes wide and peeking.
      px(g, L.top, 8, h - 11, 7, 2);
      px(g, L.skin, 14, h - 11, 1, 2);
      px(g, C.white, 8, h - 16, 2, 2);
      px(g, C.white, 11, h - 16, 2, 2);
      px(g, '#2a1c22', 9, h - 16, 1, 1);
      px(g, '#2a1c22', 12, h - 16, 1, 1);
      px(g, '#2a1c22', 10, h - 13, 2, 1); // a small worried mouth
    }
    outline(g, '#2a1c22');
    return g;
  });
}

/**
 * The strip curtain at a belt's far end that its trays go in through: a steel arch, dark inside, hung
 * with rubber strips. The arch's opening is the belt's last `w` px; its outer post stands just past the
 * belt's end, where a tray and its rider are cut off, so they go in behind the post and nothing that can
 * still be touched is ever hidden.
 */
export const CURTAIN = { w: 20, h: 38, post: 4 } as const;

/** The arch's back: lintel, inner post, the dark opening and its strips. Drawn behind the trays. Faces left (inner post at the left). */
function curtain(): Sprite {
  return sprite('lunch:curtain', () => {
    const { w, h } = CURTAIN;
    const g = blank(w, h);
    px(g, '#1d2130', 4, 6, w - 4, h - 8);
    for (let i = 0; i < 5; i++) {
      const x = 5 + i * 3;
      px(g, '#3a3f52', x, 6, 2, h - 8);
      px(g, '#6c7490', x, 6, 1, h - 8);
    }
    px(g, K.ink, 0, 0, w, 6);
    px(g, K.steel, 1, 1, w - 1, 4);
    px(g, K.steelHi, 1, 1, w - 1, 1);
    px(g, K.lampOn, 9, 2, 7, 2); // an arrow plate on the lintel, pointing in
    px(g, K.lampOn, 15, 1, 1, 4);
    px(g, K.ink, 0, 0, 4, h);
    px(g, K.steel, 1, 1, 2, h - 1);
    px(g, K.steelHi, 1, 1, 1, h - 1);
    return g;
  });
}

/** The arch's outer post and the end of its lintel, drawn over the trays just outside the belt. */
function curtainPost(): Sprite {
  return sprite('lunch:curtain-post', () => {
    const { h, post } = CURTAIN;
    const g = blank(post, h);
    px(g, K.ink, 0, 0, post, h);
    px(g, K.steel, 0, 1, post - 1, 4);
    px(g, K.steel, 1, 6, post - 2, h - 7);
    px(g, K.steelHi, 0, 1, post - 1, 1);
    return g;
  });
}

// ---- The room ------------------------------------------------------------------------

/** Stretches of wall with something on them, where no window or pier goes. */
function fittings(level: Level): Rect[] {
  const d = level.lunch;
  if (!d) return [];
  const out: Rect[] = [];
  const add = (x: number, w: number): void => {
    out.push({ x: x - 6, y: 0, w: w + 12, h: 0 });
  };
  for (const x of d.shutters) add(x, pack('serve-shutter').width / 2);
  for (const x of d.menus) add(x - 64, 128);
  for (const x of d.murals) add(x, pack('caf-mural').width / 2);
  for (const x of d.signs) add(x - 48, 96);
  add(d.entry - 48, 96);
  add(level.exit.x + level.exit.w / 2 - 40, 80);
  return out;
}

const fittingCache = new WeakMap<Level, Rect[]>();

function clearOf(level: Level, x: number, w: number): boolean {
  let list = fittingCache.get(level);
  if (!list) {
    list = fittings(level);
    fittingCache.set(level, list);
  }
  return !list.some((f) => x < f.x + f.w && x + w > f.x);
}

/** True where no furniture he can stand on or bump into stands in front of this stretch of wall. */
function openFloor(level: Level, x: number, w: number): boolean {
  const hit = (r: { x: number; w: number }): boolean => x < r.x + r.w + 8 && x + w > r.x - 8;
  const furniture = level.solids.filter((r) => r.y < level.floorY && r.y > level.floorY - 80);
  const marks = [...level.spills, ...level.vents, ...level.checkpoints.map((c) => ({ x: c.x - 8, w: 32 }))];
  return !furniture.some(hit) && !(level.tops ?? []).some(hit) && !(level.belts ?? []).some(hit) && !marks.some(hit);
}

export function drawLunchWall(ctx: Ctx, level: Level, _tune: Tunables, camX: number, _tick: number): void {
  const d = level.lunch;
  if (!d) return;
  const floorY = level.floorY;
  const dadoY = floorY - ROOM.dado;

  // Stone from the soffit to the dado.
  const block = stone();
  for (let y = 0; y < dadoY; y += block.height) {
    for (let x = -wrap(camX, block.width); x < W; x += block.width) put1(ctx, block, x, y);
  }
  // Windows and piers, bay after bay, wherever nothing else is on the wall.
  const win = pack('caf-window');
  const pier = pack('caf-pier');
  for (let k = Math.floor(camX / ROOM.bay) - 1; k * ROOM.bay < camX + W; k++) {
    const wx = k * ROOM.bay + 28;
    if (clearOf(level, wx, ROOM.windowW) && on(wx - camX, ROOM.windowW)) put(ctx, win, wx - camX, ROOM.windowTop);
    const px0 = wx + ROOM.windowW;
    if (clearOf(level, px0, ROOM.pierW) && on(px0 - camX, ROOM.pierW)) put(ctx, pier, px0 - camX, ROOM.windowTop + 2);
  }
  // The dado, and the soffit with its lights.
  const tiles = dado();
  for (let x = -wrap(camX, tiles.width); x < W; x += tiles.width) put1(ctx, tiles, x, dadoY);
  rect(ctx, K.soffit, 0, 0, W, ROOM.ceiling);
  rect(ctx, K.soffitLo, 0, ROOM.ceiling - 2, W, 2);
  rect(ctx, K.ink, 0, ROOM.ceiling, W, 1);
  const light = pack('caf-light');
  for (let k = Math.floor(camX / ROOM.lightEvery) - 1; k * ROOM.lightEvery < camX + W; k++) {
    const x = k * ROOM.lightEvery + 28 + ROOM.windowW + ROOM.pierW / 2 - light.width / 4 - camX;
    if (on(x, light.width / 2)) put(ctx, light, x, ROOM.ceiling - 4);
  }

  // The mural, the speakers.
  const mural = pack('caf-mural');
  for (const mx of d.murals) if (on(mx - camX, mural.width / 2)) put(ctx, mural, mx - camX, floorY - ROOM.mural);
  // A speaker hangs on the nearest pier, never across a window; its grille sits in the dado below.
  for (const at of d.speakers) {
    const sx = Math.round(at / ROOM.bay) * ROOM.bay;
    if (!on(sx - camX - 12, 24) || !clearOf(level, sx - ROOM.pierW / 2, ROOM.pierW)) continue;
    put(ctx, pack('caf-speaker'), sx - camX - 9, floorY - ROOM.speaker);
    if (openFloor(level, sx - 12, 24)) put(ctx, pack('caf-grille'), sx - camX - 12, dadoY + 26);
  }

  // The serving line: shutters down, and the menu over them.
  const shutter = pack('serve-shutter');
  for (const x of d.shutters) if (on(x - camX, shutter.width / 2)) put(ctx, shutter, x - camX, floorY - ROOM.shutter);
  for (const cx of d.menus) drawMenu(ctx, cx - camX, floorY - ROOM.menu, 1);

  // The doors he came in by.
  {
    const doors = pack('caf-doors');
    const x = d.entry - camX - doors.width / 4;
    if (on(x, doors.width / 2)) put(ctx, doors, x, floorY - doors.height / 2);
  }

  // The far side of the room: tables and chairs, pushed back so none reads as an obstacle.
  const tables = far('far-tables');
  for (let k = Math.floor(camX / 384) - 1; k * 384 < camX + W; k++) {
    const x = k * 384 + 150;
    if (clearOf(level, x, 96) && openFloor(level, x, 96) && on(x - camX, 96)) put(ctx, tables, x - camX, floorY - 50);
  }
  for (const c of d.chairs) {
    const s = far(c.kind === 'stack' ? 'chair-stack' : 'chair-wood');
    if (on(c.x - camX, 32)) put(ctx, s, c.x - camX, floorY - s.height / 2 - 4);
  }

  // A TRAY RETURN sign over each line of belts.
  for (const cx of d.signs) {
    const sign = board(LUNCH_WORDS.trayReturn);
    const x = Math.round(cx - sign.width / 2) - camX;
    // High on the wall, clear of the atoms over the belts.
    if (on(x, sign.width)) put1(ctx, sign, x, floorY - 176);
  }
}

/** The menu board, with today's special on its dark panel, centred on cx with its top at y. */
export function drawMenu(ctx: Ctx, cx: number, y: number, scale: number): void {
  const s = pack('menu-board');
  const w = (s.width / 2) * scale;
  if (!on(cx - w / 2, w)) return;
  ctx.drawImage(s, Math.round(cx - w / 2), Math.round(y), w, (s.height / 2) * scale);
  if (scale === 1) {
    drawTextCentred(ctx, LUNCH_WORDS.special[0], Math.round(cx + 9), Math.round(y + 14), C.signText);
    drawTextCentred(ctx, LUNCH_WORDS.special[1], Math.round(cx + 9), Math.round(y + 24), C.signTextLo);
  }
}

/** The plank floor: the pack's boards the length of the room. */
export function drawLunchFloor(ctx: Ctx, level: Level, camX: number): void {
  // The frame's outer columns are ragged, so each length of boards laps the last by a pixel.
  const boards = pack('caf-floor');
  const w = boards.width / 2 - 1;
  for (let x = -wrap(camX, w) - w; x < W; x += w) put(ctx, boards, x, level.floorY);
  // Arrows painted on the floor before a belt, pointing the way it runs.
  for (const a of level.lunch?.arrows ?? []) {
    const s = pack(a.dir > 0 ? 'arrow-right' : 'arrow-left');
    for (const dx of [0, 34]) if (on(a.x + dx - camX, 30)) put(ctx, s, a.x + dx - camX, level.floorY + 9);
  }
}

/** The still end of the cafeteria, as a cutscene backdrop with its floor line at `floorY`. */
export function drawLunchBackdrop(ctx: Ctx, floorY: number): void {
  const block = stone();
  for (let y = floorY - ROOM.dado - 4 * block.height; y < floorY; y += block.height) {
    for (let x = 0; x < W; x += block.width) put1(ctx, block, x, y);
  }
  const tiles = dado();
  for (let x = 0; x < W; x += tiles.width) put1(ctx, tiles, x, floorY - ROOM.dado);
  rect(ctx, K.soffit, 0, 0, W, ROOM.ceiling);
  rect(ctx, K.ink, 0, ROOM.ceiling, W, 1);
  const boards = pack('caf-floor');
  for (let x = -1; x < W; x += boards.width / 2 - 1) put(ctx, boards, x, floorY);
  rect(ctx, 'rgba(20, 16, 24, 0.5)', 0, floorY + boards.height / 2, W, VIEW.height);
}

// ---- Furniture -----------------------------------------------------------------------

/** A belt machine's body, w wide, with its top rail at y - BELT.rail: a left end, as many middles as fit, a right end. */
function drawBeltBody(ctx: Ctx, x: number, y: number, w: number): void {
  const top = y - BELT.rail;
  const mids = Math.round((w - BELT.left - BELT.right) / BELT.mid);
  // The frames have a clear column at their joins, so a second run of middles lies behind each seam.
  for (let i = 0; i < mids; i++) {
    for (const lap of [-8, 8]) put(ctx, pack('belt-mid'), x + BELT.left + i * BELT.mid + lap, top);
  }
  put(ctx, pack('belt-left'), x, top);
  for (let i = 0; i < mids; i++) put(ctx, pack('belt-mid'), x + BELT.left + i * BELT.mid, top);
  put(ctx, pack('belt-right'), x + w - BELT.right, top);
}

/** Slats sliding along the dark band of a belt, the way it runs. They move a pixel a step: nothing blinks. */
function drawSlats(ctx: Ctx, x: number, y: number, w: number, dir: -1 | 1, tune: Tunables, tick: number): void {
  const gap = 12;
  const shift = wrap(Math.round((dir * tune.beltSpeed * tick) / SIM_HZ), gap);
  const x0 = Math.round(x) + 12;
  const x1 = Math.round(x) + w - 12;
  for (let sx = x0 - gap + shift; sx < x1; sx += gap) {
    const a = Math.max(x0, sx);
    const b = Math.min(x1, sx + 3);
    if (b > a) rect(ctx, K.slat, a, y + 1, b - a, 7);
  }
}

/**
 * A tray on its belt, and its rider. Only the part over the belt is there to
 * see, exactly as it is there to touch: the rider is drawn while its body box
 * (trayRiderRect) exists and not a step sooner or later, cut at the same edge.
 */
function drawTray(ctx: Ctx, belt: BeltDef, r: Rect, tune: Tunables, rider: boolean, tick: number, camX: number): void {
  if (!on(r.x - camX - 4, r.w + 8)) return;
  // Where the whole tray is, of which r is the part on the belt.
  const left = r.x > belt.x + 0.01 ? r.x : r.x + r.w - tune.trayWidth;
  ctx.save();
  ctx.beginPath();
  ctx.rect(belt.x - camX, r.y - 40, belt.w, 40 + r.h + 2);
  ctx.clip();
  const x = Math.round(left) - camX;
  if (rider && trayRiderRect(belt, r, tune)) {
    // Its feet are the bottom of the rider's box.
    drawStaticArt(ctx, staticWalk(tick), x + tune.trayWidth / 2, r.y + TRAY_RIDER_SINK, belt.dir < 0);
  }
  put(ctx, pack('tray'), x - 1, r.y);
  ctx.restore();
}

export function drawLunchSolid(ctx: Ctx, s: Solid, level: Level, camX: number): void {
  const x = s.x - camX;
  if (!on(x - 8, s.w + 16)) return;
  if (s.kind === 'floor' || s.kind === 'wall') return;
  rect(ctx, K.shade, x - 2, level.floorY - 1, s.w + 4, 3);
  switch (s.kind) {
    case 'bench':
      put(ctx, pack('lunch-bench'), x, s.y);
      return;
    case 'cabinet':
      put(ctx, pack('serve-cabinet'), x, s.y);
      return;
    case 'steel':
      put(ctx, pack('steel-counter'), x, s.y);
      return;
    case 'stack':
      put(ctx, pack('chair-stack'), x - STACK.inset, s.y - 1);
      return;
    case 'belt':
      drawBeltBody(ctx, x, s.y, s.w);
      return;
    default:
      rect(ctx, K.steel, x, s.y, s.w, s.h);
  }
}

/**
 * Table tops, and the students hiding under them. He is drawn after them: walking the aisle he passes
 * in front, and standing on one he is on it. The students are only scenery; each trembles, and covers
 * its head while food is flying or a Staticling is close.
 */
export function drawLunchTops(ctx: Ctx, level: Level, camX: number, tick = 0, near: (x: number) => boolean = () => false): void {
  for (const k of level.lunch?.hiding ?? []) {
    const x = k.x - camX;
    if (!on(x - STUDENT.w / 2, STUDENT.w)) continue;
    const cover = near(k.x);
    const shake = cover ? (Math.floor(tick / 3 + k.look) % 2) : Math.floor(tick / 40 + k.look) % 4 === 0 ? 1 : 0;
    put1(ctx, student(k.look, cover), Math.round(x - STUDENT.w / 2) + shake, level.floorY - STUDENT.h, k.dir < 0);
  }
  for (const t of level.tops ?? []) {
    if (t.kind !== 'round' && t.kind !== 'long') continue;
    const size = TABLE[t.kind];
    const x = t.x - size.inset - camX;
    if (!on(x, size.w)) continue;
    rect(ctx, K.shade, x + size.w / 2 - 16, level.floorY - 1, 32, 3);
    put(ctx, pack(t.kind === 'round' ? 'table-round' : 'table-long'), x, t.y - TABLE.drop);
  }
}

/** What moves on the belts: the slats, the way arrows, the trays, and the hatch each tray comes out of. */
export function drawLunchBelts(ctx: Ctx, level: Level, tune: Tunables, tick: number, camX: number): void {
  const belts = level.belts ?? [];
  for (const b of belts) {
    const x = b.x - camX;
    if (!on(x - 20, b.w + 40)) continue;
    drawSlats(ctx, x, b.y, b.w, b.dir, tune, tick);
    const arrow = pack(b.dir > 0 ? 'arrow-right' : 'arrow-left');
    for (let ax = x + 22; ax + 30 <= x + b.w - 20; ax += 76) put(ctx, arrow, ax, b.y + 13);
  }
  // The back of the strip curtain over the far end of each belt with trays: behind them, inside the belt.
  const outlets = belts.filter((_, i) => (level.trays ?? []).some((t) => t.belt === i));
  for (const b of outlets) {
    const cx = (b.dir < 0 ? b.x : b.x + b.w - CURTAIN.w) - camX;
    if (on(cx, CURTAIN.w)) put1(ctx, curtain(), cx, b.y - CURTAIN.h + 2, b.dir < 0);
  }
  for (const def of level.trays ?? []) {
    const b = belts[def.belt]!;
    const tray = trayRect(b, tune, def, tick);
    if (tray) drawTray(ctx, b, tray, tune, def.rider, tick, camX);
  }
  // Its outer post, in front, just past the belt's end where a tray and its rider are cut off.
  for (const b of outlets) {
    const px0 = (b.dir < 0 ? b.x - CURTAIN.post : b.x + b.w) - camX;
    if (on(px0, CURTAIN.post)) put1(ctx, curtainPost(), px0, b.y - CURTAIN.h + 2, b.dir > 0);
  }
  // One hatch per belt that has trays, at the end they come out of. Its lamp is lit for the second before one does.
  for (let i = 0; i < belts.length; i++) {
    const b = belts[i]!;
    const mine = (level.trays ?? []).filter((t) => t.belt === i);
    if (mine.length === 0) continue;
    // Flush with the belt's end and not over it: a tray and its rider are cut off at that end
    // (trayRect, trayRiderRect), so nothing that can be touched is ever behind the box.
    const x = (b.dir < 0 ? b.x + b.w : b.x - ROOM.hatch.w) - camX;
    if (!on(x, ROOM.hatch.w)) continue;
    const lit = mine.some((t) => {
      const due = trayDue(b, tune, t, tick);
      return due > 0 && due <= SIM_HZ;
    });
    put1(ctx, hatch(lit), x, b.y - ROOM.hatch.h - 5, b.dir > 0);
  }
}

export function drawMilk(ctx: Ctx, sp: SpillDef, level: Level, camX: number, tick: number): void {
  const x = sp.x - camX;
  if (!on(x, sp.w)) return;
  put1(ctx, milk(sp.w, Math.floor(tick / 30) % 2), x, level.floorY - 3);
}

/** The service door, standing on `floorY` and centred on cx, under its board. */
export function drawServiceDoor(ctx: Ctx, cx: number, floorY: number): void {
  const door = pack('service-door');
  put(ctx, door, cx - door.width / 4, floorY - door.height / 2);
  const sign = board(LUNCH_WORDS.service);
  put1(ctx, sign, Math.round(cx - sign.width / 2), floorY - door.height / 2 - 40);
}
