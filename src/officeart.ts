// The staff office (Level 5): a painted wall over a sage dado, office carpet,
// desks, filing cabinets, copiers, file carts and the jammed shared copier
// that rolls about the far end. The desks, cabinets, copiers, carts, paper, time clock, door,
// bulletin boards, key rack and carpet are the Level 5 sprite pack's frames,
// cut for the game at art density (two sprite pixels to a logical pixel, so
// they are stamped with put) by scripts/cut-level5.py. What the pack has no
// art for is drawn in code here, in the pack's colours: the wall, the mail
// slots, the windows, the signs, the wall counters, the jam lamps, the tray lamps, the paper critters'
// eyes, and the lock on the door. All of it is original art for the fictional
// Fair Verona High School.

import { drawTextCentred, textWidth } from './font';
import { HR_POSTERS, bookCartRect, type BookCartDef, type Level, type PaperJetDef, type PosterKind, type Solid, type TopDef } from './level';
import { BIG, COPIER, DESK, OFFICE_WORDS, PLATFORM } from './office';
import { OFFICE_ANCHORS } from './officepack';
import { pack } from './pack';
import { C, rect, type Ctx } from './palette';
import { blank, put, put1, refit, sprite, trimmed, type Sprite } from './pix';
import { exitLocked, jamCleared, roamerJet, type BookCartState, type JetState, type SimState } from './sim';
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

/**
 * A bank of mail slots, w px wide (art 35, at art density). The art is six slots wide; a bank of another width keeps
 * its first and last slot and repeats the four between, each 14 px with the divider on its left.
 */
function slots(w: number): Sprite {
  return sprite(`office:slots:${w}`, () => {
    const cols = Math.max(2, Math.floor((w - 2) / ROOM.slotCol));
    const src = pack('office-kit-mail-slots');
    const out: number[] = [];
    for (let c = 0; c < 32; c++) out.push(c);
    for (let k = 0; k < cols - 2; k++) for (let c = 0; c < 28; c++) out.push(32 + (k % 4) * 28 + c);
    for (let c = 144; c < src.width; c++) out.push(c);
    return refit(src, out, Array.from({ length: src.height }, (_, i) => i));
  });
}

// ---- Posters ------------------------------------------------------------------------

/** A poster's height, and its top, in px above the floor. Its width follows its longest line. */
export const POSTER = { h: 64, top: 150, minW: 56 } as const;

/** How wide a poster with these lines is. */
export function posterWidth(lines: readonly string[]): number {
  return Math.max(POSTER.minW, ...lines.map((l, i) => textWidth(l, i === 2 && lines[2] === '0' ? 2 : 1) + 10));
}

const HR_HEADER: Partial<Record<PosterKind, string>> = {
  wash: '#2f7fbf',
  bcn: '#b33a3a',
  jam: '#2e8b57',
  lift: '#d08a18',
  lunch: '#6a5acd',
  cuts: '#c0504d',
};

