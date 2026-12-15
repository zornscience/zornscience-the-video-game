// The galleria: a limestone atrium with skylights set into a ribbed roof, a gallery with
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

import { BRASS } from './brass';
import { CHALLENGE_ANCHORS } from './challengepack';
import { drawChallengeArt } from './challengeart';
import { drawText, drawTextCentred, textWidth } from './font';
import { GALLERIA_WORDS, GAL_BENCH } from './galleria';
import type { Level, Solid } from './level';
import { pack, type PackId } from './pack';
import { C, rect, type Ctx } from './palette';
import { ART, blank, ell, fitLines, limb, poly, put, put1, refit, sprite, wash, type Sprite } from './pix';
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
  solidStone: '#5b4636', // solid stone is washed toward this, so it reads darker than the pale wall behind it
  solidEdge: 'rgba(255, 228, 190, 0.28)', // a thin lit edge on its left side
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

/** The roof truss is this deep. */
const ROOF = 30;
/** A repeating section of the limestone facade. */
const BAY = 256;
const WINDOW_BAYS = [41, 155] as const;
const WINDOW_W = 68;
/** The pulleys hang this far above the gallery floor. */
const PULLEY_UP = 124;
/** The pipe drips from this far above the Champion's foot. */
const DRIP_UP = 98;
const CROWN_UP = 64; // where the drip lands
const DRIP_FRAMES = 22; // how long it falls
const SIGN_UP = 118; // top of a hanging sign, above the gallery floor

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

/** The planter art's shrubs stand this far above its flat top: the tallest sprigs, which he walks through. */
const PLANTER_LIFT = 2;

const rows = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/**
 * The hanging sign board (art 34), its plain middle rows repeated so the board is 24 px tall and takes two
 * lines of words. 70 x 34 at art density: the short wires on top, then the board from y 10.
 */
function signBoard(): Sprite {
  return sprite('gal:sign-board', () => {
    const src = pack('gal-kit-hanging-sign');
    return refit(src, rows(src.width), fitLines(src.height, src.height + 20, [34]));
  });
}
const SIGN_BOARD_TOP = 10; // logical px from the art's top to the board's
const SIGN_WIRES = [12, 58] as const; // the art's wires, logical px from its left

/** A hanging sign to the cafeteria, in both languages, its board's top at y. 70 x 24, with the wires above. */
function drawWaySign(ctx: Ctx, x: number, y: number, words: readonly [string, string]): void {
  put(ctx, signBoard(), x, y - SIGN_BOARD_TOP);
  drawTextCentred(ctx, words[0], x + 35, y + 4, C.signText);
  drawTextCentred(ctx, words[1], x + 35, y + 13, C.signTextLo);
}

/** The GYMNASIUM entrance, seen down a passage (art 34): an arch, a receding hall and far doors. 96 x 120, at art density. */
function gymEntrance(): Sprite {
  return pack('gal-kit-gym-entrance');
}

/**
 * A run of art `cols` wide that keeps the art's ends and repeats its middle, [from, to), as often as it takes:
 * for stretching planters and the pedestal without smearing their stones.
 */
function tiledCols(srcW: number, target: number, from: number, to: number): number[] {
  const out = rows(from);
  const fill = target - from - (srcW - to);
  for (let i = 0; i < fill; i++) out.push(from + (i % (to - from)));
  for (let c = to; c < srcW; c++) out.push(c);
  return out;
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
  rect(ctx, '#9a8e7a', x - 2, y, w + 4, 4);
  rect(ctx, '#d4c8af', x - 2, y, w + 4, 2);
}

// ---- The room -------------------------------------------------------------------

/** The distant limestone is pale under the skylights. */
function litLimestone(): Sprite {
  return sprite('gal:lit-limestone', () => {
    const stone = pack('limestone-wall');
    const g = blank(stone.width, stone.height);
    g.drawImage(stone, 0, 0);
    wash(g, '#e4dfd0', 0.48);
    return g;
  });
}

