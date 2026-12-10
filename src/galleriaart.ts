// The galleria: one tall limestone atrium under a glass roof, a gallery with
// steel balcony rails, and the concourse under it. The stonework, glazing,
// lifts, pulleys, bleachers, Cardboard Champion, bench, check-in stand, exit
// doors and wall fittings are the Level 3 sprite pack's frames, as shipped.
// What the pack has no art for is drawn in code here, in the pack's colours:
// the piers and the masonry block, the planters, the Brassman's empty
// pedestal, the GYMNASIUM entrance, the hanging cafeteria signs, the doorway
// the statue ducks through, and the fading tear. All of it is original art for
// the fictional Fair Verona High School.
//
// Everything is drawn in world height: render.ts has already shifted the canvas
// by the camera's height, so y = level.floorY is the concourse floor wherever
// the view is. Across, callers pass the camera and positions are on screen.

import { brassman, BRASS } from './brass';
import { drawText, drawTextCentred, textWidth } from './font';
import { GALLERIA_WORDS, GAL_BENCH } from './galleria';
import type { Level, Solid } from './level';
import { pack, type PackId } from './pack';
import { C, rect, type Ctx } from './palette';
import { blank, poly, put1, sprite, wash, type Sprite } from './pix';
import { drawStaticArt, staticWalk } from './staticart';
import { ledgeFrames, type LedgeState, type LiftState } from './sim';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;

/** The pack's colours, for the pieces drawn in code. */
export const S = {
  wall: '#ad9880',
  wallHi: '#b9a389',
  wallLo: '#9f8b76',
  wallDark: '#7c6a59',
  pale: '#d3bf9c', // dressed stone: the pedestal, capitals and sills
  rim: '#f3d9ab', // the pack's landing edge
  rimLo: '#e2cbaa',
  wood: '#9e5b32',
  woodLo: '#50352c',
  ink: '#29282a',
  steel: '#465057',
  steelHi: '#879395',
  rope: '#947852',
  ropeHi: '#cfae70',
  dark: '#3d4250', // the inside of a doorway
  darkLo: '#2b2f3a',
  darkHi: '#565c6c',
  shade: 'rgba(30, 24, 32, 0.22)',
  ground: 'rgba(40, 24, 16, 0.28)',
  lift: 'rgba(255, 240, 214, 0.2)', // a wash that lifts solid stone off the wall behind it
} as const;

/**
 * Where each pack frame sits on its world position: the offset from the
 * frame's top-left to the point named. From the pack's manifest.
 */
export const GAL_ANCHOR = {
  lift: { x: 4, y: 21 }, // left end of the landing edge
  pulley: { x: 22, y: 3, exits: [10, 33], exitY: 19 }, // where the rope leaves each wheel
  rope: { x: 2 },
  bleacher: { x: 11, y: 9 }, // the wall mount, at the height of the landing edge
  champion: { x: 36, y: 66 }, // the middle of its foot
  pipe: { x: 46, y: 22 }, // where the drip forms
  drip: { x: 4, y: 10 },
  splash: { x: 13, y: 13 },
  pendulum: { x: 12, y: 20 },
  bench: { y: 3 }, // rows above the seat
  checkpoint: { x: 16, y: 46 },
  exit: { x: 31, y: 72 },
  speaker: { x: 14, y: 11 },
  plaque: { x: 17, y: 14 },
} as const;

/** How fast the statue walks the far gallery, in px per step. It lumbers. */
export const BRASS_STEP = 0.6;
/** The statue on the far gallery is drawn at this scale: a little taller than a doorway is not. */
const BRASS_SCALE = 1.5;
/** The roof truss is this deep. */
const ROOF = 30;
/** The upper storey's glazing: two panes high, under the truss. */
const BAND = 192;
/** A bay of the upper wall: a limestone pier, then glass. */
const BAY = 256;
const PIER = 64;
/** The pulleys hang this far above the gallery floor. */
const PULLEY_UP = 124;
/** The pipe drips from this far above the Champion's foot. */
const DRIP_UP = 98;
const CROWN_UP = 64; // where the drip lands
const DRIP_FRAMES = 22; // how long it falls
const SIGN_UP = 118; // top of a hanging sign, above the gallery floor
/** Windows along the entry concourse: the left edge of each, in px. */
const LOW_WINDOWS = [112, 368, 624, 880, 1392];
const LOW_WINDOW_UP = 184; // top of one, above the concourse floor

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/**
 * Fill x..x+w, y..y+h with a repeating frame whose pattern starts at (ox, oy).
 * Only what is in view is drawn.
 */
