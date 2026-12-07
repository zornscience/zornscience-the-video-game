// The staff office (Level 5): a painted wall over a sage dado, office carpet,
// desks, filing cabinets, copiers, file carts and the shared copier with its
// three latches. The desks, cabinets, copiers, carts, paper, time clock, door,
// bulletin boards, key rack and carpet are the Level 5 sprite pack's frames,
// cut for the game at art density (two sprite pixels to a logical pixel, so
// they are stamped with put) by scripts/cut-level5.py. What the pack has no
// art for is drawn in code here, in the pack's colours: the wall, the mail
// slots, the windows, the signs, the latches and their stands, the lamps and
// chevrons that warn of a burst or a cart about to roll, the paper critters'
// eyes, and the lock on the door. All of it is original art for the fictional
// Fair Verona High School.

import { drawText, drawTextCentred, textWidth } from './font';
import { bookCartRect, type BookCartDef, type Level, type PaperJetDef, type Solid, type TopDef } from './level';
import { BIG, COPIER, DESK, OFFICE_WORDS } from './office';
import { OFFICE_ANCHORS } from './officepack';
import { pack } from './pack';
import { C, rect, type Ctx } from './palette';
import { blank, put, put1, sprite, type Sprite } from './pix';
import { cartCueing, exitLocked, jamCleared, jetFrames, type BookCartState, type JetState, type SimState } from './sim';
import { VIEW, frames, type Tunables } from './tunables';

const W = VIEW.width;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  wall: '#e4dbbf',
  wallHi: '#ece5cd',
  wallLo: '#cfc5a6',
  dado: '#7f988f', // sage: the cream copiers and the navy desks both stand off it
  dadoHi: '#90a8a0',
  dadoLo: '#6b847b',
  rail: '#f0e6c8',
  railLo: '#a29676',
  ceiling: '#3d4f55',
  ceilingLo: '#2c3b40',
  ink: '#060c26',
  teal: '#173f45',
  tealHi: '#446e6a',
  maroon: '#863e47',
  cream: '#fad5a4',
  corridor: '#5f7183',
  corridorLo: '#4a5a6b',
  slot: '#2b2a35',
  amber: '#ffb637',
  amberHi: '#fff0b0',
  spent: '#8a98a8', // blue-grey: safe, or spent
  spentLo: '#5d6a7a',
  lit: '#5fe08a',
  shade: 'rgba(20, 20, 40, 0.28)',
} as const;

