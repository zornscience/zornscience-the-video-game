// The lab itself: ceiling, walls, windows, the long back counter, the floor,
// and the props that take part in a joke. All of it is scenery.
//
// The classroom art is the sprite pack's. Along the back wall it is washed
// toward the wall colour, so it sits behind the furniture in render.ts that
// can be stood on, which keeps the pack's full colour and a floor shadow.
// The joke props (board, posters, jar, cards, screen) are drawn here.

import { drawText, drawTextCentred, textWidth } from './font';
import { GAG, eyeRollProgress, type GagState } from './gags';
import { BACK_COUNTER_TOP, type Level, type PosterKind, type Rect } from './level';
import { C, rect, type Ctx } from './palette';
import { pack, type PackId } from './pack';
import { ART, blank, ell, outline, poly, put, put1, px, refit, ring, sprite, wash, type Sprite } from './pix';
import { VIEW, frames } from './tunables';

/** Words shown on lab signs and equipment, already in the player's language. */
export interface ScreenWords {
  noSignal: string;
  autofocus: string;
  scalp: string;
  input: string;
  ok: string;
  brainBreak: readonly [string, string];
  champion: readonly [string, string]; // under the Cardboard Champion poster in the hall
  lunch: { special: string; bread: string; tag: string; please: string; archive: string }; // in the cafeteria's scenes
  office: { staffOnly: string; jam: string; card: string; capsule: string; station: string; posters?: Partial<Record<PosterKind, readonly string[]>> }; // in the staff office's scenes, and its wall posters' lines in the player's language
  gym: { backstage: string; launchers: string }; // in the gymnasium's scenes
  auditorium: { rehearsal: string; seeScreen: string; survey: string; fieldHouse: string; basement: string }; // in the auditorium's scenes
  fieldhouse: { lapTimer: string; hatch: string; down: string }; // in the Field House's scenes
  basement: { service: string; year: string; home: string; away: string }; // in the basement and its scenes
  opening: { school: string; later: string }; // in the opening scene
}

/** Logical heights: the ceiling band, and how far the floor's tiles start above the line he stands on. */
export const CEIL_H = 28;
export const FLOOR_BACK = 8;

// Paler versions of the furniture colours, for the counter along the back wall.
const B = {
  wood: '#e8c88f',
  woodHi: '#f2dcae',
  woodLo: '#d0a96a',
  handle: '#9a8f7c',
  candy: ['#f0503c', '#ffc533', '#3fc4ff', '#5fae38'],
  pennant: '#c8463c',
  screen: '#eef1f4',
  screenShade: '#cfd5dc',
  posterA: '#f3ecd2',
  posterB: '#dfeaf4',
} as const;

const on = (x: number, w: number): boolean => x < VIEW.width && x + w > 0;

function overlaps(x: number, w: number, r: Rect, margin = 8): boolean {
  return x < r.x + r.w + margin && x + w > r.x - margin;
}

// ---- Scenery from the sprite pack ------------------------------------------------

/** A pack frame washed toward the wall colour, so it sits behind the things in play. */
function back(id: PackId, amount: number): Sprite {
  return sprite(`back:${id}`, () => {
    const src = pack(id);
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    wash(g, C.wall, amount);
    return g;
  });
}

const COUNTER_BAY = 72;

/** The pack's floor strip without its right-hand border column, so repeats meet on a single grout line. */
function floorTile(): Sprite {
  return sprite('floor', () => {
    const src = pack('beige-floor');
    return refit(src, Array.from({ length: src.width - 1 }, (_, i) => i), Array.from({ length: src.height }, (_, i) => i));
  });
}

// Rows of the pack's 52-row lower cabinet that make the waist-high back counter:
// a thinner worktop, the frame, and two shallower drawers with their handles.
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const COUNTER_ROWS = [0, 1, ...span(4, 9), 10, 11, ...span(12, 20), 23, ...span(36, 43)];

/**
 * One bay of the long back counter: the lower cabinet without its end panels,
 * so the run is continuous, cut down to stand BACK_COUNTER_TOP above the floor
 * line. Its foot is hidden by the floor, which starts FLOOR_BACK behind that line.
 */
