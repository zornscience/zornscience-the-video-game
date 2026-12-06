// The sprite packs: bitmap art for Mr. Zorn, the pickups, the cart, the vents
// and the classroom (Level 1), and for the lockers, book cart, Dry-Ice Puff,
// wall fittings, check-in stand and galleria doors of the hall (Level 2). Every frame is drawn at logical density (one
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
import hallFxUrl from './assets/hall-fx-sheet.png';
import hallHazardsUrl from './assets/hall-hazards-sheet.png';
import hallSceneryUrl from './assets/hall-scenery-sheet.png';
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
  // Three of the Level 2 pack's atlases, as shipped. (Its wall and floor tiles are not used: hallart.ts draws the building.)
  hallHazards: hallHazardsUrl,
  hallScenery: hallSceneryUrl,
  hallFx: hallFxUrl,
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
  // Level 2. Anchors (the point of each frame that sits on the world position) are in hallart.ts.
  'cart-roll-0': ['hallHazards', 2, 2, 64, 48],
  'cart-roll-1': ['hallHazards', 70, 2, 64, 48],
  'cart-panic': ['hallHazards', 138, 2, 64, 48],
  'locker-closed': ['hallHazards', 206, 2, 55, 49],
  'locker-rattle': ['hallHazards', 2, 55, 55, 49],
  'locker-opening': ['hallHazards', 70, 55, 55, 49],
  'locker-open': ['hallHazards', 138, 55, 55, 49],
  'dry-ice-pickup': ['hallHazards', 206, 55, 14, 25],
  'dry-ice-burst-0': ['hallFx', 2, 2, 45, 43],
  'dry-ice-burst-1': ['hallFx', 51, 2, 45, 43],
  'dry-ice-burst-2': ['hallFx', 100, 2, 45, 43],
  'note-single': ['hallFx', 149, 2, 8, 8],
  'note-pair': ['hallFx', 2, 49, 10, 8],
  'locker-cue': ['hallFx', 51, 49, 10, 5],
  'hall-bench': ['hallScenery', 2, 2, 46, 20],
  'champion-poster': ['hallScenery', 218, 2, 32, 36],
  speaker: ['hallScenery', 2, 71, 23, 17],
  'pennant-0': ['hallScenery', 74, 71, 40, 35],
  'pennant-1': ['hallScenery', 146, 71, 40, 35],
  'wall-clock': ['hallScenery', 218, 71, 19, 19],
  'safety-sign': ['hallScenery', 2, 140, 32, 23],
  'checkpoint-idle': ['hallScenery', 74, 140, 28, 32],
  'checkpoint-active': ['hallScenery', 146, 140, 28, 32],
  'exit-closed': ['hallScenery', 218, 140, 54, 65],
  'exit-open': ['hallScenery', 2, 209, 54, 65],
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

// The Level 2 pack paints its lockers olive. Fair Verona's lockers are blue,
// so those frames are re-tinted once, when they are cut: every olive pixel
// keeps its shading and takes a blue hue. Cream caps, steel handles, the
// boxes and books inside, and the orange rattle marks are left as painted.
const BLUE_LOCKERS: ReadonlySet<PackId> = new Set<PackId>(['locker-closed', 'locker-rattle', 'locker-opening', 'locker-open']);
const LOCKER_HUE = 220; // degrees: royal blue

/** The pack's olive, by hue, saturation and value (each 0 to 1 except hue, in degrees). */
export function isOlive(h: number, s: number, v: number): boolean {
  return h >= 36 && h <= 62 && s >= 0.17 && s <= 0.58 && v <= 0.68;
}

/** An olive pixel as locker blue: same shading, brighter and much stronger, so a locker in play outshines the banks on the wall. */
export function lockerBlue(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const v = max / 255;
  const s = max === 0 ? 0 : (max - min) / max;
  let h = 0;
  if (max !== min) {
    if (max === r) h = ((g - b) / (max - min)) * 60;
    else if (max === g) h = ((b - r) / (max - min)) * 60 + 120;
    else h = ((r - g) / (max - min)) * 60 + 240;
    if (h < 0) h += 360;
  }
  if (!isOlive(h, s, v)) return [r, g, b];
  const s2 = Math.min(1, s * 1.1 + 0.3);
  const v2 = Math.min(1, v * 1.4 + 0.12);
  // HSV to RGB at the locker hue.
  const c = v2 * s2;
  const k = LOCKER_HUE / 60;
  const x = c * (1 - Math.abs((k % 2) - 1));
  const m = v2 - c;
  const [r1, g1, b1] = k < 4 ? [0, x, c] : [x, 0, c];
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

/** One frame of the pack, at logical density. Stamp it with put1. */
export function pack(id: PackId): Sprite {
  return sprite(`pack:${id}`, () => {
    const [sheet, x, y, w, h] = FRAMES[id];
    const g = blank(w, h);
    const img = images.get(sheet);
    if (img) g.drawImage(img, x, y, w, h, 0, 0, w, h);
    if (img && BLUE_LOCKERS.has(id)) {
      const data = g.getImageData(0, 0, w, h);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const [nr, ng, nb] = lockerBlue(d[i]!, d[i + 1]!, d[i + 2]!);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
      }
      g.putImageData(data, 0, 0);
    }
    return g;
  });
}