/** How the room is set out, in px above the floor unless they say otherwise. */
export const ROOM = {
  ceiling: 12, // the strip along the top of the view
  dado: 60,
  lightEvery: 192,
  window: { w: 64, h: 54, top: 36 }, // top is from the top of the view
  slotRow: 10,
  slotCol: 14,
  slots: { top: 150, rows: 4 }, // the mail slots' top, above the floor
  board: 150, // a bulletin board's top
  keys: 132,
  sign: 176,
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** Hazard stripes along the floor line, as in the other levels. */
function stripe(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rect(ctx, C.hazardB, x, y, w, h);
  ctx.fillStyle = C.hazardA;
  for (let i = 0; i < w; i += 8) ctx.fillRect(x + i, y, Math.min(4, w - i), h);
}

// ---- Pieces drawn in code -----------------------------------------------------------

/** A sign board with one line in each language. */
function board(words: readonly [string, string], fill: string = K.teal): Sprite {
  return sprite(`office:board:${words[0]}:${fill}`, () => {
    const one = words[0] === words[1];
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, fill, 1, 1, w - 2, h - 2);
    rect(g, K.tealHi, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

/** A bank of mail slots, w px wide. Some hold a letter. */
function slots(w: number): Sprite {
  return sprite(`office:slots:${w}`, () => {
    const cols = Math.max(1, Math.floor((w - 2) / ROOM.slotCol));
    const ww = cols * ROOM.slotCol + 2;
    const hh = ROOM.slots.rows * ROOM.slotRow + 2;
    const g = blank(ww, hh + 3);
    rect(g, K.ink, 0, 0, ww, hh);
    rect(g, '#9b7a55', 1, 1, ww - 2, hh - 2);
    for (let r = 0; r < ROOM.slots.rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 2 + c * ROOM.slotCol;
        const y = 2 + r * ROOM.slotRow;
        rect(g, K.slot, x, y, ROOM.slotCol - 2, ROOM.slotRow - 2);
        if ((r * 7 + c * 3) % 5 < 2) rect(g, '#f3ecda', x + 2, y + 3, ROOM.slotCol - 6, ROOM.slotRow - 5);
      }
    }
    rect(g, K.railLo, 0, hh, ww, 3);
    return g;
  });
}

/** A window onto the corridor that runs to the gymnasium. */
function windowPane(): Sprite {
  return sprite('office:window', () => {
    const { w, h } = ROOM.window;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, '#d9d2bb', 1, 1, w - 2, h - 2);
    rect(g, K.corridor, 4, 4, w - 8, h - 8);
    rect(g, K.corridorLo, 4, h - 18, w - 8, 14); // the corridor's floor
    rect(g, '#c9b27a', 10, 12, 14, 24); // a door across the corridor
    rect(g, '#8e7a4f', 10, 12, 14, 1);
    rect(g, '#e8e1cc', w / 2 - 1, 4, 2, h - 8); // the window's bar
    rect(g, 'rgba(255,255,255,0.18)', 6, 6, 10, h - 12);
    return g;
  });
}

/** A latch: a plate on a stand, with its number. Lit is next; closed is done. */
function latchPlate(n: number, state: 'dark' | 'lit' | 'closed', w: number): Sprite {
  return sprite(`office:latch:${n}:${state}:${w}`, () => {
    const g = blank(w, 22);
    // The plate he stands on: its top row is the latch's top.
    rect(g, K.ink, 0, 0, w, 6);
    rect(g, state === 'lit' ? K.amber : state === 'closed' ? K.spent : '#b8b2a0', 1, 1, w - 2, 4);
    rect(g, state === 'lit' ? K.amberHi : '#e8e2d0', 1, 1, w - 2, 1);
    // The number plate under it, 12 px across.
    const x = Math.round(w / 2 - 7);
    rect(g, K.ink, x, 7, 14, 14);
    rect(g, state === 'lit' ? K.amber : state === 'closed' ? K.spentLo : '#4b4a52', x + 1, 8, 12, 12);
    if (state === 'closed') {
      drawText(g, '✓', x + 4, 10, '#e8edf2');
    } else drawTextCentred(g, String(n), x + 7, 10, state === 'lit' ? K.ink : '#c8c2b0');
    return g;
  });
}

// ---- The room ------------------------------------------------------------------------

export function drawOfficeWall(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const d = level.office;
  if (!d) return;
  const floorY = level.floorY;
  const dadoY = floorY - ROOM.dado;
  rect(ctx, K.wall, 0, 0, W, dadoY);
  // Painted panels: a seam every 96 px.
  for (let x = -wrap(camX, 96); x < W; x += 96) {
    rect(ctx, K.wallLo, x, ROOM.ceiling, 1, dadoY - ROOM.ceiling);
    rect(ctx, K.wallHi, x + 1, ROOM.ceiling, 1, dadoY - ROOM.ceiling);
  }
  // The dado, with a rail along its top.
  rect(ctx, K.dado, 0, dadoY, W, ROOM.dado);
  for (let x = -wrap(camX, 48); x < W; x += 48) rect(ctx, K.dadoLo, x, dadoY + 4, 1, ROOM.dado - 4);
  rect(ctx, K.dadoHi, 0, dadoY + 4, W, 1);
  rect(ctx, K.railLo, 0, dadoY - 1, W, 5);
  rect(ctx, K.rail, 0, dadoY - 1, W, 3);
  // The ceiling and its strip lights (the lab's fitting).
  rect(ctx, K.ceiling, 0, 0, W, ROOM.ceiling);
  rect(ctx, K.ceilingLo, 0, ROOM.ceiling - 2, W, 2);
  rect(ctx, K.ink, 0, ROOM.ceiling, W, 1);
  const light = pack('fluorescent-light');
  for (let k = Math.floor(camX / ROOM.lightEvery) - 1; k * ROOM.lightEvery < camX + W; k++) {
    const x = k * ROOM.lightEvery + 60 - camX;
    // No light where a ceiling tile breaks for a Staticling: the tile needs its grid cell clear.
    const hole = level.staticlings.some((z) => z.drop && !z.drop.portal && z.startX + 9 - camX > x - 22 && z.startX + 9 - camX < x + light.width + 22);
    if (on(x, light.width) && !hole) put1(ctx, light, x, ROOM.ceiling - 2);
  }

  const win = windowPane();
  for (const x of d.windows) if (on(x - camX, win.width)) put1(ctx, win, x - camX, ROOM.window.top);
  for (const s of d.slots) {
    const bank = slots(s.w);
    if (on(s.x - camX, bank.width)) put1(ctx, bank, s.x - camX, floorY - ROOM.slots.top);
  }
  const notice = pack('bulletin-board');
  for (const x of d.boards) if (on(x - camX, notice.width / 2)) put(ctx, notice, x - camX, floorY - ROOM.board);
  const keys = pack('keys-and-pa-speaker');
  for (const x of d.keys) if (on(x - camX, keys.width / 2)) put(ctx, keys, x - camX, floorY - ROOM.keys);
  for (const s of d.signs) {
    const sign = board(OFFICE_WORDS[s.words], s.words === 'jam' ? K.maroon : K.teal);
    const x = Math.round(s.x - sign.width / 2 - camX);
    if (!on(x, sign.width)) continue;
    // PAPER JAM shivers a pixel from side to side until the jam is cleared: a rattle, not a flash.
    const shiver = s.words === 'jam' ? Math.floor(tick / 6) % 2 : 0;
    put1(ctx, sign, x + shiver, s.words === 'school' ? 20 : floorY - ROOM.sign);
  }
  // The door he came in by.
  const door = pack('service-exit');
  const ex = d.entry - door.width / 4 - camX;
  if (on(ex, door.width / 2)) put(ctx, door, ex, floorY - door.height / 2);
}

/** The office carpet, length after length, lapped a pixel so no seam shows. */
export function drawOfficeFloor(ctx: Ctx, level: Level, camX: number): void {
  const carpet = pack('office-carpet');
  const step = carpet.width / 2 - 1;
  for (let x = -wrap(camX, step) - step; x < W; x += step) put(ctx, carpet, x, level.floorY);
}

/** The room behind a scene: wall, dado and carpet, with the floor at floorY. */
export function drawOfficeBackdrop(ctx: Ctx, floorY: number): void {
  const dadoY = floorY - ROOM.dado;
  rect(ctx, K.wall, 0, 0, W, dadoY);
  for (let x = 0; x < W; x += 96) rect(ctx, K.wallLo, x, 0, 1, dadoY);
  rect(ctx, K.dado, 0, dadoY, W, ROOM.dado);
  rect(ctx, K.railLo, 0, dadoY - 1, W, 5);
  rect(ctx, K.rail, 0, dadoY - 1, W, 3);
  const carpet = pack('office-carpet');
  for (let x = 0; x < W; x += carpet.width / 2 - 1) put(ctx, carpet, x, floorY);
  rect(ctx, '#10151c', 0, floorY + carpet.height / 2, W, VIEW.height);
}

// ---- Furniture and machines -------------------------------------------------------------

type CopierPose = 'idle' | 'warning' | 'firing';

/** How a copier looks: firing while any of its bursts is out, warning while one is coming. */
export function copierPose(level: Level, state: SimState, id: string): CopierPose {
  let pose: CopierPose = 'idle';
  for (let i = 0; i < (level.jets ?? []).length; i++) {
    if (level.jets![i]!.copier !== id) continue;
    const phase = state.jets[i]!.phase;
    if (phase === 'active') return 'firing';
    if (phase === 'warn') pose = 'warning';
  }
  return pose;
}

/** A copier, its cabinet exactly on its solid. */
export function drawCopier(ctx: Ctx, x: number, floorY: number, big: boolean, pose: CopierPose, tick: number): void {
  const a = big ? OFFICE_ANCHORS['big-copier'] : OFFICE_ANCHORS.copier;
  const w = big ? BIG.w : COPIER.w;
  const art = pack(`${big ? 'big-copier' : 'copier'}-${pose}`);
  const shiver = pose === 'warning' ? (Math.floor(tick / 4) % 2 === 0 ? -1 : 1) * (big ? 1 : 0.5) : 0;
  rect(ctx, K.shade, x - 3, floorY - 1, w + 6, 3);
  put(ctx, art, x + w / 2 - (a.left + a.w / 2) + shiver, floorY - art.height / 2);
}

export function drawOfficeSolid(ctx: Ctx, s: Solid, level: Level, state: SimState, camX: number, tick: number): void {
  const x = s.x - camX;
  if (x > W + 60 || x + s.w < -60) return;
  if (s.kind === 'copier') {
    const big = s.w === BIG.w && s.h === BIG.h;
    drawCopier(ctx, x, level.floorY, big, big && jamCleared(state, level) ? 'idle' : copierPose(level, state, s.id), tick);
  } else if (s.kind === 'filer') {
    rect(ctx, K.shade, x - 2, level.floorY - 1, s.w + 4, 3);
    put(ctx, pack('filing-cabinet'), x, s.y);
  }
}

/** Desks, and the latches on their stands. He is drawn after them: walking the floor he passes in front of a desk, and standing on one he is on it. */
export function drawOfficeTops(ctx: Ctx, level: Level, state: SimState, camX: number): void {
  const desk = pack('staff-desk');
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (!on(x - DESK.inset, DESK.w)) continue;
    if (t.kind === 'desk') {
      rect(ctx, K.shade, x - DESK.inset, level.floorY - 1, DESK.w, 3);
      put(ctx, desk, x - DESK.inset, t.y);
    } else if (t.kind === 'latch') drawLatch(ctx, level, state, t, x);
  }
}

function drawLatch(ctx: Ctx, level: Level, state: SimState, t: TopDef, x: number): void {
  const i = level.latches!.findIndex((l) => l.id === t.id);
  const look = i < state.latch ? 'closed' : i === state.latch ? 'lit' : 'dark';
  // The stand: a steel post from the floor up to the plate.
  const mid = Math.round(x + t.w / 2);
  rect(ctx, K.ink, mid - 3, t.y + 20, 6, level.floorY - t.y - 20);
  rect(ctx, '#9aa2ad', mid - 2, t.y + 20, 4, level.floorY - t.y - 20);
  rect(ctx, K.ink, mid - 8, level.floorY - 3, 16, 3);
  put1(ctx, latchPlate(i + 1, look, t.w), x, t.y);
}

// ---- Paper bursts -----------------------------------------------------------------------

/** Cue, burst, spent sheets: what a burst looks like at each moment. The burst is drawn inside the band that hurts, and only while it hurts. */
export function drawJet(ctx: Ctx, def: PaperJetDef, js: JetState, tune: Tunables, camX: number, tick: number, floorY: number): void {
  const x = def.x - camX;
  if (x > W + 20 || x + def.w < -20) return;
  const len = jetFrames(tune);
  const mid = def.y + def.h / 2;
  // Where its reach ends, marked on the floor the whole time.
  const end = def.dir < 0 ? x : x + def.w - 8;
  stripe(ctx, end, floorY, 8, 3);
  const mouth = def.dir < 0 ? x + def.w : x; // the tray it comes out of
  if (js.phase === 'warn') {
    // The tray's lamp is amber, and the sheets stick out and shiver.
    const cue = pack('paper-warning');
    const shiver = Math.floor(tick / 4) % 2;
    const cx = def.dir < 0 ? x + def.w - cue.width / 2 : x;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, def.y - 6, def.w, def.h + 12);
    ctx.clip();
    put(ctx, cue, cx + shiver, mid - cue.height / 4);
    ctx.restore();
    lamp(ctx, mouth, def.y - 8, K.amber);
    // Chevrons stack up along the band, pointing the way it will fire, until they reach its far end:
    // how long is left, and exactly how far it will reach.
    const count = 4;
    const shown = Math.min(count, 1 + Math.floor((js.t / len.warn) * count));
    for (let i = 0; i < shown; i++) {
      const cx2 = def.dir < 0 ? x + def.w - 18 - i * 24 : x + 8 + i * 24;
      chevron(ctx, cx2, mid - 6, def.dir);
    }
  } else if (js.phase === 'active') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, def.y, def.w, def.h);
    ctx.clip();
    const art = pack(def.dir < 0 ? 'paper-burst-left' : 'paper-burst-right');
    // The volley scrolls outward, 2 px a step, wrapping inside the band.
    const travel = (Math.floor(tick / 2) * 4) % 24;
    for (const k of [-1, 0, 1]) put(ctx, art, x + def.dir * (travel + k * 24) + (def.w - art.width / 2) / 2, mid - art.height / 4);
    // Paper critters: a pair of eyes on a few of the sheets.
    for (let i = 0; i < 3; i++) {
      const ex = x + wrap((def.dir * (travel + i * 34) + 10), def.w - 8);
      rect(ctx, K.ink, ex, mid - 3 + (i % 2) * 4, 2, 2);
      rect(ctx, K.ink, ex + 4, mid - 3 + (i % 2) * 4, 2, 2);
    }
    ctx.restore();
    lamp(ctx, mouth, def.y - 8, K.amber);
  } else {
    lamp(ctx, mouth, def.y - 8, K.spent);
    if (js.fired && js.t < frames(tune.jetRecover)) {
      // The spent sheets drift down and fade. They hurt nothing.
      const k = js.t / frames(tune.jetRecover);
      ctx.globalAlpha = 1 - k;
      const art = pack('paper-recovery');
      put(ctx, art, x + (def.w - art.width / 2) / 2, mid - art.height / 4 + k * 12);
      ctx.globalAlpha = 1;
    }
  }
}

