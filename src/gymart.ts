// The gymnasium (Level 6): the back wall, a hardwood court, bleacher tiers, pull-out seats, the scoreboard
// balcony, ball launchers, and the blue bins their balls drop into. Nothing on the court or the wall marks where a ball lands.
// The back wall is Nick's Dec 18 panorama of the Fair Verona gym (scripts/cut-gym-wall.py), repeated between
// its columns and sliding by slower than the room, so it reads as the far side of the gym. The launchers,
// ball, rings, tiers, seats, balcony, hoops, floor and backstage door are the Level 6 sprite pack's frames,
// cut for the game at art density (two sprite pixels to a logical pixel, so they are stamped with put) by
// scripts/cut-level6.py. What the pack has no art for is drawn in code here, in the pack's colours: the
// ball bins, the stands under the launchers, the seat mounts and their lamps, and the lap signs. All of it is
// original art for the fictional Fair Verona High School; no real team, mascot or banner.

import { drawTextCentred, textWidth } from './font';
import { BARREL_UP, GYM_WORDS, TIER } from './gym';
import { GYM_EXTRA_ANCHORS } from './gymextrapack';
import { GYM_ANCHORS } from './gympack';
import {
  ballAge,
  ballRect,
  ballSpan,
  ledgeRect,
  type BallLauncherDef,
  type Level,
  type Rect,
  type TaskDef,
  type TopDef,
} from './level';
import { pack, sheetReady } from './pack';
import { C, rect, type Ctx } from './palette';
import { ART, blank, put, put1, sprite, trimmed, type Sprite } from './pix';
import type { Frame } from './render';
import type { LedgeState } from './sim';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  wall: '#c9cfd3', // painted block
  wallHi: '#d7dcdf',
  wallLo: '#b3babf',
  mortar: '#a9b0b5',
  ceiling: '#2c3540',
  ceilingLo: '#1e252d',
  beam: '#3b4652',
  ink: '#0d0f1c',
  teal: '#1f4d55',
  tealHi: '#3f7a7c',
  courtBlue: '#25497b',
  courtGold: '#e8c461',
  wood: '#d79a52',
  amber: '#ffb637',
  safe: '#57c7e3', // the game's cyan, which means "here is safe"
  safeLo: '#2f8aa3',
  amberHi: '#fff0b0',
  steel: '#5d6b77',
  steelHi: '#8a98a3',
  maroon: '#7a2a3a',
  stand: '#46525e', // the grandstand under a bleacher row, behind him
  standLo: '#38424c',
  seat: '#8a6140',
  seatLo: '#5e412b',
  trackRed: '#b5483a', // the running track's rubber surface
  trackHi: '#d0705e',
  spent: '#8a98a8',
  shade: 'rgba(20, 20, 40, 0.3)',
  lit: '#5fe08a',
} as const;

/** How the room is set out, in px above the floor. */
export const ROOM = {
  lapSign: 300, // over the gold atoms on the track
  rail: 24, // the track's rail, over its deck
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A sign board with one line in each language. */
function board(words: readonly string[], fill: string = K.teal): Sprite {
  return sprite(`gym:board:${words[0]}:${fill}`, () => {
    const one = words.length === 1;
    const w = Math.max(...words.map((word) => textWidth(word))) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, fill, 1, 1, w - 2, h - 2);
    rect(g, K.tealHi, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0]!, w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1]!, w / 2, 13, C.signTextLo);
    return g;
  });
}

/** A folded bleacher bank against the wall: rows of seat ends, w px wide and h px high. */
function bank(w: number, h: number): Sprite {
  return sprite(`gym:bank:${w}:${h}`, () => {
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, '#7b5636', 1, 1, w - 2, h - 2);
    for (let y = 4; y < h - 2; y += 8) {
      rect(g, '#b07a45', 2, y, w - 4, 3);
      rect(g, '#5a3e27', 2, y + 3, w - 4, 1);
    }
    return g;
  });
}

// ---- Room ---------------------------------------------------------------------------------