/** A poster: an HR notice on white with a coloured header, or a black-framed "inspirational" print. */
export function poster(kind: PosterKind, lines: readonly string[]): Sprite {
  return sprite(`office:poster:${kind}:${lines.join('|')}`, () => {
    const w = posterWidth(lines);
    const h = POSTER.h;
    const g = blank(w, h + 2);
    const [title = '', one = '', two = ''] = lines;
    if (HR_POSTERS.includes(kind)) {
      rect(g, K.ink, 0, 0, w, h);
      rect(g, '#f7f4ea', 1, 1, w - 2, h - 2);
      rect(g, HR_HEADER[kind] ?? K.teal, 1, 1, w - 2, 11);
      drawTextCentred(g, title, w / 2, 3, '#ffffff');
      hrIcon(g, kind, w, two);
      drawTextCentred(g, one, w / 2, 37, K.ink);
      if (kind !== 'jam') drawTextCentred(g, two, w / 2, 46, K.ink); // the jam count is the big number in its icon
      // The fine print nobody reads.
      for (let y = 56; y < h - 3; y += 3) rect(g, '#b9b4a6', 5, y, w - 10 - ((y * 7) % 9), 1);
    } else {
      rect(g, K.ink, 0, 0, w, h);
      rect(g, '#151a26', 2, 2, w - 4, h - 4);
      rect(g, '#3a4152', 4, 4, w - 8, 26);
      inspiringPicture(g, kind, 5, 5, w - 10, 24);
      drawTextCentred(g, title, w / 2, 34, '#f2d27a');
      drawTextCentred(g, one, w / 2, 45, '#d9dde3');
      drawTextCentred(g, two, w / 2, 54, '#d9dde3');
    }
    // A strip of tape at the top corners, and its shadow on the wall.
    rect(g, 'rgba(255, 250, 220, 0.75)', 2, 0, 8, 3);
    rect(g, 'rgba(255, 250, 220, 0.75)', w - 10, 0, 8, 3);
    rect(g, 'rgba(60, 50, 30, 0.18)', 2, h, w - 2, 2);
    return g;
  });
}

/** The picture on an "inspirational" poster, in the box at (x, y), w by h. */
function inspiringPicture(g: Ctx, kind: PosterKind, x: number, y: number, w: number, h: number): void {
  const cx = Math.round(x + w / 2);
  if (kind === 'teamwork') {
    rect(g, '#3b5b8a', x, y, w, h);
    rect(g, '#2a3f5f', x, y + h - 5, w, 5);
    // Four office workers; three point at the fourth.
    for (let i = 0; i < 4; i++) {
      const px = cx - 21 + i * 12;
      rect(g, '#f0c9a0', px, y + 6, 4, 4);
      rect(g, i === 3 ? '#c0504d' : '#dfe3e8', px - 1, y + 10, 6, 9);
      if (i < 3) rect(g, '#dfe3e8', px + 5, y + 12, 4 + (2 - i) * 4, 1);
    }
  } else if (kind === 'persevere') {
    const bands = ['#f5b06b', '#e88a5a', '#c76b5e', '#8e5a6e'];
    bands.forEach((c, i) => rect(g, c, x, y + i * 6, w, 6));
    // A mountain, a summit, a tiny flag.
    for (let r = 0; r < 18; r++) rect(g, r < 4 ? '#f4f4f4' : '#5b6170', cx - r, y + h - 18 + r, 2 * r + 1, 1);
    rect(g, K.ink, cx, y + h - 24, 1, 6);
    rect(g, '#c0504d', cx + 1, y + h - 24, 4, 3);
  } else if (kind === 'hang') {
    rect(g, '#5f8a5a', x, y, w, h);
    rect(g, '#6b4a2f', x, y + 3, w, 3); // the branch
    // A cat hanging on by its front paws.
    rect(g, '#9aa1ab', cx - 1, y + 6, 2, 4);
    rect(g, '#9aa1ab', cx + 3, y + 6, 2, 4);
    rect(g, '#9aa1ab', cx - 2, y + 10, 8, 7);
    rect(g, '#9aa1ab', cx - 1, y + 16, 6, 4);
    rect(g, '#9aa1ab', cx - 2, y + 9, 2, 2);
    rect(g, '#9aa1ab', cx + 4, y + 9, 2, 2);
    rect(g, K.ink, cx, y + 12, 1, 1);
    rect(g, K.ink, cx + 3, y + 12, 1, 1);
    rect(g, '#9aa1ab', cx + 5, y + 18, 5, 1); // tail
  } else if (kind === 'synergy') {
    rect(g, '#22304a', x, y, w, h);
    const disc = (ox: number, color: string): void => {
      for (let r = -8; r <= 8; r++) {
        const half = Math.round(Math.sqrt(64 - r * r));
        rect(g, color, ox - half, y + 12 + r, 2 * half, 1);
      }
    };
    disc(cx - 5, 'rgba(87, 199, 227, 0.8)');
    disc(cx + 5, 'rgba(255, 182, 55, 0.7)');
  } else if (kind === 'believe') {
    rect(g, '#4b3a6b', x, y, w, h);
    rect(g, '#ffd75e', cx - 1, y + 3, 3, 18);
    rect(g, '#ffd75e', cx - 9, y + 10, 19, 3);
    for (let k = 0; k < 6; k++) {
      rect(g, '#ffd75e', cx - 6 + k, y + 5 + k, 2, 2);
      rect(g, '#ffd75e', cx + 5 - k, y + 5 + k, 2, 2);
      rect(g, '#ffd75e', cx - 6 + k, y + 18 - k, 2, 2);
      rect(g, '#ffd75e', cx + 5 - k, y + 18 - k, 2, 2);
    }
  } else {
    // inbox: a night sky and one envelope, still waiting.
    rect(g, '#141c33', x, y, w, h);
    for (let k = 0; k < 7; k++) rect(g, '#e8e6d8', x + ((k * 13) % (w - 2)) + 1, y + ((k * 7) % 9) + 1, 1, 1);
    rect(g, K.ink, cx - 9, y + 10, 18, 12);
    rect(g, '#f3ecda', cx - 8, y + 11, 16, 10);
    for (let k = 0; k < 8; k++) {
      rect(g, '#b9b4a6', cx - 8 + k, y + 11 + Math.floor(k / 1.5), 1, 1);
      rect(g, '#b9b4a6', cx + 7 - k, y + 11 + Math.floor(k / 1.5), 1, 1);
    }
  }
}

