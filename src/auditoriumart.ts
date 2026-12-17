// The auditorium (Level 8): a plaster proscenium, coffered ceiling, brass
// pendants and navy curtains, with wing steps, risers, catwalks hung
// on cables, the drop flats, the lighting booms, the three spotlights of the
// challenge, the stage manager's booth (the check-in) and the creepy basement
// door. The flats, boom, catwalk, riser, steps, spotlight, booth, stage
// floor and curtain are the Level 7 sprite pack's frames, cut for the game at
// art density by scripts/cut-level7.py (stamp them with put). What the pack has
// no art for is drawn in code here, in the pack's colours: the walls and loft,
// the cables, the battens and their dark lamps, the fly rail, the signs, the
// light beams and the basement door (a stand-in for art prompt #48). The curtain hangs the full height of the wall: its plain drape is
// stretched between the pack's swags and hem. All of it is original art for the
// fictional Fair Verona High School.
//
// House and stage lighting never change during play: no flashes. A spotlight
// that is switched on stays on, with a steady beam.

import { AUDITORIUM_WORDS, CATWALK, STEPS } from './auditorium';
import { AUDITORIUM_ANCHORS } from './auditoriumpack';
import { drawTextCentred, textWidth } from './font';
import { BOOM_RIDER, boomRect, type Level, type TaskDef, type TopDef } from './level';
import { frameReady, pack } from './pack';
import { C, rect, type Ctx } from './palette';
import { ART, blank, ell, limb, poly, put, put1, sprite, type Sprite } from './pix';
import type { Frame } from './render';
import { flatNow, type SimState } from './sim';
import { drawStaticArt, staticWalk } from './staticart';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;
const A = AUDITORIUM_ANCHORS;

/** The flat's warning frame (amber triangle) is in the pack but not shown: the game has no hazard warnings (Nick, Dec 6). Set true to show it during the cue. */
export const SHOW_FLAT_CUE = false;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  wall: '#a8977f',
  ink: '#0a0710',
  steel: '#474449',
  steelHi: '#82766f',
  cable: '#413a35',
  gold: '#f2b84a',
  goldHi: '#ffe08a',
  rope: '#786247',
  sand: '#6a5a46',
  beam: 'rgba(255, 228, 150, 0.16)',
  pool: 'rgba(255, 228, 150, 0.22)',
  red: '#d8433a',
  green: '#5fe08a',
  sign: '#294039',
} as const;