/**
 * The back wall: Nick's Dec 18 panorama (scripts/cut-gym-wall.py), in sheet px, two to a logical px. The stretch
 * between its white columns repeats to fill the room, each repeat starting at a column, so the joins hide behind
 * columns. Above the pipe, a repeat that runs on into another ends with the ceiling from left of the first column
 * (`patch`), not the half of a folded hoop the next column would cut through. The last repeat ends at the second
 * column as painted, hoop and curtain and all.
 */
export const PANO = {
  w: 2172,
  h: 628, // the rear wall meets the court here
  columns: [300, 1851], // each white column's left edge
  pipe: 133, // the top of the pipe along the ceiling
  patch: { at: 1778, from: 227 },
  sky: '#788497', // the painted ceiling's top edge, carried on up to the roof
  // The plain wall that stands in while the panorama is not in (or failed): its colours, block above blue brick.
  plain: { block: '#dfe3e8', mortar: '#c3c9d1', blue: '#1f4fa8', blueLo: '#173d84', gold: '#f2b316', band: 76 },
  haze: 'rgba(214, 222, 234, 0.22)', // a light haze over it, so the atoms, Staticlings and seats in play stand out
} as const;

/** One stretch of the panorama: from sheet x `sx`, `w` wide and `h` high from the top, put at panorama x `dx` (all sheet px). */
export interface PanoPiece {
  dx: number;
  sx: number;
  w: number;
  h: number;
}

/** The panorama with `repeats` extra column-to-column stretches, its pieces and its width (sheet px). */
export function panorama(repeats: number): { pieces: PanoPiece[]; width: number } {
  const [c0, c1] = PANO.columns;
  const span = c1 - c0;
  const pieces: PanoPiece[] = [];
  const stretch = (dx: number, sx: number, w: number, patched: boolean): void => {
    pieces.push({ dx, sx, w, h: PANO.h });
    if (patched) pieces.push({ dx: dx + PANO.patch.at - sx, sx: PANO.patch.from, w: c1 - PANO.patch.at, h: PANO.pipe });
  };
  stretch(0, 0, c1, repeats > 0);
  for (let i = 0; i < repeats; i++) stretch(c1 + i * span, c0, span, i < repeats - 1);
  pieces.push({ dx: c1 + repeats * span, sx: c1, w: PANO.w - c1, h: PANO.h });
  return { pieces, width: PANO.w + repeats * span };
}

/**
 * The panorama for a room `roomW` logical px wide: enough repeats to reach the room's far end. It moves with the room,
 * a px of wall for each px he runs, as every other level's backdrop does, its painted doors at the start.
 */
export function roomPanorama(roomW: number): { pieces: PanoPiece[]; width: number } {
  const span = PANO.columns[1] - PANO.columns[0];
  return panorama(Math.max(0, Math.ceil((roomW * ART - PANO.w) / span)));
}

/**
 * The wall without the panorama, from `top` down to the court line: painted block over blue brick with a gold
 * stripe, as in the panorama. Drawn until its sheet is in, so a panorama that fails to load never stops the gym.
 */
function drawPlainWall(ctx: Ctx, left: number, top: number, floorY: number, scale = 1): void {
  const P = PANO.plain;
  const band = P.band * scale;
  rect(ctx, P.block, 0, top, W, floorY - top);
  const course = 6 * scale;
  for (let y = floorY - band - course, row = 0; y > top; y -= course, row++) {
    rect(ctx, P.mortar, 0, y, W, 1);
    for (let x = -wrap(-left + (row % 2) * 8 * scale, 16 * scale); x < W; x += 16 * scale) rect(ctx, P.mortar, x, y, 1, course);
  }
  rect(ctx, P.blue, 0, floorY - band, W, band);
  for (let y = floorY - band + 8 * scale; y < floorY; y += 8 * scale) rect(ctx, P.blueLo, 0, y, W, 1);
  rect(ctx, P.gold, 0, floorY - band, W, 4 * scale);
}

