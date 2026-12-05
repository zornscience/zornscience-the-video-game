// The Level 1 sprite pack: bitmap art for Mr. Zorn, the pickups, the cart, the
// vents and the classroom. Every frame is drawn at logical density (one
// sprite pixel per logical pixel of the 480 x 270 view) and is used as shipped;
// the rectangles below come from the pack's manifest.
//
// The exception is Mr. Zorn's gameplay sheet. He stands 60 px tall in play and
// the pack has him at 30 and 90, so zorn-sheet-60.png is a stand-in made from
// the pack's own frames (see zorn.ts). It keeps the pack's layout at twice the
// size: a 4 x 3 grid of 96 x 80 tiles in the same order, feet at (48, 70). A
// sheet of real 60 px frames in that layout drops in with no code change.
//
// The sheets load before the first frame, and the game waits for all of them.
// Each frame is then cut into its own small canvas and cached, so the rest of
// the code treats it like any other sprite.

import cutIdleUrl from './assets/cutscene-idle.png';
import cutSelfieLowerUrl from './assets/cutscene-selfie-lower.png';
import cutSelfieUrl from './assets/cutscene-selfie.png';
import labUrl from './assets/lab-sheet.png';
import propsUrl from './assets/prop-sheet.png';
import zornUrl from './assets/zorn-sheet-60.png';
import { blank, sprite, type Sprite } from './pix';

const SHEETS = {
  zorn: zornUrl,
  props: propsUrl,
  lab: labUrl,
  'cutscene-idle': cutIdleUrl,
  'cutscene-selfie': cutSelfieUrl,
  'cutscene-selfie-lower': cutSelfieLowerUrl,
} as const;

type SheetId = keyof typeof SHEETS;

// [sheet, x, y, width, height]
const FRAMES = {
  'idle-0': ['zorn', 0, 0, 96, 80],
  'idle-1': ['zorn', 96, 0, 96, 80],
  'run-0': ['zorn', 192, 0, 96, 80],
  'run-1': ['zorn', 288, 0, 96, 80],
  'run-2': ['zorn', 0, 80, 96, 80],
  'run-3': ['zorn', 96, 80, 96, 80],
  rise: ['zorn', 192, 80, 96, 80],
  fall: ['zorn', 288, 80, 96, 80],
  hit: ['zorn', 0, 160, 96, 80],
  thumb: ['zorn', 96, 160, 96, 80],
  selfie: ['zorn', 192, 160, 96, 80],
  'selfie-lower': ['zorn', 288, 160, 96, 80],
  'cutscene-idle': ['cutscene-idle', 0, 0, 120, 112],
  'cutscene-selfie': ['cutscene-selfie', 0, 0, 120, 112],
  'cutscene-selfie-lower': ['cutscene-selfie-lower', 0, 0, 120, 112],
  'atom-main': ['props', 0, 0, 14, 14],
  'atom-bonus': ['props', 36, 0, 18, 18],
  goggles: ['props', 72, 0, 18, 10],
  coffee: ['props', 108, 0, 17, 19],
  'projector-roll': ['props', 0, 74, 28, 26],
  'projector-warn': ['props', 36, 74, 31, 28],
  'projector-charge': ['props', 72, 74, 31, 27],
  'projector-recover': ['props', 108, 74, 28, 26],
  'vent-grate': ['props', 0, 148, 32, 8],
  'vent-warning-wisps': ['props', 36, 148, 28, 40],
  'vent-active-plume': ['props', 72, 148, 32, 72],
  window: ['lab', 0, 0, 68, 88],
  'cabinet-upper': ['lab', 100, 0, 64, 54],
  'cabinet-lower': ['lab', 200, 0, 80, 52],
  'lab-table': ['lab', 0, 90, 92, 32],
  stool: ['lab', 100, 90, 24, 22],
  'periodic-table': ['lab', 200, 90, 64, 48],
  'fluorescent-light': ['lab', 0, 180, 62, 14],
  'beige-floor': ['lab', 100, 180, 96, 32],
  'potted-plant': ['lab', 200, 180, 25, 31],
} as const satisfies Record<string, readonly [SheetId, number, number, number, number]>;

export type PackId = keyof typeof FRAMES;

const images = new Map<SheetId, HTMLImageElement>();

let attempts = 0;

/**
 * Load every sheet that is not in yet. Resolves to false if any failed. The
 * game does not start on false (see main.ts), so no frame is ever cut from a
 * missing sheet. Calling again asks only for the sheets still missing, at a
 * fresh address so a browser that remembers the failure asks the network again.
 */
export function loadPack(): Promise<boolean> {
  const attempt = attempts++;
  const missing = (Object.keys(SHEETS) as SheetId[]).filter((id) => !images.has(id));
  const jobs = missing.map(
    (id) =>
      new Promise<boolean>((resolve) => {
        const url = SHEETS[id];
        const img = new Image();
        img.onload = () => {
          images.set(id, img);
          resolve(true);
        };
        img.onerror = () => resolve(false);
        img.src = attempt > 0 && !url.startsWith('data:') ? `${url}?retry=${attempt}` : url;
      }),
  );
  return Promise.all(jobs).then((all) => all.every(Boolean));
}

/** One frame of the pack, at logical density. Stamp it with put1. */
export function pack(id: PackId): Sprite {
  return sprite(`pack:${id}`, () => {
    const [sheet, x, y, w, h] = FRAMES[id];
    const g = blank(w, h);
    const img = images.get(sheet);
    if (img) g.drawImage(img, x, y, w, h, 0, 0, w, h);
    return g;
  });
}