function counterBay(): Sprite {
  return sprite('back:counter', () => {
    const src = pack('cabinet-lower');
    const g = refit(src, Array.from({ length: COUNTER_BAY }, (_, i) => i + 4), COUNTER_ROWS);
    wash(g, C.wall, 0.38);
    px(g, '#777a8a', 0, 0, COUNTER_BAY, 1);
    px(g, '#41434e', 0, 1, COUNTER_BAY, 4);
    px(g, '#33343e', 0, 5, COUNTER_BAY, 1);
    return g;
  });
}

function jarSprite(): Ctx {
  // The Friday candy jar. 18 x 22 logical.
  const g = blank(36, 44);
  px(g, C.glass, 4, 10, 28, 32);
  px(g, C.white, 6, 12, 3, 26);
  for (let i = 0; i < 20; i++) px(g, B.candy[(i * 3 + Math.floor(i / 5)) % 4]!, 7 + (i % 5) * 5, 36 - Math.floor(i / 5) * 5, 4, 4);
  px(g, C.steelLo, 6, 4, 24, 6);
  px(g, C.steelHi, 6, 4, 24, 2);
  px(g, C.steelLo, 14, 1, 8, 3);
  outline(g, C.outline);
  return g;
}


const LIGHT_SPACING = 144;

/**
 * Ceiling, wall and, when `counter` is set, the long back counter. `camX`
 * slides the pattern; `floorY` is the line he stands on.
 */
export function drawRoom(ctx: Ctx, floorY: number, camX: number, counter: boolean, holes: readonly number[] = []): void {
  rect(ctx, C.wall, 0, CEIL_H, VIEW.width, floorY - FLOOR_BACK - CEIL_H);
  rect(ctx, C.wallLo, 0, CEIL_H, VIEW.width, 3);
  rect(ctx, C.ceil, 0, 0, VIEW.width, CEIL_H);
  if (counter) {
    rect(ctx, C.wallLo, 0, 16, VIEW.width, 1);
    for (let x = -(camX % 48); x < VIEW.width; x += 48) rect(ctx, C.wallLo, x, 0, 1, CEIL_H);
  }
  rect(ctx, C.ceilEdge, 0, CEIL_H - 2, VIEW.width, 2);
  const light = pack('fluorescent-light');
  for (let x = 41 - (((camX % LIGHT_SPACING) + LIGHT_SPACING) % LIGHT_SPACING); x < VIEW.width; x += LIGHT_SPACING) {
    // No light where a ceiling tile breaks for a Staticling: the tile needs its grid cell clear.
    if (holes.some((h) => h - camX > x - 22 && h - camX < x + light.width + 22)) continue;
    put1(ctx, light, x, 7);
  }
  if (counter) {
    const bay = counterBay();
    const top = floorY - BACK_COUNTER_TOP;
    for (let x = -(((camX % COUNTER_BAY) + COUNTER_BAY) % COUNTER_BAY); x < VIEW.width; x += COUNTER_BAY) put1(ctx, bay, x, top);
  } else {
    rect(ctx, C.wallShade, 0, floorY - FLOOR_BACK - 3, VIEW.width, 3); // skirting
  }
}

/**
 * The floor's tiles and the dark front edge of the room, from just behind the
 * line he stands on. `strips` is how many strips of tile deep the floor is.
 */
export function drawFloorTiles(ctx: Ctx, floorY: number, camX: number, strips = 1): void {
  const tile = floorTile();
  const top = floorY - FLOOR_BACK;
  for (let row = 0; row < strips; row++) {
    for (let x = -(((camX % tile.width) + tile.width) % tile.width); x < VIEW.width; x += tile.width) put1(ctx, tile, x, top + row * tile.height);
  }
  const edge = top + tile.height * strips;
  rect(ctx, C.outline, 0, edge, VIEW.width, 1);
  rect(ctx, C.ledge, 0, edge + 1, VIEW.width, Math.max(0, VIEW.height - edge - 1));
  rect(ctx, C.ledgeHi, 0, edge + 1, VIEW.width, 2);
}

