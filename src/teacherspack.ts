// The staff office teachers' sheet: 3 teachers (rows, one per drawn teacher, in his own colours) x 12 frames (columns), 48 x 64 px cells at 1 sheet px per logical px.
// Cut from Nick's art (sprite-packs/level-5/teachers/) by scripts/cut-teachers.py. Do not edit by hand: run the script again.

export const TEACHER_FRAMES = {
  'teacher-0-0': ['teachers', 0, 0, 48, 64],
  'teacher-0-1': ['teachers', 48, 0, 48, 64],
  'teacher-0-2': ['teachers', 96, 0, 48, 64],
  'teacher-0-3': ['teachers', 144, 0, 48, 64],
  'teacher-0-4': ['teachers', 192, 0, 48, 64],
  'teacher-0-5': ['teachers', 240, 0, 48, 64],
  'teacher-0-6': ['teachers', 288, 0, 48, 64],
  'teacher-0-7': ['teachers', 336, 0, 48, 64],
  'teacher-0-8': ['teachers', 384, 0, 48, 64],
  'teacher-0-9': ['teachers', 432, 0, 48, 64],
  'teacher-0-10': ['teachers', 480, 0, 48, 64],
  'teacher-0-11': ['teachers', 528, 0, 48, 64],
  'teacher-1-0': ['teachers', 0, 64, 48, 64],
  'teacher-1-1': ['teachers', 48, 64, 48, 64],
  'teacher-1-2': ['teachers', 96, 64, 48, 64],
  'teacher-1-3': ['teachers', 144, 64, 48, 64],
  'teacher-1-4': ['teachers', 192, 64, 48, 64],
  'teacher-1-5': ['teachers', 240, 64, 48, 64],
  'teacher-1-6': ['teachers', 288, 64, 48, 64],
  'teacher-1-7': ['teachers', 336, 64, 48, 64],
  'teacher-1-8': ['teachers', 384, 64, 48, 64],
  'teacher-1-9': ['teachers', 432, 64, 48, 64],
  'teacher-1-10': ['teachers', 480, 64, 48, 64],
  'teacher-1-11': ['teachers', 528, 64, 48, 64],
  'teacher-2-0': ['teachers', 0, 128, 48, 64],
  'teacher-2-1': ['teachers', 48, 128, 48, 64],
  'teacher-2-2': ['teachers', 96, 128, 48, 64],
  'teacher-2-3': ['teachers', 144, 128, 48, 64],
  'teacher-2-4': ['teachers', 192, 128, 48, 64],
  'teacher-2-5': ['teachers', 240, 128, 48, 64],
  'teacher-2-6': ['teachers', 288, 128, 48, 64],
  'teacher-2-7': ['teachers', 336, 128, 48, 64],
  'teacher-2-8': ['teachers', 384, 128, 48, 64],
  'teacher-2-9': ['teachers', 432, 128, 48, 64],
  'teacher-2-10': ['teachers', 480, 128, 48, 64],
  'teacher-2-11': ['teachers', 528, 128, 48, 64],
} as const;

/** How many teachers the sheet has (each drawn once, no recolours), and how many frames each has. */
export const TEACHERS = { count: 3, drawn: 3, frames: 12 } as const;

/** Where a teacher stands in a cell: the middle of the feet, in logical px from the top left. */
export const TEACHER_ANCHOR = { x: 24, y: 58, w: 48, h: 64 } as const;