/** How far below the top of the stage-floor frame its lit gold edge is, logical px: that edge is the stage. */
const STAGE_EDGE = 7;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A sign board with one line in each language. */
function board(words: readonly [string, string]): Sprite {
  return sprite(`aud:board:${words[0]}`, () => {
    const one = words[0] === words[1];
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, K.sign, 1, 1, w - 2, h - 2);
    rect(g, K.steelHi, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

// ---- Room ---------------------------------------------------------------------------------

const WALL_TOP = 60;
const HOUSE_BAY = 228;

function coffer(): Sprite {
  return sprite('aud:coffer', () => {
    const g = blank(114 * ART, 56 * ART);
    const w = g.canvas.width;
    rect(g, '#8d7d68', 0, 0, w, g.canvas.height);
    for (const x of [1, 115]) {
      poly(g, '#baaa91', [[x, 2], [x + 93, 2], [x + 112, 79], [x + 16, 79]]);
      poly(g, '#564e45', [[x + 5, 6], [x + 89, 6], [x + 104, 72], [x + 22, 72]]);
      for (let i = 1; i < 4; i++) {
        limb(g, '#807460', [x + 5 + i * 21, 6], [x + 22 + i * 21, 72], 1.3);
      }
      for (const y of [22, 39, 55]) rect(g, '#8e806d', x + 12 + Math.floor(y / 5), y, 80, 2);
      limb(g, '#d4c2a4', [x + 16, 78], [x + 112, 78], 1.25);
    }
    rect(g, '#a7967e', 0, 80, w, 32);
    rect(g, '#c2ae91', 0, 81, w, 3);
    rect(g, '#82735e', 0, 92, w, 2);
    rect(g, '#c4b095', 0, 99, w, 4);
    rect(g, '#786956', 0, 109, w, 3);
    return g;
  });
}

/** The green-backed quatrefoil vents and shallow moulded plaster arches. */
function plasterBay(): Sprite {
  return sprite('aud:plaster', () => {
    const g = blank(HOUSE_BAY * ART, 122 * ART);
    const w = g.canvas.width;
    const h = g.canvas.height;
    rect(g, '#b2a088', 0, 0, w, h);
    rect(g, '#c6b295', 0, 0, w, 4);
    rect(g, '#86745f', 0, 4, w, 3);
    rect(g, '#a18e72', 0, 25, w, 2);
    for (let x = 12; x < w; x += 23) {
      rect(g, '#a49074', x - 9, 9, 18, 15);
      rect(g, '#baaa8e', x - 8, 10, 16, 12);
      ornament(g, x, 16, 2.3, '#9a8568');
    }
    for (const x of [15, 371]) {
      rect(g, '#827360', x - 3, 32, 71, h - 42);
      rect(g, '#c6b396', x, 33, 65, h - 44);
      rect(g, '#354a40', x + 5, 38, 55, h - 54);
      for (let y = 46; y < h - 25; y += 16) {
        for (const dx of [14, 32, 50]) {
          poly(g, '#ad9c7d', [[x + dx, y - 7], [x + dx + 8, y], [x + dx, y + 7], [x + dx - 8, y]]);
          ornament(g, x + dx, y, 2.15, '#42564a');
        }
      }
      rect(g, '#dbc5a6', x, h - 13, 65, 2);
    }
    for (let i = 0; i < 3; i++) {
      const left = 98 + i * 4;
      const right = w - left;
      poly(g, ['#88765e', '#cbb698', '#ab977c'][i]!, [
        [left, h - 9 - i * 3], [left, 98 + i * 2], [left + 15, 78 + i * 3],
        [w / 2, 40 + i * 4], [right - 15, 78 + i * 3], [right, 98 + i * 2],
        [right, h - 9 - i * 3],
      ]);
    }
    rect(g, '#c5b093', 0, h - 3, w, 3);
    return g;
  });
}

function ornament(g: Ctx, x: number, y: number, r: number, color: string): void {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    ell(g, color, x + dx * r * 0.7, y + dy * r * 0.7, r, r);
  }
}

/** The chased brass rim, suspension chains and glowing opal-glass bowl. */
function pendant(): Sprite {
  return sprite('aud:pendant', () => {
    const g = blank(96, 112);
    ell(g, 'rgba(255,225,151,0.16)', 48, 78, 45, 31);
    ell(g, 'rgba(255,230,163,0.15)', 48, 76, 35, 27);
    ell(g, '#6b5339', 48, 5, 13, 4);
    ell(g, '#bd975b', 48, 5, 10, 2);
    rect(g, '#6e563b', 47, 7, 2, 28);
    for (const x of [23, 48, 73]) {
      limb(g, '#7d6241', [48, 32], [x, 68], 1);
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        ell(g, '#c6a36a', 48 + (x - 48) * t, 32 + t * 36, 1.4, 1.6);
      }
    }
    ell(g, '#785b3c', 48, 75, 29, 13);
    ell(g, '#c49654', 48, 75, 27, 10);
    poly(g, '#c7a778', [[27, 76], [69, 76], [67, 91], [59, 103], [48, 109], [37, 103], [29, 91]]);
    poly(g, '#f7dfac', [[29, 77], [67, 77], [64, 92], [56, 102], [48, 107], [40, 102], [32, 92]]);
    poly(g, '#fff0c2', [[39, 77], [58, 77], [56, 91], [48, 105], [41, 91]]);
    for (const x of [35, 48, 61]) limb(g, '#a88455', [x, 77], [48, 106], 0.7);
    for (const x of [23, 34, 48, 62, 73]) ell(g, '#fff0c1', x, 75, 3, 3);
    return g;
  });
}

function drawHouse(ctx: Ctx, floorY: number, camX: number, roof = 0): void {
  rect(ctx, K.wall, 0, roof, W, floorY - roof);
  const grid = coffer();
  for (let x = -wrap(camX, 114); x < W; x += 114) put(ctx, grid, x, 0);
  const panel = plasterBay();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 55, W, floorY - 55);
  ctx.clip();
  for (let x = -wrap(camX, HOUSE_BAY); x < W; x += HOUSE_BAY) put(ctx, panel, x, 55);
  ctx.restore();
  const wood = floorY - 37;
  rect(ctx, '#574131', 0, wood, W, 37);
  rect(ctx, '#866649', 0, wood, W, 2);
  rect(ctx, '#a5835e', 0, wood + 1, W, 1);
  for (let x = -wrap(camX, 27); x < W; x += 27) {
    rect(ctx, '#6a4d37', x + 2, wood + 5, 23, 28);
    rect(ctx, '#7c5e42', x + 4, wood + 7, 19, 1);
    rect(ctx, '#483628', x + 24, wood + 5, 1, 29);
  }
}

