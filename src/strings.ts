// Every word the player reads, in English and Spanish. Keep the two tables in
// step: the type below makes a missing Spanish line a build error.

const en = {
  title: 'ZornScience: The Demo Went Fine',
  canvasLabel: 'The Demo Went Fine. Run and jump through the lab to the exit door.',
  toolbarLabel: 'Game controls',

  restart: 'Restart',
  restartLabel: 'Restart the level from the entrance',
  pause: 'Pause',
  resume: 'Resume',
  muted: 'Muted',
  soundOn: 'Sound on',
  mutedLabel: 'Sound is off. Turn sound on.',
  soundOnLabel: 'Sound is on. Mute.',
  langButton: 'ES',
  langLabel: 'Cambiar a español',

  padLeft: 'LEFT',
  padRight: 'RIGHT',
  padJump: 'JUMP',

  hudScore: 'Score',
  hudAtoms: 'Atoms',
  hudLives: 'Extra lives',
  hudTime: 'Time',
  hudCoffee: 'Coffee',
  hudGoggles: 'Goggles',
  hudShield: 'Recovering',

  hintMoveKeys: 'Follow the Brassman. Arrows or A / D to move. Space, W or Up to jump.',
  hintMoveTouch: 'Follow the Brassman. Hold LEFT or RIGHT with one thumb. JUMP with the other.',
  hintHopKeys: 'Tap jump for a short hop. Hold it for a higher jump.',
  hintHopTouch: 'Tap JUMP for a short hop. Hold it for a higher jump.',
  hintAtoms: 'Atoms are optional. Small blue ones mark the main route, larger gold ones a detour.',
  hintVent: 'Vent ahead. Rising chevrons warn. Cross while the grate is flat.',
  hintVentTables: 'Same vent, between two tables. Wait on the table, then jump across.',
  hintDetour: 'The upper shelf is a detour. Missing it drops you back on the main route.',
  hintCheckpoint: 'Attendance station. After a wipeout you restart here.',
  hintGoggles: 'Safety Goggles absorb one hit.',
  hintProjector: "The cart's lamp turns amber and lights its lane, then it charges. Only the charge hurts.",
  hintCoffee: 'Coffee: 8 seconds of invincibility. Hop for it, or leave it.',
  hintRacks: 'Lower lane or upper shelves. Both lead on.',
  hintSprint: 'Nearly there. Same vents, same cart.',
  hintExit: 'The door is the exit. Any atom count clears the lab.',

  toastExtraLife: '+1 EXTRA LIFE',
  toastCheckpoint: 'PRESENT. Attendance stamped.',
  toastGoggles: 'Safety Goggles on. They absorb one hit.',
  toastShield: 'Goggles took the hit. No life lost.',
  toastCoffee: 'Coffee! 8 seconds of invincibility.',
  toastCoffeeEnd: 'Coffee has worn off.',
  toastBell: '[TARDY BELL]',
  toastWipeout: 'Wipeout. One extra life spent.',
  toastGameOver: 'Wipeout. No extra lives left.',

  jokeLabel: 'Joke of the Day:',
  joke1: 'Why can’t you trust atoms? They make up everything.',
  joke2: 'I’d tell you a chemistry joke, but I know I wouldn’t get a reaction.',
  joke3: 'What did the thermometer say to the graduated cylinder? “You may have graduated, but I have more degrees.”',
  joke4: 'Gravity isn’t just a good idea. It’s the law.',
  joke5: 'A neutron asks what it owes for the coffee. “For you? No charge.”',
  joke6: 'I’m reading a book about anti-gravity. It’s impossible to put down.',

  osdNoSignal: 'NO SIGNAL',
  osdAutofocus: 'AUTOFOCUS',
  osdScalp: 'SCALP',
  osdInput: 'INPUT?',
  osdOk: 'SIGNAL OK',
  toastScalp: 'AUTOFOCUS → SCALP. “No tengo pelo.” (I don’t have hair.)',
  toastPhysics: '“Finally. A physics problem.”',
  toastInput: 'The cart’s screen now reads INPUT?',

  skip: 'Skip',
  skipHint: 'Jump skips. Right shows the next panel.',

  intro1: 'Friday at Fair Verona High School. Mr. Zorn packs his lunch and finishes setting up the lab.',
  intro2: 'In the science closet he finds a brass box: ATOMIC SCIENCE DEMONSTRATOR, 1958. Training unit. No radioactive source.',
  intro3: 'He plugs it in. The pointer jumps to OUT, foam hits the ceiling, and a portal opens.',
  intro4: 'The Brassman statue wakes, snatches the Return Dial, and runs. Follow the Brassman.',

  outro1: 'Mr. Zorn calmly flips the wall panel to HDMI 2.',
  outro2: 'The cart skids to a stop just short of his shoes. SIGNAL OK. “Let’s go!”',
  outro3: 'Down the blue-locker hall, a brass boot and the stolen dial disappear. Follow the Brassman.',

  pausedTitle: 'Paused',
  pausedText: 'Nothing moves and the clock is stopped while paused.',

  resultsTitle: 'Lab cleared',
  resultsScore: 'Score',
  resultsAtoms: 'Atoms',
  resultsTime: 'Time',
  resultsWipeouts: 'Wipeouts',
  resultsGold: 'GOLD LAB STAMP',
  resultsGoldHint: 'Collect all 25 atoms in one run for the Gold Lab Stamp.',
  resultsBest: 'Best on this device',
  resultsBestSoFar: 'Best so far',
  resultsNewBest: 'New best',
  resultsNoStorage: 'Bests cannot be saved on this device.',
  resultsNext: 'Next: follow the Brassman into the locker hall.',
  resultsSignoff: '“Make smart choices.”',
  replay: 'Replay',

  gameOverTitle: 'Game Over',
  gameOverText: 'No extra lives left. Retry starts at the lab entrance with 3 extra lives, and this level’s atoms and score start over.',
  retry: 'Retry Level',

  loadErrorTitle: 'Artwork did not load',
  loadErrorText: 'The game cannot start without its pictures. Check your connection, then try again.',
  loadRetry: 'Try again',
  loadBusy: 'Loading…',
};

