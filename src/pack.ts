// The sprite packs: bitmap art for Mr. Zorn, the pickups, the cart, the vents
// and the classroom (Level 1), and for the lockers, book cart, Dry-Ice Puff,
// wall fittings, check-in stand and galleria doors of the hall (Level 2), and for the lifts, bleachers, Cardboard
// Champion, stonework and fittings of the galleria (Level 3). Every frame is drawn at logical density (one
// sprite pixel per logical pixel of the 480 x 270 view) and is used as shipped;
// the rectangles below come from the pack's manifest.
//
// Mr. Zorn's gameplay sheet is a 4 x 4 grid of 96 x 80 tiles drawn at
// gameplay scale. The last row holds the dedicated Coffee sprint cycle.
// A level's sheets load before its first frame, and the level waits for all of
// them. No level waits for another level's sheets (see ArtSet below). The
// opening borrows a few sheets from later levels; those load beside Level 1
// but never gate it (see loadOpening).
// Each frame is then cut into its own small canvas and cached, so the rest of
// the code treats it like any other sprite.

import cutIdleUrl from './assets/cutscene-idle.png';
import cutSelfieLowerUrl from './assets/cutscene-selfie-lower.png';
import cutSelfieUrl from './assets/cutscene-selfie.png';
import galArchUrl from './assets/galleria-architecture-sheet.png';
import galFixturesUrl from './assets/galleria-fixtures-sheet.png';
import galFxUrl from './assets/galleria-fx-sheet.png';
import galMascotUrl from './assets/galleria-mascot-sheet.png';
import galMechUrl from './assets/galleria-mechanisms-sheet.png';
import galUpperUrl from './assets/galleria-upper.png';
import hallFxUrl from './assets/hall-fx-sheet.png';
import hallHazardsUrl from './assets/hall-hazards-sheet.png';
import hallSceneryUrl from './assets/hall-scenery-sheet.png';
import introUrl from './assets/intro-sheet.png';
import labUrl from './assets/lab-sheet.png';
import lunchRoomUrl from './assets/lunch-cafeteria-sheet.png';
import lunchSceneUrl from './assets/lunch-cutscene-sheet.png';
import lunchPlayUrl from './assets/lunch-gameplay-sheet.png';
import propsUrl from './assets/prop-sheet.png';
import transitionUrl from './assets/transition-sheet.png';
import zornUrl from './assets/zorn-sheet-60.png';
import officePlayUrl from './assets/office-play-sheet.png';
import officeRoomUrl from './assets/office-room-sheet.png';
import { OFFICE_FRAMES } from './officepack';
import gymPlayUrl from './assets/gym-play-sheet.png';
import gymRoomUrl from './assets/gym-room-sheet.png';
import { GYM_FRAMES } from './gympack';
import gymExtraUrl from './assets/gym-extra-sheet.png';
import gymWallUrl from './assets/gym-wall.png';
import { GYM_EXTRA_FRAMES } from './gymextrapack';
import audPlayUrl from './assets/auditorium-play-sheet.png';
import audRoomUrl from './assets/auditorium-room-sheet.png';
import { AUDITORIUM_FRAMES } from './auditoriumpack';
import fhPlayUrl from './assets/fieldhouse-play-sheet.png';
import fhRoomUrl from './assets/fieldhouse-room-sheet.png';
import { FIELDHOUSE_FRAMES } from './fieldhousepack';
import audDoorUrl from './assets/auditorium-door-sheet.png';
import fhDoorUrl from './assets/fieldhouse-door-sheet.png';
import { DOOR_FRAMES } from './doorpack';
import coachUrl from './assets/coach-sheet.png';
import { COACH_FRAMES } from './coachpack';
import bsPlayUrl from './assets/basement-play-sheet.png';
import bsRoomUrl from './assets/basement-room-sheet.png';
import { BASEMENT_FRAMES } from './basementpack';
import bsFightUrl from './assets/basement-fight-sheet.png';
import { FIGHT_FRAMES } from './fightpack';
import sharedUrl from './assets/shared-sheet.png';
import lunchFightUrl from './assets/lunch-fight-sheet.png';
import { LUNCH_FIGHT_FRAMES } from './lunchfightpack';
import lunchGuardUrl from './assets/lunch-guard-sheet.png';
import { GUARD_FRAMES } from './lunchguardpack';
import hallStudentsUrl from './assets/hall-students-sheet.png';
import { HALL_STUDENT_FRAMES } from './hallstudentspack';
import phoneStudentsUrl from './assets/phone-students-sheet.png';
import { PHONE_STUDENT_FRAMES } from './phonestudentspack';
import teachersUrl from './assets/teachers-sheet.png';
import { TEACHER_FRAMES } from './teacherspack';
import hoytUrl from './assets/hoyt-sheet.png';
import { HOYT_FRAMES } from './hoytpack';
import presenterUrl from './assets/presenter-sheet.png';
import { PRESENTER_FRAMES } from './presenterpack';
import physTeacherUrl from './assets/physics-teacher-sheet.png';
import { PHYS_TEACHER_FRAMES } from './physicsteacherpack';
import openingStudentsUrl from './assets/opening-class-students.png';
import openingZornUrl from './assets/opening-zorn-poses.png';
import openingZorn2Url from './assets/opening-zorn-poses-2.png';
import openingBasementUrl from './assets/opening-basement-kit.png';
import openingStaticlingsUrl from './assets/opening-staticlings-brassman.png';
import openingSchoolFXUrl from './assets/opening-school-fx.png';
import { OPENING_FRAMES } from './openingpack';
import prepUrl from './assets/prep-sheet.png';
import { PREP_FRAMES } from './preppack';
import { SHARED_FRAMES } from './sharedpack';
import challengeUrl from './assets/challenge-sheet.png';
import { CHALLENGE_FRAMES } from './challengepack';
import kitUrl from './assets/kit-sheet.png';
import labKitUrl from './assets/lab-kit-sheet.png';
import hallKitUrl from './assets/hall-kit-sheet.png';
import openingKitUrl from './assets/opening-kit-sheet.png';
import galKitUrl from './assets/galleria-kit-sheet.png';
import officeKitUrl from './assets/office-kit-sheet.png';
import fhKitUrl from './assets/fieldhouse-kit-sheet.png';
import bsKitUrl from './assets/basement-kit-sheet.png';
import gogglesUrl from './assets/goggles-pickup-sheet.png';
import { KIT_FRAMES } from './kitpack';
import { blank, sprite, type Sprite } from './pix';