/** One window with the blinds half down. */
export function drawWindow(ctx: Ctx, x: number, y: number): void {
  put1(ctx, back('window', 0.12), x, y);
}

export function drawWall(ctx: Ctx, level: Level, camX: number): void {
  const floorY = level.floorY;
  const d = level.decor;
  // The middles of the ceiling tiles that Staticlings break through.
  const holes = level.staticlings.filter((z) => z.drop && !z.drop.portal).map((z) => z.startX + 9);
  drawRoom(ctx, floorY, camX, true, holes);
  if (!d) return;

  // Windows, now and then a periodic table, wall cabinets between them and
  // plants on the counter. Skipped where a joke prop hangs.
  const reserved = [
    d.jokeBoard, d.eyePosters[0], d.eyePosters[1], d.screen, d.brainBreak, d.blackBelt, { x: d.pennant.x - 14, y: 0, w: 28, h: 0 },
    // The prep area has its own furniture, and the doorways their own wall.
    { x: d.prep.from - 24, y: 0, w: d.prep.to - d.prep.from + 48, h: 0 },
    ...d.doorways.map((x) => ({ x: x - 50, y: 0, w: 100, h: 0 })),
  ];
  const free = (x: number, w: number): boolean => !reserved.some((r) => overlaps(x, w, r));
  const windowY = 61;
  const win = back('window', 0.12);
  const behindPickup = (x: number): boolean => {
    const withinWindow = (p: { x: number; y: number }): boolean =>
      p.x + 10 > x && p.x - 10 < x + win.width &&
      p.y + 10 > windowY && p.y - 10 < windowY + win.height;
    return (level.coffee !== null && withinWindow(level.coffee)) ||
      level.atoms.some((a) => a.kind === 'bonus' && withinWindow(a));
  };
  const counterTop = floorY - BACK_COUNTER_TOP;
  const plant = back('potted-plant', 0.18);
  const spacing = 176;
  for (let i = Math.floor(camX / spacing) - 1; i <= Math.floor(camX / spacing) + 3; i++) {
    const wx = i * spacing + 56;
    const kind = ((i % 3) + 3) % 3;
    if (kind === 2) {
      if (free(wx, 64)) put1(ctx, back('periodic-table', 0.12), wx - camX, 62);
    } else {
      // Two adjacent sashes and a short mullion make the lab's bank of windows.
      for (const x of [wx - 20, wx + 52]) {
        if (free(x, win.width) && !behindPickup(x)) put1(ctx, win, x - camX, windowY);
      }
    }
    // A wall cabinet in every other bay, but never behind a detour atom: gold on honey oak is hard to see.
    const cx = wx + 90;
    const behindAtom = level.atoms.some((a) => a.kind === 'bonus' && a.x > cx - 12 && a.x < cx + 76 && a.y > 38 - 12 && a.y < 38 + 54 + 12);
    if (kind === 2 && free(cx, 64) && !behindAtom) put1(ctx, back('cabinet-upper', 0.3), cx - camX, 38);
    // A plant on the counter beside the window. None by the candy jar, and none
    // behind a wall shelf, a table or a counter, where it would look as if it stood on them.
    const sx = wx - 36;
    if (!free(sx, plant.width)) continue;
    if (Math.abs(sx + plant.width / 2 - d.candyJar.x) < 26) continue;
    if (level.solids.some((b) => b.kind === 'ledge' && sx < b.x + b.w + 2 && sx + plant.width > b.x - 2 && b.y + b.h + 8 > counterTop - plant.height)) continue;
    if (level.solids.some((b) => (b.kind === 'table' || b.kind === 'counter') && sx < b.x + b.w + 4 && sx + plant.width > b.x - 4)) continue;
    put1(ctx, plant, sx - camX, counterTop - plant.height + 3);
  }
}