function drawPendants(ctx: Ctx, camX: number): void {
  const light = pendant();
  for (let x = 90 - wrap(camX, HOUSE_BAY) - HOUSE_BAY; x < W; x += HOUSE_BAY) {
    if (on(x, light.width / ART)) put(ctx, light, x, 27);
  }
}

/**
 * One bay of the grand curtain, its rod at y = top and its hem on the stage at `bottom`: the pack's
 * swags and tails, then its plain drape stretched as far down as the wall needs (the folds run straight
 * down, so it has no seam), then the fringed hem.
 */
function drawCurtain(ctx: Ctx, x: number, top: number, bottom: number): void {
  const c = A.curtain;
  const drape = pack('curtain-drape');
  const valance = pack('curtain-top');
  const depth = Math.round(c.top * 0.64);
  const from = top + depth;
  const to = bottom - c.hem;
  // The plain drape, stretched down the wall: its folds run straight down, so it stays seamless.
  ctx.drawImage(drape, Math.round(x * 2) / 2, from, drape.width / 2, to - from);
  ctx.drawImage(valance, Math.round(x * ART) / ART, top, c.w, depth);
  put(ctx, pack('curtain-hem'), x, to);
}

/** A shallow Tudor arch with a pointed crown and rounded shoulders. */
function arch(ctx: Ctx, x: number, top: number, w: number, bottom: number, inset: number): void {
  const mid = x + w / 2;
  const left = x + inset;
  const right = x + w - inset;
  const crown = top + inset;
  const shoulder = Math.min(31, w * 0.115);
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  ctx.lineTo(left, crown + 49);
  ctx.bezierCurveTo(left, crown + 19, left + shoulder, crown + 14, mid, crown);
  ctx.bezierCurveTo(right - shoulder, crown + 14, right, crown + 19, right, crown + 49);
  ctx.lineTo(right, bottom);
  ctx.closePath();
}

function drawProscenium(ctx: Ctx, x: number, top: number, w: number, floorY: number): void {
  const bands = ['#75634e', '#d4bda0', '#9d866b', '#c9b294', '#e0c9a8', '#8d755c'];
  for (let i = 0; i < bands.length; i++) {
    arch(ctx, x, top, w, floorY, i * 2);
    ctx.fillStyle = bands[i]!;
    ctx.fill();
  }
  ctx.save();
  arch(ctx, x, top, w, floorY, 12);
  ctx.clip();
  rect(ctx, '#151e2e', x, top, w, floorY - top);
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(w / A.curtain.w, 1);
  drawCurtain(ctx, 0, top + 6, floorY);
  ctx.restore();
  ctx.restore();
  for (const dx of [1, w - 11]) {
    rect(ctx, '#614634', x + dx, floorY - 36, 10, 36);
    rect(ctx, '#8b6749', x + dx + 2, floorY - 34, 4, 34);
    rect(ctx, '#b28d65', x + dx, floorY - 36, 10, 2);
  }
  ornament(ctx, x + w / 2, top + 5, 2.1, '#a78b65');
}

/** One folding auditorium seat, with its wooden arm caps. */
export function drawAudSeat(ctx: Ctx, x: number, y: number, up = false, scale = 1): void {
  const seat = sprite(`aud:seat:${up}`, () => {
    const g = blank(61, 53);
    poly(g, '#26342b', [[8, 3], [15, 0], [47, 0], [54, 4], [54, 31], [50, 47], [12, 47], [7, 32]]);
    poly(g, '#405b4b', [[10, 5], [16, 2], [46, 2], [52, 6], [50, 31], [11, 31]]);
    rect(g, '#566d58', 16, 3, 30, 2);
    poly(g, '#30473a', up
      ? [[12, 15], [49, 15], [52, 37], [48, 44], [13, 44], [9, 36]]
      : [[10, 32], [51, 32], [57, 42], [53, 49], [7, 49], [3, 43]]);
    rect(g, '#212a25', 3, 35, 4, 18);
    rect(g, '#212a25', 54, 35, 4, 18);
    rect(g, '#9c744b', 0, 32, 11, 4);
    rect(g, '#9c744b', 50, 32, 11, 4);
    rect(g, '#bc9462', 1, 32, 9, 1);
    rect(g, '#bc9462', 51, 32, 9, 1);
    return g;
  });
  ctx.drawImage(seat, Math.round(x * ART) / ART, y, seat.width / ART * scale, seat.height / ART * scale);
}