/** The icon on an HR notice, between its header and its words. */
function hrIcon(g: Ctx, kind: PosterKind, w: number, two: string): void {
  const cx = Math.round(w / 2);
  const y = 14;
  if (kind === 'wash') {
    rect(g, '#8a98a8', cx - 2, y, 10, 3); // the tap
    rect(g, '#8a98a8', cx - 2, y + 3, 3, 3);
    rect(g, '#57c7e3', cx - 1, y + 7, 1, 2);
    rect(g, '#57c7e3', cx, y + 10, 1, 2);
    rect(g, '#f0c9a0', cx - 9, y + 13, 8, 5); // two hands
    rect(g, '#f0c9a0', cx + 1, y + 13, 8, 5);
    rect(g, '#ffffff', cx - 4, y + 11, 3, 3); // bubbles
    rect(g, '#ffffff', cx + 3, y + 10, 2, 2);
  } else if (kind === 'bcn') {
    // A laptop running the training, its progress bar stuck just short of the end.
    rect(g, K.ink, cx - 12, y, 24, 15);
    rect(g, '#dfe8f2', cx - 11, y + 1, 22, 13);
    rect(g, '#2f7fbf', cx - 11, y + 1, 22, 3);
    rect(g, K.ink, cx - 9, y + 8, 18, 4);
    rect(g, '#ffffff', cx - 8, y + 9, 16, 2);
    rect(g, '#2e8b57', cx - 8, y + 9, 15, 2);
    rect(g, '#8a98a8', cx - 14, y + 15, 28, 2); // the keyboard deck
    rect(g, K.ink, cx - 14, y + 17, 28, 1);
  } else if (kind === 'jam') {
    rect(g, K.ink, cx - 10, y - 1, 20, 21);
    rect(g, '#c0392b', cx - 9, y, 18, 19);
    drawTextCentred(g, two, cx, y + 3, '#ffffff', 2);
  } else if (kind === 'lift') {
    // A stick figure squatting to lift a box, the right way.
    rect(g, K.ink, cx - 8, y + 1, 4, 4);
    rect(g, K.ink, cx - 7, y + 5, 2, 7);
    rect(g, K.ink, cx - 7, y + 12, 6, 2);
    rect(g, K.ink, cx - 2, y + 12, 2, 7);
    rect(g, K.ink, cx - 5, y + 7, 6, 1);
    rect(g, '#b07a45', cx + 1, y + 6, 9, 8);
    rect(g, '#7b5636', cx + 1, y + 9, 9, 1);
    rect(g, '#2e8b57', cx + 12, y + 2, 2, 7); // a check mark
    rect(g, '#2e8b57', cx + 10, y + 8, 3, 2);
  } else if (kind === 'lunch') {
    rect(g, '#7b5636', cx - 7, y + 2, 14, 16);
    rect(g, '#b07a45', cx - 6, y + 3, 12, 15);
    rect(g, '#9b6d3e', cx - 6, y + 3, 12, 3);
    rect(g, '#ffffff', cx - 4, y + 9, 8, 5); // the label, blank
    rect(g, '#c0392b', cx - 3, y + 11, 6, 1);
  } else {
    // cuts: a sheet of paper, a red nick, a bandage.
    rect(g, '#b9b4a6', cx - 9, y, 14, 18);
    rect(g, '#ffffff', cx - 8, y + 1, 12, 16);
    rect(g, '#c0392b', cx + 2, y + 6, 3, 1);
    rect(g, '#e7b58b', cx - 1, y + 10, 12, 5);
    rect(g, '#f3d3b0', cx + 3, y + 11, 4, 3);
  }
}