function eyes(ctx: Ctx, cx: number, cy: number, gap: number, look: { x: number; y: number }): void {
  for (const ex of [cx - gap, cx + gap]) {
    rect(ctx, C.outline, ex - 3, cy - 3, 7, 7);
    rect(ctx, C.white, ex - 2.5, cy - 2.5, 6, 6);
    rect(ctx, C.outline, ex - 1 + look.x, cy - 1 + look.y, 2.5, 2.5);
  }
}

/** Small picture on the joke board, one per joke, so the board visibly changes between runs. */
function doodle(ctx: Ctx, joke: number, x: number, y: number): void {
  ctx.fillStyle = C.ink;
  const f = (dx: number, dy: number, w: number, h: number): void => ctx.fillRect(x + dx, y + dy, w, h);
  switch (joke) {
    case 0: // atom
      f(2, 6, 12, 1); f(2, 9, 12, 1); f(1, 7, 1, 2); f(14, 7, 1, 2);
      f(6, 2, 1, 12); f(9, 2, 1, 12); f(7, 1, 2, 1); f(7, 14, 2, 1);
      f(7, 7, 2, 2);
      break;
    case 1: // flask
      f(6, 1, 4, 1); f(7, 2, 2, 5); f(6, 7, 4, 1); f(5, 8, 6, 1); f(4, 9, 8, 1); f(3, 10, 10, 4);
      break;
    case 2: // thermometer
      f(7, 1, 2, 10); f(6, 11, 4, 4); f(10, 3, 2, 1); f(10, 6, 2, 1); f(10, 9, 2, 1);
      break;
    case 3: // falling apple
      f(6, 1, 4, 4); f(5, 2, 6, 2); f(8, 0, 1, 1); f(7, 7, 2, 5); f(5, 11, 6, 1); f(6, 12, 4, 1); f(7, 13, 2, 1);
      break;
    case 4: // neutron and a cup
      f(2, 4, 4, 4); f(8, 7, 6, 7); f(14, 9, 2, 3); f(9, 4, 1, 2); f(12, 3, 1, 3);
      break;
    default: // a book that will not come down
      f(3, 3, 10, 6); f(8, 3, 1, 6); f(2, 12, 2, 1); f(6, 13, 2, 1); f(10, 12, 2, 1); f(13, 13, 1, 1);
      break;
  }
}

function posterArt(which: number): Ctx {
  // The picture on an eye poster, below where its eyes go. 40 x 52 art px.
  const g = blank(40, 52);
  if (which === 0) {
    ring(g, C.goldLo, 20, 26, 17, 7, 0.6, 2.4);
    ring(g, C.goldLo, 20, 26, 17, 7, -0.6, 2.4);
    ring(g, C.gold, 20, 26, 17, 7, 0.6, 1.2);
    ring(g, C.gold, 20, 26, 17, 7, -0.6, 1.2);
    ell(g, C.nucC, 20, 26, 5, 5);
    ell(g, C.nucA, 19, 25, 3.4, 3.4);
  } else {
    px(g, C.glass, 16, 6, 8, 12);
    poly(g, C.glass, [[15, 17], [25, 17], [34, 46], [6, 46]]);
    poly(g, C.purple, [[13, 26], [27, 26], [33, 46], [7, 46]]);
    px(g, C.purpleHi, 12, 32, 2, 10);
    outline(g, C.steelDark);
  }
  return g;
}

