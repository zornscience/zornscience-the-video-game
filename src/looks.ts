// How each level draws its own room: the one place a new level's picture is
// wired in. render.ts draws everything the levels share and asks the level's
// look for the rest. The table is keyed by every LevelId, so a level without a
// look does not compile.

import { BOARD_UP, drawCafeteriaBoard, drawCafeteriaDoors, drawGalleriaCheckpoint, drawGalleriaFloor, drawGalleriaSolid, drawGalleriaWall, drawLedges, drawLifts } from './galleriaart';
import { drawBsCheckpoint, drawBsFloor, drawBsFront, drawBsFurniture, drawBsHatch, drawBsOver, drawBsWall } from './basementart';
import { drawFhCart, drawFhCheckpoint, drawFhDoor, drawFhFloor, drawFhFurniture, drawFhVent, drawFhWall } from './fieldhouseart';
import { drawAudCheckpoint, drawAudDoor, drawAudFloor, drawAudFurniture, drawAudWall, drawBooms, drawFlats } from './auditoriumart';
import { drawBalls, drawGymCheckpoint, drawGymDoor, drawGymFloor, drawGymPulls, drawGymTops, drawGymWall, drawLaunchers, drawNets } from './gymart';
import { ANCHOR, drawHallFloor, drawHallStudents, drawHallWall } from './hallart';
import { drawDecor, drawFloorTiles, drawWall } from './labart';
import type { LevelId } from './level';
import { drawGuards } from './guard';
import { drawLunchBelts, drawLunchFloor, drawLunchSolid, drawLunchTops, drawLunchWall, drawServiceDoor } from './lunchart';
import { drawJammedCopier, drawJammedCopierBurst, drawOfficeCheckpoint, drawOfficeDoor, drawOfficeFloor, drawOfficeSolid, drawOfficeTops, drawOfficeWall } from './officeart';
import { drawConstructionDecor } from './challengeart';
import { drawDoorwayWalls, drawDoorways, drawPrepArea } from './prepart';
import { GALLERIA_WORDS } from './galleria';
import { pack } from './pack';
import { put1 } from './pix';
import { drawAtom, type LevelLook } from './render';

/** Level 1, the lab. Every part it leaves out is render.ts's own lab drawing. */
const LAB: LevelLook = {
  backdrop: ({ ctx, level, camX, gags, words }) => {
    drawWall(ctx, level, camX);
    // Three rooms: classroom 1, the teacher prep area, classroom 2.
    drawPrepArea(ctx, level, camX);
    drawDecor(ctx, level, gags, words, camX);
    drawFloorTiles(ctx, level.floorY, camX);
    drawDoorways(ctx, level, camX);
  },
  // A wall stands between the rooms, with an open doorway he walks through: it is
  // drawn in front of him. Atoms by a doorway are drawn again over it, so none is hidden.
  over: ({ ctx, level, state, tune, camX, alpha }) => {
    // Where the wall covers him, it fades, so he never vanishes behind it.
    const p = state.player;
    const at = state.mode === 'hit' || state.mode === 'gameover' ? state.hitAt : { x: p.prevX + (p.x - p.prevX) * alpha, y: p.prevY + (p.y - p.prevY) * alpha };
    const padX = 8; // his coat and arms reach past his 20 px box
    const padY = 4;
    drawDoorwayWalls(ctx, level, camX, { x: Math.round(at.x) - camX - padX, y: Math.round(at.y) - padY, w: tune.playerWidth + 2 * padX, h: tune.playerHeight + 2 * padY });
    const bob = Math.floor(state.tick / 20) % 2;
    for (let i = 0; i < level.atoms.length; i++) {
      const a = level.atoms[i]!;
      if (state.atoms[i] || !level.decor?.doorways.some((d) => Math.abs(a.x - d) < 72)) continue;
      drawAtom(ctx, a.x - camX, a.y + ((i + bob) % 2), a.kind);
    }
  },
};