/** A small lamp on a copier's tray, 6 px across. */
function lamp(ctx: Ctx, mouthX: number, y: number, color: string): void {
  const x = Math.round(mouthX - 3);
  rect(ctx, K.ink, x - 1, y - 1, 8, 8);
  rect(ctx, color, x, y, 6, 6);
  if (color === K.amber) rect(ctx, K.amberHi, x + 1, y + 1, 2, 2);
}

/** An amber chevron 10 px wide and 12 high, pointing `dir`. */
function chevron(ctx: Ctx, x: number, y: number, dir: -1 | 1): void {
  for (let k = 0; k < 6; k++) {
    const dx = dir > 0 ? k : 5 - k;
    const rows = [y + k, y + 11 - k];
    for (const ry of rows) {
      rect(ctx, K.ink, x + dx - 1, ry - 1, 6, 3);
    }
  }
  for (let k = 0; k < 6; k++) {
    const dx = dir > 0 ? k : 5 - k;
    rect(ctx, K.amber, x + dx, y + k, 4, 1);
    rect(ctx, K.amber, x + dx, y + 11 - k, 4, 1);
  }
}

// ---- File carts ----------------------------------------------------------------------------

/** The landing edge of a cart: a pale lip exactly as wide as its box, its top row the box's top. */
function rim(ctx: Ctx, x: number, top: number, w: number): void {
  rect(ctx, C.outline, x - 1, top - 1, w + 2, 5);
  rect(ctx, C.lip, x, top, w, 3);
  rect(ctx, C.white, x, top, w, 1);
}