function drawAudienceBank(ctx: Ctx, x: number, floorY: number): void {
  const bank = sprite('aud:audience-bank', () => {
    const g = blank(164 * ART, 47 * ART);
    g.scale(ART, ART);
    for (let row = 0; row < 3; row++) {
      const y = row * 10;
      rect(g, '#827463', 2 + row, y + 15, 157, 11);
      rect(g, '#524737', 2 + row, y + 25, 157, 1);
      for (let i = 0; i < 7; i++) {
        if (i === 3) continue;
        drawAudSeat(g, 4 + i * 22 + row, y, false, 0.66);
      }
      rect(g, '#bba167', 69 + row, y + 18, 20, 1);
    }
    return g;
  });
  put(ctx, bank, x, floorY - bank.height / ART);
}

/** Where ropes and cables start: above the top of the view's reach, so they never end in midair when the view climbs. */
const HUNG_FROM = -80;

export function drawAudWall(ctx: Ctx, level: Level, camX: number): void {
  const d = level.auditorium;
  if (!d) return;
  const floorY = level.floorY;
  drawHouse(ctx, floorY, camX, level.top);
  for (const position of [64, 288, 828]) {
    const x = position - camX;
    if (on(x, 164)) drawAudienceBank(ctx, x, floorY);
  }

  // The grand curtain within the carved stage opening.
  for (const cx of d.curtains) {
    const x = cx - camX;
    if (on(x - 14, A.curtain.w + 28)) drawProscenium(ctx, x - 14, WALL_TOP, A.curtain.w + 28, floorY);
  }
  drawPendants(ctx, camX);
  // Battens: a pipe across the loft with a row of dark lamps. They are not the challenge's spotlights.
  for (const b of d.battens) {
    const x = b.x - camX;
    if (!on(x, b.w)) continue;
    rect(ctx, K.ink, Math.round(x), 41, b.w, 4);
    rect(ctx, K.steelHi, Math.round(x), 42, b.w, 1);
    for (let lx = 12; lx < b.w - 8; lx += 28) {
      const px = Math.round(x + lx);
      rect(ctx, K.ink, px - 1, 45, 2, 3);
      rect(ctx, K.ink, px - 5, 48, 10, 8);
      rect(ctx, K.steel, px - 4, 49, 8, 6);
      rect(ctx, '#2a2433', px - 3, 54, 6, 2);
    }
  }
  // The fly rail: a row of ropes tied off on a pin rail, with sandbags.
  for (const r of d.ropes) {
    const x = r - camX;
    if (!on(x, 64)) continue;
    for (let i = 0; i < 8; i++) {
      const rx = Math.round(x + 4 + i * 7);
      rect(ctx, K.rope, rx, HUNG_FROM, 1, floorY - 50 - HUNG_FROM);
      if (i % 2 === 0) rect(ctx, K.sand, rx - 3, floorY - 74 - (i % 4) * 6, 7, 9);
    }
    rect(ctx, K.ink, Math.round(x), floorY - 52, 62, 5);
    rect(ctx, K.steelHi, Math.round(x), floorY - 52, 62, 1);
  }
  for (const s of d.signs) {
    const b = board(AUDITORIUM_WORDS[s.words]);
    const x = s.x - camX - b.width / 2;
    if (on(x, b.width)) ctx.drawImage(b, Math.round(x), 112);
  }
}

/** The stage floor: the pack's strip, repeated, its lit edge on the line he walks on. */
export function drawAudFloor(ctx: Ctx, level: Level, camX: number): void {
  drawStageFloor(ctx, level.floorY, camX);
}

function drawStageFloor(ctx: Ctx, floorY: number, camX: number): void {
  const floor = pack('stage');
  const step = floor.width / 2;
  rect(ctx, '#33261e', 0, floorY, W, VIEW.height - floorY);
  for (let x = -wrap(camX, step); x < W; x += step) put(ctx, floor, x, floorY - STAGE_EDGE);
}

