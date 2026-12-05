// Placeholder cutscene panels, drawn with the same shapes as the game.
// The story is carried by the captions in the page (English or Spanish); the
// few words drawn here are labels on objects in the fictional school.
// Art stays in the upper two thirds: the caption bar covers the rest.

import type { SceneState } from './game';
import { SCENES } from './game';
import { C, drawPlayer, drawProjector, rect, type Ctx } from './render';
import { VIEW, frames, type Tunables } from './tunables';

const W = VIEW.width;
const FLOOR = 150; // floor line of every panel

const X = {
  dark: '#10151c',
  closet: '#1b212b',
  shelf: '#3b3226',
  brass: '#c9a04a',
  brassLight: '#ecd08a',
  brassDark: '#8a6a2c',
  patina: '#4f9a86',
  yellow: '#d9c36a',
  magenta: '#c0338f',
  foam: '#f4f7fa',
  foamShade: '#cbd6df',
  portalA: '#7a3cc4',
  portalB: '#c35ad6',
  portalC: '#f0b6ff',
  locker: '#2c4a7c',
  lockerDark: '#213a63',
  hall: '#16263f',
  bag: '#9b7a4d',
  bagDark: '#7a5d37',
  green: '#3ecf7c',
  red: '#d8574b',
} as const;

function label(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center'): void {
  ctx.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function zorn(ctx: Ctx, x: number, feetY: number, scale: number, facing: -1 | 1, pose: 'stand' | 'run' | 'rise' = 'stand'): void {
  ctx.save();
  ctx.translate(x, feetY - 30 * scale);
  ctx.scale(scale, scale);
  drawPlayer(ctx, 0, 0, facing, pose, 0);
  ctx.restore();
}

function room(ctx: Ctx): void {
  rect(ctx, C.wallTop, 0, 0, W, 20);
  rect(ctx, C.wall, 0, 20, W, FLOOR - 20);
  rect(ctx, C.wainscot, 0, FLOOR - 40, W, 40);
  rect(ctx, C.rail, 0, FLOOR - 42, W, 2);
  rect(ctx, C.floor, 0, FLOOR, W, VIEW.height - FLOOR);
  rect(ctx, C.floorLip, 0, FLOOR, W, 3);
}

function windowAt(ctx: Ctx, x: number): void {
  rect(ctx, C.window, x, 30, 64, 66);
  rect(ctx, C.windowBar, x + 31, 30, 2, 66);
  rect(ctx, C.windowBar, x, 62, 64, 2);
}

function bench(ctx: Ctx, x: number, w: number, h: number): void {
  const y = FLOOR - h;
  rect(ctx, C.oak, x + 2, y + 7, w - 4, h - 7);
  rect(ctx, C.oakDark, x + 2, FLOOR - 3, w - 4, 3);
  rect(ctx, C.benchTop, x, y + 3, w, 4);
  rect(ctx, C.lip, x, y, w, 3);
}

/** The 1958 demonstrator: brass face, big dial, faded yellow label with a magenta trefoil. */
function demonstrator(ctx: Ctx, x: number, y: number, s: number, pointer: 'rest' | 'out', hasDial: boolean): void {
  const u = (n: number): number => n * s;
  rect(ctx, C.outline, x - u(1), y - u(1), u(30), u(20));
  rect(ctx, X.shelf, x, y, u(28), u(18));
  rect(ctx, X.brass, x + u(2), y + u(2), u(24), u(14));
  rect(ctx, X.brassLight, x + u(2), y + u(2), u(24), u(1));
  // Dial, or the empty socket once it has been torn off.
  const dx = x + u(9);
  const dy = y + u(9);
  rect(ctx, C.outline, dx - u(6), dy - u(6), u(12), u(12));
  if (hasDial) {
    rect(ctx, C.board, dx - u(5), dy - u(5), u(10), u(10));
    ctx.fillStyle = C.outline;
    if (pointer === 'out') for (let i = 0; i < 4; i++) ctx.fillRect(dx + u(i), dy - u(i) - u(1), u(1), u(1));
    else for (let i = 0; i < 4; i++) ctx.fillRect(dx - u(i) - u(1), dy - u(i) - u(1), u(1), u(1));
    rect(ctx, X.red, dx - u(1), dy - u(1), u(2), u(2));
  } else {
    rect(ctx, X.dark, dx - u(4), dy - u(4), u(8), u(8));
  }
  // Label.
  rect(ctx, X.yellow, x + u(17), y + u(4), u(8), u(8));
  rect(ctx, X.magenta, x + u(20), y + u(7), u(2), u(2));
  rect(ctx, X.magenta, x + u(20), y + u(5), u(2), u(1));
  rect(ctx, X.magenta, x + u(18), y + u(9), u(2), u(1));
  rect(ctx, X.magenta, x + u(22), y + u(9), u(2), u(1));
  rect(ctx, C.board, x + u(17), y + u(13), u(8), u(2));
}

/** The Brassman: stocky cast-brass statue, bell shoulders, big boots, a round recess in the chest. */
function brassman(ctx: Ctx, x: number, feetY: number, s: number, withDial: boolean, stride: number): void {
  const u = (n: number): number => n * s;
  const y = feetY - u(34);
  // Outline block.
  rect(ctx, C.outline, x - u(1), y + u(7), u(24), u(27));
  rect(ctx, C.outline, x + u(6), y - u(1), u(10), u(9));
  // Boots.
  rect(ctx, X.brassDark, x + u(1) + stride, y + u(28), u(9), u(6));
  rect(ctx, X.brassDark, x + u(12) - stride, y + u(28), u(9), u(6));
  rect(ctx, X.brassLight, x + u(1) + stride, y + u(28), u(9), u(1));
  rect(ctx, X.brassLight, x + u(12) - stride, y + u(28), u(9), u(1));
  // Legs and chest.
  rect(ctx, X.brass, x + u(3), y + u(22), u(6), u(6));
  rect(ctx, X.brass, x + u(13), y + u(22), u(6), u(6));
  rect(ctx, X.brass, x + u(2), y + u(10), u(18), u(12));
  rect(ctx, X.brassLight, x + u(2), y + u(10), u(18), u(1));
  // Bell shoulders.
  rect(ctx, X.brass, x, y + u(8), u(6), u(7));
  rect(ctx, X.brass, x + u(16), y + u(8), u(6), u(7));
  rect(ctx, X.brassDark, x, y + u(14), u(6), u(1));
  rect(ctx, X.brassDark, x + u(16), y + u(14), u(6), u(1));
  // Head.
  rect(ctx, X.brass, x + u(7), y, u(8), u(8));
  rect(ctx, X.brassDark, x + u(7), y + u(3), u(8), u(1));
  rect(ctx, C.outline, x + u(12), y + u(4), u(1), u(1));
  // Rivets and patina.
  ctx.fillStyle = X.brassDark;
  for (const [rx, ry] of [[3, 12], [18, 12], [3, 20], [18, 20]] as const) ctx.fillRect(x + u(rx), y + u(ry), u(1), u(1));
  rect(ctx, X.patina, x + u(4), y + u(16), u(3), u(2));
  rect(ctx, X.patina, x + u(15), y + u(24), u(3), u(2));
  rect(ctx, X.patina, x + u(8), y + u(1), u(2), u(1));
  // Badge recess, holding the Return Dial once it has it.
  rect(ctx, C.outline, x + u(8), y + u(12), u(6), u(6));
  if (withDial) {
    rect(ctx, C.board, x + u(9), y + u(13), u(4), u(4));
    rect(ctx, X.red, x + u(10), y + u(14), u(2), u(2));
  }
}

function chevrons(ctx: Ctx, x: number, y: number, color: string, count: number, tick: number): void {
  const slide = Math.floor(tick / 12) % 3;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const ax = x + i * 18 + slide * 3;
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(ax + k * 2, y - 8 + k * 2, 3, 3);
      ctx.fillRect(ax + k * 2, y + 6 - k * 2, 3, 3);
    }
  }
}