/** Level 2, the locker hall. */
const HALL: LevelLook = {
  backdrop: ({ ctx, level, camX, state, words }) => {
    drawHallWall(ctx, level, camX, state.tick, state.rush, words);
    drawHallFloor(ctx, level.floorY, camX);
    // Students late for class run past, behind everything he can touch.
    drawHallStudents(ctx, level, camX, state.tick);
  },
  // The pack's hall check-in: a wooden stand whose lamp turns green once it is set.
  checkpoint: (ctx, x, _surface, floorY, stamped) =>
    put1(ctx, pack(stamped ? 'checkpoint-active' : 'checkpoint-idle'), x - ANCHOR.checkpoint.x, floorY - ANCHOR.checkpoint.y),
  // The pack's galleria doors, centred on the exit: shut from a distance, open by the time he reaches them.
  exit: (ctx, x, level, open) => put1(ctx, pack(open ? 'exit-open' : 'exit-closed'), x - ANCHOR.exit.x, level.floorY - ANCHOR.exit.y),
};

/** Level 3, the galleria. */
const GALLERIA: LevelLook = {
  backdrop: ({ ctx, level, camX, camY, state }) => {
    drawGalleriaWall(ctx, level, camX, camY, state.tick);
    drawGalleriaFloor(ctx, level, camX, camY);
    // The school is under construction.
    drawConstructionDecor(ctx, level, camX, { sign: GALLERIA_WORDS.dust });
  },
  furniture: ({ ctx, level, state, tune, camX, camY, alpha }) => {
    for (const s of level.solids) drawGalleriaSolid(ctx, s, level, camX, camY);
    drawLedges(ctx, level, state.ledges, tune, camX);
    drawLifts(ctx, level, state.lifts, alpha, camX, camY, state.tick);
  },
  checkpoint: (ctx, x, surface, _floorY, stamped) => drawGalleriaCheckpoint(ctx, x, surface, stamped),
  exit: (ctx, x, level, open) => {
    const bottom = level.exit.y + level.exit.h;
    drawCafeteriaDoors(ctx, x, bottom, open);
    drawCafeteriaBoard(ctx, x, bottom - BOARD_UP);
  },
};

/** Level 4, the cafeteria. */
const LUNCH: LevelLook = {
  backdrop: ({ ctx, level, tune, camX, state }) => {
    drawLunchWall(ctx, level, tune, camX, state.tick);
    drawLunchFloor(ctx, level, camX);
  },
  furniture: ({ ctx, level, tune, state, camX, gags }) => {
    for (const s of level.solids) drawLunchSolid(ctx, s, level, camX);
    // Derrick, the security guard: behind the tables, the students, the Staticlings and Mr. Zorn.
    drawGuards(ctx, gags.guards, level, camX, gags.post);
    // The students under the tables cover their heads while food flies near them.
    const flying = state.staticlings.flatMap((st) => (st.shot ? [st.shot.x] : st.splat ? [st.splat.x] : []));
    drawLunchTops(ctx, level, camX, state.tick, (x) => flying.some((f) => Math.abs(f - x) < 120));
    drawLunchBelts(ctx, level, tune, state.tick, camX, state.trayStomps);
  },
  exit: (ctx, x, level) => drawServiceDoor(ctx, x, level.floorY),
  steam: true,
};

/** Level 5, the staff office. */
const OFFICE: LevelLook = {
  backdrop: ({ ctx, level, camX, state, words }) => {
    drawOfficeWall(ctx, level, camX, state.tick, words.office.posters, words.office.notes);
    drawOfficeFloor(ctx, level, camX);
  },
  furniture: ({ ctx, level, state, alpha, camX, words }) => {
    for (const s of level.solids) drawOfficeSolid(ctx, s, level, state, camX, state.tick, words.office.notes);
    drawOfficeTops(ctx, level, camX);
    drawJammedCopier(ctx, level, state, alpha, camX, state.tick);
  },
  // The jammed copier's paper flies in front of the carts and furniture, like every burst.
  front: ({ ctx, level, state, tune, alpha, camX }) => drawJammedCopierBurst(ctx, level, state, tune, alpha, camX, state.tick),
  checkpoint: (ctx, x, _surface, floorY, stamped) => drawOfficeCheckpoint(ctx, x, floorY, stamped),
  doorShowsLock: true,
  exit: (ctx, x, level, _open, locked, tick) => drawOfficeDoor(ctx, x, level.floorY, locked, tick),
};