const SHEETS = {
  zorn: zornUrl,
  props: propsUrl,
  lab: labUrl,
  'cutscene-idle': cutIdleUrl,
  'cutscene-selfie': cutSelfieUrl,
  'cutscene-selfie-lower': cutSelfieLowerUrl,
  intro: introUrl,
  transition: transitionUrl,
  // Three of the Level 2 pack's atlases, as shipped. (Its wall and floor tiles are not used: hallart.ts draws the building.)
  hallHazards: hallHazardsUrl,
  hallScenery: hallSceneryUrl,
  hallFx: hallFxUrl,
  // The Level 3 pack's five atlases and its one backdrop strip, as shipped.
  galMech: galMechUrl,
  galMascot: galMascotUrl,
  galFx: galFxUrl,
  galArch: galArchUrl,
  galFixtures: galFixturesUrl,
  galUpper: galUpperUrl,
  // The Level 4 pack: its three painted sheets, cut and scaled to twice logical density (see LEVEL-4-NOTES.md).
  lunchPlay: lunchPlayUrl,
  lunchRoom: lunchRoomUrl,
  lunchScene: lunchSceneUrl,
  // The food fight (art prompts 16 to 18): students, thrown food, the tray curtain. Cut by scripts/cut-lunch-fight.py.
  lunchFight: lunchFightUrl,
  // Derrick, the cafeteria's security guard (delivered Dec 18). Cut by scripts/cut-derrick.py.
  lunchGuard: lunchGuardUrl,
  // The hallway's running students, made by scripts/cut-hall-students.py at Mr. Zorn's density.
  hallStudents: hallStudentsUrl,
  // Students in hoodies and pajamas staring at their phones, in every level but the basement and the staff office (scripts/phone-students.py).
  phoneStudents: phoneStudentsUrl,
  // The staff office has teachers instead of students (Nick, Dec 18; scripts/cut-teachers.py).
  teachers: teachersUrl,
  openingStudents: openingStudentsUrl,
  openingZorn: openingZornUrl,
  openingZorn2: openingZorn2Url,
  openingBasement: openingBasementUrl,
  openingStaticlings: openingStaticlingsUrl,
  openingSchoolFX: openingSchoolFXUrl,
  // The Level 5 pack, cut and scaled to twice logical density by scripts/cut-level5.py (see LEVEL-5-NOTES.md).
  officePlay: officePlayUrl,
  officeRoom: officeRoomUrl,
  gymPlay: gymPlayUrl,
  gymRoom: gymRoomUrl,
  // The bleacher stands and running track (art prompts 19 and 20), cut by scripts/cut-gym-extras.py.
  gymExtra: gymExtraUrl,
  // The gym's back wall: Nick's Dec 18 panorama, cut by scripts/cut-gym-wall.py (gymart.ts repeats it between its columns). Scenery: never gates the gym.
  gymWall: gymWallUrl,
  // The Level 7 pack, cut and scaled to twice logical density by scripts/cut-level7.py (see LEVEL-7-NOTES.md).
  audPlay: audPlayUrl,
  audRoom: audRoomUrl,
  // The Level 8 pack, cut and scaled to twice logical density by scripts/cut-level8.py (see LEVEL-8-NOTES.md).
  fhPlay: fhPlayUrl,
  fhRoom: fhRoomUrl,
  // The Dec 17 doors (art prompts 48 and 49): the auditorium's basement door and the Field House's far door. Cut by scripts/cut-doors.py.
  audDoor: audDoorUrl,
  // Mr. Hoyt, the drama teacher, rehearsing on the auditorium stage (Nick's art, Dec 18). Cut by scripts/cut-hoyt.py at Mr. Zorn's density.
  hoyt: hoytUrl,
  // The Instructional Playbook presenter on the auditorium stage (Nick's art, Dec 18). Cut by scripts/cut-presenter.py at Mr. Zorn's density.
  presenter: presenterUrl,
  // The physics teacher who walks on a Level 1 lab table (Nick's art, Dec 18). Cut by scripts/cut-physics-teacher.py at Mr. Zorn's density.
  physTeacher: physTeacherUrl,
  fhDoor: fhDoorUrl,
  // The Field House's cross-country coach (Nick's atlas, Dec 18), cut by scripts/cut-coach.py.
  coach: coachUrl,
  // The Level 9 pack, cut and scaled to twice logical density by scripts/cut-level9.py (see LEVEL-9-NOTES.md).
  bsPlay: bsPlayUrl,
  bsRoom: bsRoomUrl,
  bsFight: bsFightUrl,
  // The shared pack, for every level: Staticlings, ceiling tiles, portals, the protein bar. Cut by scripts/cut-shared.py at twice logical density.
  shared: sharedUrl,
  // The unlock challenges' art (HDMI box, screen, burner, hoist, construction props, soup), cut by scripts/cut-challenges.py at twice logical density.
  challenge: challengeUrl,
  // Level 1's prep area and doorways, cut by scripts/cut-prep.py at twice logical density.
  prep: prepUrl,
  // The Dec 12 art (prompts 27 to 37), cut by scripts/cut-dec12.py at twice logical density: one sheet per place it is drawn.
  kit: kitUrl,
  labKit: labKitUrl,
  hallKit: hallKitUrl,
  openingKit: openingKitUrl,
  galKit: galKitUrl,
  officeKit: officeKitUrl,
  fhKit: fhKitUrl,
  bsKit: bsKitUrl,
  // The Safety Goggles pickup (prompt #50, Nick's art), cut by scripts/cut-goggles.py at twice logical density.
  goggles: gogglesUrl,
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
  'sprint-0': ['zorn', 0, 240, 96, 80],
  'sprint-1': ['zorn', 96, 240, 96, 80],
  'sprint-2': ['zorn', 192, 240, 96, 80],
  'sprint-3': ['zorn', 288, 240, 96, 80],
  'cutscene-idle': ['cutscene-idle', 0, 0, 120, 112],
  'cutscene-selfie': ['cutscene-selfie', 0, 0, 120, 112],
  'cutscene-selfie-lower': ['cutscene-selfie-lower', 0, 0, 120, 112],
  'intro-lunch': ['intro', 0, 0, 110, 100],
  'intro-demonstrator': ['intro', 160, 0, 156, 122],
  'intro-portal-creature': ['intro', 320, 0, 134, 145],
  'intro-brass-running': ['intro', 480, 0, 130, 145],
  'intro-capsule': ['intro', 0, 148, 37, 55],
  'intro-demonstrator-empty': ['intro', 160, 148, 156, 122],
  'intro-portal': ['intro', 320, 148, 101, 148],
  'intro-brass-dormant': ['intro', 480, 148, 103, 145],
  'scene-bell': ['transition', 0, 0, 60, 64],
  'scene-hdmi': ['transition', 62, 0, 184, 108],
  'scene-projector': ['transition', 248, 0, 91, 137],
  'scene-staticling': ['transition', 0, 65, 52, 46],
  'atom-main': ['props', 0, 0, 14, 14],
  'atom-bonus': ['props', 36, 0, 18, 18],
  goggles: ['props', 72, 0, 18, 10],
  'goggles-pickup': ['goggles', 0, 0, 51, 21],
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
  // Level 3. Anchors are in galleriaart.ts. The check-in and exit frames carry a prefix: the hall has frames of the same name.
  'lift-idle': ['galMech', 2, 2, 72, 31],
  'lift-up': ['galMech', 78, 2, 72, 31],
  'lift-down': ['galMech', 154, 2, 72, 31],
  'pulley-0': ['galMech', 230, 2, 44, 23],
  'pulley-1': ['galMech', 278, 2, 44, 23],
  'pulley-2': ['galMech', 2, 37, 44, 23],
  'rope-repeat': ['galMech', 50, 37, 5, 16],
  'bleacher-retracted': ['galMech', 88, 37, 76, 32],
  'bleacher-cue': ['galMech', 168, 37, 76, 32],
  'bleacher-mid': ['galMech', 248, 37, 76, 32],
  'bleacher-extended': ['galMech', 2, 79, 76, 32],
  'champion-dry': ['galMascot', 2, 2, 73, 69],
  'champion-damp': ['galMascot', 79, 2, 73, 69],
  'champion-flop': ['galMascot', 156, 2, 73, 69],
  'champion-folded': ['galMascot', 233, 2, 73, 69],
  'champion-drying': ['galMascot', 2, 75, 73, 69],
  'leaking-pipe': ['galMascot', 79, 75, 53, 25],
  drip: ['galFx', 2, 2, 9, 13],
  'splash-0': ['galFx', 15, 2, 27, 16],
  'splash-1': ['galFx', 46, 2, 27, 16],
  'splash-2': ['galFx', 77, 2, 27, 16],
  'pendulum-0': ['galFx', 108, 2, 25, 24],
  'pendulum-1': ['galFx', 137, 2, 25, 24],
  'pendulum-2': ['galFx', 166, 2, 25, 24],
  'limestone-wall': ['galArch', 2, 2, 64, 64],
  'curtain-wall': ['galArch', 70, 2, 96, 96],
  'skylight-truss': ['galArch', 170, 2, 96, 30],
  'balcony-guardrail': ['galArch', 270, 2, 32, 24],
  'balcony-edge': ['galArch', 306, 2, 32, 16],
  'galleria-bench': ['galArch', 2, 102, 64, 30],
  'pa-speaker': ['galFixtures', 2, 2, 28, 23],
  'keep-dry-plaque': ['galFixtures', 34, 2, 34, 30],
  'gal-checkpoint-idle': ['galFixtures', 72, 2, 32, 48],
  'gal-checkpoint-active': ['galFixtures', 108, 2, 32, 48],
  'upper-exit-closed': ['galFixtures', 144, 2, 63, 75],
  'upper-exit-open': ['galFixtures', 211, 2, 63, 75],
  'galleria-upper': ['galUpper', 0, 0, 720, 240],
  // Level 4. These frames are at art density, two sprite pixels per logical pixel: stamp them with put, not put1.
  'table-round': ['lunchPlay', 0, 0, 144, 80],
  'table-long': ['lunchPlay', 146, 0, 184, 80],
  'lunch-bench': ['lunchPlay', 332, 0, 136, 40],
  'serve-cabinet': ['lunchPlay', 470, 0, 240, 96],
  'belt-left': ['lunchPlay', 0, 98, 134, 64],
  'belt-mid': ['lunchPlay', 136, 98, 152, 64],
  'belt-right': ['lunchPlay', 290, 98, 140, 64],
  'steel-counter': ['lunchPlay', 432, 98, 160, 56],
  'tray': ['lunchPlay', 594, 98, 60, 12],
  'tray-tip': ['lunchPlay', 656, 98, 60, 18],
  'arrow-right': ['lunchPlay', 0, 164, 60, 28],
  'arrow-left': ['lunchPlay', 62, 164, 60, 28],
  'lunch-cart-0': ['lunchPlay', 0, 194, 64, 64],
  'lunch-cart-1': ['lunchPlay', 66, 194, 64, 64],
  'caf-window': ['lunchRoom', 0, 0, 320, 260],
  'caf-pier': ['lunchRoom', 322, 0, 112, 256],
  'caf-light': ['lunchRoom', 436, 0, 192, 104],
  'caf-mural': ['lunchRoom', 0, 262, 296, 132],
  'chair-stack': ['lunchRoom', 298, 262, 64, 90],
  'chair-wood': ['lunchRoom', 364, 262, 64, 80],
  'far-tables': ['lunchRoom', 430, 262, 192, 88],
  'caf-floor': ['lunchRoom', 0, 396, 300, 94],
  'caf-doors': ['lunchRoom', 302, 396, 192, 168],
  'service-door': ['lunchRoom', 496, 396, 132, 168],
  'serve-shutter': ['lunchRoom', 0, 566, 226, 180],
  'caf-speaker': ['lunchRoom', 228, 566, 36, 34],
  'caf-grille': ['lunchRoom', 266, 566, 48, 16],
  'menu-board': ['lunchScene', 0, 0, 256, 188],
  'lunchbox': ['lunchScene', 258, 0, 192, 162],
  'lunchbox-open': ['lunchScene', 452, 0, 192, 202],
  'lunch-bag': ['lunchScene', 0, 204, 192, 178],
  'scene-tray': ['lunchScene', 194, 204, 240, 72],
  'scene-tray-tag': ['lunchScene', 436, 204, 240, 100],
  'scene-tag': ['lunchScene', 0, 384, 208, 142],
  'return-hatch': ['lunchScene', 210, 384, 240, 164],
  // Level 5, at art density like Level 4: stamp them with put. The table is generated (officepack.ts).
  ...OFFICE_FRAMES,
  // Level 6, the same way (gympack.ts).
  ...GYM_FRAMES,
  ...GYM_EXTRA_FRAMES,
  'gym-wall': ['gymWall', 0, 0, 2172, 628],
  ...AUDITORIUM_FRAMES,
  ...FIELDHOUSE_FRAMES,
  ...DOOR_FRAMES,
  ...COACH_FRAMES,
  ...BASEMENT_FRAMES,
  ...FIGHT_FRAMES,
  ...SHARED_FRAMES,
  ...CHALLENGE_FRAMES,
  ...LUNCH_FIGHT_FRAMES,
  ...GUARD_FRAMES,
  ...HALL_STUDENT_FRAMES,
  ...PHONE_STUDENT_FRAMES,
  ...TEACHER_FRAMES,
  ...HOYT_FRAMES,
  ...PRESENTER_FRAMES,
  ...PHYS_TEACHER_FRAMES,
  ...OPENING_FRAMES,
  ...PREP_FRAMES,
  ...KIT_FRAMES,
} as const satisfies Record<string, readonly [SheetId, number, number, number, number]>;