/** A window onto the corridor that runs to the gymnasium (art 35), 64 x 54, at art density. */
function windowPane(): Sprite {
  return pack('office-kit-corridor-window');
}

// ---- The room ------------------------------------------------------------------------

export function drawOfficeWall(ctx: Ctx, level: Level, camX: number, tick: number, posters?: Partial<Record<PosterKind, readonly string[]>>): void {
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
  for (const x of d.windows) if (on(x - camX, win.width / 2)) put(ctx, win, x - camX, ROOM.window.top);
  for (const s of d.slots) {
    const bank = slots(s.w);
    if (on(s.x - camX, bank.width / 2)) put(ctx, bank, s.x - camX, floorY - ROOM.slots.top);
  }
  const notice = pack('bulletin-board');
  for (const x of d.boards) if (on(x - camX, notice.width / 2)) put(ctx, notice, x - camX, floorY - ROOM.board);
  const keys = pack('keys-and-pa-speaker');
  for (const x of d.keys) if (on(x - camX, keys.width / 2)) put(ctx, keys, x - camX, floorY - ROOM.keys);
  // Posters, in the player's language.
  for (const p of d.posters) {
    const lines = posters?.[p.kind];
    if (!lines) continue;
    const art = poster(p.kind, lines);
    const x = Math.round(p.x - art.width / 2 - camX);
    if (on(x, art.width)) put1(ctx, art, x, floorY - POSTER.top);
  }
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

/**
 * The office carpet without the see-through fringe round the pack's frame (art pixels in from left, top, right, bottom).
 * Its top row of dark edging is then exactly at floorY, where his feet are: drawn as it came, the fringe let the wall
 * show through a 2 px strip along the top of the carpet, flecked with dark dots that slid along as he walked.
 */
export function officeCarpet(): Sprite {
  return trimmed(pack('office-carpet'), 4, 4, 4, 4);
}

/** The office carpet, length after length, lapped a pixel so no seam shows, its edge at floorY. */
export function drawOfficeFloor(ctx: Ctx, level: Level, camX: number): void {
  const carpet = officeCarpet();
  const step = carpet.width / 2 - 1;
  for (let x = -wrap(camX, step) - step; x < W; x += step) put(ctx, carpet, x, level.floorY);
  rect(ctx, '#10151c', 0, level.floorY + carpet.height / 2, W, VIEW.height);
}

/** The room behind a scene: wall, dado and carpet, with the floor at floorY. */
export function drawOfficeBackdrop(ctx: Ctx, floorY: number): void {
  const dadoY = floorY - ROOM.dado;
  rect(ctx, K.wall, 0, 0, W, dadoY);
  for (let x = 0; x < W; x += 96) rect(ctx, K.wallLo, x, 0, 1, dadoY);
  rect(ctx, K.dado, 0, dadoY, W, ROOM.dado);
  rect(ctx, K.railLo, 0, dadoY - 1, W, 5);
  rect(ctx, K.rail, 0, dadoY - 1, W, 3);
  const carpet = officeCarpet();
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
export function drawCopier(ctx: Ctx, x: number, floorY: number, big: boolean, pose: CopierPose, tick: number, shudder = false): void {
  const a = big ? OFFICE_ANCHORS['big-copier'] : OFFICE_ANCHORS.copier;
  const w = big ? BIG.w : COPIER.w;
  // No hazard gives a warning (Nick, Dec 6 and Dec 14): before a burst a copier looks and stands exactly as it does
  // at rest. The pack's warning frame, with its amber triangle on the screen, is not shown.
  const art = pack(`${big ? 'big-copier' : 'copier'}-${pose === 'firing' ? 'firing' : 'idle'}`);
  const shiver = shudder ? (Math.floor(tick / 2) % 2 === 0 ? -1 : 1) * (big ? 2 : 0.5) : 0;
  rect(ctx, K.shade, x - 3, floorY - 1, w + 6, 3);
  put(ctx, art, x + w / 2 - (a.left + a.w / 2) + shiver, floorY - art.height / 2);
}

export function drawOfficeSolid(ctx: Ctx, s: Solid, level: Level, state: SimState, camX: number, tick: number): void {
  const x = s.x - camX;
  if (x > W + 60 || x + s.w < -60) return;
  if (s.kind === 'copier') {
    drawCopier(ctx, x, level.floorY, false, copierPose(level, state, s.id), tick);
  } else if (s.kind === 'filer') {
    rect(ctx, K.shade, x - 2, level.floorY - 1, s.w + 4, 3);
    put(ctx, pack('filing-cabinet'), x, s.y);
  }
}

/**
 * Desks, the wall counters over the cart lanes, and the platform by the jammed copier. He is drawn after them:
 * walking the floor he passes in front of a desk, and standing on one he is on it. The carts are drawn after them too.
 */
export function drawOfficeTops(ctx: Ctx, level: Level, camX: number): void {
  const desk = pack('staff-desk');
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (t.kind === 'shelf') {
      // The platform: two filing cabinets side by side, their tops level.
      if (!on(x, PLATFORM.w)) continue;
      const cab = pack('filing-cabinet');
      rect(ctx, K.shade, x - 2, level.floorY - 1, t.w + 4, 3);
      put(ctx, cab, x, t.y);
      put(ctx, cab, x + t.w - cab.width / 2, t.y);
      continue;
    }
    if (t.kind === 'loft') {
      if (on(x, t.w)) highShelf(ctx, t, x);
      continue;
    }
    if (!on(x - DESK.inset, DESK.w)) continue;
    if (t.kind !== 'desk') continue;
    if (overCartLane(level, t)) {
      wallCounter(ctx, t, x - DESK.inset);
      continue;
    }
    rect(ctx, K.shade, x - DESK.inset, level.floorY - 1, DESK.w, 3);
    put(ctx, desk, x - DESK.inset, t.y);
  }
}

/** True for a desk that stands over a file cart's lane: the cart rolls under it. */
export function overCartLane(level: Level, t: TopDef): boolean {
  return level.bookCarts.some((c) => c.stops && t.x < c.xMax && t.x + t.w > c.xMin);
}

/**
 * A desk over a cart lane is a counter fixed to the wall: the desk's top on two brackets into the dado, with nothing
 * standing on the floor. The cart rolls along in front of it and never meets a leg.
 */
function wallCounter(ctx: Ctx, t: TopDef, x: number): void {
  const desk = pack('staff-desk');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, t.y - 1, DESK.w, TABLE_TOP);
  ctx.clip();
  put(ctx, desk, x, t.y);
  ctx.restore();
  // Brackets: a steel arm under each end, angled back into the wall, and its plate on the dado.
  const under = t.y + TABLE_TOP - 1;
  for (const bx of [x + 8, x + DESK.w - 14]) {
    rect(ctx, K.ink, bx, under, 6, 3);
    rect(ctx, K.tealHi, bx + 1, under, 4, 1);
    for (let k = 0; k < 8; k++) rect(ctx, K.ink, bx + 1 + Math.floor(k / 3), under + 2 + k, 2, 1);
    rect(ctx, K.dadoLo, bx - 1, under + 10, 8, 2);
  }
  // Its shadow on the dado.
  rect(ctx, K.shade, x + 2, under, DESK.w - 4, 2);
}

