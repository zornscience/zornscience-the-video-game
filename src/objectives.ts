// What a stage asks of the player beyond reaching the door. A stage listed here
// opens with its objective on the stage card, and the card waits for a press.
// A stage left out shows its title for a moment and starts on its own.

import type { LevelId } from './level';
import type { StringKey } from './strings';

export const OBJECTIVES: Partial<Record<LevelId, StringKey>> = {
  lab: 'goalHdmi',
  hall: 'goalBell',
  galleria: 'goalHoist',
  lunch: 'goalSoup',
  office: 'goalJam',
  gym: 'goalHoops',
  auditorium: 'goalSpot',
  fieldhouse: 'goalRace',
  basement: 'goalBrass',
};