export type PackId = keyof typeof FRAMES;

/**
 * What a level draws from. 'lab' is Level 1 and everything shared: Mr. Zorn,
 * the pickups, the classroom and the scenes. 'hall' is all of that plus the
 * Level 2 pack; 'galleria' is all of 'lab' plus the Level 3 pack; 'lunch' is
 * all of 'lab' plus the Level 4 pack and the rolling cart sheet; 'office' is
 * all of 'lab' plus the Level 5 pack; 'gym' is all of 'lab' plus the Level 6 pack; 'auditorium' is all of 'lab' plus the Level 7 pack; 'fieldhouse' is all of 'lab' plus the Level 8 pack; 'basement' is all of 'lab' plus the Level 9 pack. A later
 * level's sheet that fails to load must not stop an earlier level.
 */
export type ArtSet = 'lab' | 'hall' | 'galleria' | 'lunch' | 'office' | 'gym' | 'auditorium' | 'fieldhouse' | 'basement';
const HALL_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['hallHazards', 'hallScenery', 'hallFx', 'hallStudents', 'hallKit']);
const GALLERIA_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['galMech', 'galMascot', 'galFx', 'galArch', 'galFixtures', 'galUpper', 'galKit']);
const LUNCH_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['lunchPlay', 'lunchRoom', 'lunchScene', 'lunchFight']);
const OFFICE_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['officePlay', 'officeRoom', 'officeKit', 'teachers']);
const GYM_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['gymPlay', 'gymRoom', 'gymExtra']);
const AUDITORIUM_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['audPlay', 'audRoom', 'audDoor']);
const FIELDHOUSE_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['fhPlay', 'fhRoom', 'fhKit', 'fhDoor', 'coach']);
const BASEMENT_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['bsPlay', 'bsRoom', 'bsKit', 'bsFight']);
// The challenge atlas is drawn only by the levels with a challenge or Bunsen burners: the lab, the galleria and the cafeteria.
const CHALLENGE_SETS: ReadonlySet<ArtSet> = new Set<ArtSet>(['lab', 'galleria', 'lunch']);
// The phone students stand in every level but the basement and the staff office (teachers only there), so those never wait for their sheet.
const NO_STUDENT_SETS: ReadonlySet<ArtSet> = new Set<ArtSet>(['basement', 'office']);
// Only Level 1 draws the prep area and its doorways.
const LAB_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['prep', 'labKit']);
// Scenery a level draws only once its sheet is in (sheetReady): it loads beside the level's own sheets but is never
// part of a set, so a failure leaves the figure out and never stops the level. The physics teacher on his lab table;
// Mr. Hoyt rehearsing on the auditorium stage; the Instructional Playbook presenter there.
// The gym's painted back wall too: a plain wall stands in until it is in, so a failed panorama never stops Full Court (gymart.ts).
const SCENERY: Partial<Record<ArtSet, readonly SheetId[]>> = { lab: ['physTeacher'], gym: ['gymWall'], auditorium: ['hoyt', 'presenter'] };
const SCENERY_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(Object.values(SCENERY).flat());
// The opening scene's own sheets, and the later levels' sheets it borrows. None of them is part of any level's
// set: they load beside Level 1's (loadOpening), and a failure only skips the opening, it never stops the game.
const OPENING_ONLY: ReadonlySet<SheetId> = new Set<SheetId>(['openingStudents', 'openingZorn', 'openingZorn2', 'openingBasement', 'openingStaticlings', 'openingSchoolFX', 'openingKit']);
// The hallway beat draws the Level 2 wall kit's locker banks.
const OPENING_SHEETS: readonly SheetId[] = [...OPENING_ONLY, 'hallKit', 'galArch', 'galKit', 'bsPlay', 'bsRoom'];