/** Draw the panorama with its left edge at logical x `left` and the court line at `floorY`. `scale` is logical px per sheet px times ART. */
function drawPano(ctx: Ctx, pieces: readonly PanoPiece[], left: number, floorY: number, scale = 1): void {
  const k = scale / ART;
  if (!sheetReady('gymWall')) {
    drawPlainWall(ctx, left, floorY - PANO.h * k, floorY, k);
    return;
  }
  const img = pack('gym-wall');
  const top = floorY - PANO.h * k;
  for (const p of pieces) {
    const x = left + p.dx * k;
    const w = p.w * k;
    if (x > W || x + w < 0) continue;
    ctx.drawImage(img, p.sx, 0, p.w, p.h, x, top, w, p.h * k);
  }
}

export function drawGymWall(ctx: Ctx, level: Level, camX: number, camY = 0): void {
  const d = level.gym;
  if (!d) return;
  const floorY = level.floorY;
  const ceil = level.ceiling ?? level.top;
  const roof = Math.min(level.top, ceil);
  // The back wall moves with the room, as the other levels' walls do.
  const pano = roomPanorama(level.width);
  const top = floorY - PANO.h / ART;
  if (camY < top) rect(ctx, PANO.sky, 0, roof, W, top - roof);
  drawPano(ctx, pano.pieces, -Math.round(camX * ART) / ART, floorY);
  rect(ctx, PANO.haze, 0, roof, W, floorY - roof);

  // Folded bleacher banks: what the pull-out seats come out of.
  for (const b of d.banks) {
    const sx = b.x - camX;
    if (on(sx, b.w)) put1(ctx, bank(b.w, 80), sx, floorY - 80);
  }
  // How many laps of the track make a mile, over the track.
  const laps = board(GYM_WORDS.laps, K.maroon);
  for (const x of d.lapSigns) {
    const lx = Math.round(x - laps.width / 2 - camX);
    if (on(lx, laps.width)) put1(ctx, laps, lx, floorY - ROOM.lapSign);
  }
}

/**
 * The hardwood court without the see-through fringe round the pack's frame (art pixels in from left, top, right, bottom).
 * Its top row of dark edging is then exactly at floorY, where his feet are: drawn as it came, the fringe let the wall
 * show through a 2 px strip along the top of the court, flecked with dark dots that slid along as he walked.
 */
export function hardwood(): Sprite {
  return trimmed(pack('hardwood-floor'), 4, 4, 4, 4);
}

/** The hardwood court, length after length, lapped a pixel so no seam shows, its edge at floorY. */
export function drawGymFloor(ctx: Ctx, level: Level, camX: number): void {
  const floor = hardwood();
  const step = floor.width / 2 - 1;
  for (let x = -wrap(camX, step) - step; x < W; x += step) put(ctx, floor, x, level.floorY);
  rect(ctx, '#10151c', 0, level.floorY + floor.height / 2, W, VIEW.height);
}

/**
 * The room behind a scene, with the court line at floorY: the panorama at twice play size (scenes draw him three
 * times over), from sheet x `from`.
 */
export function drawGymBackdrop(ctx: Ctx, floorY: number, from = 0): void {
  rect(ctx, PANO.sky, 0, 0, W, floorY);
  drawPano(ctx, panorama(0).pieces, -from, floorY, ART);
  const floor = hardwood();
  for (let x = 0; x < W; x += floor.width / 2 - 1) put(ctx, floor, x, floorY);
  rect(ctx, '#10151c', 0, floorY + floor.height / 2, W, VIEW.height);
}

// ---- Tiers, the balcony, the pull-out seats -------------------------------------------------

/** A steel post from y down to the floor, behind whatever stands on it. */
function post(ctx: Ctx, x: number, y: number, floorY: number): void {
  rect(ctx, K.ink, x - 2, y, 4, floorY - y);
  rect(ctx, K.steel, x - 1, y, 2, floorY - y);
}