/**
 * The high shelf over the jammed copier: a steel plank on two brackets into the wall, its rim bright like every top
 * he stands on. It is drawn before the copier, so the copier rolls in front of the brackets and under the plank.
 */
function highShelf(ctx: Ctx, t: TopDef, x: number): void {
  // The wooden shelf on two steel brackets (art 35): its plank is 7 px deep, outline and all, the brackets under it.
  // The plank's middle is repeated or trimmed to the shelf's width.
  const art = sprite(`office:shelf:${t.w}`, () => {
    const src = pack('office-kit-wall-shelf');
    const target = Math.round(t.w * 2);
    const cols: number[] = [];
    for (let c = 0; c < 32; c++) cols.push(c);
    for (let i = 0; i < target - 64; i++) cols.push(32 + (i % (src.width - 64)));
    for (let c = src.width - 32; c < src.width; c++) cols.push(c);
    return refit(src, cols, Array.from({ length: src.height }, (_, i) => i));
  });
  put(ctx, art, x, t.y - 1);
}

/** How much of the desk picture's top a wall counter keeps, px. */
const TABLE_TOP = 8;

// ---- The jammed copier --------------------------------------------------------------------

/** Where the jammed copier is drawn this frame, in world px. */
function roamerX(state: SimState, alpha: number): number {
  const r = state.roamer!;
  return Math.round(r.prevX + (r.x - r.prevX) * alpha);
}