/** Solid stone in front: the same blocks, a good deal darker than the lit wall behind. */
function solidLimestone(): Sprite {
  return sprite('gal:solid-limestone', () => {
    const stone = pack('limestone-wall');
    const g = blank(stone.width, stone.height);
    g.drawImage(stone, 0, 0);
    wash(g, S.solidStone, 0.5);
    return g;
  });
}

function roofBrace(): Sprite {
  return sprite('gal:roof-brace', () => {
    const g = blank(BAY * ART, 82 * ART);
    // A shallow arch with a brighter crown, matching the painted steel uprights.
    const arc = [
      [0, 78], [6, 61], [13, 47], [23, 34], [35, 24], [52, 15], [71, 9],
      [94, 5], [114, 4], [128, 4], [142, 4], [162, 5], [185, 9],
      [204, 15], [221, 24], [233, 34], [243, 47], [250, 61], [256, 78],
    ] as const;
    poly(g, '#aea79a', [
      ...arc.map(([x, y]) => [x * ART, (y - 3) * ART] as const),
      ...arc.map(([x, y]) => [x * ART, (y + 4) * ART] as const).reverse(),
    ]);
    poly(g, '#e8e3d6', [
      ...arc.map(([x, y]) => [x * ART, (y - 3) * ART] as const),
      ...arc.map(([x, y]) => [x * ART, (y + 1) * ART] as const).reverse(),
    ]);
    return g;
  });
}

/** Cream steel supports continue from the trusses down to the concourse. */
function concoursePiers(ctx: Ctx, camX: number, top: number, floorY: number, camY: number): void {
  const light = '#e9e5db';
  const brace = roofBrace();
  const start = 16 - wrap(camX, BAY) - BAY;
  for (let x = start; x < W + 12; x += BAY) {
    if (camY < top + 82 && camY + VIEW.height > top) put(ctx, brace, x, top);
    if (!on(x - 9, 18)) continue;
    const shaft = top + 76;
    rect(ctx, '#a9a49a', x - 5, shaft, 11, floorY - shaft);
    rect(ctx, '#ccc8bc', x - 4, shaft, 7, floorY - shaft);
    rect(ctx, light, x - 3, shaft, 4, floorY - shaft);
    for (const y of [shaft + 8, floorY - 125, floorY - 22]) {
      rect(ctx, '#a9a49a', x - 7, y, 15, 4);
      rect(ctx, light, x - 6, y, 13, 2);
    }
    rect(ctx, '#a9a49a', x - 9, floorY - 8, 19, 8);
    rect(ctx, '#d2cbbc', x - 8, floorY - 8, 17, 5);
    rect(ctx, light, x - 8, floorY - 8, 17, 1);
  }
}

/** Recessed paired windows in the masonry behind the steel frame. */
function facadeWindow(): Sprite {
  return sprite('gal:facade-window', () => {
    const g = blank(WINDOW_W, 52);
    rect(g, '#8b8377', 0, 0, 68, 52);
    rect(g, '#c2b8a4', 1, 1, 66, 50);
    rect(g, '#777c78', 4, 3, 60, 46);
    for (const x of [6, 35]) {
      rect(g, '#748a8d', x, 5, 27, 42);
      rect(g, '#9aafb0', x, 5, 27, 13);
      rect(g, '#899e9f', x, 20, 27, 9);
      rect(g, '#657c81', x, 36, 27, 11);
      rect(g, '#b4bdb7', x, 19, 27, 1);
      rect(g, '#a5b1ad', x, 6, 1, 41);
      rect(g, '#c9cebe', x + 6, 9, 13, 1);
    }
    sill(g, 3, 48, 62);
    return g;
  });
}