export function drawGymTops(ctx: Ctx, level: Level, camX: number): void {
  const balcony = pack('balcony');
  const tops = level.tops ?? [];
  // The bleacher stands, the highest at the back, so a lower one stands in front of a higher one.
  const rows = tops.filter((t) => t.kind === 'tier' && on(t.x - camX, t.w)).sort((a, b) => a.y - b.y);
  for (const t of rows) drawStand(ctx, t, t.x - camX, level.floorY);
  for (const t of tops) {
    const x = t.x - camX;
    if (t.kind === 'track' && on(x - 8, t.w + 16)) drawTrack(ctx, t, x);
    else if (t.kind === 'balcony' && on(x, t.w)) {
      post(ctx, x + 10, t.y + 20, level.floorY);
      post(ctx, x + t.w - 10, t.y + 20, level.floorY);
      put(ctx, balcony, x, t.y);
    }
  }
}

/** Stamp the columns [sx, sx + w) of a sheet frame (logical px) at x, y. */
function slice(ctx: Ctx, s: Sprite, sx: number, w: number, x: number, y: number): void {
  if (w <= 0) return;
  const px = Math.round(x * ART) / ART;
  const py = Math.round(y * ART) / ART;
  ctx.drawImage(s, Math.round(sx * ART), 0, Math.round(w * ART), s.height, px, py, Math.round(w * ART) / ART, s.height / ART);
}

/**
 * A pulled-out bleacher stand (art prompt 19): the tier he stands on is its top plank, and rows of
 * seats step down to the floor behind him. The art is 64 px wide; a narrower tier keeps both its
 * ends and loses the middle, a wider one repeats the middle.
 */
function drawStand(ctx: Ctx, t: TopDef, x: number, floorY: number): void {
  const up = floorY - t.y;
  const name = up <= (TIER.low + TIER.high) / 2 ? 'low' : up <= (TIER.high + TIER.upper) / 2 ? 'high' : 'upper';
  const id = `gym-stand-${name}` as const;
  const s = pack(id);
  const y = t.y - GYM_EXTRA_ANCHORS[id];
  const W = s.width / ART;
  const side = Math.min(W / 2, t.w / 2);
  // Both ends, then the middle from the art's middle half, as many times as it takes.
  slice(ctx, s, 0, side, x, y);
  for (let m = x + side; m < x + t.w - side; m += W / 2) slice(ctx, s, W / 4, Math.min(W / 2, x + t.w - side - m), m, y);
  slice(ctx, s, W - side, side, x + t.w - side, y);
}

/**
 * A piece of the running track (art prompt 20): a red rubber deck with a lane line, a steel fascia and
 * brackets under it, and a rail behind him. Its ends get a gold post; a gap between pieces is open.
 */
function drawTrack(ctx: Ctx, t: TopDef, x: number): void {
  const A = GYM_EXTRA_ANCHORS.track;
  const left = pack('gym-track-left');
  const mid = pack('gym-track-middle');
  const right = pack('gym-track-right');
  const y = t.y - A.deck;
  const lw = left.width / ART;
  const mw = mid.width / ART;
  const rw = right.width / ART;
  // The middle, tiled from the left cap to the right cap; the last tile is cut short.
  const from = x - A.leftIn + lw;
  const to = x + t.w + A.rightIn - rw;
  for (let m = from; m < to; m += mw) slice(ctx, mid, 0, Math.min(mw, to - m), m, y);
  put(ctx, left, x - A.leftIn, y);
  put(ctx, right, to, y);
}

const SEAT_STAND = 8; // px the mount box is wide