/**
 * The jammed copier, wherever it has rolled to. A row of lamps under its lid counts the landings still needed:
 * amber for each one to go, green for each one done.
 */
export function drawJammedCopier(ctx: Ctx, level: Level, state: SimState, alpha: number, camX: number, tick: number): void {
  const def = level.roamer;
  const r = state.roamer;
  if (!def || !r) return;
  const x = roamerX(state, alpha) - camX;
  if (x > W + 60 || x + def.w < -60) return;
  const cleared = jamCleared(state, level);
  if (cleared) {
    // The jam is fixed: the copier goes green and smiles on its screen. It gives a little happy hop now and then.
    const a = OFFICE_ANCHORS['big-copier'];
    const hop = Math.floor(tick / 8) % 12 === 0;
    const art = happyCopier(hop);
    rect(ctx, K.shade, x - 3, level.floorY - 1, def.w + 6, 3);
    put(ctx, art, x + def.w / 2 - (a.left + a.w / 2), level.floorY - art.height / 2);
  } else {
    const pose: CopierPose = r.phase === 'active' ? 'firing' : r.phase === 'warn' ? 'warning' : 'idle';
    drawCopier(ctx, x, level.floorY, true, pose, tick, r.shake > 0);
  }
  const n = level.jam?.hits ?? 0;
  const top = level.floorY - def.h + 9;
  for (let i = 0; i < n; i++) {
    const lx = Math.round(x + def.w / 2 - (n * 12) / 2 + i * 12 + 2);
    rect(ctx, K.ink, lx - 1, top - 1, 10, 7);
    rect(ctx, i < state.latch ? K.lit : K.amber, lx, top, 8, 5);
    rect(ctx, i < state.latch ? '#c8ffd8' : K.amberHi, lx + 1, top + 1, 3, 1);
  }
}

/**
 * The copier with its jam fixed (art 35): mint green, a smiling face on its control panel's screen. `hop` is its
 * little hop of joy, squashed down with the lid lifted. The same frame size and placement as the pack's big copier.
 */