function drawFacade(ctx: Ctx, camX: number, camY: number, top: number, bottom: number, rows: readonly number[],
  blocked: (x: number, y: number) => boolean): void {
  for (let x = -wrap(camX, BAY); x < W; x += BAY) {
    rect(ctx, '#bcb09c', x + 4, top, 24, bottom - top);
    rect(ctx, '#d2c7b2', x + 4, top, 4, bottom - top);
    rect(ctx, '#aa9e8b', x + 26, top, 2, bottom - top);
    for (const y of rows) {
      if (y + 56 < camY || y > camY + VIEW.height) continue;
      rect(ctx, '#b0a591', x, y + 59, BAY, 4);
      rect(ctx, '#d9ceba', x, y + 59, BAY, 1);
      for (const dx of WINDOW_BAYS) {
        const left = x + dx;
        if (!blocked(left + camX, y)) put1(ctx, facadeWindow(), left, y);
      }
    }
  }
}

/** A small table with two stools on the far side of the concourse. */
function bistroSet(): Sprite {
  return sprite('gal:bistro', () => {
    const g = blank(132, 73);
    ell(g, '#aaa193', 67, 67, 63, 4);
    for (const x of [22, 67, 110]) {
      const table = x === 67;
      const y = table ? 11 : 34;
      const spread = table ? 13 : 9;
      for (const dir of [-1, 1]) {
        const foot = x + dir * spread;
        limb(g, '#7b7970', [x + dir * 5, y + 3], [foot, 66], 1.5);
        limb(g, '#b8b0a0', [x + dir * 5 - 1, y + 6], [foot - 1, 65], 0.65);
      }
      ell(g, '#9c927f', x, y + 2, table ? 32 : 15, table ? 8 : 5);
      ell(g, table ? '#ded4bd' : '#c0ae90', x, y, table ? 31 : 14, table ? 7 : 4);
    }
    return g;
  });
}

/** Alternating polished stone bays and cross bands on the concourse. */
function concourseFloor(): Sprite {
  return sprite('gal:concourse-floor', () => {
    const g = blank(BAY * ART, 120 * ART);
    rect(g, '#a79e8d', 0, 0, g.canvas.width, g.canvas.height);
    poly(g, '#80776c', [[62, 0], [418, 0], [480, 240], [11, 240]]);
    poly(g, '#998f81', [[233, 0], [248, 0], [256, 240], [240, 240]]);
    for (let y = 20; y < g.canvas.height; y += 40) {
      rect(g, '#91897d', 0, y, g.canvas.width, 1);
      rect(g, '#b8ae9a', 0, y + 1, g.canvas.width, 1);
    }
    for (const [x, w] of [[38, 12], [90, 7], [395, 9], [455, 13]] as const) {
      poly(g, 'rgba(239,232,209,0.12)', [[x, 0], [x + w, 0], [x + w + 13, 124], [x - 5, 150]]);
    }
    rect(g, '#6d675e', 0, 0, g.canvas.width, 2);
    rect(g, '#d5c9ae', 0, 2, g.canvas.width, 2);
    return g;
  });
}

function drawConcourseFloor(ctx: Ctx, camX: number, floorY: number): void {
  const floor = concourseFloor();
  for (let x = -wrap(camX, BAY); x < W; x += BAY) put(ctx, floor, x, floorY);
}