/** Level 6, the gymnasium. */
const GYM: LevelLook = {
  backdrop: ({ ctx, level, camX, camY }) => {
    drawGymWall(ctx, level, camX, camY);
    drawGymFloor(ctx, level, camX);
  },
  furniture: ({ ctx, level, tune, state, camX }) => {
    drawNets(ctx, level, tune, camX);
    drawGymTops(ctx, level, camX);
    drawGymPulls(ctx, level, state.ledges, camX);
    drawLaunchers(ctx, level, tune, camX, state.tick);
  },
  checkpoint: (ctx, x, surface, _floorY, stamped) => drawGymCheckpoint(ctx, x, surface, stamped),
  exit: (ctx, x, level) => drawGymDoor(ctx, x, level.exit.y + level.exit.h),
  front: ({ ctx, level, tune, camX, state }) => drawBalls(ctx, level, tune, camX, state.tick),
};

/** Level 8, the auditorium (after the Field House since Dec 17). */
const AUDITORIUM: LevelLook = {
  backdrop: ({ ctx, level, camX }) => {
    drawAudWall(ctx, level, camX);
    drawAudFloor(ctx, level, camX);
  },
  furniture: ({ ctx, level, tune, state, camX, alpha }) => {
    drawAudFurniture(ctx, level, camX);
    drawFlats(ctx, level, state, tune, camX);
    drawBooms(ctx, level, state, tune, camX, alpha);
  },
  checkpoint: (ctx, x, _surface, floorY, stamped) => drawAudCheckpoint(ctx, x, floorY, stamped),
  doorShowsLock: true,
  exit: (ctx, x, level, open, locked, tick) => drawAudDoor(ctx, x, level.floorY, locked, open, tick),
};

/** Level 7, the Field House (before the auditorium since Dec 17). */
const FIELDHOUSE: LevelLook = {
  backdrop: ({ ctx, level, camX, words }) => {
    drawFhWall(ctx, level, camX, words.fieldhouse.noFood);
    drawFhFloor(ctx, level, camX);
  },
  furniture: ({ ctx, level, camX }) => drawFhFurniture(ctx, level, camX),
  vent: (ctx, v, vs, level, camX, _tick, tune) => drawFhVent(ctx, v, vs, level, camX, tune),
  cart: (ctx, cs, def, level, tune, alpha, camX, tick) => drawFhCart(ctx, cs, def, level, tune, alpha, camX, tick),
  checkpoint: (ctx, x, _surface, floorY, stamped) => drawFhCheckpoint(ctx, x, floorY, stamped),
  doorShowsLock: true,
  exit: (ctx, x, level, _open, locked) => drawFhDoor(ctx, x, level.floorY, locked),
};

/** Level 9, the basement below and the Brassman's chamber. */
const BASEMENT: LevelLook = {
  backdrop: (f) => {
    drawBsWall(f);
    drawBsFloor(f.ctx, f.level, f.camX);
  },
  furniture: (f) => drawBsFurniture(f),
  steam: true,
  door: drawBsHatch,
  checkpoint: (ctx, x, _surface, floorY, stamped) => drawBsCheckpoint(ctx, x, floorY, stamped),
  exitSign: false, // no sign (or lock) on the chamber's far wall: the fight is the way on
  exit: () => {}, // the station is drawn with the chamber's furniture: it shows the capsule's state
  front: drawBsFront,
  over: drawBsOver,
};

export const LOOKS: Record<LevelId, LevelLook> = { lab: LAB, hall: HALL, galleria: GALLERIA, lunch: LUNCH, office: OFFICE, gym: GYM, auditorium: AUDITORIUM, fieldhouse: FIELDHOUSE, basement: BASEMENT };