/** Wing steps, risers and catwalks. Each lit gold edge is the surface he stands on. */
export function drawAudFurniture(ctx: Ctx, level: Level, camX: number): void {
  const steps = pack('steps');
  const seen = new Set<string>();
  for (const s of level.solids) {
    if (s.kind !== 'steps') continue;
    const id = s.id.replace(/-\d+$/, '');
    if (seen.has(id)) continue;
    seen.add(id);
    const left = s.x - STEPS.treads[0]!.x; // the frame's left edge
    const x = left - camX;
    if (on(x, STEPS.w)) put(ctx, steps, x, level.floorY - A.steps.h);
  }
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (!on(x, t.w)) continue;
    if (t.kind === 'riser') put(ctx, pack('riser'), x, t.y - A.riser.surface);
    else if (t.kind === 'catwalk') drawCatwalk(ctx, t, x);
  }
}

function drawCatwalk(ctx: Ctx, t: TopDef, x: number): void {
  const seg = pack('catwalk');
  // Hung from the loft: two cables to each section.
  for (let sx = 0; sx < t.w; sx += CATWALK.section) {
    for (const cx of [8, CATWALK.section - 9]) {
      rect(ctx, K.cable, Math.round(x + sx + cx), HUNG_FROM, 1, t.y - HUNG_FROM);
    }
  }
  for (let sx = 0; sx < t.w; sx += CATWALK.section) put(ctx, seg, x + sx, t.y - A.catwalk.surface);
}

// ---- Flats and booms -------------------------------------------------------------------------

/** The drop flats, each where flatNow says it is, on its two cables from the loft. */
export function drawFlats(ctx: Ctx, level: Level, state: SimState, tune: Tunables, camX: number): void {
  for (let i = 0; i < (level.flats ?? []).length; i++) {
    const r = flatNow(state, level, tune, i);
    const x = r.x - camX;
    if (!on(x, r.w)) continue;
    const top = r.y - A.flat.hooks;
    // The cables, from the loft down to each hook.
    for (const hx of [0.17, 0.83]) rect(ctx, K.cable, Math.round(x + r.w * hx), HUNG_FROM, 1, Math.max(0, Math.round(top) + 2 - HUNG_FROM));
    const cue = SHOW_FLAT_CUE && state.flats[i]!.phase === 1;
    put(ctx, pack(cue ? 'flat-warning' : 'flat-idle'), x, top);
  }
}

/** The lighting booms, lamp leading the way they roll, each with a Staticling riding it. */
export function drawBooms(ctx: Ctx, level: Level, state: SimState, tune: Tunables, camX: number, alpha: number): void {
  const tick = state.tick;
  const art = pack('boom');
  for (let i = 0; i < (level.booms ?? []).length; i++) {
    const def = level.booms![i]!;
    const b = state.booms[i]!;
    const bx = b.prevX + (b.x - b.prevX) * alpha;
    const x = bx - camX;
    if (!on(x, tune.boomWidth)) continue;
    // Drawn from the same box that hurts, grown back by the outline it leaves out.
    const r = boomRect(def, tune, bx);
    put(ctx, art, r.x - 3 - camX, r.y - 2, b.dir < 0);
    // A Staticling rides the base behind the mast, facing the way it rolls, bobbing as it goes. Stomped, it lies
    // flat on the base, sparking for a moment like any discharged Staticling.
    const rx = b.dir < 0 ? tune.boomWidth - BOOM_RIDER.x : BOOM_RIDER.x;
    const feet = def.y - tune.boomHeight + BOOM_RIDER.feet;
    if (b.downAt >= 0) {
      const t = tick - b.downAt;
      drawStaticArt(ctx, t < 40 && Math.floor(t / 6) % 2 === 0 ? 'out-sparks' : 'out', Math.round(x + rx), feet, b.dir < 0, BOOM_RIDER.scale);
      continue;
    }
    const hop = Math.floor((tick + i * 5) / 8) % 2;
    drawStaticArt(ctx, staticWalk(tick + i * 5), Math.round(x + rx), feet - hop, b.dir < 0, BOOM_RIDER.scale);
  }
}

// ---- The challenge: three spotlights -------------------------------------------------------------

/** Where a spotlight's frame goes so its lens is on the middle of its target box. */
function spotAt(r: { x: number; y: number; w: number; h: number }): { x: number; y: number; lx: number; ly: number } {
  const lx = r.x + r.w / 2;
  const ly = r.y + r.h / 2;
  return { x: lx - A.spot.lensX, y: ly - A.spot.lensY, lx, ly };
}

