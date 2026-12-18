// The Field House (Level 7): an indoor track around blue-trimmed courts, with
// clerestory windows, open steel joists, rolled divider nets and blue bleachers.
// The mezzanine decks and hurdle islands stand in front of the room, alongside
// the equipment carts with their Staticling riders, the ball machines and
// their volleyballs over the mezzanine gaps, the custodian's keys, the lap-timer posts (the
// check-ins) and the far door. The cart, grate, plume, volleyball,
// island, deck and its end caps, track floor, timer post, windows and
// racks are the Level 8 sprite pack's frames, cut at art density by
// scripts/cut-level8.py (stamp them with put). What the pack has no art for is
// drawn in code here, in the pack's colours: the wall, the roof trusses, the
// stairs, the ball machines, the keys and their hooks, the far door and its
// padlocks, the cart's speed lines, the signs and the no-food notices. The riders are the shared Staticling frames. All of it is original art for the fictional Fair Verona High School.
//
// No hazard gives a warning: a volleyball is drawn only while it is in the air
// (and only the ball hurts), and a cart does not rattle before it goes. There
// are no floor vents on the track (Nick, Dec 11).

import { DECK, FIELDHOUSE_WORDS, STAIR } from './fieldhouse';
import { FIELDHOUSE_ANCHORS } from './fieldhousepack';
import { drawTextCentred, textWidth } from './font';
import { bookCartRect, crewRects, volleyBallAt, CREW, VOLLEY_BALL, type BookCartDef, type Level, type RaceDef, type Rect, type TopDef, type VentDef } from './level';
import { COACH_ANCHORS, type COACH_FRAMES } from './coachpack';
import { frameReady, pack } from './pack';
import { coachFinished, coachX } from './race';
import { C, rect, type Ctx } from './palette';
import { ART, blank, ell, limb, poly, put, put1, refit, sprite, type Sprite } from './pix';
import type { Frame } from './render';
import { ventFrames, type BookCartState, type VentState } from './sim';
import { drawStaticArt, staticWalk } from './staticart';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;
const A = FIELDHOUSE_ANCHORS;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  ink: '#070b14',
  steel: '#3b4d74',
  steelHi: '#6c86b8',
  brass: '#e8b84a',
  brassHi: '#ffe28a',
  brassLo: '#a8782a',
  red: '#d8433a',
  green: '#5fe08a',
  sign: '#24304e',
  streak: 'rgba(190, 120, 255, 0.55)',
  orange: '#e8742a', // the ball machine's sports-kit orange
  orangeHi: '#ffa64d',
  puff: 'rgba(235, 240, 255, 0.7)',
} as const;