/** Pull-out seats: a mount on a stand, and the seat sliding out of it. A lamp on the mount lights while one is about to come out. */
export function drawGymPulls(ctx: Ctx, level: Level, ledges: readonly LedgeState[], camX: number): void {
  const bench = pack('bench');
  for (let i = 0; i < level.ledges.length; i++) {
    const def = level.ledges[i]!;
    const ls = ledges[i]!;
    const x = def.x - camX;
    if (!on(x - 20, 100)) continue;
    // The mount: a steel box on a post, its face toward the way the seat comes out. Up at the track it is bolted to the wall instead.
    if (def.y > level.floorY - 120) post(ctx, x - SEAT_STAND / 2, def.y + 10, level.floorY);
    else rect(ctx, K.ink, x - SEAT_STAND / 2 - 2, def.y + 14, 4, 12);
    rect(ctx, K.ink, x - SEAT_STAND - 1, def.y - 3, SEAT_STAND + 2, 18);
    rect(ctx, K.teal, x - SEAT_STAND, def.y - 2, SEAT_STAND, 16);
    // Its lamp: green while the seat is out, dark while it is in. It gives no cue before the seat slides out.
    const lamp = ls.phase >= 2 ? K.lit : '#3a3f48';
    rect(ctx, K.ink, x - SEAT_STAND, def.y - 10, SEAT_STAND, 7);
    rect(ctx, lamp, x - SEAT_STAND + 1, def.y - 9, SEAT_STAND - 2, 5);
    const r = ledgeRect(def, ls.phase);
    if (!r) continue;
    // The seat is the bench frame cut to how far it is out.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, def.y - 2, r.w + 1, 30);
    ctx.clip();
    put(ctx, bench, x + r.w - bench.width / 2, def.y);
    ctx.restore();
  }
}

// ---- Launchers, ball bins, balls -------------------------------------------------------

/**
 * The ball bin at the end of each span: a blue plastic bin standing on the floor, two balls showing over its rim.
 * The ball reaches the end of its span at the top of an arc and drops into it (drawBalls draws the drop). It
 * replaced the catch net (Nick, Dec 20: a ball touching a net and vanishing made no sense). Drawn behind the tiers.
 */
export function drawBins(ctx: Ctx, level: Level, tune: Tunables, camX: number): void {
  const floorY = level.floorY;
  const seen = new Set<number>();
  for (const def of level.launchers ?? []) {
    const end = def.x + def.dir * ballSpan(tune);
    if (seen.has(end)) continue;
    seen.add(end);
    const cx = Math.round(binCentre(def, tune) - camX);
    if (!on(cx - BIN.w, BIN.w * 2)) continue;
    drawBin(ctx, cx - BIN.w / 2, floorY - BIN.h);
  }
}

/** The ball bin's size, logical px. */
export const BIN = { w: 36, h: 28 } as const;

/** How far the ball drifts on along its line while it drops into the bin, as a share of its speed. */
const DROP_DRIFT = 0.25;

/** The seconds the ball takes to drop from the top of its last arc to below the bin's rim, falling as it does in an arc. */
export function binDrop(tune: Tunables): number {
  const g = (8 * tune.ballHeight) / (tune.ballBounce * tune.ballBounce);
  const fall = tune.ballHeight + tune.ballSize - BIN.h + 2; // until its top is under the rim
  return Math.sqrt((2 * fall) / g);
}

/** The middle of the bin for launcher `def`, px: past the span's end by half the drop's drift. */
export function binCentre(def: BallLauncherDef, tune: Tunables): number {
  return def.x + def.dir * (ballSpan(tune) + (tune.ballSpeed * DROP_DRIFT * binDrop(tune)) / 2);
}

/**
 * Where the last ball is while it drops into the bin, `t` s into the next shot, or null once it is in. Only drawn:
 * it is past the span's end and hurts nobody (the span, and so the play, is as it was with the net).
 */
export function droppingBall(def: BallLauncherDef, tune: Tunables, floorY: number, t: number): Rect | null {
  const drop = binDrop(tune);
  if (t < 0 || t >= drop) return null;
  const g = (8 * tune.ballHeight) / (tune.ballBounce * tune.ballBounce);
  const cx = def.x + def.dir * (ballSpan(tune) + tune.ballSpeed * DROP_DRIFT * t);
  const lower = tune.ballHeight - (g * t * t) / 2;
  const s = tune.ballSize;
  return { x: cx - s / 2, y: floorY - lower - s, w: s, h: s };
}

