// The phone students' sheet: 6 students (rows) x 4 frames (columns), 48 x 64 px cells at 1 sheet px per logical px.
// Cut from Nick's art (prompt 43, sprite-packs/shared/phone-students.png) by scripts/phone-students.py --cut.

export const PHONE_STUDENT_FRAMES = {
  'phone-student-0-0': ['phoneStudents', 0, 0, 48, 64],
  'phone-student-0-1': ['phoneStudents', 48, 0, 48, 64],
  'phone-student-0-2': ['phoneStudents', 96, 0, 48, 64],
  'phone-student-0-3': ['phoneStudents', 144, 0, 48, 64],
  'phone-student-1-0': ['phoneStudents', 0, 64, 48, 64],
  'phone-student-1-1': ['phoneStudents', 48, 64, 48, 64],
  'phone-student-1-2': ['phoneStudents', 96, 64, 48, 64],
  'phone-student-1-3': ['phoneStudents', 144, 64, 48, 64],
  'phone-student-2-0': ['phoneStudents', 0, 128, 48, 64],
  'phone-student-2-1': ['phoneStudents', 48, 128, 48, 64],
  'phone-student-2-2': ['phoneStudents', 96, 128, 48, 64],
  'phone-student-2-3': ['phoneStudents', 144, 128, 48, 64],
  'phone-student-3-0': ['phoneStudents', 0, 192, 48, 64],
  'phone-student-3-1': ['phoneStudents', 48, 192, 48, 64],
  'phone-student-3-2': ['phoneStudents', 96, 192, 48, 64],
  'phone-student-3-3': ['phoneStudents', 144, 192, 48, 64],
  'phone-student-4-0': ['phoneStudents', 0, 256, 48, 64],
  'phone-student-4-1': ['phoneStudents', 48, 256, 48, 64],
  'phone-student-4-2': ['phoneStudents', 96, 256, 48, 64],
  'phone-student-4-3': ['phoneStudents', 144, 256, 48, 64],
  'phone-student-5-0': ['phoneStudents', 0, 320, 48, 64],
  'phone-student-5-1': ['phoneStudents', 48, 320, 48, 64],
  'phone-student-5-2': ['phoneStudents', 96, 320, 48, 64],
  'phone-student-5-3': ['phoneStudents', 144, 320, 48, 64],
} as const;

/** How many students the sheet has, and which one got dressed (the rest are in pajamas). */
export const PHONE_STUDENTS = { count: 6, dressed: 5 } as const;

/** Where a student stands in a cell: the middle of the feet, in logical px from the top left. */
export const PHONE_STUDENT_ANCHOR = { x: 24, y: 58, w: 48, h: 64 } as const;