export function drawFileCart(ctx: Ctx, cs: BookCartState, def: BookCartDef, level: Level, tune: Tunables, alpha: number, camX: number, tick: number): void {
  const wx = Math.round(cs.prevX + (cs.x - cs.prevX) * alpha);
  const x = wx - camX;
  if (x > W + 40 || x + tune.bookCartWidth < -40) return;
  const r = bookCartRect(level, tune, wx);
  // Its patrol's ends are striped on the floor.
  if (def.xMax - camX > -16 && def.xMin - camX < W + 16) {
    stripe(ctx, def.xMin - camX, level.floorY, 16, 3);
    stripe(ctx, def.xMax - camX - 16, level.floorY, 16, 3);
  }
  rect(ctx, K.shade, x - 2, level.floorY - 1, r.w + 4, 3);
  const cue = cartCueing(cs, tune);
  const art = pack(cs.stopped ? 'file-cart-stopped' : cs.dir < 0 ? 'file-cart-left' : 'file-cart-right');
  // Its wheels rattle through the cue.
  const rattle = cue ? (Math.floor(tick / 3) % 2 === 0 ? -1 : 1) : 0;
  put(ctx, art, x + r.w / 2 - OFFICE_ANCHORS.cart.mid + rattle, level.floorY - art.height / 2);
  rim(ctx, x, r.y, r.w);
  if (cue || (cs.stopped && cs.parked)) {
    // A lamp plate over the end it will lead with, with an arrow the way it will go: amber, or blue-grey once it is parked.
    const lx = Math.round(cs.dir > 0 ? x + r.w - 13 : x + 1);
    const ly = r.y - 17;
    rect(ctx, K.ink, lx - 1, ly - 1, 14, 14);
    rect(ctx, cue ? K.amber : K.spent, lx, ly, 12, 12);
    if (cue) {
      for (let k = 0; k < 4; k++) {
        const dx = cs.dir > 0 ? 3 + k : 8 - k;
        rect(ctx, K.ink, lx + dx, ly + 2 + k, 1, 8 - 2 * k);
      }
    }
  }
}