export type StringKey = keyof typeof en;
export type Strings = Record<StringKey, string>;

const es: Strings = {
  title: 'ZornScience: La demostración salió bien',
  canvasLabel: 'La demostración salió bien. Corre y salta por el laboratorio hasta la puerta de salida.',
  toolbarLabel: 'Controles del juego',

  restart: 'Reiniciar',
  restartLabel: 'Reiniciar el nivel desde la entrada',
  pause: 'Pausa',
  resume: 'Seguir',
  muted: 'Silencio',
  soundOn: 'Sonido',
  mutedLabel: 'El sonido está apagado. Activar sonido.',
  soundOnLabel: 'El sonido está activado. Silenciar.',
  langButton: 'EN',
  langLabel: 'Switch to English',

  padLeft: 'IZQ.',
  padRight: 'DER.',
  padJump: 'SALTAR',

  hudScore: 'Puntos',
  hudAtoms: 'Átomos',
  hudLives: 'Vidas extra',
  hudTime: 'Tiempo',
  hudCoffee: 'Café',
  hudGoggles: 'Gafas',
  hudShield: 'Recuperando',

  hintMoveKeys: 'Sigue al Brassman. Flechas o A / D para moverte. Espacio, W o Arriba para saltar.',
  hintMoveTouch: 'Sigue al Brassman. Mantén IZQ. o DER. con un pulgar. SALTAR con el otro.',
  hintHopKeys: 'Toca saltar para un salto corto. Mantenlo para saltar más alto.',
  hintHopTouch: 'Toca SALTAR para un salto corto. Mantenlo para saltar más alto.',
  hintAtoms: 'Átomos opcionales. Los azules pequeños marcan la ruta principal; los dorados, un desvío.',
  hintVent: 'Rejilla adelante. Las flechas que suben avisan. Cruza con la rejilla plana.',
  hintVentTables: 'La misma rejilla, entre dos mesas. Espera en la mesa y salta al otro lado.',
  hintDetour: 'El estante de arriba es un desvío. Si fallas, caes a la ruta principal.',
  hintCheckpoint: 'Puesto de asistencia. Tras un tropiezo vuelves a empezar aquí.',
  hintGoggles: 'Las gafas de seguridad absorben un golpe.',
  hintProjector: 'La lámpara del carrito se pone ámbar y marca su carril; luego embiste. Solo eso hace daño.',
  hintCoffee: 'Café: 8 segundos de invencibilidad. Salta por él o déjalo.',
  hintRacks: 'Carril de abajo o estantes de arriba. Los dos siguen adelante.',
  hintSprint: 'Ya casi. Las mismas rejillas, el mismo carrito.',
  hintExit: 'La puerta es la salida. Cualquier número de átomos completa el laboratorio.',

  toastExtraLife: '+1 VIDA EXTRA',
  toastCheckpoint: 'PRESENTE. Asistencia sellada.',
  toastGoggles: 'Gafas de seguridad puestas. Absorben un golpe.',
  toastShield: 'Las gafas recibieron el golpe. No pierdes vida.',
  toastCoffee: '¡Café! 8 segundos de invencibilidad.',
  toastCoffeeEnd: 'Se acabó el efecto del café.',
  toastBell: '[TIMBRE DE ENTRADA]',
  toastWipeout: 'Tropiezo. Gastas una vida extra.',
  toastGameOver: 'Tropiezo. No quedan vidas extra.',

  jokeLabel: 'Chiste del día:',
  joke1: '¿Por qué no hay que fiarse de los átomos? Porque se lo inventan todo.',
  joke2: 'Te contaría un chiste de química, pero sé que no habría reacción.',
  joke3: '¿Qué le dijo el termómetro a la probeta graduada? «Tú estarás graduada, pero yo tengo más grados».',
  joke4: 'La gravedad no es solo una buena idea. Es la ley.',
  joke5: 'Un neutrón pregunta cuánto debe por el café. «¿Para ti? Sin carga».',
  joke6: 'Estoy leyendo un libro sobre la antigravedad. Es imposible soltarlo.',

  osdNoSignal: 'SIN SEÑAL',
  osdAutofocus: 'AUTOENFOQUE',
  osdScalp: 'CALVA',
  osdInput: '¿ENTRADA?',
  osdOk: 'SEÑAL OK',
  toastScalp: 'AUTOENFOQUE → CALVA. «No tengo pelo».',
  toastPhysics: '«Por fin. Un problema de física».',
  toastInput: 'La pantalla del carrito ahora dice ¿ENTRADA?',

  skip: 'Saltar escena',
  skipHint: 'Saltar omite la escena. Derecha pasa al siguiente panel.',

  intro1: 'Viernes en la preparatoria Fair Verona. El Sr. Zorn guarda su almuerzo y termina de preparar el laboratorio.',
  intro2: 'En el armario de ciencias encuentra una caja de latón: DEMOSTRADOR DE CIENCIA ATÓMICA, 1958. Unidad de práctica. Sin fuente radiactiva.',
  intro3: 'La enchufa. La aguja salta a OUT (FUERA), la espuma llega al techo y se abre un portal.',
  intro4: 'La estatua del Brassman despierta, arranca el Dial de Retorno y huye. Sigue al Brassman.',

  outro1: 'El Sr. Zorn, tranquilo, cambia el panel de la pared a HDMI 2.',
  outro2: 'El carrito frena justo antes de sus zapatos. SIGNAL OK (SEÑAL OK). “¡Vamos!”',
  outro3: 'Por el pasillo de casilleros azules desaparecen una bota de latón y el dial robado. Sigue al Brassman.',

  pausedTitle: 'En pausa',
  pausedText: 'Nada se mueve y el reloj está detenido durante la pausa.',

  resultsTitle: 'Laboratorio completado',
  resultsScore: 'Puntos',
  resultsAtoms: 'Átomos',
  resultsTime: 'Tiempo',
  resultsWipeouts: 'Tropiezos',
  resultsGold: 'SELLO DE ORO DEL LABORATORIO',
  resultsGoldHint: 'Reúne los 25 átomos en un solo intento para ganar el Sello de Oro.',
  resultsBest: 'Mejor en este dispositivo',
  resultsBestSoFar: 'Mejor hasta ahora',
  resultsNewBest: 'Nuevo récord',
  resultsNoStorage: 'En este dispositivo no se pueden guardar los récords.',
  resultsNext: 'Siguiente: sigue al Brassman hacia el pasillo de casilleros.',
  resultsSignoff: '“Tomen buenas decisiones.”',
  replay: 'Jugar de nuevo',

  gameOverTitle: 'Fin del juego',
  gameOverText: 'No quedan vidas extra. Reintentar empieza en la entrada del laboratorio con 3 vidas extra, y los átomos y puntos de este nivel vuelven a cero.',
  retry: 'Reintentar nivel',

  loadErrorTitle: 'No se cargaron las imágenes',
  loadErrorText: 'El juego no puede empezar sin sus imágenes. Revisa tu conexión y vuelve a intentarlo.',
  loadRetry: 'Reintentar',
  loadBusy: 'Cargando…',
};

export type Lang = 'en' | 'es';

export const STRINGS: Record<Lang, Strings> = { en, es };

/** Pick the starting language: an explicit choice first, then the browser's. */
export function chooseLang(query: string | null, stored: string | null, browser: string | undefined): Lang {
  for (const candidate of [query, stored]) {
    if (candidate === 'en' || candidate === 'es') return candidate;
  }
  return browser?.toLowerCase().startsWith('es') ? 'es' : 'en';
}
