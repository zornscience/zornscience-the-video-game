// Colours and the one drawing primitive shared by everything that draws.
//
// The lab is warm and bright: beige walls, honey wood, dark worktops. Things
// in play keep the darkest darks and the strongest colours for themselves, and
// each has a dark outline; scenery behind them is washed toward the wall
// colour so it sits back.

export const C = {
  outline: '#2a1c22',
  white: '#ffffff',

  // Room
  ceil: '#e6d9bb',
  ceilLine: '#c9b991',
  ceilEdge: '#b29f76',
  lamp: '#fff8d8',
  lampFrame: '#b7a57c',
  wall: '#ecd9ae',
  wallLo: '#e2cd9c',
  wallShade: '#d3bd88',
  winFrame: '#3b4664',
  winFrameHi: '#5a6890',
  blindA: '#93b7ea',
  blindB: '#6f96d4',
  blindC: '#557cbc',
  sky: '#a9defc',
  skyHi: '#d6f1ff',
  leafA: '#8fd04f',
  leafB: '#5fae38',
  leafC: '#3f8a2c',
  tile: '#f1e6c6',
  tileLine: '#d2c298',
  tileShade: '#dccda6',
  ledge: '#232a4a',
  ledgeHi: '#3d4775',
  ledgeLo: '#161a30',
  paper: '#f7f3e6',
  paperLine: '#b9b3a0',
  ink: '#4a4f66',
  inkRed: '#c8463c',

  // Furniture
  wood: '#d8992f',
  woodHi: '#f0b94c',
  woodLo: '#b0741f',
  woodDark: '#7e4f14',
  top: '#2a2e46',
  topHi: '#59618a',
  topLo: '#1b1e30',
  lip: '#dfe5fa', // the pale edge that marks a surface you can stand on
  steel: '#aab3c2',
  steelHi: '#dfe5ee',
  steelLo: '#6b7486',
  steelDark: '#444b5a',

  // Hazards and their cues
  hazardA: '#f2b632',
  hazardB: '#2a2420',
  grate: '#30343f',
  grateSlot: '#0f1116',
  warn: '#ffb81f',
  warnEdge: '#4a2a00',
  gasA: '#c6f76a',
  gasB: '#86db3c',
  gasC: '#4fae2c',
  gasD: '#2f7f22',
  red: '#ff3d3d',
  redHi: '#ffb0a0',
  redLo: '#a81818',
  beam: '#ff5a4a',
  chalk: '#ffffff',
  wait: '#19b8e8',

  // Atoms and pickups
  gold: '#ffc533',
  goldHi: '#fff3a6',
  goldLo: '#d9861a',
  violet: '#b565ff',
  violetHi: '#ecd2ff',
  violetLo: '#6a2fb5',
  nucA: '#f0503c',
  nucB: '#ff9a3c',
  nucC: '#b3261e',
  cyan: '#4fd6f0',
  cyanHi: '#c9f6ff',
  cyanLo: '#1f8fb5',
  glass: '#dff3ff',
  strap: '#2f5bd8',
  mug: '#f7f3ea',
  mugLo: '#cfc8b8',
  coffee: '#5a3a22',
  warm: '#ff8a1e',
  shield: '#19b8e8',
  purple: '#a04fe0',
  purpleHi: '#d2a0ff',
  pot: '#c8703a',
  potLo: '#93461f',

  // Exit and checkpoint
  exitFrame: '#8a5a22',
  exitDark: '#141a2c',
  exitHall: '#2c4a7c',
  exitSign: '#27b866',
  stamp: '#27b866',

  // Mr. Zorn
  skin: '#eab88f',
  skinHi: '#f8d6b4',
  skinLo: '#c88f68',
  beard: '#8b8178',
  beardLo: '#5f5750',
  coat: '#f5f7fb',
  coatLo: '#c7d0e2',
  coatLine: '#8e99b4',
  shirt: '#2f5bd8',
  shirtLo: '#1f3fa6',
  pants: '#2b2d3b',
  pantsHi: '#454960',
  pantsLo: '#1d1f2a',
  shoe: '#14151b',
  eye: '#1d1a22',

  // Locker hall. The lockers along the wall are scenery and sit back; a door
  // that swings is in play and takes the brighter blue and a dark outline.
  hallWall: '#e6e9ea',
  hallWallLo: '#d6dbde',
  hallTrim: '#3f69a8',
  hallCeil: '#eef0ec',
  hallCeilLine: '#d3d7d1',
  locker: '#4a6ea8',
  lockerHi: '#6688bf',
  lockerLo: '#3b5b90',
  lockerLine: '#30497a',
  lockerDark: '#1a2740',
  doorFace: '#5b9cf0',
  doorHi: '#a9cdfb',
  doorLo: '#2f62b8',
  recess: '#b6bec6',
  recessLo: '#98a2ad',
  hallFloor: '#dde2e4',
  hallFloorHi: '#f0f3f4',
  hallFloorLine: '#c6cdd1',
  hallFloorBlue: '#c3d0e0',
  signYellow: '#f6c21c',
  cork: '#c9a57a',

  // Equipment screens
  osd: '#1b2f55',
  osdBar: '#2c4a82',
  osdAmber: '#ffc94d',
  osdGreen: '#3ecf7c',
} as const;

export type Ctx = CanvasRenderingContext2D;

/** A filled rectangle in the context's own units (logical pixels on the main canvas; halves are allowed). */
export function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