// ---- Check-ins and the door ------------------------------------------------------------------

export function drawOfficeCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const clock = pack('checkpoint-time-clock');
  put(ctx, clock, x - clock.width / 4, floorY - clock.height / 2);
  // The card slot's lamp: dark until he has clocked in, then green.
  const lx = Math.round(x - 5);
  rect(ctx, K.ink, lx - 1, floorY - 76, 12, 6);
  rect(ctx, stamped ? K.lit : '#3a3f48', lx, floorY - 75, 10, 4);
}

/** The service door out to the gymnasium corridor, centred on cx, with its lock lamp. */
export function drawOfficeDoor(ctx: Ctx, cx: number, floorY: number, locked: boolean, tick: number): void {
  const door = pack('service-exit');
  put(ctx, door, cx - door.width / 4, floorY - door.height / 2);
  // A padlock over the push bar while the jam holds the door; a green lamp once it is open.
  const lx = Math.round(cx - 6);
  const ly = floorY - 44;
  if (locked) {
    const bob = Math.floor(tick / 30) % 2;
    rect(ctx, K.ink, lx + 2, ly - 7 + bob, 8, 8);
    rect(ctx, '#c9ced6', lx + 3, ly - 6 + bob, 6, 7);
    rect(ctx, K.ink, lx + 4, ly - 5 + bob, 4, 5);
    rect(ctx, K.ink, lx - 1, ly + bob, 14, 12);
    rect(ctx, K.amber, lx, ly + 1 + bob, 12, 10);
    rect(ctx, K.ink, lx + 5, ly + 4 + bob, 2, 4);
  } else {
    rect(ctx, K.ink, lx - 1, ly + 1, 14, 8);
    rect(ctx, K.lit, lx, ly + 2, 12, 6);
  }
}

/** True while the door at the end is still locked. */
export function officeDoorLocked(level: Level, state: SimState): boolean {
  return exitLocked(state, level);
}