/** The back wall: stone, glass, roof, rails, signs and fittings. */
export function drawGalleriaWall(ctx: Ctx, level: Level, camX: number, camY: number, tick: number): void {
  const d = level.galleria;
  if (!d) return;
  const G = d.gallery;
  const floorY = level.floorY;
  const top = level.top;
  const glass = pack('curtain-wall');
  const strip = pack('galleria-upper');
  const bandTop = top + ROOF;

  // Limestone from the roof to under the floor.
  tile(ctx, litLimestone(), 0, camY, W, VIEW.height, -camX, 0, camY);

  drawFacade(ctx, camX, camY, bandTop, floorY, [
    Math.max(top + strip.height + 8, G - 82), floorY - 143, floorY - 65,
  ], (x, y) => (y + 52 > floorY - 120 && x < d.gym + 53 && x + WINDOW_W > d.gym - 53)
    || (y < G && y + 52 > G - 63 && x < d.farDoor + 47 && x + WINDOW_W > d.farDoor - 5));
  tile(ctx, strip, 0, top, W, strip.height, d.upper - camX, top, camY);

  // The tall glazed wells meet the roof below the skylights.
  const glassTop = bandTop + 54;
  for (const well of d.wells) {
    const x = well.x - camX;
    if (on(x, well.w)) tile(ctx, glass, x, glassTop, well.w, floorY - glassTop, x, glassTop, camY);
  }

  rect(ctx, '#aaa192', 0, floorY - 9, W, 9);
  rect(ctx, '#8b8174', 0, floorY - 9, W, 1);
  concoursePiers(ctx, camX, bandTop, floorY, camY);

  if (camY + VIEW.height > floorY - 45) {
    const set = bistroSet();
    for (let x = 168 - wrap(camX, BAY * 2) - BAY * 2; x < W; x += BAY * 2) {
      const world = x + camX;
      if (!on(x, set.width / ART) || Math.abs(world - d.gym) < 117) continue;
      if (d.wells.some((well) => world < well.x + well.w && world + set.width / ART > well.x)) continue;
      put(ctx, set, x, floorY - set.height / ART - 4);
    }
  }

  // Where a gallery is overhead, the concourse wall is in its shade.
  for (const r of d.rails) {
    const x0 = Math.max(0, r.x - camX);
    const x1 = Math.min(W, r.x + r.w - camX);
    if (x1 > x0) rect(ctx, S.shade, x0, G + 12, x1 - x0, floorY - G - 12);
  }

  // The GYMNASIUM entrance, down a passage off the concourse, with its name on a board over the arch.
  {
    const gym = gymEntrance();
    const w = gym.width / ART;
    const x = d.gym - camX - w / 2;
    if (on(x, w)) {
      put(ctx, gym, x, floorY - gym.height / ART);
      drawWaySign(ctx, x + (w - 70) / 2, floorY - gym.height / ART + 1, GALLERIA_WORDS.gym);
    }
  }

  // A doorway on the far gallery.
  {
    const x = d.farDoor - camX;
    if (on(x - 8, 60)) {
      rect(ctx, S.ink, x - 4, G - 63, 48, 63);
      rect(ctx, S.pale, x - 3, G - 62, 46, 62);
      rect(ctx, S.rim, x - 3, G - 62, 46, 1);
      rect(ctx, S.darkLo, x + 2, G - 57, 36, 57);
      rect(ctx, S.dark, x + 2, G - 57, 5, 57);
    }
  }

  // The pack's guardrail along the back of every gallery, behind everything in play.
  const rail = pack('balcony-guardrail');
  for (const r of d.rails) tile(ctx, rail, r.x - camX, G - rail.height, r.w, rail.height, r.x - camX, G - rail.height, camY);

  // Wall fittings: PA speakers.
  for (const sx of d.speakers) {
    const x = sx - camX - GAL_ANCHOR.speaker.x;
    if (on(x, 28)) put1(ctx, pack('pa-speaker'), x, G - 60 - GAL_ANCHOR.speaker.y);
  }

  // Hanging signs to the cafeteria, over the gallery, each on two wires from the roof truss.
  for (const centre of d.signs) {
    const x = centre - camX - 35;
    if (!on(x, 70)) continue;
    for (const wx of SIGN_WIRES) rect(ctx, S.ink, x + wx, bandTop, 1, G - SIGN_UP - SIGN_BOARD_TOP - bandTop + 2);
    drawWaySign(ctx, x, G - SIGN_UP, GALLERIA_WORDS.signs);
  }

  // The tear by the cafeteria doors, and the small Staticling that cannot fit through it.
  {
    const x = d.tear.x - camX;
    if (on(x - 40, 80)) drawTear(ctx, x, d.tear.y, G, tick, 1);
  }
}