function tile(ctx: Ctx, s: Sprite, x: number, y: number, w: number, h: number, ox: number, oy: number, camY: number): void {
  const x0 = Math.max(x, 0);
  const x1 = Math.min(x + w, W);
  const y0 = Math.max(y, camY);
  const y1 = Math.min(y + h, camY + VIEW.height);
  if (x1 <= x0 || y1 <= y0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  for (let ty = y0 - wrap(y0 - oy, s.height); ty < y1; ty += s.height) {
    for (let tx = x0 - wrap(x0 - ox, s.width); tx < x1; tx += s.width) put1(ctx, s, tx, ty);
  }
  ctx.restore();
}

// ---- Pieces drawn in code -----------------------------------------------------------

/** A hanging sign to the cafeteria, in both languages. 70 x 24. */
function waySign(): Sprite {
  return sprite('gal:sign', () => {
    const g = blank(70, 24);
    rect(g, S.ink, 0, 0, 70, 24);
    rect(g, C.signBrown, 1, 1, 68, 22);
    rect(g, S.wood, 1, 1, 68, 1);
    drawTextCentred(g, GALLERIA_WORDS.signs[0], 35, 4, C.signText);
    drawTextCentred(g, GALLERIA_WORDS.signs[1], 35, 13, C.signTextLo);
    return g;
  });
}

/** The GYMNASIUM entrance, seen down a passage: an arch, a receding hall, and far doors under their sign. 96 x 120. */
function gymEntrance(): Sprite {
  return sprite('gal:gym', () => {
    const g = blank(96, 120);
    const r = 40;
    for (let y = 22; y < 120; y++) {
      const yy = y - 22;
      const half = yy < r ? Math.floor(Math.sqrt(r * r - (r - yy) * (r - yy))) : r;
      rect(g, S.ink, 48 - half, y, half * 2, 1);
      if (half > 1) rect(g, S.pale, 48 - half + 1, y, half * 2 - 2, 1);
      if (half > 5) rect(g, S.darkHi, 48 - half + 5, y, half * 2 - 10, 1);
    }
    // The passage narrows toward the doors.
    rect(g, S.dark, 20, 50, 56, 62);
    rect(g, S.darkLo, 30, 62, 36, 44);
    rect(g, S.darkHi, 13, 112, 70, 8);
    rect(g, S.dark, 20, 106, 56, 6);
    // Far doors, with light in their windows.
    rect(g, C.walnutLo, 35, 70, 26, 36);
    rect(g, C.walnut, 36, 71, 11, 35);
    rect(g, C.walnut, 49, 71, 11, 35);
    rect(g, C.lamp, 38, 74, 7, 9);
    rect(g, C.lamp, 51, 74, 7, 9);
    // The sign over the arch, in both languages.
    rect(g, S.ink, 13, 0, 70, 22);
    rect(g, C.signBrown, 14, 1, 68, 20);
    rect(g, S.wood, 14, 1, 68, 1);
    drawTextCentred(g, GALLERIA_WORDS.gym[0], 48, 3, C.signText);
    drawTextCentred(g, GALLERIA_WORDS.gym[1], 48, 12, C.signTextLo);
    return g;
  });
}

/** The fading tear: a ragged slit of violet light, in one of three sizes (0 is widest). */
function tear(size: number): Sprite {
  return sprite(`gal:tear:${size}`, () => {
    const g = blank(22, 46);
    const widths = [1, 2, 2, 4, 3, 5, 4, 6, 7, 5, 6, 8, 6, 7, 5, 6, 4, 5, 3, 4, 2, 2, 1];
    for (let i = 0; i < widths.length; i++) {
      const half = Math.max(1, widths[i]! - size * 2); // tearHalf() is this for the middle row
      const lean = i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0;
      rect(g, C.violetLo, 11 - half - 1 + lean, i * 2, half * 2 + 2, 2);
      rect(g, C.violet, 11 - half + lean, i * 2, half * 2, 2);
      if (half > 2) rect(g, C.violetHi, 11 - half + 2 + lean, i * 2, half * 2 - 4, 2);
    }
    return g;
  });
}

/** A stone sill under a run of glass. */
function sill(ctx: Ctx, x: number, y: number, w: number): void {
  rect(ctx, S.ink, x - 3, y, w + 6, 5);
  rect(ctx, S.pale, x - 2, y + 1, w + 4, 3);
  rect(ctx, S.rim, x - 2, y + 1, w + 4, 1);
}

// ---- The room -------------------------------------------------------------------

/** The distant limestone is pale under the skylights. */
function litLimestone(): Sprite {
  return sprite('gal:lit-limestone', () => {
    const stone = pack('limestone-wall');
    const g = blank(stone.width, stone.height);
    g.drawImage(stone, 0, 0);
    wash(g, '#e8dfc9', 0.59);
    return g;
  });
}

function roofBrace(): Sprite {
  return sprite('gal:roof-brace', () => {
    const g = blank(112, 78);
    poly(g, '#c9c2b3', [[0, 75], [10, 48], [23, 30], [48, 12], [82, 1], [112, 0], [112, 5], [83, 7], [51, 18], [27, 35], [14, 53], [7, 78]]);
    poly(g, '#f4efe1', [[3, 70], [12, 47], [25, 29], [47, 13], [82, 1], [112, 0], [112, 3], [83, 4], [49, 16], [27, 32], [15, 49], [6, 72]]);
    return g;
  });
}

/** Cream steel supports continue from the trusses down to the concourse. */
function concoursePiers(ctx: Ctx, camX: number, top: number, floorY: number): void {
  const spacing = 256;
  const light = '#ebe6d8';
  const brace = roofBrace();
  for (let x = 60 - wrap(camX, spacing) - spacing; x < W + brace.width; x += spacing) {
    put1(ctx, brace, x + 4, top);
    put1(ctx, brace, x + 7 - brace.width, top, true);
    rect(ctx, '#b8b0a1', x, top + 48, 12, floorY - top - 48);
    rect(ctx, light, x + 2, top + 48, 6, floorY - top - 48);
    rect(ctx, '#d0c8b8', x - 4, floorY - 12, 20, 12);
    rect(ctx, light, x - 4, floorY - 12, 20, 2);
  }
}

/** The back wall: stone, glass, roof, rails, signs and fittings. `brass` is how many steps the statue has been walking, -1 before it is seen. */
export function drawGalleriaWall(ctx: Ctx, level: Level, camX: number, camY: number, tick: number, brass: number): void {
  const d = level.galleria;
  if (!d) return;
  const G = d.gallery;
  const floorY = level.floorY;
  const top = level.top;
  const glass = pack('curtain-wall');
  const bandTop = top + ROOF;

  // Limestone from the roof to under the floor.
  tile(ctx, litLimestone(), 0, camY, W, VIEW.height, -camX, 0, camY);

  // The upper storey: bays of glass between limestone piers.
  if (camY < bandTop + BAND + 6) {
    for (let k = Math.floor(camX / BAY) - 1; k * BAY < camX + W; k++) {
      const x = k * BAY + PIER - camX;
      tile(ctx, glass, x, bandTop, BAY - PIER, BAND, x, bandTop, camY);
      sill(ctx, x, bandTop + BAND, BAY - PIER);
    }
  }
  // Each well is glazed from the roof to the concourse, like the atrium it is.
  for (const well of d.wells) {
    const x = well.x - camX;
    if (on(x, well.w)) tile(ctx, glass, x, bandTop, well.w, floorY - bandTop, x, bandTop, camY);
  }
  // The roof truss, the length of the room.
  tile(ctx, pack('skylight-truss'), 0, top, W, ROOF, -camX, top, camY);
  // The pack's scenic strip tops the middle of the atrium: skylights, clerestory windows, steel.
  {
    const strip = pack('galleria-upper');
    const x = d.upper - camX;
    if (on(x, strip.width) && camY < top + strip.height) put1(ctx, strip, x, top);
  }

  // Windows along the entry concourse.
  for (const wx of LOW_WINDOWS) {
    const x = wx - camX;
    if (!on(x, 96)) continue;
    put1(ctx, glass, x, floorY - LOW_WINDOW_UP);
    rect(ctx, S.ink, x - 1, floorY - LOW_WINDOW_UP - 1, 98, 1);
    sill(ctx, x, floorY - LOW_WINDOW_UP + 96, 96);
  }

  concoursePiers(ctx, camX, bandTop, floorY);

  // Where a gallery is overhead, the concourse wall is in its shade.
  for (const r of d.rails) {
    const x0 = Math.max(0, r.x - camX);
    const x1 = Math.min(W, r.x + r.w - camX);
    if (x1 > x0) rect(ctx, S.shade, x0, G + 12, x1 - x0, floorY - G - 12);
  }

  // The GYMNASIUM entrance, down a passage off the concourse.
  {
    const gym = gymEntrance();
    const x = d.gym - camX - gym.width / 2;
    if (on(x, gym.width)) put1(ctx, gym, x, floorY - gym.height);
  }

  // The doorway on the far gallery that the statue ducks through, and the statue on its way there.
  {
    const x = d.brass.to - camX;
    if (on(x - 8, 60)) {
      rect(ctx, S.ink, x - 4, G - 63, 48, 63);
      rect(ctx, S.pale, x - 3, G - 62, 46, 62);
      rect(ctx, S.rim, x - 3, G - 62, 46, 1);
      rect(ctx, S.darkLo, x + 2, G - 57, 36, 57);
      rect(ctx, S.dark, x + 2, G - 57, 5, 57);
    }
    if (brass >= 0) {
      const bx = d.brass.from + brass * BRASS_STEP;
      const height = 34 * BRASS_SCALE;
      const wide = height;
      if (bx < d.brass.to + 38 && on(bx - camX, wide)) {
        // Past the jamb he is inside: only what is still in the opening shows.
        ctx.save();
        ctx.beginPath();
        ctx.rect(-8, G - 80, x + 38 + 8, 80);
        ctx.clip();
        brassman(ctx, bx - camX, G - (Math.floor(tick / 14) % 2), height, true);
        ctx.restore();
      }
    }
  }

  // The pack's guardrail along the back of every gallery, behind everything in play.
  const rail = pack('balcony-guardrail');
  for (const r of d.rails) tile(ctx, rail, r.x - camX, G - rail.height, r.w, rail.height, r.x - camX, G - rail.height, camY);

  // Wall fittings: PA speakers, the KEEP DRY plaque beside the Champion.
  for (const sx of d.speakers) {
    const x = sx - camX - GAL_ANCHOR.speaker.x;
    if (on(x, 28)) put1(ctx, pack('pa-speaker'), x, G - 60 - GAL_ANCHOR.speaker.y);
  }
  {
    const x = d.plaque - camX - GAL_ANCHOR.plaque.x;
    if (on(x, 34)) put1(ctx, pack('keep-dry-plaque'), x, G - 42 - GAL_ANCHOR.plaque.y);
  }

  // Hanging signs to the cafeteria, over the gallery.
  for (const centre of d.signs) {
    const x = centre - camX - 35;
    if (!on(x, 70)) continue;
    rect(ctx, S.ink, x + 8, G - SIGN_UP - 30, 1, 30);
    rect(ctx, S.ink, x + 61, G - SIGN_UP - 30, 1, 30);
    put1(ctx, waySign(), x, G - SIGN_UP);
  }

  // The tear by the cafeteria doors, and the small Staticling that cannot fit through it.
  {
    const x = d.tear.x - camX;
    if (on(x - 40, 80)) drawTear(ctx, x, d.tear.y, G, tick, 1);
  }
}

/** The concourse floor: the pack's landing edge the length of the room, and the footing under it. */
export function drawGalleriaFloor(ctx: Ctx, level: Level, camX: number, camY: number): void {
  const floorY = level.floorY;
  if (camY + VIEW.height <= floorY) return;
  rect(ctx, 'rgba(30, 24, 32, 0.3)', 0, floorY + 12, W, VIEW.height);
  tile(ctx, pack('balcony-edge'), 0, floorY, W, 12, -camX, floorY, camY);
}

/**
 * The fading tear, centred on (x, y), with the small Staticling at the foot of
 * it on `floorY`. It shrinks in slow steps and the Staticling keeps trying:
 * a run-up, a push, a bounce back. Nothing flashes.
 */
export function drawTear(ctx: Ctx, x: number, y: number, floorY: number, tick: number, scale: number): void {
  const size = tearSize(tick);
  const t = tear(size);
  put1(ctx, t, x - (t.width * scale) / 2, y - (t.height * scale) / 2, false, scale);
  const { reach, lift, pressed, running } = tearTry(tick);
  const small = 0.75 * scale;
  const sw = 24; // the Staticling's width and height as it is drawn here, before scaling
  const sh = 20;
  // From its resting spot to pressed against the tear: its right side a little way into the opening, level with the middle.
  const restRight = x - TEAR_REST * scale;
  const pressRight = x - (tearHalf(size) - TEAR_PRESS) * scale;
  const right = restRight + (pressRight - restRight) * reach + (pressed && Math.floor(tick / 6) % 2 === 0 ? scale : 0);
  const pressFeet = y + (sh * small) / 2;
  const hop = running ? Math.abs(Math.sin(tick * 0.19)) * 3 * scale : 0;
  drawStaticArt(ctx, staticWalk(tick), right - (sw * small) / 2, floorY - (floorY - pressFeet) * lift - hop, false, small);
}

/** The tear shrinks a step with every try: 0, 1, 2 and round again. */
export const tearSize = (tick: number): number => Math.floor(tick / TEAR_TRY) % 3;
/** Half the width of the opening at its middle, in px at scale 1, at each size. */
export const tearHalf = (size: number): number => Math.max(1, 8 - size * 2);
const TEAR_TRY = 150; // steps for one try: two and a half seconds
/** How far left of the tear's centre the Staticling rests, and how far into the opening its side goes at the top of a try, px at scale 1. */
export const TEAR_REST = 30;
export const TEAR_PRESS = 3;

/**
 * One try at the tear: a run-up along the floor, a leap up to it, a moment
 * pressed against the opening, and a drop back to where it started.
 * `reach` and `lift` go from 0 at rest to 1 at the tear.
 */
export function tearTry(tick: number): { reach: number; lift: number; pressed: boolean; running: boolean } {
  const k = (tick % TEAR_TRY) / TEAR_TRY;
  if (k < 0.3) return { reach: (k / 0.3) * 0.45, lift: 0, pressed: false, running: true };
  if (k < 0.45) {
    const u = (k - 0.3) / 0.15;
    return { reach: 0.45 + u * 0.55, lift: Math.sin((u * Math.PI) / 2), pressed: false, running: false };
  }
  if (k < 0.62) return { reach: 1, lift: 1, pressed: true, running: false };
  if (k < 0.8) {
    const u = (k - 0.62) / 0.18;
    return { reach: 1 - u, lift: 1 - u * u, pressed: false, running: false };
  }
  return { reach: 0, lift: 0, pressed: false, running: false };
}

// ---- Things in play -----------------------------------------------------------------

export function drawGalleriaPedestal(ctx: Ctx, x: number, y: number, w: number, h: number, empty: boolean): void {
  rect(ctx, S.ground, x - 2, y + h - 1, w + 4, 3);
  rect(ctx, S.ink, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, S.wallHi, x, y, w, h);
  rect(ctx, S.pale, x + 3, y + 5, w - 6, h - 10);
  // Cap and base.
  rect(ctx, S.pale, x, y, w, 5);
  rect(ctx, S.rim, x, y, w, 2);
  rect(ctx, S.wallDark, x, y + 5, w, 1);
  rect(ctx, S.rim, x, y + h - 5, w, 1);
  rect(ctx, S.wallDark, x, y + h - 1, w, 1);
  // The plaque. Its subject is elsewhere.
  const [a, b] = GALLERIA_WORDS.plaque;
  const pw = Math.max(textWidth(a), textWidth(b)) + 6;
  const px = Math.round(x + w / 2 - pw / 2);
  rect(ctx, S.ink, px - 1, y + 7, pw + 2, 20);
  rect(ctx, BRASS.mid, px, y + 8, pw, 18);
  rect(ctx, BRASS.light, px, y + 8, pw, 1);
  drawTextCentred(ctx, a, x + w / 2, y + 10, S.ink);
  drawTextCentred(ctx, b, x + w / 2, y + 18, S.ink);
  if (!empty) return;
  // Two sheared bolts where the boots were.
  for (const bx of [x + 16, x + w - 22]) {
    rect(ctx, S.ink, bx - 1, y - 3, 8, 3);
    rect(ctx, BRASS.dark, bx, y - 2, 6, 2);
    rect(ctx, BRASS.light, bx + 1, y - 2, 2, 1);
  }
}

/** Decks, piers, the masonry block, planters, the pedestal and benches. */
export function drawGalleriaSolid(ctx: Ctx, s: Solid, level: Level, camX: number, camY: number): void {
  const x = s.x - camX;
  if (!on(x - 8, s.w + 16)) return;
  const d = level.galleria;
  const edge = pack('balcony-edge');
  switch (s.kind) {
    case 'bench': {
      rect(ctx, S.ground, x - 2, s.y + s.h - 1, s.w + 4, 3);
      // The pack's bench: its seat is the solid, one column in and three rows down.
      put1(ctx, pack('galleria-bench'), x - GAL_BENCH.inset, s.y - GAL_ANCHOR.bench.y);
      return;
    }
    case 'deck': {
      if (s.w < 20 * VIEW.tile) {
        // A landing. A maintenance landing hangs from the roof; the one in the well stands on legs; a shelf has brackets.
        if (s.id.startsWith('K')) {
          for (const hx of [x + 6, x + s.w - 8]) {
            rect(ctx, S.ink, hx - 1, level.top + ROOF - 2, 4, s.y - level.top - ROOF + 2);
            rect(ctx, S.steelHi, hx, level.top + ROOF - 2, 1, s.y - level.top - ROOF + 2);
            rect(ctx, S.steel, hx + 1, level.top + ROOF - 2, 1, s.y - level.top - ROOF + 2);
          }
        } else if (d && s.y === d.gallery) {
          for (const lx of [x + 10, x + s.w - 15]) {
            rect(ctx, S.ink, lx - 1, s.y + s.h, 7, level.floorY - s.y - s.h);
            rect(ctx, S.steel, lx, s.y + s.h, 5, level.floorY - s.y - s.h);
            rect(ctx, S.steelHi, lx, s.y + s.h, 1, level.floorY - s.y - s.h);
          }
          rect(ctx, S.ink, x + 15, s.y + s.h + 40, s.w - 30, 4);
          rect(ctx, S.steel, x + 15, s.y + s.h + 41, s.w - 30, 2);
        } else {
          for (const bx of [x + 8, x + s.w - 13]) {
            rect(ctx, S.ink, bx - 1, s.y + s.h, 6, 8);
            rect(ctx, S.steel, bx, s.y + s.h, 4, 7);
            rect(ctx, S.steelHi, bx, s.y + s.h, 1, 7);
          }
        }
      }
      // The pack's landing edge, exactly as wide as the deck.
      tile(ctx, edge, x, s.y, s.w, s.h, x, s.y, camY);
      rect(ctx, S.ink, x, s.y + 1, 1, s.h - 1);
      rect(ctx, S.ink, x + s.w - 1, s.y + 1, 1, s.h - 1);
      rect(ctx, S.shade, x, s.y + s.h, s.w, 3);
      return;
    }
    case 'barrier': {
      // Solid stone: the wall's own blocks, washed lighter and edged so it stands off the wall behind.
      rect(ctx, S.ink, x - 1, s.y, s.w + 2, s.h);
      tile(ctx, pack('limestone-wall'), x, s.y, s.w, s.h, x, s.y, camY);
      rect(ctx, S.lift, x, s.y, s.w, s.h);
      rect(ctx, S.shade, x + s.w - 3, s.y, 3, s.h);
      if (s.w <= 2 * VIEW.tile) {
        // A pier: a capital under the gallery and a base on the floor.
        rect(ctx, S.ink, x - 4, s.y + 12, s.w + 8, 9);
        rect(ctx, S.pale, x - 3, s.y + 13, s.w + 6, 7);
        rect(ctx, S.rim, x - 3, s.y + 13, s.w + 6, 1);
        rect(ctx, S.wallLo, x - 3, s.y + 18, s.w + 6, 2);
        rect(ctx, S.ink, x - 4, s.y + s.h - 9, s.w + 8, 9);
        rect(ctx, S.pale, x - 3, s.y + s.h - 8, s.w + 6, 8);
        rect(ctx, S.rim, x - 3, s.y + s.h - 8, s.w + 6, 1);
        return;
      }
      // The block he lands on from the first lift: the same landing edge as every floor here.
      tile(ctx, edge, x, s.y, s.w, 12, x, s.y, camY);
      return;
    }
    case 'planter': {
      rect(ctx, S.ground, x - 2, s.y + s.h - 1, s.w + 4, 3);
      rect(ctx, S.ink, x - 1, s.y - 1, s.w + 2, s.h + 2);
      // A clipped box hedge in a stone trough. Its flat top is the surface.
      rect(ctx, C.leafB, x, s.y, s.w, 12);
      rect(ctx, S.rim, x, s.y, s.w, 1);
      rect(ctx, C.leafA, x, s.y + 1, s.w, 2);
      for (let i = 2; i < s.w - 2; i += 5) {
        rect(ctx, C.leafC, x + i, s.y + 5 + (i % 3), 2, 2);
        rect(ctx, C.leafA, x + i + 2, s.y + 7 - (i % 2), 1, 1);
      }
      rect(ctx, S.ink, x, s.y + 12, s.w, 1);
      rect(ctx, S.pale, x, s.y + 13, s.w, s.h - 13);
      rect(ctx, S.rim, x, s.y + 13, s.w, 2);
      rect(ctx, S.wallLo, x + 3, s.y + 18, s.w - 6, s.h - 24);
      rect(ctx, S.wallHi, x + 4, s.y + 19, s.w - 8, s.h - 26);
      rect(ctx, S.wallDark, x, s.y + s.h - 3, s.w, 3);
      return;
    }
    case 'pedestal':
      drawGalleriaPedestal(ctx, x, s.y, s.w, s.h, true);
      return;
    default:
      return;
  }
}

/**
 * The lifts. Each pair shares one rope: up from one platform, over its
 * pulley, across to the other pulley and down to the other platform, so one
 * is seen to rise as the other descends. The pulleys' gauges turn while it runs.
 */
export function drawLifts(ctx: Ctx, level: Level, lifts: readonly LiftState[], alpha: number, camX: number, camY: number, tick: number): void {
  const d = level.galleria;
  if (!d) return;
  const pulleyY = d.gallery - PULLEY_UP;
  const rope = pack('rope-repeat');
  const A = GAL_ANCHOR;
  const wheels = A.pulley.exits[1] - A.pulley.exits[0];
  for (let i = 0; i < level.lifts.length; i++) {
    const def = level.lifts[i]!;
    const ls = lifts[i]!;
    const x = def.x - camX;
    const cx = x + def.w / 2;
    const y = Math.round(ls.prevY + (ls.y - ls.prevY) * alpha);
    const j = level.lifts.findIndex((l) => l.id === def.pair);
    const other = j >= 0 ? level.lifts[j]! : def;
    const leftOfPair = def.x <= other.x;
    // The rope across to its partner, drawn once per pair.
    if (j > i) {
      const ocx = other.x + other.w / 2 - camX;
      const a = Math.min(cx, ocx) + wheels;
      const b = Math.max(cx, ocx) - wheels;
      if (b > a && on(a, b - a)) {
        rect(ctx, S.ink, a, pulleyY + 4, b - a, 4);
        rect(ctx, S.rope, a, pulleyY + 5, b - a, 2);
        rect(ctx, S.ropeHi, a, pulleyY + 5, b - a, 1);
      }
    }
    if (!on(x - 30, def.w + 60)) continue;
    // The rope down to the platform. Its weave travels with the platform.
    const from = pulleyY + A.pulley.exitY - A.pulley.y;
    const hook = y - A.lift.y + 1;
    tile(ctx, rope, cx - A.rope.x, from, rope.width, hook - from, cx - A.rope.x, hook, camY);
    // The pulley, with the wheel the rope runs over above the platform's middle.
    const moving = ls.phase === 'up' || ls.phase === 'down';
    const turn = moving ? Math.floor(tick / 6) % 3 : 0;
    const frame = `pulley-${(ls.phase === 'down' ? (3 - turn) % 3 : turn) as 0 | 1 | 2}` as const;
    put1(ctx, pack(frame), cx - A.pulley.exits[leftOfPair ? 0 : 1], pulleyY - A.pulley.y);
    // The platform: the pack's landing edge with its safety rail behind where he stands.
    put1(ctx, pack(ls.phase === 'up' ? 'lift-up' : ls.phase === 'down' ? 'lift-down' : 'lift-idle'), x - A.lift.x, y - A.lift.y);
  }
}

const BLEACHER_FRAMES: readonly PackId[] = ['bleacher-retracted', 'bleacher-cue', 'bleacher-mid', 'bleacher-extended', 'bleacher-mid'];
const CHAMPION_FRAMES: readonly PackId[] = ['champion-dry', 'champion-damp', 'champion-flop', 'champion-folded', 'champion-drying'];

/**
 * The ledges that come and go. A bleacher shows its cue before it slides out.
 * The Cardboard Champion stands under a leaking pipe: a drip falls, it goes
 * damp, flops, and folds flat, and its wings are a ledge until it dries.
 */
export function drawLedges(ctx: Ctx, level: Level, ledges: readonly LedgeState[], tune: Tunables, camX: number): void {
  const A = GAL_ANCHOR;
  for (let i = 0; i < level.ledges.length; i++) {
    const def = level.ledges[i]!;
    const ls = ledges[i]!;
    const x = def.x - camX;
    if (!on(x - 80, 160)) continue;
    if (def.kind === 'bleacher') {
      put1(ctx, pack(BLEACHER_FRAMES[ls.phase]!), x - A.bleacher.x, def.y - A.bleacher.y);
      continue;
    }
    rect(ctx, S.ground, x - 12, def.y - 1, 24, 3);
    put1(ctx, pack(CHAMPION_FRAMES[ls.phase]!), x - A.champion.x, def.y - A.champion.y);
    // The pipe, coming out of a flange on the wall above it.
    const py = def.y - DRIP_UP;
    rect(ctx, S.ink, x - A.pipe.x - 3, py - A.pipe.y, 5, 14);
    rect(ctx, S.steelHi, x - A.pipe.x - 2, py - A.pipe.y + 1, 3, 12);
    put1(ctx, pack('leaking-pipe'), x - A.pipe.x, py - A.pipe.y);
    // One drip at the end of each dry spell, and a splash on the crown as it goes damp.
    const dry = ledgeFrames(def, tune)[0]!;
    if (ls.phase === 0 && ls.t >= dry - DRIP_FRAMES) {
      const k = (ls.t - (dry - DRIP_FRAMES)) / DRIP_FRAMES;
      put1(ctx, pack('drip'), x - A.drip.x, py + Math.round(k * k * (DRIP_UP - CROWN_UP)) - A.drip.y);
    } else if (ls.phase === 1 && ls.t < 12) {
      put1(ctx, pack(`splash-${Math.floor(ls.t / 4) as 0 | 1 | 2}`), x - A.splash.x, def.y - CROWN_UP - A.splash.y);
    }
  }
}

/** The galleria's check-in stand, on the surface at `surfaceY`. Its screen shows a tick once it is set. */
export function drawGalleriaCheckpoint(ctx: Ctx, x: number, surfaceY: number, stamped: boolean): void {
  put1(ctx, pack(stamped ? 'gal-checkpoint-active' : 'gal-checkpoint-idle'), x - GAL_ANCHOR.checkpoint.x, surfaceY - GAL_ANCHOR.checkpoint.y);
}

/** The name board goes this far above the floor the doors stand on: over the lit exit sign. */
export const BOARD_UP = 112;

/** The pack's upper exit, standing on `floorY` and centred on cx. */
export function drawCafeteriaDoors(ctx: Ctx, cx: number, floorY: number, open: boolean, scale = 1): void {
  const A = GAL_ANCHOR.exit;
  put1(ctx, pack(open ? 'upper-exit-open' : 'upper-exit-closed'), cx - A.x * scale, floorY - A.y * scale, false, scale);
}

/** CAFETERIA in both languages, on a board centred on cx with its top at `by`. */
export function drawCafeteriaBoard(ctx: Ctx, cx: number, by: number, scale = 1): void {
  const u = (n: number): number => n * scale;
  const bw = u(textWidth(GALLERIA_WORDS.cafeteria[1]) + 10);
  const bx = Math.round(cx - bw / 2);
  rect(ctx, S.ink, bx - u(1), by - u(1), bw + u(2), u(23));
  rect(ctx, C.signBrown, bx, by, bw, u(21));
  rect(ctx, S.wood, bx, by, bw, u(1));
  drawText(ctx, GALLERIA_WORDS.cafeteria[0], Math.round(cx - u(textWidth(GALLERIA_WORDS.cafeteria[0])) / 2), by + u(3), C.signText, scale);
  drawText(ctx, GALLERIA_WORDS.cafeteria[1], Math.round(cx - u(textWidth(GALLERIA_WORDS.cafeteria[1])) / 2), by + u(12), C.signTextLo, scale);
}

/** The thought bubble over his head after a clean lift-to-lift transfer: a pendulum, swinging. No words. */
export function drawPendulum(ctx: Ctx, headX: number, headY: number, tick: number): void {
  const order = [0, 1, 2, 1] as const;
  const n = order[Math.floor(tick / 6) % 4]!;
  put1(ctx, pack(`pendulum-${n}`), headX + 8 - GAL_ANCHOR.pendulum.x, headY - 4 - GAL_ANCHOR.pendulum.y);
}

/** The end of the gallery as a cutscene backdrop: limestone, glass, a rail, and the landing edge at `floorY`, with nothing scrolling. */
export function drawGalleriaBackdrop(ctx: Ctx, floorY: number, concourse = false): void {
  tile(ctx, pack('limestone-wall'), 0, 0, W, VIEW.height, 0, floorY, 0);
  const glass = pack('curtain-wall');
  for (const x of concourse ? [24, 134, 250, 360] : [24]) {
    tile(ctx, glass, x, floorY - 150, 96, 96, x, floorY - 150, 0);
    sill(ctx, x, floorY - 54, 96);
  }
  if (concourse) {
    rect(ctx, S.wallDark, 0, floorY - 5, W, 5);
    rect(ctx, S.pale, 0, floorY, W, VIEW.height - floorY);
    for (let y = floorY; y < VIEW.height; y += 10) {
      rect(ctx, S.wallHi, 0, y, W, 1);
      for (let x = (y % 20) * 2; x < W; x += 40) rect(ctx, S.wallHi, x, y, 1, 10);
    }
    return;
  }
  const rail = pack('balcony-guardrail');
  tile(ctx, rail, 0, floorY - rail.height, W, rail.height, 0, floorY - rail.height, 0);
  rect(ctx, 'rgba(30, 24, 32, 0.3)', 0, floorY + 12, W, VIEW.height);
  tile(ctx, pack('balcony-edge'), 0, floorY, W, 12, 0, floorY, 0);
}