function portal(ctx: Ctx, cx: number, cy: number, tick: number): void {
  // Slow pulse: one size step every half second. No flashing.
  const pulse = Math.floor(tick / 30) % 2;
  const rings: [string, number][] = [[X.portalA, 34], [X.portalB, 24], [X.portalC, 13], [X.dark, 6]];
  for (const [color, r0] of rings) {
    const r = r0 + pulse * 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.7, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- Panels -------------------------------------------------------------------

type PanelArt = (ctx: Ctx, k: number, tick: number, tune: Tunables) => void; // k = 0..1 through the panel

const INTRO: PanelArt[] = [
  // Mr. Zorn packs his lunch.
  (ctx, k) => {
    room(ctx);
    windowAt(ctx, 40);
    windowAt(ctx, 330);
    bench(ctx, 150, 150, 46);
    // Satchel on the bench, lunch bag sliding into it.
    rect(ctx, C.outline, 229, FLOOR - 84, 54, 40);
    rect(ctx, C.pants, 230, FLOOR - 83, 52, 38);
    rect(ctx, C.metal, 252, FLOOR - 70, 8, 5);
    const drop = Math.min(1, k * 1.6);
    const bx = 196 + drop * 44;
    const by = FLOOR - 110 + drop * 24;
    if (drop < 1) {
      rect(ctx, C.outline, bx - 1, by - 1, 22, 28);
      rect(ctx, X.bag, bx, by, 20, 26);
      rect(ctx, X.bagDark, bx, by, 20, 5);
      rect(ctx, X.green, bx + 6, by + 11, 8, 8);
    }
    rect(ctx, C.pants, 230, FLOOR - 62, 52, 17);
    zorn(ctx, 110, FLOOR, 3, 1);
  },
  // The 1958 demonstrator in the science closet.
  (ctx, _k, tick) => {
    rect(ctx, X.closet, 0, 0, W, VIEW.height);
    rect(ctx, X.dark, 0, FLOOR, W, VIEW.height - FLOOR);
    // Bulb with a soft, slow glow.
    ctx.globalAlpha = 0.16 + (Math.floor(tick / 40) % 2) * 0.04;
    ctx.fillStyle = C.beam;
    ctx.beginPath();
    ctx.ellipse(250, 34, 150, 96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    rect(ctx, C.metalDark, 249, 0, 2, 20);
    rect(ctx, C.beam, 245, 20, 10, 10);
    // Shelves, cases and an old balance.
    for (const y of [70, 128]) rect(ctx, X.shelf, 150, y, 310, 5);
    rect(ctx, C.oakDark, 160, 42, 44, 28);
    rect(ctx, C.oakDark, 400, 46, 50, 24);
    rect(ctx, C.metal, 372, 108, 2, 20);
    rect(ctx, C.metal, 356, 108, 34, 2);
    rect(ctx, C.metalDark, 352, 110, 12, 3);
    rect(ctx, C.metalDark, 382, 110, 12, 3);
    demonstrator(ctx, 220, 74, 3, 'rest', true);
    label(ctx, '1958', 283, 120, 9, C.outline);
    zorn(ctx, 70, FLOOR, 3, 1);
  },
  // Plugged in: pointer to OUT, foam to the ceiling, the portal opens.
  (ctx, k, tick) => {
    room(ctx);
    bench(ctx, 60, 150, 46);
    demonstrator(ctx, 96, FLOOR - 82, 2, 'out', true);
    label(ctx, 'OUT', 124, FLOOR - 92, 11, C.warn);
    // Cord to the wall socket.
    rect(ctx, C.outline, 152, FLOOR - 60, 30, 2);
    rect(ctx, C.board, 182, FLOOR - 66, 8, 12);
    // Foam column, rising to the ceiling and spreading. Kept left of the portal.
    const rise = Math.min(1, k * 2.2);
    const top = FLOOR - 82 - rise * (FLOOR - 82);
    rect(ctx, X.foamShade, 100, top, 34, FLOOR - 82 - top);
    rect(ctx, X.foam, 104, top, 26, FLOOR - 82 - top);
    if (rise >= 1) {
      const spread = Math.min(1, (k - 0.45) * 3) * 70;
      rect(ctx, X.foamShade, 117 - spread, 0, spread * 2, 12);
      rect(ctx, X.foam, 117 - spread + 4, 0, spread * 2 - 8, 8);
    }
    if (k > 0.3) portal(ctx, 360, 84, tick);
    zorn(ctx, 214, FLOOR, 3, 1);
  },
  // The Brassman takes the Return Dial and leaves.
  (ctx, k, tick) => {
    room(ctx);
    bench(ctx, 30, 120, 46);
    demonstrator(ctx, 52, FLOOR - 82, 2, 'out', false);
    portal(ctx, 210, 70, tick);
    // Doorway to the hall on the right.
    rect(ctx, C.exitFrame, 420, FLOOR - 98, 60, 98);
    rect(ctx, X.hall, 426, FLOOR - 92, 54, 92);
    const bx = 250 + k * 150;
    brassman(ctx, bx, FLOOR, 2, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
    zorn(ctx, 160, FLOOR, 2, 1);
    chevrons(ctx, 250, 28, C.exitSign, 4, tick);
  },
];

const OUTRO: PanelArt[] = [
  // The bell, and the wall panel flipped to HDMI 2.
  (ctx, k) => {
    room(ctx);
    // Bell on the wall with still sound marks.
    rect(ctx, C.outline, 59, 37, 30, 30);
    rect(ctx, X.red, 60, 38, 28, 28);
    rect(ctx, X.brassLight, 68, 46, 12, 12);
    ctx.fillStyle = C.chalk;
    for (const [dx, dy] of [[-14, 0], [-10, -14], [38, 0], [34, -14]] as const) ctx.fillRect(64 + dx, 50 + dy, 6, 2);
    // Input panel.
    rect(ctx, C.outline, 219, 39, 142, 62);
    rect(ctx, C.cartDark, 220, 40, 140, 60);
    const two = k > 0.45;
    rect(ctx, two ? C.cart : C.exitSign, 228, 50, 58, 22);
    rect(ctx, two ? C.exitSign : C.cart, 294, 50, 58, 22);
    label(ctx, 'HDMI 1', 257, 62, 11, C.outline);
    label(ctx, 'HDMI 2', 323, 62, 11, C.outline);
    rect(ctx, two ? C.exitSign : C.metalDark, 284, 82, 12, 8);
    zorn(ctx, 250, FLOOR, 3, 1);
  },
  // The cart stops just short of his shoes. SIGNAL OK.
  (ctx, k, tick, tune) => {
    room(ctx);
    const stopX = 250;
    const x = stopX - (1 - Math.min(1, k * 2.5)) * 170;
    const stopped = k >= 0.4;
    ctx.save();
    ctx.translate(x, FLOOR);
    ctx.scale(3, 3);
    drawProjector(ctx, -tune.projectorWidth, 0, tune, { dir: 1, phase: stopped ? 'idle' : 'charge', t: 0, stop: null }, tick);
    ctx.restore();
    if (stopped) {
      // Its screen, in the same frame the error messages use.
      rect(ctx, C.outline, 59, 23, 162, 40);
      rect(ctx, X.dark, 60, 24, 160, 38);
      label(ctx, 'SIGNAL OK', 128, 44, 16, X.green);
      ctx.fillStyle = X.green;
      for (let i = 0; i < 4; i++) ctx.fillRect(188 + i * 2, 42 + i * 2, 3, 3);
      for (let i = 0; i < 7; i++) ctx.fillRect(194 + i * 2, 48 - i * 2, 3, 3);
      // Skid mark.
      rect(ctx, C.chalk, 60, FLOOR + 6, 100, 2);
    }
    zorn(ctx, stopX + 14, FLOOR, 3, -1, stopped ? 'rise' : 'stand');
  },
  // Into the blue-locker hall: a brass boot and the dial.
  (ctx, k, tick) => {
    rect(ctx, X.hall, 0, 0, W, FLOOR);
    rect(ctx, C.floorLip, 0, FLOOR, W, 3);
    rect(ctx, C.floor, 0, FLOOR + 3, W, VIEW.height - FLOOR);
    // Uneven runs of lockers.
    let lx = 130;
    for (const run of [4, 3, 5, 2]) {
      for (let i = 0; i < run; i++) {
        rect(ctx, X.lockerDark, lx, 34, 22, FLOOR - 34);
        rect(ctx, X.locker, lx + 1, 35, 20, FLOOR - 36);
        rect(ctx, X.lockerDark, lx + 5, 44, 12, 2);
        rect(ctx, C.metal, lx + 16, 92, 2, 6);
        lx += 22;
      }
      lx += 14;
    }
    // Lab door frame on the left, Mr. Zorn looking down the hall.
    rect(ctx, C.exitFrame, 0, FLOOR - 104, 92, 104);
    rect(ctx, C.wall, 0, FLOOR - 98, 86, 98);
    zorn(ctx, 28, FLOOR, 3, 1);
    // The Brassman leaves at the right edge, most of it already out of view.
    brassman(ctx, 380 + k * 90, FLOOR, 3, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
    chevrons(ctx, 150, 16, C.exitSign, 5, tick);
  },
];

const ART: Record<'intro' | 'outro', PanelArt[]> = { intro: INTRO, outro: OUTRO };

export function drawScene(ctx: Ctx, scene: SceneState, tune: Tunables): void {
  const panel = SCENES[scene.id][scene.panel]!;
  const k = Math.min(1, scene.panelT / frames(panel.seconds));
  rect(ctx, X.dark, 0, 0, W, VIEW.height);
  ART[scene.id][scene.panel]!(ctx, k, scene.t, tune);
  // Panel dots, top left: which panel this is.
  const count = SCENES[scene.id].length;
  for (let i = 0; i < count; i++) {
    rect(ctx, C.outline, 7 + i * 12, 7, 8, 8);
    rect(ctx, i === scene.panel ? C.white : C.metalDark, 8 + i * 12, 8, 6, 6);
  }
}