/** How far below the top of the track-floor frame its top edge is, logical px: that edge is the floor. */
const FLOOR_EDGE = 1;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A sign board with one line in each language. */
function board(words: readonly [string, string]): Sprite {
  return sprite(`fh:board:${words[0]}`, () => {
    const one = words[0] === words[1];
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, K.sign, 1, 1, w - 2, h - 2);
    rect(g, '#d3b16a', 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

// ---- Room ---------------------------------------------------------------------------------

const ROOF_BAY = 192;
const ROOF_DEPTH = 64;
const WINDOW_TOP = 75;

/** The corrugated ceiling, painted steel joists, lights and rolled divider curtain. */
function roofBay(): Sprite {
  return sprite('fh:roof', () => {
    const g = blank(ROOF_BAY * ART, ROOF_DEPTH * ART);
    const w = g.canvas.width;
    rect(g, '#bbb9af', 0, 0, w, 106);
    for (let x = -35; x < w; x += 8) {
      poly(g, '#a7a79e', [[x, 0], [x + 2, 0], [x + 39, 105], [x + 37, 105]]);
      poly(g, '#cfcdc1', [[x + 2, 0], [x + 3, 0], [x + 40, 105], [x + 39, 105]]);
    }
    for (const y of [6, 49]) {
      rect(g, '#929389', 0, y + 4, w, 27);
      rect(g, '#b1b1a8', 0, y + 6, w, 22);
      for (let x = 0; x < w; x += 48) {
        limb(g, '#dfddd1', [x, y + 28], [x + 24, y + 5], 1.6);
        limb(g, '#d3d1c5', [x + 24, y + 5], [x + 48, y + 28], 1.6);
      }
      rect(g, '#e3e1d6', 0, y, w, 5);
      rect(g, '#e4e2d7', 0, y + 28, w, 4);
      rect(g, '#85867d', 0, y + 32, w, 2);
    }
    for (const x of [90, 282]) {
      rect(g, '#666960', x + 9, 33, 2, 15);
      ell(g, '#c8c5ae', x + 11, 48, 19, 6);
      rect(g, '#73766d', x, 43, 22, 6);
      rect(g, '#f9f3da', x + 1, 46, 20, 3);
      rect(g, '#fff9e9', x + 5, 47, 13, 2);
    }
    // The black mesh is gathered in shallow swags below its guide rail.
    rect(g, '#6d716a', 0, 94, w, 2);
    for (let x = 0; x < w; x += 96) {
      const fold = [[x, 96], [x + 14, 101], [x + 34, 108], [x + 57, 110], [x + 78, 104], [x + 96, 96]] as const;
      for (let i = 1; i < fold.length; i++) {
        limb(g, '#424740', fold[i - 1]!, fold[i]!, 3.7);
        limb(g, '#585c53', fold[i - 1]!, fold[i]!, 1.5);
      }
      rect(g, '#313833', x, 90, 2, 9);
    }
    return g;
  });
}

/** Bare corrugated roof deck, one bay wide: what shows above the joists when the view climbs. Seamless both ways. */
const DECK_ART = 106;
function roofDeck(): Sprite {
  return sprite('fh:roof-deck', () => {
    const g = blank(ROOF_BAY * ART, DECK_ART);
    const w = g.canvas.width;
    rect(g, '#bbb9af', 0, 0, w, DECK_ART);
    // Each rib runs 40 art px across over the tile's height (a multiple of the 8 px spacing), so tiles meet without a step
    // and its foot lands where the roof bay's ribs start.
    for (let x = -43; x < w + 8; x += 8) {
      poly(g, '#a7a79e', [[x, 0], [x + 2, 0], [x + 42, DECK_ART], [x + 40, DECK_ART]]);
      poly(g, '#cfcdc1', [[x + 2, 0], [x + 3, 0], [x + 43, DECK_ART], [x + 42, DECK_ART]]);
    }
    return g;
  });
}

/**
 * The roof moves with the wall it hangs from (Nick, Dec 14: a slower roof slid against the wall's pilasters).
 * In this tall room the view climbs above y 0, so the deck carries on up to the room's top: every row the view
 * can show is painted each frame, and nothing from an earlier frame (his sprite, an atom) is left behind up there.
 */
function drawRoof(ctx: Ctx, camX: number, top: number): void {
  const roof = roofBay();
  const deck = roofDeck();
  const deckH = DECK_ART / ART;
  const x0 = -wrap(camX, ROOF_BAY);
  for (let y = -deckH; y + deckH > top; y -= deckH) {
    for (let x = x0; x < W; x += ROOF_BAY) put(ctx, deck, x, y);
  }
  for (let x = x0; x < W; x += ROOF_BAY) put(ctx, roof, x, 0);
}

/** Cream walls, lower masonry, and a glimpse of the courts beyond the near lane. */
function drawRoom(ctx: Ctx, camX: number, floorY: number, top = 0): void {
  const wallTop = ROOF_DEPTH - 7;
  const masonry = floorY - 67;
  const court = floorY - 29;
  // The wall runs up behind the divider net's swags to the roof deck, so no row between them is left unpainted.
  const behindNet = DECK_ART / ART;
  rect(ctx, '#ddd8c7', 0, behindNet, W, floorY - behindNet);
  rect(ctx, '#c7bda7', 0, masonry, W, court - masonry);
  rect(ctx, '#b2aa97', 0, masonry, W, 1);
  for (let y = masonry + 7; y < court; y += 8) {
    rect(ctx, '#b8af9c', 0, y, W, 1);
    const stagger = (y - masonry) % 16 < 8 ? 9 : 0;
    for (let x = -wrap(camX + stagger, 18); x < W; x += 18) rect(ctx, '#b8af9c', x, y - 6, 1, 6);
  }
  for (let x = -wrap(camX - 24, 192); x < W; x += 192) {
    rect(ctx, '#c8c3b2', x, wallTop, 7, court - wallTop);
    rect(ctx, '#ece5d3', x, wallTop, 3, court - wallTop);
  }
  rect(ctx, '#a89e88', 0, court, W, 2);
  rect(ctx, '#c8aa80', 0, court + 2, W, 18);
  rect(ctx, '#587892', 0, court + 20, W, 7);
  rect(ctx, '#c4c5b8', 0, court + 26, W, 1);
  rect(ctx, '#8b9287', 0, court + 27, W, 2);
  for (let x = -wrap(camX, 224); x < W + 10; x += 224) {
    poly(ctx, '#eee6d0', [[x, court + 3], [x + 1, court + 3], [x + 12, court + 19], [x + 10, court + 19]]);
    rect(ctx, '#d9c29e', x + 16, court + 12, 52, 1);
    rect(ctx, '#d4bb94', x + 114, court + 7, 78, 1);
  }
  drawRoof(ctx, camX, top);
}

/** A low run of blue seats with yellow aisle steps, behind the playable lane. */
function bleachers(): Sprite {
  return sprite('fh:bleachers', () => {
    const g = blank(238, 70);
    poly(g, '#92958d', [[11, 1], [207, 1], [231, 57], [230, 63], [1, 63]]);
    for (let row = 0; row < 4; row++) {
      const x = 12 - 2 * row;
      const y = 4 + row * 13;
      const w = 199 + 8 * row;
      rect(g, '#535e69', x, y + 3, w, 11);
      rect(g, '#456785', x, y, w, 7);
      rect(g, '#7190a5', x + 1, y, w - 2, 2);
      rect(g, '#b59a60', x + 155, y, 18 + row * 2, 10);
      rect(g, '#d4ba78', x + 155, y, 18 + row * 2, 2);
    }
    rect(g, '#535953', 11, 60, 6, 9);
    rect(g, '#535953', 213, 60, 6, 9);
    return g;
  });
}

/** The background architecture, racked equipment and bilingual signs. */
export function drawFhWall(ctx: Ctx, level: Level, camX: number, notice?: readonly string[]): void {
  const d = level.fieldhouse;
  if (!d) return;
  const floorY = level.floorY;
  drawRoom(ctx, camX, floorY, level.top);
  const win = pack('fh-window');
  for (const wx of d.windows) {
    const x = wx - camX;
    const w = win.width / ART;
    if (!on(x, w)) continue;
    if (d.banners.some(s => {
      const half = board(FIELDHOUSE_WORDS[s.words]).width / 2;
      return wx < s.x + half + 8 && wx + w > s.x - half - 8;
    })) continue;
    // A notice hangs where a window would be.
    if (d.notices.some((nx) => wx < nx + NOTICE_SPAN / 2 && wx + w > nx - NOTICE_SPAN / 2)) continue;
    put(ctx, win, x, WINDOW_TOP);
  }
  const seats = bleachers();
  const seatW = seats.width / ART;
  for (let x = 126 - wrap(camX, 592) - 592; x < W; x += 592) {
    const worldX = x + camX;
    if (!on(x, seatW) || d.racks.some(rx => worldX < rx + 88 && worldX + seatW > rx - 8)) continue;
    put(ctx, seats, x, floorY - seats.height / ART - 24);
  }
  // Equipment racks against the wall, standing on the floor.
  const rack = pack('fh-rack');
  for (const rx of d.racks) {
    const x = rx - camX;
    if (on(x, rack.width / ART)) put(ctx, rack, x, floorY - rack.height / ART);
  }
  for (const s of d.banners) {
    const b = board(FIELDHOUSE_WORDS[s.words]);
    const x = s.x - camX - b.width / 2;
    if (on(x, b.width)) ctx.drawImage(b, Math.round(x), BANNER_Y);
  }
  // "No food or drink is permitted in the Field House", in the player's language (Nick, Dec 17).
  if (notice) {
    const n = fhNotice(notice);
    for (const nx of d.notices) {
      const x = Math.round(nx - camX - n.width / 2);
      if (on(x, n.width)) put1(ctx, n, x, WINDOW_TOP + 2);
    }
  }
}

/** Banners hang high between the windows, clear of the atom line. */
const BANNER_Y = 62;

/** The track floor: the pack's strip, repeated, its top edge on the line he walks on. */
export function drawFhFloor(ctx: Ctx, level: Level, camX: number): void {
  drawTrack(ctx, level.floorY, camX);
  if (level.race) drawStartLine(ctx, level.race.line, level.floorY, camX);
}

/**
 * The race's start line (Nick, Dec 18): a white line painted across the track, leaning back with the
 * track's perspective, and START / SALIDA painted on the track behind it.
 */
function drawStartLine(ctx: Ctx, line: number, floorY: number, camX: number): void {
  const x = Math.round(line - camX);
  const depth = VIEW.height - floorY;
  if (!on(x - 60, 70 + depth)) return;
  for (let dy = 0; dy < depth; dy++) {
    // One px further right for every three rows down: the near edge of the track is lower and further out.
    const sx = x + Math.floor(dy / 3) - 2;
    rect(ctx, '#f4f1e8', sx, floorY + dy, 4, 1);
  }
  const [en, es] = FIELDHOUSE_WORDS.start;
  drawTextCentred(ctx, en, x - 26, floorY + 8, '#f4f1e8');
  drawTextCentred(ctx, es, x - 22, floorY + 22, '#f4f1e8');
}

function drawTrack(ctx: Ctx, floorY: number, camX: number): void {
  const floor = pack('fh-floor');
  const step = floor.width / ART;
  rect(ctx, '#4c4d47', 0, floorY, W, VIEW.height - floorY);
  for (let y = floorY - FLOOR_EDGE; y < VIEW.height; y += floor.height / ART) {
    for (let x = -wrap(camX, step); x < W; x += step) put(ctx, floor, x, y);
  }
}

/** Part of a sprite, `w` logical px from its left, at x, y. */
function putPart(ctx: Ctx, s: Sprite, x: number, y: number, w: number): void {
  const sw = Math.min(s.width, Math.round(w * ART));
  if (sw <= 0) return;
  ctx.drawImage(s, 0, 0, sw, s.height, Math.round(x * ART) / ART, Math.round(y * ART) / ART, sw / ART, s.height / ART);
}

/**
 * Where a deck's legs stand, in world px: one per section, leaving out any that would stand in a stair (`clear` is
 * [from, to] spans): the stair's own post holds the deck up there.
 */
export function deckLegs(t: TopDef, clear: readonly (readonly [number, number])[]): number[] {
  const legs: number[] = [];
  for (let lx = 20; lx < t.w - 10; lx += DECK.section) {
    const at = t.x + lx;
    if (!clear.some(([from, to]) => at + LEG > from && at < to)) legs.push(at);
  }
  return legs;
}

/** A deck leg's width, px. */
const LEG = 6;

/** One mezzanine: deck sections, with a striped end cap where it stops at a gap or ends. */
function drawDeck(ctx: Ctx, t: TopDef, x: number, floorY: number, clear: readonly (readonly [number, number])[]): void {
  const deck = pack('fh-deck');
  const y = t.y;
  // Its steel legs down to the track (stopping at it), clear of the stairs.
  const top = y + A.deck.h - 2;
  for (const lx of deckLegs(t, clear)) {
    const X = Math.round(lx - t.x + x);
    rect(ctx, K.ink, X, top, LEG, floorY - top);
    rect(ctx, K.steel, X + 1, top, LEG - 2, floorY - top);
  }
  for (let sx = 0; sx < t.w; sx += DECK.section) putPart(ctx, deck, x + sx, y, t.w - sx);
  const left = pack('fh-edge-left');
  const right = pack('fh-edge-right');
  putPart(ctx, left, x, y, Math.min(A['edge-left'].w, t.w / 2));
  const rw = Math.min(A['edge-right'].w, t.w / 2);
  // The right cap's striped end, its last rw px.
  const sw = Math.round(rw * ART);
  ctx.drawImage(right, right.width - sw, 0, sw, right.height, Math.round((x + t.w - rw) * ART) / ART, y, rw, right.height / ART);
}

/** How far a stair's flight reaches left of its landing, px. */
export const FLIGHT = 40;

/**
 * A stair (art 36): a flight of three treads on a steel stringer rising from the track on its left to a landing on a
 * post. He jumps to the landing; the flight is scenery. The art's landing is lower and shorter than the stair's
 * (40 x 19 px against 52 x 48), so its rows are spread evenly over the height, every third one repeated, and the
 * landing's plain right end is repeated to the landing's width: at art density each repeat is half a logical pixel.
 */
function stairArt(t: TopDef, floorY: number): Sprite {
  const up = floorY - t.y;
  return sprite(`fh:stair:${t.w}:${up}`, () => {
    const src = pack('fh-kit-stair-flight');
    const A = STAIR_ART;
    // Columns: the flight to the landing's left edge, widened to FLIGHT; then the landing, widened at its plain right end.
    const cols: number[] = [];
    const flightW = FLIGHT * ART;
    for (let i = 0; i < flightW; i++) cols.push(Math.min(A.landingX - 1, Math.floor((i * A.landingX) / flightW)));
    const landW = t.w * ART;
    const extra = landW - (src.width - A.landingX);
    for (let c: number = A.landingX; c < src.width; c++) {
      cols.push(c);
      if (c === A.deckEnd) for (let k = 0; k < extra; k++) cols.push(c);
    }
    // Rows: above the landing as drawn, then the rest spread to the landing's height above the track.
    const rows: number[] = [];
    for (let r = 0; r < A.landingY; r++) rows.push(r);
    const below = src.height - A.landingY;
    const want = up * ART;
    for (let i = 0; i < want; i++) rows.push(A.landingY + Math.min(below - 1, Math.floor((i * below) / want)));
    return refit(src, cols, rows);
  });
}
/** Where the stair art's landing starts, art px: its top row, its left column and a plain column of its deck. */
const STAIR_ART = { landingY: 32, landingX: 74, deckEnd: 108 } as const;

function drawStair(ctx: Ctx, t: TopDef, x: number, floorY: number): void {
  const art = stairArt(t, floorY);
  put(ctx, art, Math.round(x) - FLIGHT, t.y - STAIR_ART.landingY / ART);
}

/** The stretches of track each stair takes up, flight and landing, for keeping deck legs out of them. */
function stairSpans(level: Level): [number, number][] {
  return (level.tops ?? []).filter((t) => t.kind === 'stair').map((t) => [t.x - FLIGHT - 2, t.x + t.w + 2]);
}

/** Hurdle islands, stairs and the mezzanines. */
export function drawFhFurniture(ctx: Ctx, level: Level, camX: number): void {
  const clear = stairSpans(level);
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (!on(x - FLIGHT, t.w + FLIGHT)) continue;
    if (t.kind === 'stair') drawStair(ctx, t, x, level.floorY);
    else if (t.kind === 'mezzanine') drawDeck(ctx, t, x, level.floorY, clear);
  }
  const island = pack('fh-island');
  for (const s of level.solids) {
    if (s.kind !== 'island') continue;
    const x = s.x - camX;
    if (on(x, s.w)) put(ctx, island, x, s.y);
  }
}

// ---- Hazards ----------------------------------------------------------------------------

/**
 * The ball machine (art 36): a pitching machine clamped upside-down under a deck's lip, its barrel angled up over the
 * gap. Drawn at 1.5x its art (33 x 30), with its mouth at (21, 12): the ball leaves from there.
 */
export const MACHINE = { w: 33, h: 30, mouthX: 21, mouthY: 12 } as const;

/**
 * Where the ball machine stands: clamped under the left lip of the gap, its mouth just over the deck line where the
 * ball's flight starts, so every ball is seen leaving it.
 */
export function machineSpot(v: VentDef, level: Level): { x: number; y: number } {
  const start = volleyBallAt(v, v.baseY ?? level.floorY, 0);
  return { x: start.x + VOLLEY_BALL / 2 - MACHINE.mouthX, y: start.y + VOLLEY_BALL - MACHINE.mouthY };
}

/**
 * A volley zone: the ball machine under the gap's left lip, always there; while the zone is active, a volleyball
 * lobbed from its mouth arcs over the gap to the far lip. Only the ball hurts. No box, no trail, nothing before it
 * fires: a puff at the mouth as the ball leaves is the only extra.
 */
export function drawFhVent(ctx: Ctx, v: VentDef, vs: VentState, level: Level, camX: number, tune: Tunables): void {
  const x = v.x - camX;
  if (!on(x - MACHINE.w, v.w + MACHINE.w)) return;
  if (!v.volley) return; // the Field House has no floor vents
  const m = machineSpot(v, level);
  const mx = Math.round(m.x - camX);
  // As it fires, the frame with the puff at its mouth and the body kicked back.
  const firing = vs.phase === 'active' && vs.t < 8;
  ctx.drawImage(pack(firing ? 'fh-kit-ball-machine-fire' : 'fh-kit-ball-machine-idle'), mx, Math.round(m.y), MACHINE.w, MACHINE.h);
  if (vs.phase !== 'active') return;
  const k = Math.min(1, vs.t / ventFrames(tune).active);
  const b = volleyBallAt(v, v.baseY ?? level.floorY, k);
  put(ctx, pack('fh-ball'), b.x - camX, b.y);
}

/** How a rider is drawn: the shared Staticling frames, a little smaller than one on foot. */
export const CREW_SCALE = 0.8;

/**
 * An equipment cart, facing the way it is rolling, with speed lines behind it while it moves and its Staticlings
 * riding on top. The pack's cart is drawn at its hurt box's size (1.5x its cut size).
 */
export function drawFhCart(ctx: Ctx, cs: BookCartState, def: BookCartDef, level: Level, tune: Tunables, alpha: number, camX: number, simTick = 0): void {
  const wx = cs.prevX + (cs.x - cs.prevX) * alpha;
  const r = bookCartRect(level, tune, wx, def);
  const x = r.x - camX;
  if (!on(x - 24, r.w + 48)) return;
  const moving = cs.x !== cs.prevX;
  // While moving, dir is the way it rolls; standing, it already faces the way it will go.
  const right = cs.dir === 1;
  if (moving) {
    const tail = right ? x - 4 : x + r.w + 4;
    for (const [dy, len] of [[9, 20], [16, 28], [24, 16]] as const) {
      ctx.fillStyle = K.streak;
      ctx.fillRect(Math.round(right ? tail - len : tail), r.y + dy, len, 2);
    }
  }
  const tick = Math.floor(wx / 4); // the riders bob with the wheels, so a stopped cart's riders stand still
  drawCrew(ctx, crewRects(level, tune, wx, def), cs.crewDown, camX, right, moving, tick, r.y, simTick);
  const art = pack(right ? 'fh-cart-right' : 'fh-cart-left');
  ctx.drawImage(art, Math.round(x * ART) / ART, Math.round(r.y * ART) / ART, r.w, r.h);
}

/**
 * The riders, drawn behind the cart's front so they sit in it: walking frames as it rolls, smug while it stops.
 * One stomped flat lies in the cart, sparking for a moment like any discharged Staticling.
 */
function drawCrew(ctx: Ctx, crew: Rect[], down: number[], camX: number, right: boolean, moving: boolean, tick: number, top: number, simTick: number): void {
  for (let i = 0; i < crew.length; i++) {
    const c = crew[i]!;
    const at = down[i] ?? -1;
    if (at >= 0) {
      const t = simTick - at;
      drawStaticArt(ctx, t < 40 && Math.floor(t / 6) % 2 === 0 ? 'out-sparks' : 'out', c.x + c.w / 2 - camX, top + CREW.sink + 2, !right, CREW_SCALE);
      continue;
    }
    const hop = moving ? Math.floor((tick + i * 3) / 2) % 2 : 0;
    const feet = top + CREW.sink + 2 - hop;
    drawStaticArt(ctx, moving ? staticWalk(tick * 2 + i * 5) : 'smug', c.x + c.w / 2 - camX, feet, !right, CREW_SCALE);
  }
}

// ---- The challenge: the race against the coach -------------------------------------------

type CoachFrame = keyof typeof COACH_FRAMES;
const COACH_RUN: readonly CoachFrame[] = ['coach-run-0', 'coach-run-1', 'coach-run-2', 'coach-run-3'];
/** px of track per frame of the coach's run cycle: four frames to a stride. */
const COACH_STRIDE = 22;

/**
 * The coach's ready position at the start line. The atlas has no crouched start pose yet, so the leaning,
 * knees-bent run frame stands in for it (art prompt in art-prompts/dec18-coach-ready-prompt.md).
 */
export const COACH_READY: CoachFrame = 'coach-run-1';

/** Which pose the coach is in: ready at the line, the run cycle on the track, the fist pump once he has won. */
export function coachPose(race: RaceDef, ticks: number, started: boolean, x: number): CoachFrame {
  if (!started) return COACH_READY;
  if (coachFinished(race, ticks)) return 'coach-cheer';
  return COACH_RUN[Math.floor(x / COACH_STRIDE) % COACH_RUN.length]!;
}

/**
 * The cross-country coach (Nick's art, Dec 18), in the track's back lane: drawn behind the
 * furniture and everything in play, so he passes behind carts, islands and Staticlings.
 */
export function drawCoach({ ctx, state, level, camX, alpha }: Frame): void {
  const race = level.race;
  if (!race || !frameReady('coach-stand')) return;
  const ticks = Math.max(0, state.race.t);
  const prev = coachX(race, Math.max(0, ticks - 1));
  const now = coachX(race, ticks);
  const x = state.race.t > 0 && (state.mode === 'play' || state.mode === 'hit') ? prev + (now - prev) * alpha : now;
  const pose = coachPose(race, ticks, state.race.t >= 0, x);
  const art = pack(pose);
  const left = Math.round(x - COACH_ANCHORS[pose] / ART) - camX;
  if (!on(left, art.width / ART)) return;
  put(ctx, art, left, level.floorY - art.height / ART);
}

// ---- Check-ins and the door ----------------------------------------------------------------

/** A check-in: the lap-timer post on the track, its lamp green once he has checked in. */
export function drawFhCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const post = pack('fh-timer');
  const w = post.width / ART;
  const h = post.height / ART;
  put(ctx, post, x - w / 2, floorY - h);
  rect(ctx, K.ink, x - 6, floorY - h - 6, 12, 6);
  rect(ctx, stamped ? K.green : '#3a3f48', x - 5, floorY - h - 5, 10, 4);
}

/** The far door's size, logical px: a pair of steel doors in a blue-painted frame. */
const FH_DOOR = { w: 72, h: 100 } as const;

/**
 * The far door, on to the auditorium, centred on cx and standing on the track: drawn from Nick's art (prompt #49);
 * the code drawing below stands in until its sheet is in. While locked, a chain through its push bars holds three padlocks and its lamp is red.
 */
function fhDoor(locked: boolean): Sprite {
  return sprite(`fh:door:${locked}`, () => {
    const { w, h } = FH_DOOR;
    const g = blank(w, h);
    // The frame, in the Field House's blue trim, and the dark gap between the leaves.
    rect(g, K.ink, 0, 4, w, h - 4);
    rect(g, K.steel, 1, 5, w - 2, h - 5);
    rect(g, K.steelHi, 1, 5, w - 2, 1);
    // The lamp box over the frame.
    rect(g, K.ink, w / 2 - 9, 0, 18, 7);
    rect(g, locked ? K.red : K.green, w / 2 - 8, 1, 16, 5);
    for (const [x0, dir] of [[5, 1], [w / 2 + 1, -1]] as const) {
      const lw = w / 2 - 6;
      rect(g, K.ink, x0 - 1, 9, lw + 1, h - 9);
      rect(g, '#7d8794', x0, 10, lw - 1, h - 10);
      rect(g, '#9aa4b0', x0, 10, lw - 1, 1);
      rect(g, '#5f6874', x0 + (dir > 0 ? lw - 2 : 0), 10, 1, h - 10);
      // A wired-glass window high in each leaf.
      const wx = x0 + Math.round(lw / 2) - 6;
      rect(g, K.ink, wx - 1, 17, 13, 19);
      rect(g, '#2b3d55', wx, 18, 11, 17);
      for (let y = 18; y < 35; y += 4) rect(g, '#4a6585', wx, y, 11, 1);
      for (let x = wx; x < wx + 11; x += 4) rect(g, '#4a6585', x, 18, 1, 17);
      // The kick plate along the bottom.
      rect(g, '#5b636e', x0, h - 14, lw - 1, 14);
      rect(g, '#a7b0ba', x0, h - 14, lw - 1, 1);
    }
    // The push bars across both leaves.
    rect(g, K.ink, 7, 53, w - 14, 6);
    rect(g, '#c9ced6', 8, 54, w - 16, 4);
    rect(g, '#eef1f5', 8, 54, w - 16, 1);
    if (locked) {
      // A chain wound through the bars, and the custodian's three padlocks hanging off it.
      for (let x = 10; x < w - 10; x += 4) {
        rect(g, '#9b8a5c', x, 59 + ((x / 4) % 2), 3, 2);
        rect(g, '#5d5131', x, 61 + ((x / 4) % 2), 3, 1);
      }
      for (let i = 0; i < 3; i++) {
        const lx = w / 2 - 17 + i * 14;
        rect(g, K.ink, lx, 61, 8, 10);
        rect(g, K.brassLo, lx + 1, 65, 6, 5);
        rect(g, K.brass, lx + 1, 65, 6, 2);
        rect(g, '#c9ced6', lx + 2, 62, 4, 3);
        rect(g, K.ink, lx + 3, 67, 2, 2);
      }
    }
    return g;
  });
}

export function drawFhDoor(ctx: Ctx, cx: number, floorY: number, locked: boolean): void {
  // Nick's art (prompt 49) once its sheet is in; the code drawing before that.
  if (frameReady('fh-door')) {
    const art = pack(locked ? 'fh-door-locked' : 'fh-door');
    const w = art.width / ART;
    const h = art.height / ART;
    const left = Math.round(cx - w / 2);
    put(ctx, art, left, floorY - h);
    // The lamp box over the frame (its dark window is about x 29-43, y 3-8, logical): red while locked, green once open.
    rect(ctx, locked ? K.red : K.green, left + 29, floorY - h + 4, 14, 4);
    return;
  }
  const door = fhDoor(locked);
  put1(ctx, door, Math.round(cx - door.width / 2), floorY - door.height);
}

/** A "no food or drink" notice: white, a red header, a crossed-out cup and snack, and three lines in the player's language. */
export function fhNotice(lines: readonly string[]): Sprite {
  return sprite(`fh:notice:${lines.join('|')}`, () => {
    const [title = '', ...rest] = lines;
    const w = Math.max(58, ...lines.map((l) => textWidth(l) + 10));
    const h = 24 + 10 + rest.length * 9 + 4;
    const g = blank(w, h + 2);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, '#f5f2e8', 1, 1, w - 2, h - 2);
    rect(g, K.red, 1, 1, w - 2, 10);
    drawTextCentred(g, title, w / 2, 3, '#ffffff');
    // The icon: a soda cup and a burger behind a red no-entry ring with its slash.
    const cx = Math.round(w / 2);
    const cy = 22;
    rect(g, '#2f7fbf', cx - 7, cy - 4, 6, 9); // cup
    rect(g, '#ffffff', cx - 6, cy - 1, 4, 2);
    rect(g, K.ink, cx - 5, cy - 8, 1, 4); // straw
    rect(g, '#c8873a', cx + 1, cy - 1, 8, 3); // bun
    rect(g, '#5a3a22', cx + 1, cy + 2, 8, 2); // patty
    rect(g, '#c8873a', cx + 1, cy + 4, 8, 2);
    g.save();
    g.strokeStyle = K.red;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx + 0.5, cy + 0.5, 10, 0, Math.PI * 2);
    g.moveTo(cx - 6.5, cy - 6.5);
    g.lineTo(cx + 7.5, cy + 7.5);
    g.stroke();
    g.restore();
    rest.forEach((l, i) => drawTextCentred(g, l, w / 2, 35 + i * 9, K.ink));
    // Tape at the top corners, and its shadow on the wall.
    rect(g, 'rgba(255, 250, 220, 0.75)', 2, 0, 7, 3);
    rect(g, 'rgba(255, 250, 220, 0.75)', w - 9, 0, 7, 3);
    rect(g, 'rgba(20, 30, 50, 0.25)', 2, h, w - 2, 2);
    return g;
  });
}

/** How wide a notice is, for keeping windows out from behind it. */
const NOTICE_SPAN = 92;

/** The track behind a scene, with the floor at floorY. */
export function drawFhBackdrop(ctx: Ctx, floorY: number): void {
  const windowTop = 62;
  drawRoom(ctx, 0, floorY);
  const win = pack('fh-window');
  for (let x = 12; x < W; x += 144) put(ctx, win, x, windowTop);
  const seats = bleachers();
  put(ctx, seats, 394, floorY - seats.height / ART - 24);
  drawTrack(ctx, floorY, 0);
}

/** The stair's landing height, for a test. */
export const STAIR_UP = STAIR.on;
