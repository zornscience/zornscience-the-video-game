// Frame rectangles in the Level 9 fight atlas made by scripts/cut-basement-fight.py.
// Dobok frames use logical pixels. Arena pieces, the Brassman, and titles use 2× density.
export const FIGHT_FRAMES = {
  'dobok-idle-0': ['bsFight', 0, 0, 96, 80],
  'dobok-idle-1': ['bsFight', 96, 0, 96, 80],
  'dobok-run-0': ['bsFight', 192, 0, 96, 80],
  'dobok-run-1': ['bsFight', 288, 0, 96, 80],
  'dobok-run-2': ['bsFight', 0, 80, 96, 80],
  'dobok-run-3': ['bsFight', 96, 80, 96, 80],
  'dobok-rise': ['bsFight', 192, 80, 96, 80],
  'dobok-fall': ['bsFight', 288, 80, 96, 80],
  'dobok-hit': ['bsFight', 0, 160, 96, 80],
  'dobok-sprint-0': ['bsFight', 96, 160, 96, 80],
  'dobok-sprint-1': ['bsFight', 192, 160, 96, 80],
  'dobok-sprint-2': ['bsFight', 288, 160, 96, 80],
  'dobok-sprint-3': ['bsFight', 0, 240, 96, 80],
  'dobok-chamber': ['bsFight', 96, 240, 96, 80],
  'dobok-kick': ['bsFight', 192, 240, 96, 80],
  'dobok-guard': ['bsFight', 288, 240, 96, 80],
  'dobok-change-0': ['bsFight', 384, 0, 96, 96],
  'dobok-change-1': ['bsFight', 480, 0, 96, 96],
  'dobok-change-2': ['bsFight', 576, 0, 96, 96],
  'dobok-coat': ['bsFight', 705, 25, 30, 36],
  'bs-fight-windup': ['bsFight', 0, 320, 256, 192],
  'bs-fight-punch': ['bsFight', 256, 320, 256, 192],
  'bs-fight-recover': ['bsFight', 0, 512, 256, 192],
  'bs-fight-reel': ['bsFight', 256, 512, 256, 192],
  'bs-arena-stands': ['bsFight', 512, 320, 256, 104],
  'bs-arena-crowd': ['bsFight', 784, 320, 20, 20],
  'bs-arena-cheer': ['bsFight', 816, 320, 20, 20],
  'bs-arena-banner': ['bsFight', 784, 348, 64, 76],
  'bs-arena-light': ['bsFight', 864, 348, 32, 32],
  'bs-arena-mat': ['bsFight', 512, 432, 64, 32],
  'bs-fight-en': ['bsFight', 10, 712, 380, 96],
  'bs-fight-es': ['bsFight', 10, 820, 380, 96],
} as const;

/** Kick battle frame anchors (art pixels within each 256 × 192 frame). */
export const FIGHT_BRASS = {
  windup: { chest: [125, 96] },
  punch: { chest: [128, 114] },
  recover: { chest: [135, 97] },
  reel: { chest: [121, 84] },
} as const;