export function drawDecor(ctx: Ctx, level: Level, gags: GagState, words: ScreenWords, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const h = 1 / ART; // one art pixel, for fine edges

  // Joke of the Day board: a whiteboard in a metal frame.
  {
    const b = d.jokeBoard;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 2 - h, b.y - 2 - h, b.w + 4 + 1, b.h + 4 + 1);
      rect(ctx, C.steel, x - 2, b.y - 2, b.w + 4, b.h + 4);
      rect(ctx, C.steelHi, x - 2, b.y - 2, b.w + 4, 1);
      rect(ctx, C.white, x, b.y, b.w, b.h);
      rect(ctx, C.paper, x, b.y + b.h - 4, b.w, 4);
      rect(ctx, C.inkRed, x + 6, b.y + 6, 40, 3); // heading
      rect(ctx, C.inkRed, x + 6, b.y + 11, 26, 1);
      // The joke itself as marker lines; their lengths change with the joke.
      const lens = [[58, 44, 50], [62, 36, 54], [48, 60, 30], [40, 56, 46], [60, 52, 22], [52, 40, 58]][gags.joke % 6]!;
      for (let i = 0; i < 3; i++) rect(ctx, C.ink, x + 6, b.y + 20 + i * 8, Math.min(lens[i]!, b.w - 30), 2);
      doodle(ctx, gags.joke, x + b.w - 22, b.y + 38);
      rect(ctx, C.ink, x + 6, b.y + 46, 18, 2);
      // Marker tray.
      rect(ctx, C.outline, x + 8 - h, b.y + b.h + 2 - h, b.w - 16 + 1, 3 + 1);
      rect(ctx, C.steelLo, x + 8, b.y + b.h + 2, b.w - 16, 3);
      rect(ctx, C.inkRed, x + 14, b.y + b.h, 8, 2);
      rect(ctx, C.shirt, x + 26, b.y + b.h, 8, 2);
    }
  }

  // The atom poster and the flask poster, which roll their eyes at the joke.
  {
    const k = eyeRollProgress(gags);
    const rolling = gags.jokeT >= frames(GAG.eyeRollDelay) && k < 1;
    // Pupils sweep up and over, then drop back.
    const sweep = rolling ? { x: Math.round(-Math.cos(Math.min(1, k * 1.4) * Math.PI) * 1.5), y: k < 0.72 ? -1 : 0 } : null;
    d.eyePosters.forEach((p, i) => {
      const x = p.x - camX;
      if (!on(x, p.w)) return;
      rect(ctx, C.outline, x - h, p.y - h, p.w + 1, p.h + 1);
      rect(ctx, i === 0 ? B.posterA : B.posterB, x, p.y, p.w, p.h);
      rect(ctx, C.white, x, p.y, p.w, 1);
      const cx = Math.round(x + p.w / 2);
      put(ctx, sprite(`poster${i}`, () => posterArt(i)), cx - 10, p.y + 19);
      // By default they look toward the board between them.
      eyes(ctx, cx, p.y + 10, 5, sweep ?? { x: i === 0 ? 1 : -1, y: 0 });
      if (rolling) rect(ctx, C.outline, cx - 4, p.y + 16.5, 8, 1); // flat, unimpressed mouth
    });
  }

  // Friday candy jar, standing on the back counter.
  {
    const x = d.candyJar.x - camX;
    if (on(x - 10, 20)) put(ctx, sprite('jar', jarSprite), x - 9, d.candyJar.y - 21.5);
  }

  // Red square pennant with a geometric snowflake.
  {
    const x = d.pennant.x - camX;
    const y = d.pennant.y;
    if (on(x - 14, 28)) {
      rect(ctx, C.steelLo, x - 14, y, 28, 1);
      rect(ctx, C.outline, x - 11 - h, y + 2 - h, 22 + 1, 22 + 1);
      rect(ctx, B.pennant, x - 11, y + 2, 22, 22);
      ctx.fillStyle = C.white;
      ctx.fillRect(x - 1, y + 5, 2, 16);
      ctx.fillRect(x - 8, y + 12, 16, 2);
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(x - 6 + i * 2 + (i > 1 ? 1 : 0), y + 7 + i * 2 + (i > 1 ? 1 : 0), 2, 2);
        ctx.fillRect(x + 4 - i * 2 - (i > 1 ? 1 : 0), y + 7 + i * 2 + (i > 1 ? 1 : 0), 2, 2);
      }
    }
  }

  // BRAIN BREAK sign by the first place to wait: a pause mark on a plain card.
  {
    const b = d.brainBreak;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - h, b.y - h, b.w + 1, b.h + 1);
      rect(ctx, B.posterB, x, b.y, b.w, b.h);
      rect(ctx, C.white, x, b.y, b.w, 1);
      rect(ctx, C.winFrame, x + 6, b.y + 5, 5, 12);
      rect(ctx, C.winFrame, x + 15, b.y + 5, 5, 12);
      drawText(ctx, words.brainBreak[0], x + 26, b.y + 4, C.winFrame);
      drawText(ctx, words.brainBreak[1], x + 26, b.y + 15, C.winFrame);
    }
  }

  // Framed black belt.
  {
    const b = d.blackBelt;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 2 - h, b.y - 2 - h, b.w + 4 + 1, b.h + 4 + 1);
      rect(ctx, C.woodLo, x - 2, b.y - 2, b.w + 4, b.h + 4);
      rect(ctx, C.woodHi, x - 2, b.y - 2, b.w + 4, 1);
      rect(ctx, C.paper, x, b.y, b.w, b.h);
      // The belt runs edge to edge, tied in the middle, tails hanging apart.
      const mx = Math.round(x + b.w / 2);
      rect(ctx, C.shoe, x, b.y + 9, b.w, 5);
      rect(ctx, C.shoe, mx - 3, b.y + 8, 6, 7);
      for (let i = 0; i < 6; i++) {
        rect(ctx, C.shoe, mx - 4 - i * 2, b.y + 15 + i * 2, 4, 2);
        rect(ctx, C.shoe, mx + i * 2, b.y + 15 + i * 2, 4, 2);
      }
      for (let i = 0; i < 5; i++) rect(ctx, C.gold, x + 4 + i * 2, b.y + 10, 1, 3); // five stripes: 5th dan
    }
  }

  // Pull-down projector screen: NO SIGNAL until the autofocus finds a head.
  {
    const b = d.screen;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 3, b.y - 6, b.w + 6, 6);
      rect(ctx, C.steel, x - 2.5, b.y - 5.5, b.w + 5, 5);
      rect(ctx, C.steelHi, x - 2.5, b.y - 5.5, b.w + 5, 1);
      rect(ctx, C.outline, x - h, b.y, b.w + 1, b.h + h);
      rect(ctx, B.screen, x, b.y, b.w, b.h);
      rect(ctx, B.screenShade, x, b.y + b.h - 3, b.w, 3);
      rect(ctx, C.steelLo, x + b.w / 2 - 1, b.y + b.h + h, 2, 5);
      const pxl = x + 6;
      const py = b.y + 6;
      const pw = b.w - 12;
      const ph = b.h - 12;
      if (gags.scalp === 'focus' || gags.scalp === 'found') {
        rect(ctx, C.outline, pxl - h, py - h, pw + 1, ph + 1);
        rect(ctx, C.osd, pxl, py, pw, ph);
        rect(ctx, C.osdBar, pxl, py, pw, 4);
        // The readout runs the full width, so the longer Spanish word fits; the close-up sits under it.
        drawText(ctx, words.autofocus, pxl + Math.floor((pw - textWidth(words.autofocus)) / 2), py + 6, C.osdAmber);
        // A close-up of the top of his head, with focus brackets closing in.
        const hx = pxl + 12;
        const hy = py + 22;
        rect(ctx, C.skin, hx, hy + 6, 34, py + ph - (hy + 6));
        rect(ctx, C.skin, hx + 4, hy + 2, 26, 4);
        rect(ctx, C.skin, hx + 10, hy, 14, 2);
        rect(ctx, C.skinHi, hx + 8, hy + 3, 12, 3);
        const found = gags.scalp === 'found';
        const gap = found ? 0 : Math.round((1 - gags.scalpT / frames(GAG.focusTime)) * 6) + ((gags.scalpT >> 2) & 1);
        ctx.fillStyle = found ? C.osdGreen : C.osdAmber;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const bx = hx + 17 + sx * (20 + gap);
          const by = hy + 11 + sy * (10 + gap);
          ctx.fillRect(bx - (sx > 0 ? 5 : 0), by, 6, 2);
          ctx.fillRect(bx, by - (sy > 0 ? 5 : 0), 2, 6);
        }
        if (found) {
          // The shine.
          rect(ctx, C.white, hx + 12, hy + 3, 4, 1);
          rect(ctx, C.white, hx + 13, hy + 1, 2, 5);
        }
        const tx = pxl + 56;
        drawText(ctx, '>', tx, py + 30, found ? C.osdGreen : C.osdAmber);
        if (found) drawText(ctx, words.scalp, tx + 8, py + 30, C.osdGreen);
      } else {
        drawOsd(ctx, pxl, py, pw, ph, 'error', words.noSignal, 2);
      }
    }
  }
}