/** Blue plastic ball bins: the body, the rim, the moulded ribs. */
const BLUE = { lo: '#1c5fc0', body: '#2f8ef0', hi: '#7cc0ff', rim: '#bfe2ff' } as const;

function drawBin(ctx: Ctx, left: number, top: number): void {
  const { w, h } = BIN;
  const ball = pack('ball');
  // Two balls resting in it, showing over the rim (the bin's front is drawn over their lower halves).
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top - 20, w, 22);
  ctx.clip();
  put(ctx, ball, left + 4, top - 7);
  put(ctx, ball, left + w - 20, top - 5);
  ctx.restore();
  // Its shadow on the court, then the body: a little narrower at the foot, outlined in ink.
  rect(ctx, K.shade, left - 2, top + h - 1, w + 4, 2);
  for (let y = 0; y < h; y++) {
    const inset = Math.round((y / h) * 3);
    rect(ctx, K.ink, left + inset, top + y, w - inset * 2, 1);
    rect(ctx, y < 4 ? BLUE.hi : BLUE.body, left + inset + 1, top + y, w - inset * 2 - 2, 1);
  }
  // Ribs down the front, a shade low along the foot, and the thick rolled rim.
  for (let x = left + 7; x < left + w - 5; x += 7) rect(ctx, BLUE.lo, x, top + 6, 2, h - 10);
  rect(ctx, BLUE.lo, left + 4, top + h - 4, w - 8, 3);
  rect(ctx, K.ink, left - 1, top - 1, w + 2, 5);
  rect(ctx, BLUE.rim, left, top, w, 3);
  rect(ctx, BLUE.hi, left, top + 2, w, 1);
}

/** The launchers on their stands. */
export function drawLaunchers(ctx: Ctx, level: Level, _tune: Tunables, camX: number, _tick: number): void {
  const floorY = level.floorY;
  const A = GYM_ANCHORS.launcher;
  const seen = new Set<number>();
  for (const def of level.launchers ?? []) {
    const twin = seen.has(def.x);
    seen.add(def.x);
    const x = def.x - camX;
    if (!on(x, A.w + 20)) continue;
    // No warning before a shot (Nick, Dec 14): the pack's warning frame, with its amber triangle, is not shown.
    const frame = pack('launcher-idle');
    const top = floorY - BARREL_UP - A.mouthY;
    // A twin sits behind and above its partner on the same stand.
    const dx = twin ? 14 : 0;
    const dy = twin ? -12 : 0;
    if (!twin) post(ctx, x + A.w / 2, top + frame.height / 2 - 2, floorY);
    ctx.save();
    if (twin) ctx.globalAlpha = 0.9;
    put(ctx, frame, x + dx, top + dy);
    ctx.restore();
  }
}

/** The balls, with a shadow on the floor under each so its height reads. */
export function drawBalls(ctx: Ctx, level: Level, tune: Tunables, camX: number, tick: number): void {
  const ball = pack('ball');
  const floorY = level.floorY;
  for (const def of level.launchers ?? []) {
    const r = ballRect(def, tune, floorY, tick);
    const x = Math.round(r.x - camX);
    if (!on(x, r.w)) continue;
    const up = floorY - (r.y + r.h);
    const sw = Math.max(4, Math.round(14 - up / 12));
    rect(ctx, K.shade, x + r.w / 2 - sw / 2, floorY - 1, sw, 2);
    put(ctx, ball, x, Math.round(r.y));
  }
  // The last ball, dropping into its bin as the next one leaves the barrel. It is drawn down to the bin's rim and
  // no further, so it goes in.
  const rimY = floorY - BIN.h + 1;
  for (const def of level.launchers ?? []) {
    const r = droppingBall(def, tune, floorY, ballAge(def, tune, tick));
    if (!r) continue;
    const x = Math.round(r.x - camX);
    if (!on(x, r.w)) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 2, 0, r.w + 4, rimY);
    ctx.clip();
    put(ctx, ball, x, Math.round(r.y));
    ctx.restore();
  }
}

// ---- The challenge: three hoops to score ------------------------------------------------