export function happyCopier(hop = false): Sprite {
  return pack(hop ? 'office-kit-copier-happy-hop' : 'office-kit-copier-idle');
}

/** The jammed copier's burst, out of whichever side it fires from, drawn like every other burst. */
export function drawJammedCopierBurst(ctx: Ctx, level: Level, state: SimState, tune: Tunables, alpha: number, camX: number, tick: number): void {
  const def = level.roamer;
  const r = state.roamer;
  if (!def || !r) return;
  const band = roamerJet(def, level.floorY, roamerX(state, alpha), r.dir);
  const jet: PaperJetDef = { id: def.id, copier: def.id, dir: r.dir, offset: 0, ...band };
  if (r.phase === 'warn' && !jamCleared(state, level)) {
    // It picks its side at random, so before it fires a sheet pokes out of the tray on that side: steady, no symbol and
    // no shaking, and readable with the sound off. It is inside the copier's own outline and hurts nothing.
    const mouth = r.dir < 0 ? band.x + band.w - camX : band.x - camX;
    trayPaper(ctx, mouth, band.y + band.h / 2, r.dir);
  }
  drawJet(ctx, jet, { phase: r.phase, t: r.t, fired: r.fired }, tune, camX, tick, level.floorY);
}

// ---- Paper bursts -----------------------------------------------------------------------