/** The framed blue panel every projector message uses, so NO SIGNAL, INPUT? and SIGNAL OK read as one family. */
export function drawOsd(ctx: Ctx, x: number, y: number, w: number, h: number, kind: 'error' | 'ok', text: string, scale: number): void {
  rect(ctx, C.outline, x - 0.5, y - 0.5, w + 1, h + 1);
  rect(ctx, C.osd, x, y, w, h);
  rect(ctx, C.osdBar, x, y, w, Math.max(2, scale * 2));
  const color = kind === 'ok' ? C.osdGreen : C.osdAmber;
  const tw = textWidth(text, scale) + (kind === 'ok' ? 7 * scale : 0);
  const tx = Math.round(x + (w - tw) / 2);
  const ty = Math.round(y + (h - 7 * scale) / 2) + scale;
  drawText(ctx, text, tx, ty, color, scale);
  if (kind === 'ok') drawText(ctx, '✓', tx + tw - 5 * scale, ty, color, scale);
}

/**
 * Where a stopped cart's screen is drawn, outline included: centred over the
 * cart, then slid sideways until it is clear of any furniture beside it, so
 * it never covers the edge of something that can be stood on. `cartX` is the
 * cart's left edge; use the same units (world or view px) for everything.
 */
export function cartOsdRect(solids: readonly Rect[], cartX: number, cartW: number, cartTop: number, text: string): Rect {
  const w = textWidth(text) + 10;
  const r = { x: Math.round(cartX + cartW / 2 - w / 2), y: cartTop - 20, w, h: 19 };
  const mid = cartX + cartW / 2;
  for (let pass = 0; pass < 2; pass++) {
    for (const s of solids) {
      const gap = 2;
      if (r.y >= s.y + s.h || r.y + r.h <= s.y) continue;
      if (r.x >= s.x + s.w + gap || r.x + r.w <= s.x - gap) continue;
      r.x = s.x + s.w / 2 > mid ? s.x - gap - r.w : s.x + s.w + gap;
    }
  }
  return r;
}