// Sheets a level draws only when they are in, never waits for, and starts without: Derrick, the cafeteria's
// security guard, is scenery (guard.ts checks sheetReady), so a failed sheet leaves him out and nothing else.
const EXTRAS: ReadonlyMap<SheetId, ArtSet> = new Map<SheetId, ArtSet>([['lunchGuard', 'lunch']]);

function sheetsFor(set: ArtSet): SheetId[] {
  return (Object.keys(SHEETS) as SheetId[]).filter((id) =>
    (set === 'hall' || !HALL_ONLY.has(id)) &&
    (set === 'galleria' || !GALLERIA_ONLY.has(id)) &&
    (set === 'lunch' || !LUNCH_ONLY.has(id)) &&
    (set === 'office' || !OFFICE_ONLY.has(id)) &&
    (set === 'gym' || !GYM_ONLY.has(id)) &&
    (set === 'auditorium' || !AUDITORIUM_ONLY.has(id)) &&
    (set === 'fieldhouse' || !FIELDHOUSE_ONLY.has(id)) &&
    (set === 'basement' || !BASEMENT_ONLY.has(id)) &&
    (id !== 'challenge' || CHALLENGE_SETS.has(set)) &&
    (id !== 'phoneStudents' || !NO_STUDENT_SETS.has(set)) &&
    (set === 'lab' || !LAB_ONLY.has(id)) &&
    !SCENERY_ONLY.has(id) &&
    !OPENING_ONLY.has(id) &&
    !EXTRAS.has(id),
  );
}