/** Burst and spent sheets: what a burst looks like at each moment (its cue looks like rest). The burst is drawn inside the band that hurts, and only while it hurts. */
export function drawJet(ctx: Ctx, def: PaperJetDef, js: JetState, tune: Tunables, camX: number, tick: number, _floorY: number): void {
  const x = def.x - camX;
  if (x > W + 20 || x + def.w < -20) return;
  const mid = def.y + def.h / 2;
  const mouth = def.dir < 0 ? x + def.w : x; // the tray it comes out of
  if (js.phase === 'warn') {
    // Nothing gives the burst away: no warning sheets or triangles, no chevrons, and the tray's lamp stays as it is at rest.
    lamp(ctx, mouth, def.y - 8, K.spent);
  } else if (js.phase === 'active') {
    const art = pack(def.dir < 0 ? 'paper-burst-left' : 'paper-burst-right');
    // The volley scrolls outward, 2 px a step, wrapping inside the band.
    const travel = (Math.floor(tick / 2) * 4) % 24;
    const volley = (): void => {
      for (const k of [-1, 0, 1]) put(ctx, art, x + def.dir * (travel + k * 24) + (def.w - art.width / 2) / 2, mid - art.height / 4);
      // Paper critters: a pair of eyes on a few of the sheets.
      for (let i = 0; i < 3; i++) {
        const ex = x + wrap(def.dir * (travel + i * 34) + 10, def.w - 8);
        rect(ctx, K.ink, ex, mid - 3 + (i % 2) * 4, 2, 2);
        rect(ctx, K.ink, ex + 4, mid - 3 + (i % 2) * 4, 2, 2);
      }
    };
    // No hard edges: the paper squeezes out of the tray's slot and opens to the band's full height,
    // and the far end of the volley thins out instead of stopping at a line.
    for (const [from, to, alpha] of BURST_FADE) {
      const a = from < 0 ? def.w + from : from;
      const b = to <= 0 ? def.w + to : to;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      const throat = def.h * 0.3; // the slot: 40% of the band's height
      const open = 18; // px from the slot to the full band
      if (def.dir < 0) {
        ctx.moveTo(mouth, def.y + throat);
        ctx.lineTo(mouth - open, def.y);
        ctx.lineTo(x, def.y);
        ctx.lineTo(x, def.y + def.h);
        ctx.lineTo(mouth - open, def.y + def.h);
        ctx.lineTo(mouth, def.y + def.h - throat);
      } else {
        ctx.moveTo(mouth, def.y + throat);
        ctx.lineTo(mouth + open, def.y);
        ctx.lineTo(x + def.w, def.y);
        ctx.lineTo(x + def.w, def.y + def.h);
        ctx.lineTo(mouth + open, def.y + def.h);
        ctx.lineTo(mouth, def.y + def.h - throat);
      }
      ctx.closePath();
      ctx.clip();
      ctx.beginPath();
      ctx.rect(def.dir < 0 ? mouth - b : mouth + a, def.y, b - a, def.h);
      ctx.clip();
      volley();
      ctx.restore();
    }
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

/** A burst drawn in strips out from the tray: [from, to, alpha], px from the mouth (negative: from the far end). */
const BURST_FADE: readonly (readonly [number, number, number])[] = [
  [0, 4, 0.55],
  [4, 8, 0.85],
  [8, -26, 1],
  [-26, -16, 0.75],
  [-16, -8, 0.45],
  [-8, 0, 0.2],
];

/** Two sheets of paper poking `dir`-ward out of a tray whose slot is at mouthX, just above y: 18 px out. */
function trayPaper(ctx: Ctx, mouthX: number, y: number, dir: -1 | 1): void {
  const out = 18;
  const x = Math.round(dir < 0 ? mouthX - out : mouthX - 2);
  for (const [dy, lift] of [[0, 0], [-5, 3]] as const) {
    const top = Math.round(y - 9 + dy);
    const sx = x + (dir < 0 ? -lift : lift);
    rect(ctx, K.ink, sx - 1, top - 1, out + 4, 9);
    rect(ctx, C.white, sx, top, out + 2, 7);
    rect(ctx, '#d9ceb2', sx, top + 5, out + 2, 2);
    for (let k = 0; k < 2; k++) rect(ctx, '#9a8f78', sx + 3, top + 2 + k * 2, out - 5, 1);
  }
}

/** A small lamp on a copier's tray, 6 px across. */
function lamp(ctx: Ctx, mouthX: number, y: number, color: string): void {
  const x = Math.round(mouthX - 3);
  rect(ctx, K.ink, x - 1, y - 1, 8, 8);
  rect(ctx, color, x, y, 6, 6);
  if (color === K.amber) rect(ctx, K.amberHi, x + 1, y + 1, 2, 2);
}

// ---- File carts ----------------------------------------------------------------------------

/** The landing edge of a cart: a pale lip exactly as wide as its box, its top row the box's top. */
function rim(ctx: Ctx, x: number, top: number, w: number): void {
  rect(ctx, C.outline, x - 1, top - 1, w + 2, 5);
  rect(ctx, C.lip, x, top, w, 3);
  rect(ctx, C.white, x, top, w, 1);
}

export function drawFileCart(ctx: Ctx, cs: BookCartState, _def: BookCartDef, level: Level, tune: Tunables, alpha: number, camX: number, _tick: number): void {
  const wx = Math.round(cs.prevX + (cs.x - cs.prevX) * alpha);
  const x = wx - camX;
  if (x > W + 40 || x + tune.bookCartWidth < -40) return;
  const r = bookCartRect(level, tune, wx);
  rect(ctx, K.shade, x - 2, level.floorY - 1, r.w + 4, 3);
  const art = pack(cs.stopped ? 'file-cart-stopped' : cs.dir < 0 ? 'file-cart-left' : 'file-cart-right');
  // No cue before it rolls (Nick, Dec 14): no amber arrow plate and no rattle. A stopped cart looks the same until it goes.
  put(ctx, art, x + r.w / 2 - OFFICE_ANCHORS.cart.mid, level.floorY - art.height / 2);
  rim(ctx, x, r.y, r.w);
  if (cs.stopped && cs.parked) {
    // Parked for good: a plain blue-grey plate over its lead end.
    const lx = Math.round(cs.dir > 0 ? x + r.w - 13 : x + 1);
    const ly = r.y - 17;
    rect(ctx, K.ink, lx - 1, ly - 1, 14, 14);
    rect(ctx, K.spent, lx, ly, 12, 12);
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