/** The screen itself. `left` is the left edge of its outline, from cartOsdRect; `bottom` is 2 px above the cart. */
export function drawCartOsd(ctx: Ctx, left: number, bottom: number, text: string, pips: number): void {
  const w = textWidth(text) + 8;
  const x = left + 1;
  const y = bottom - 17;
  rect(ctx, C.outline, x - 1, y - 1, w + 2, 19);
  rect(ctx, C.osd, x, y, w, 17);
  rect(ctx, C.osdBar, x, y, w, 6);
  for (let i = 0; i < pips; i++) rect(ctx, C.chalk, x + 3 + i * 6, y + 1, 4, 4);
  drawText(ctx, text, x + 4, y + 8, C.osdAmber);
}

/** SIGNAL OK with the Friday candy jar slide, for the exit scene. */
export function drawOkSlide(ctx: Ctx, x: number, y: number, w: number, h: number, text: string): void {
  rect(ctx, C.outline, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, C.osd, x, y, w, h);
  rect(ctx, C.osdBar, x, y, w, 4);
  drawTextCentred(ctx, text, x + w / 2 - 22, y + Math.round((h - 14) / 2) + 2, C.osdGreen, 2);
  drawText(ctx, '✓', Math.round(x + w / 2 - 22 + textWidth(text, 2) / 2 + 4), y + Math.round((h - 14) / 2) + 2, C.osdGreen, 2);
  // The slide: the candy jar.
  put(ctx, sprite('jar', jarSprite), x + w - 30, y + h - 30);
}