/** The three spotlights: dark until he jumps into one, then lit for good, with a steady beam on the stage. */
export function drawSpots({ ctx, level, state, camX }: Frame, task: TaskDef): void {
  const floorY = level.floorY;
  for (let i = 0; i < task.targets.length; i++) {
    const r = task.targets[i]!;
    const s = spotAt(r);
    const x = s.x - camX;
    const lit = state.task.got[i]!;
    if (!on(x - 80, A.spot.w + 160)) continue;
    if (lit) {
      // The beam: a soft wedge from the lens to a pool on the stage, angled toward the audience side.
      const lx = s.lx - camX;
      ctx.fillStyle = K.beam;
      ctx.beginPath();
      ctx.moveTo(lx - 4, s.ly);
      ctx.lineTo(lx + 6, s.ly);
      ctx.lineTo(lx + 70, floorY);
      ctx.lineTo(lx - 10, floorY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = K.pool;
      ctx.beginPath();
      ctx.ellipse(lx + 30, floorY, 42, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The clamp's pipe, out to the frame.
    rect(ctx, K.ink, Math.round(x - 6), Math.round(s.y), A.spot.w + 12, 2);
    put(ctx, pack(lit ? 'spot-on' : 'spot-off'), x, s.y);
  }
}

// ---- Check-ins and the door ----------------------------------------------------------------------

/** A check-in: the stage manager's booth on the stage, its top lamp green once he has checked in. */
export function drawAudCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const booth = pack('booth');
  const w = booth.width / 2;
  const h = booth.height / 2;
  put(ctx, booth, x - w / 2, floorY - h);
  rect(ctx, K.ink, x - 6, floorY - h - 6, 12, 6);
  rect(ctx, stamped ? K.green : '#3a3f48', x - 5, floorY - h - 5, 10, 4);
}

/** The basement door's picture, logical px: a stone arch round an old plank door. */
const CREEPY = { w: 78, h: 106, doorW: 56, doorH: 92 } as const;

/**
 * The creepy old door down to the basement (Nick, Dec 17), drawn in code: it stands in for Nick's art (prompt #48,
 * drawAudDoor) until that sheet is in. Rough stone arch, warped dark planks on rusted iron straps, cobwebs, a barred peephole with eyes behind it, a
 * crooked BASEMENT tag, and a sickly glow under it. Chained and padlocked while the spotlights are out; standing open on the dark steps down once he is near.
 */
function creepyDoor(locked: boolean, open: boolean): Sprite {
  return sprite(`aud:creepy:${locked}:${open}`, () => {
    const { w, h, doorW, doorH } = CREEPY;
    const g = blank(w, h);
    const dx = (w - doorW) / 2;
    const dy = h - doorH;
    // The stone arch: rough blocks round the opening, darker towards the floor.
    rect(g, K.ink, 0, 6, w, h - 6);
    for (let y = 7, row = 0; y < h; y += 8, row++) {
      for (let x = 1 - (row % 2) * 6; x < w - 1; x += 12) {
        const shade = ['#5e5850', '#544e47', '#4a453f', '#615a51'][(x * 3 + row * 5) & 3]!;
        rect(g, shade, Math.max(1, x), y, Math.min(11, w - 1 - Math.max(1, x)), 7);
        rect(g, '#6f685e', Math.max(1, x), y, Math.min(11, w - 1 - Math.max(1, x)), 1);
      }
    }
    // The arch's top, rounded off: the corners are wall again.
    for (let i = 0; i < 10; i++) {
      const cut = Math.round(10 - Math.sqrt(100 - (10 - i) ** 2));
      g.clearRect(0, 6 + i, cut, 1);
      g.clearRect(w - cut, 6 + i, cut, 1);
    }
    // A keystone with a crack through it.
    rect(g, K.ink, w / 2 - 6, 4, 12, 10);
    rect(g, '#6c655b', w / 2 - 5, 5, 10, 8);
    rect(g, K.ink, w / 2, 6, 1, 3);
    rect(g, K.ink, w / 2 + 1, 9, 1, 3);
    // The opening itself.
    rect(g, '#050307', dx - 1, dy - 1, doorW + 2, doorH + 1);
    if (open) {
      // The steps down into the dark, lit faintly green from below.
      for (let i = 0; i < 7; i++) {
        const y = dy + 34 + i * 8;
        rect(g, `rgba(120, 210, 140, ${0.05 + i * 0.03})`, dx + 4 + i * 2, y, doorW - 8 - i * 4, 2);
      }
      rect(g, 'rgba(120, 210, 140, 0.22)', dx + 8, h - 6, doorW - 16, 5);
      // The door swung in against the left jamb, seen nearly edge on.
      rect(g, K.ink, dx - 1, dy, 9, doorH);
      rect(g, '#3a2a20', dx, dy + 1, 7, doorH - 1);
      rect(g, '#4d3829', dx, dy + 1, 2, doorH - 1);
    } else {
      // Warped planks, each a slightly different dark brown, with gaps between.
      const planks = 6;
      const pw = doorW / planks;
      for (let i = 0; i < planks; i++) {
        const px0 = Math.round(dx + i * pw);
        const sag = i === 2 ? 2 : i === 4 ? 1 : 0; // two of them have dropped a little
        rect(g, ['#2b1f17', '#241a13', '#30221a', '#1f1610', '#2b1e15', '#261b13'][i]!, px0, dy + sag, Math.ceil(pw) - 1, doorH - sag);
        rect(g, '#3d2c20', px0, dy + sag, 1, doorH - sag);
        // Damp creeping up from the floor.
        rect(g, 'rgba(70, 90, 60, 0.35)', px0, dy + doorH - 22 + (i % 3) * 3, Math.ceil(pw) - 1, 22 - (i % 3) * 3);
        // Knots and scratch marks.
        rect(g, '#22180f', px0 + 3, dy + 20 + i * 9, 2, 2);
        if (i === 1 || i === 3) for (let k = 0; k < 3; k++) rect(g, '#5d4636', px0 + 1 + k * 2, dy + 46 + k, 1, 8);
      }
      // Rusted iron straps, riveted.
      for (const sy of [dy + 19, dy + doorH - 18]) {
        rect(g, K.ink, dx, sy, doorW, 6);
        rect(g, '#5a3a2a', dx, sy + 1, doorW, 4);
        rect(g, '#7a4a30', dx, sy + 1, doorW, 1);
        for (let x = dx + 4; x < dx + doorW; x += 9) rect(g, '#9a7a5a', x, sy + 2, 2, 2);
      }
      // A ring pull.
      g.save();
      g.strokeStyle = '#6a6460';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(dx + doorW - 10, dy + 54, 4, 0, Math.PI * 2);
      g.stroke();
      g.restore();
      // The glow under the door: something down there is lit.
      rect(g, 'rgba(120, 210, 140, 0.55)', dx + 2, h - 2, doorW - 4, 2);
      // A barred peephole, and two eyes in the dark behind it.
      const gx = Math.round(w / 2 - 9);
      rect(g, K.ink, gx - 1, dy + 4, 20, 12);
      rect(g, '#07050a', gx, dy + 5, 18, 10);
      rect(g, '#d8e86a', gx + 4, dy + 9, 3, 2);
      rect(g, '#d8e86a', gx + 11, dy + 9, 3, 2);
      rect(g, '#101008', gx + 5, dy + 9, 1, 2);
      rect(g, '#101008', gx + 12, dy + 9, 1, 2);
      for (let x = gx + 2; x < gx + 18; x += 5) rect(g, '#6a6460', x, dy + 5, 2, 10);
      // A crooked cardboard tag on a nail, in both languages.
      const [en, es] = AUDITORIUM_WORDS.basement;
      const tw = Math.max(textWidth(en), textWidth(es)) + 6;
      const tag = blank(tw, 20);
      rect(tag, '#1a120c', 0, 0, tw, 20);
      rect(tag, '#c9b48a', 1, 1, tw - 2, 18);
      drawTextCentred(tag, en, tw / 2, 2, '#5a1712');
      drawTextCentred(tag, es, tw / 2, 11, '#5a1712');
      // Hung a pixel lower on its right end: crooked, but the words stay crisp.
      const tx = Math.round(w / 2 - tw / 2);
      g.drawImage(tag.canvas, 0, 0, tw / 2, 20, tx, dy + 28, tw / 2, 20);
      g.drawImage(tag.canvas, tw / 2, 0, tw / 2, 20, tx + tw / 2, dy + 29, tw / 2, 20);
      rect(g, '#9a9a9a', w / 2 - 1, dy + 27, 2, 2);
      if (locked) {
        // A heavy chain across, and a padlock.
        for (let x = dx - 2; x < dx + doorW + 2; x += 4) {
          const y = dy + 60 + Math.round(Math.sin((x - dx) / doorW * Math.PI) * 4);
          rect(g, '#2a2a2e', x, y, 4, 3);
          rect(g, '#8a8a90', x + 1, y, 2, 1);
        }
        rect(g, K.ink, w / 2 - 5, dy + 64, 10, 11);
        rect(g, '#8a7440', w / 2 - 4, dy + 68, 8, 6);
        rect(g, '#b49a5a', w / 2 - 4, dy + 68, 8, 1);
        rect(g, '#9a9a9a', w / 2 - 3, dy + 65, 6, 3);
      }
    }
    // Cobwebs in the arch's upper corners.
    g.save();
    g.strokeStyle = 'rgba(225, 225, 230, 0.55)';
    g.lineWidth = 0.6;
    for (const [cx, sx] of [[dx, 1], [dx + doorW, -1]] as const) {
      for (let r = 4; r <= 12; r += 4) {
        g.beginPath();
        g.moveTo(cx, dy + r);
        g.quadraticCurveTo(cx + sx * r * 0.45, dy + r * 0.45, cx + sx * r, dy);
        g.stroke();
      }
      for (const a of [0.2, 0.75, 1.3]) {
        g.beginPath();
        g.moveTo(cx, dy);
        g.lineTo(cx + sx * Math.cos(a) * 13, dy + Math.sin(a) * 13);
        g.stroke();
      }
    }
    g.restore();
    return g;
  });
}

/** Where the art's blank tag hangs on the door, logical px from the frame's top left: its centre x and its top. */
const TAG_AT = { x: 37, y: 47 } as const;

/** The BASEMENT / SÓTANO card laid over the art's tag, a little larger so both words fit. */
function basementTag(): Sprite {
  return sprite('aud:basement-tag', () => {
    const [en, es] = AUDITORIUM_WORDS.basement;
    const tw = Math.max(textWidth(en), textWidth(es)) + 6;
    const g = blank(tw, 20);
    rect(g, '#3a2414', 0, 0, tw, 20);
    rect(g, '#d2a46a', 1, 1, tw - 2, 18);
    rect(g, '#b8864e', 1, 17, tw - 2, 2);
    drawTextCentred(g, en, tw / 2, 2, '#4a120e');
    drawTextCentred(g, es, tw / 2, 11, '#4a120e');
    return g;
  });
}

/** The caged bulb on the wall beside the basement door, logical px. */
function cageBulb(lit: number): Sprite {
  return sprite(`aud:bulb:${lit}`, () => {
    const g = blank(9, 12);
    rect(g, K.ink, 2, 0, 5, 3);
    rect(g, lit > 0 ? (lit > 1 ? '#f4e8a0' : '#b4ad78') : '#5a5848', 2, 3, 5, 6);
    rect(g, K.ink, 1, 3, 1, 7);
    rect(g, K.ink, 7, 3, 1, 7);
    rect(g, K.ink, 1, 9, 7, 1);
    rect(g, K.ink, 4, 3, 1, 6);
    return g;
  });
}

/** The basement door, centred on cx, standing on the stage, with a bare caged bulb beside it (steady: no flicker, no flashes). */
export function drawAudDoor(ctx: Ctx, cx: number, floorY: number, locked: boolean, open = false, tick = 0): void {
  let left: number;
  if (frameReady('aud-basement-shut')) {
    // Nick's art (prompt 48), with the BASEMENT / SÓTANO words drawn over its blank tag, in both languages.
    const shown = locked ? 'aud-basement-locked' : open ? 'aud-basement-open' : 'aud-basement-shut';
    const art = pack(shown);
    const w = art.width / ART;
    left = Math.round(cx - w / 2);
    put(ctx, art, left, floorY - art.height / ART);
    if (shown !== 'aud-basement-open') put1(ctx, basementTag(), left + TAG_AT.x - basementTag().width / 2, floorY - CREEPY.h + TAG_AT.y);
  } else {
    const door = creepyDoor(locked, open && !locked);
    left = Math.round(cx - door.width / 2);
    put1(ctx, door, left, floorY - door.height);
  }
  // The bulb's warm pool on the stones, and the bulb itself, beside the arch.
  void tick;
  const lit = 2;
  const bx = left - 6;
  const by = floorY - CREEPY.h + 18;
  ctx.fillStyle = lit > 1 ? 'rgba(240, 225, 150, 0.14)' : 'rgba(240, 225, 150, 0.07)';
  ctx.beginPath();
  ctx.arc(bx + 4.5, by + 6, 16, 0, Math.PI * 2);
  ctx.fill();
  put1(ctx, cageBulb(lit), bx, by);
}

/** The stage behind a scene, with the floor at floorY. */
export function drawAudBackdrop(ctx: Ctx, floorY: number): void {
  drawHouse(ctx, floorY, 0);
  drawProscenium(ctx, 83, 48, 312, floorY);
  drawPendants(ctx, 0);
  drawStageFloor(ctx, floorY, 0);
}