/** The concourse's polished floor. The balcony decks keep their metal rims. */
export function drawGalleriaFloor(ctx: Ctx, level: Level, camX: number, camY: number): void {
  const floorY = level.floorY;
  if (camY + VIEW.height <= floorY) return;
  drawConcourseFloor(ctx, camX, floorY);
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
  // The carved limestone pedestal (art 34), 64 x 32, its middle repeated or trimmed to fit w x h. Its top is the surface.
  const art = sprite(`gal:pedestal:${w}:${h}`, () => {
    const src = pack('gal-kit-empty-pedestal');
    return refit(src, tiledCols(src.width, Math.round(w * ART), 48, 80), fitLines(src.height, Math.round(h * ART), [36]));
  });
  put(ctx, art, x, y);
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
      // Solid stone: the wall's own blocks, washed much darker and outlined in ink so what he can
      // stand on and bump into never reads as the pale wall behind it.
      rect(ctx, S.ink, x - 2, s.y - 1, s.w + 4, s.h + 1);
      tile(ctx, solidLimestone(), x, s.y, s.w, s.h, x, s.y, camY);
      rect(ctx, S.solidEdge, x, s.y, 1, s.h);
      rect(ctx, S.shade, x + s.w - 4, s.y, 4, s.h);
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
      // A stone planter of low shrubs (art 34), 48 x 32, its middle repeated to the planter's width. The shrubs' top is the surface.
      const art = sprite(`gal:planter:${s.w}:${s.h}`, () => {
        const src = pack('gal-kit-planter');
        return refit(src, tiledCols(src.width, Math.round(s.w * ART), 24, 72), fitLines(src.height, Math.round((s.h + PLANTER_LIFT) * ART), [44]));
      });
      put(ctx, art, x, s.y - PLANTER_LIFT);
      return;
    }
    case 'pedestal':
      drawGalleriaPedestal(ctx, x, s.y, s.w, s.h, true);
      return;
    case 'stack': {
      // A pallet of drywall and lumber from the construction art, its strapped top the surface.
      rect(ctx, S.ground, x - 2, s.y + s.h - 1, s.w + 4, 3);
      const A = CHALLENGE_ANCHORS.pallet;
      drawChallengeArt(ctx, 'pallet', x + s.w / 2, s.y + s.h, A, s.h / A.y);
      return;
    }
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

/**
 * The galleria's check-in: the site's toolbox with a hard hat on the lid (the
 * construction art), and a beacon on a short mast beside it that turns from
 * dark to green once he has checked in.
 */
export function drawGalleriaCheckpoint(ctx: Ctx, x: number, surfaceY: number, stamped: boolean): void {
  rect(ctx, S.ground, x - 14, surfaceY - 1, 28, 3);
  drawChallengeArt(ctx, 'toolbox', x, surfaceY, CHALLENGE_ANCHORS.toolbox);
  const mx = Math.round(x + 9);
  rect(ctx, S.ink, mx - 1, surfaceY - 34, 3, 18);
  rect(ctx, S.steelHi, mx, surfaceY - 34, 1, 18);
  rect(ctx, S.ink, mx - 4, surfaceY - 41, 9, 8);
  rect(ctx, stamped ? '#5bd46a' : '#3a3f48', mx - 3, surfaceY - 40, 7, 6);
  rect(ctx, stamped ? '#c8ffc8' : '#5a606c', mx - 2, surfaceY - 39, 2, 2);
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
  tile(ctx, litLimestone(), 0, 0, W, VIEW.height, 0, floorY, 0);
  drawFacade(ctx, 0, 0, 0, floorY, [floorY - 132, floorY - 63], () => false);
  concoursePiers(ctx, 32, -33, floorY, 0);
  if (concourse) {
    put(ctx, bistroSet(), 382, floorY - bistroSet().height / ART - 4);
    rect(ctx, '#a79e8d', 0, floorY, W, VIEW.height - floorY);
    drawConcourseFloor(ctx, 0, floorY);
    return;
  }
  const rail = pack('balcony-guardrail');
  tile(ctx, rail, 0, floorY - rail.height, W, rail.height, 0, floorY - rail.height, 0);
  rect(ctx, 'rgba(30, 24, 32, 0.3)', 0, floorY + 12, W, VIEW.height);
  tile(ctx, pack('balcony-edge'), 0, floorY, W, 12, 0, floorY, 0);
}