const images = new Map<SheetId, HTMLImageElement>();
const failures = new Map<SheetId, number>(); // how many times each sheet has failed to load
const loading = new Map<SheetId, Promise<boolean>>(); // requests in flight, so a sheet is never asked for twice at once

function loadSheet(id: SheetId): Promise<boolean> {
  if (images.has(id)) return Promise.resolve(true);
  const busy = loading.get(id);
  if (busy) return busy;
  const failed = failures.get(id) ?? 0;
  const job = new Promise<boolean>((resolve) => {
    const url = SHEETS[id];
    const img = new Image();
    const finish = (ok: boolean): void => {
      clearTimeout(timeout);
      img.onload = null;
      img.onerror = null;
      if (ok) images.set(id, img);
      else failures.set(id, failed + 1);
      loading.delete(id);
      resolve(ok);
    };
    const timeout = setTimeout(() => { finish(false); img.removeAttribute('src'); }, 20000);
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    // A sheet that failed before is asked for at a fresh address, so a browser that remembers the failure asks the network again.
    img.src = failed > 0 && !url.startsWith('data:') ? `${url}?retry=${failed}` : url;
  });
  loading.set(id, job);
  return job;
}

/**
 * Load every sheet of `set` that is not in yet. Resolves to false if any
 * failed. A level does not start on false (see main.ts), so no frame is ever
 * cut from a missing sheet. Calling again asks only for the sheets still missing.
 */