/** The hoop sprite's rim centre, logical px from its top left: where the target box sits. */
export const HOOP_RIM = { x: 52, y: 27 } as const;

/**
 * The hoops he has to score, on the wall at a full jump over the floor: the pack's hoop at full strength (the
 * subdued wall hoops are gone, the balls end in blue floor bins and the panorama's own hoops are painted out, so every hoop in the gym counts). A scored hoop keeps a ball in its rim.
 */
export function drawHoops({ ctx, state, camX }: Frame, task: TaskDef): void {
  const hoop = pack('basketball-hoop');
  const ball = pack('ball');
  for (let i = 0; i < task.targets.length; i++) {
    const r = task.targets[i]!;
    const cx = Math.round(r.x + r.w / 2 - camX);
    if (!on(cx - HOOP_RIM.x, hoop.width / 2)) continue;
    const top = Math.round(r.y) - HOOP_RIM.y;
    const left = cx - HOOP_RIM.x;
    // A hoop still to score has its backboard lit: a steady gold glow round it, gone once a ball is in.
    if (!state.task.got[i]) litBackboard(ctx, left + BACKBOARD.x, top + BACKBOARD.y);
    put(ctx, hoop, left, top);
    if (!state.task.got[i]) continue;
    // Scored: a ball drops into the rim and stays there. The net is painted on a wall backing, so the ball goes in
    // front of it, and the rim's front lip is drawn again over the ball so it sits inside the hoop.
    put(ctx, ball, cx - ball.width / 4, top + HOOP_RIM.y - ball.height / 4 + 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left + HOOP_RIM.x - 16, top + HOOP_RIM.y + 1, 32, 4);
    ctx.clip();
    put(ctx, hoop, left, top);
    ctx.restore();
  }
}

/** The backboard inside the hoop sprite, logical px from its top left. */
export const BACKBOARD = { x: 17, y: 0, w: 49, h: 38 } as const;

/** The glow round a backboard still to score: two steady gold rings, the inner one brighter. Never flashes. */
function litBackboard(ctx: Ctx, x: number, y: number): void {
  const { w, h } = BACKBOARD;
  ctx.fillStyle = 'rgba(255, 205, 64, 0.35)';
  ring(ctx, x - 4, y - 4, w + 8, h + 8, 2);
  ctx.fillStyle = 'rgba(255, 214, 90, 0.85)';
  ring(ctx, x - 2, y - 2, w + 4, h + 4, 2);
}

function ring(ctx: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  ctx.fillRect(x, y, w, t);
  ctx.fillRect(x, y + h - t, w, t);
  ctx.fillRect(x, y + t, t, h - 2 * t);
  ctx.fillRect(x + w - t, y + t, t, h - 2 * t);
}

// ---- Check-ins and the door ----------------------------------------------------------------------

/** A check-in: the scoreboard with its cyan lamp, standing on `surfaceY`. Its lamp turns green once he has checked in. */
export function drawGymCheckpoint(ctx: Ctx, x: number, surfaceY: number, stamped: boolean): void {
  const score = pack('scoreboard');
  put(ctx, score, x - score.width / 4, surfaceY - score.height / 2 - 10);
  rect(ctx, K.ink, x - 6, surfaceY - 10, 12, 10);
  rect(ctx, K.steel, x - 5, surfaceY - 10, 10, 10);
  if (stamped) rect(ctx, K.lit, x - 4, surfaceY - score.height / 2 - 6, 8, 3);
}

/** The backstage door, centred on cx, standing on surfaceY. */
export function drawGymDoor(ctx: Ctx, cx: number, surfaceY: number): void {
  const door = pack('auditorium-exit');
  put(ctx, door, cx - door.width / 4, surfaceY - door.height / 2);
}

/** For tests and the scene art: the launcher with its barrel's mouth at (x, barrelY). */
export function launcherTop(barrelY: number): number {
  return barrelY - GYM_ANCHORS.launcher.mouthY;
}

export type { BallLauncherDef };