export function loadPack(set: ArtSet): Promise<boolean> {
  // The level's scenery is asked for too, but not waited on: it is drawn once it is in.
  for (const id of SCENERY[set] ?? []) void loadSheet(id);
  return Promise.all(sheetsFor(set).map(loadSheet)).then((all) => all.every(Boolean));
}

/** Load the sheets `set` draws only once they are in (EXTRAS). Never gates a level; a failed one is asked for again next time. */
export function loadExtras(set: ArtSet): Promise<boolean> {
  const ids = [...EXTRAS].filter(([, s]) => s === set).map(([id]) => id);
  return Promise.all(ids.map(loadSheet)).then((all) => all.every(Boolean));
}

/** Load the opening scene's sheets (its own and the later levels' it borrows), beside Level 1's. Resolves to false if any failed. */
export function loadOpening(): Promise<boolean> {
  return Promise.all(OPENING_SHEETS.map(loadSheet)).then((all) => all.every(Boolean));
}

/** True when the opening scene can be drawn: Level 1's sheets and every opening sheet. */
export function openingReady(): boolean {
  return packReady('lab') && OPENING_SHEETS.every((id) => images.has(id));
}

/** True when sheet `id` is in. For art drawn only when it is ready (the Brassman's run out of Levels 1 to 8). */
export function sheetReady(id: SheetId): boolean {
  return images.has(id);
}

/** True when the sheet frame `id` is cut from is in. Art built from a frame is not cached until it is. */
export function frameReady(id: PackId): boolean {
  return images.has(FRAMES[id][0]);
}

/** True when every sheet of `set` is in. */
export function packReady(set: ArtSet): boolean {
  return sheetsFor(set).every((id) => images.has(id));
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

/** Hue (degrees), saturation and value (0 to 1) of a pixel. */
function hsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  if (max !== min) {
    if (max === r) h = ((g - b) / (max - min)) * 60;
    else if (max === g) h = ((b - r) / (max - min)) * 60 + 120;
    else h = ((r - g) / (max - min)) * 60 + 240;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : (max - min) / max, max / 255];
}

function rgbOf(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const k = h / 60;
  const x = c * (1 - Math.abs((k % 2) - 1));
  const m = v - c;
  const [r1, g1, b1] = k < 1 ? [c, x, 0] : k < 2 ? [x, c, 0] : k < 3 ? [0, c, x] : k < 4 ? [0, x, c] : k < 5 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

/**
 * The staff office's copiers as they are at Fair Verona (Nick's photos, Dec 17): the pack's beige body turned to a
 * cool office white, and its teal trim to navy. The bright screen and every dark outline keep their colours.
 */
export function copierWhite(r: number, g: number, b: number): [number, number, number] {
  const [h, s, v] = hsv(r, g, b);
  if (h >= 15 && h <= 50 && s >= 0.06 && s <= 0.4 && v >= 0.45) return rgbOf(215, 0.04, Math.min(1, v * 1.08 + 0.06));
  if (h >= 150 && h <= 200 && s >= 0.2 && v < 0.62) return rgbOf(222, Math.min(1, s + 0.25), v * 0.85);
  return [r, g, b];
}

/** The office's filing cabinets are black steel: the pack's teal turned to charcoal, its shading kept. */
export function filerBlack(r: number, g: number, b: number): [number, number, number] {
  const [h, s, v] = hsv(r, g, b);
  if (h >= 150 && h <= 200 && s >= 0.15) return rgbOf(215, 0.12, v * 0.62 + 0.03);
  return [r, g, b];
}

const OFFICE_RETINT: Partial<Record<PackId, (r: number, g: number, b: number) => [number, number, number]>> = {
  'copier-idle': copierWhite,
  'copier-warning': copierWhite,
  'copier-firing': copierWhite,
  'big-copier-idle': copierWhite,
  'big-copier-warning': copierWhite,
  'big-copier-firing': copierWhite,
  'filing-cabinet': filerBlack,
};

/** The size of a frame as it is cut from its sheet, in sheet px. The Level 4 sheets are drawn at twice the logical size. */
export function frameSize(id: PackId): { w: number; h: number } {
  const [, , , w, h] = FRAMES[id];
  return { w, h };
}

/** Every frame cut from the sheets a level draws from, so they can be cut ahead of play (warm.ts). */
export function packFramesFor(set: ArtSet): PackId[] {
  // The level's scenery and extras too (the physics teacher, Derrick), so their frames are cut in the warm-up rather than mid-play (warmStep skips them if not in).
  const extras = [...EXTRAS].filter(([, s]) => s === set).map(([id]) => id);
  const sheets = new Set<SheetId>([...sheetsFor(set), ...(SCENERY[set] ?? []), ...extras]);
  return (Object.keys(FRAMES) as PackId[]).filter((id) => sheets.has(FRAMES[id][0]));
}

/** One frame of the pack, at logical density. Stamp it with put1. */
export function pack(id: PackId): Sprite {
  const [sheet, x, y, w, h] = FRAMES[id];
  const img = images.get(sheet);
  // Nothing is drawn from a sheet that is not in (main.ts sees to that). If it happens anyway, the empty frame is not kept.
  if (!img) return blank(w, h).canvas;
  return sprite(`pack:${id}`, () => {
    const g = blank(w, h);
    g.drawImage(img, x, y, w, h, 0, 0, w, h);
    const retint = BLUE_LOCKERS.has(id) ? lockerBlue : OFFICE_RETINT[id];
    if (retint) {
      const data = g.getImageData(0, 0, w, h);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const [nr, ng, nb] = retint(d[i]!, d[i + 1]!, d[i + 2]!);
        d[i] = nr;
        d[i + 1] = ng;
        d[i + 2] = nb;
      }
      g.putImageData(data, 0, 0);
    }
    return g;
  });
}
