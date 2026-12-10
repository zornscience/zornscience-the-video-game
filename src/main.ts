// Browser entry point: page wiring, the 60 Hz loop, keyboard and touch
// binding. Game rules live in sim.ts and the scene/results flow in game.ts.

import './style.css';
import './title.css';
import { Sfx } from './audio';
import { Music, type LoopTrack } from './music';
import { BOSS_THEME, CHEM_THEME, DASH_THEME, ENDING_THEME, LAB_THEME, TITLE_THEME, levelMusicFor } from './tracks';
import { eyesRolling, jokeHeld, thumbsUp } from './gags';
import { Game, PANEL_HOLD, SCENES, autoPanelSeconds, formatCountdown, formatTime, type GameEvent, type RunResult } from './game';
import type { ScreenWords } from './labart';
import { InputState, type Action } from './input';
import { captionAt, ledgeRect, trayRect, trayRiderRect, type TaskKind } from './level';
import { BETWEEN_LEVEL_SCENES, LEVELS } from './levels';
import { FixedStepClock, fitScale } from './loop';
import { loadOpening, loadPack, openingReady, packFramesFor, packReady } from './pack';
import { ART } from './pix';
import { LOOKS } from './looks';
import { render } from './render';
import { bellTicks, exitLocked, jamCleared, placePlayer } from './sim';
import { drawScene } from './sceneart';
import { CAMPAIGN_KEY, LANG_KEY, SOUND_KEY, browserStorage, readCampaignState, readSetting, writeSetting, type CampaignSnapshot } from './storage';
import { STRINGS, chooseLang, type Lang, type StringKey } from './strings';
import { posterLines } from './office';
import { ToastLane, type Toast } from './toasts';
import { setupTitleMenu } from './titlemenu';
import { TUNE, VIEW, frames } from './tunables';
import { drawZorn } from './zorn';
import { drawText } from './font';
import { FpsMeter } from './fpsmeter';
import { warmPlan, warmStep, type WarmJob } from './warm';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

const canvas = el<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d', { alpha: false })!;
ctx.imageSmoothingEnabled = false;
// Everything is positioned in logical pixels; the picture has ART times that density.
canvas.width = VIEW.width * ART;
canvas.height = VIEW.height * ART;
ctx.setTransform(ART, 0, 0, ART, 0, 0);
ctx.imageSmoothingEnabled = false;

const app = el('app');
const titleScreen = el('title-screen');
const play = el('play');
const stage = el('stage');
const frameEl = el('frame');
const picture = el('picture');
const stageCard = el('stage-card');
const stageNumber = el('stage-number');
const stageName = el('stage-name');
const stageGoal = el('stage-goal');
const stageGoalLabel = el('stage-goal-label');
const stageGoalText = el('stage-goal-text');
const stageGoalStart = el('stage-goal-start');
const captionEl = el('caption');
const captionText = el('caption-text');
const captionBell = document.getElementById('caption-bell')!;
const overlay = el('overlay');
const cardTitle = el('card-title');
const cardBody = el('card-body');
const cardEl = el('card');
const cardButton = el<HTMLButtonElement>('card-button');
const cardNext = el<HTMLButtonElement>('card-next');
const cardBack = el<HTMLButtonElement>('card-back');
const btnRestart = el<HTMLButtonElement>('btn-restart');
const btnPause = el<HTMLButtonElement>('btn-pause');
const btnMute = el<HTMLButtonElement>('btn-mute');
const btnLang = el<HTMLButtonElement>('btn-lang');
const btnSkip = el<HTMLButtonElement>('btn-skip');
const btnSkipLabel = el('btn-skip-label');
const sceneControls = el('scene-controls');
const sceneHint = el('scene-hint-text');
const sceneReady = el('scene-ready');
const zoneMove = el('zone-move');
const zoneJump = el('zone-jump');
const padLeft = el('pad-left');
const padRight = el('pad-right');
const padJump = el('pad-jump');
const hudScore = el('hud-score');
const hudAtoms = el('hud-atoms');
const hudLives = el('hud-lives');
const hudHealth = el('hud-health');
const hudTime = el('hud-time');
const lblTime = el('lbl-time');
const statLives = el('stat-lives');
const statTime = el('stat-time');
const bellClock = el('bell-clock');
const bellClockLabel = el('bell-clock-label');
const bellClockTime = el('bell-clock-time');
let bellSecond = -1; // the whole second the playfield clock last showed
let bellBox: { x: number; y: number; w: number; h: number } | null | undefined; // see fadeBellClock
const chipGoggles = el('chip-goggles');
const chipCoffee = el('chip-coffee');
const chipLatch = el('chip-latch');

const params = new URLSearchParams(location.search);
// The inspection hook and the scripted player exist only in the browser check's own build, never in the published one.
const DEBUG_HOOK = import.meta.env.VITE_DEBUG_HOOK === '1' && params.has('debug');
const showBoxes = params.has('boxes');
// ?fps shows a small frame meter in the corner, for checking smoothness on a real phone (fpsmeter.ts).
const fpsMeter = params.has('fps') ? new FpsMeter(document.body) : null;
const directLaunch = params.has('autostart') || params.has('level') || params.has('nointro');

const storage = browserStorage();
const input = new InputState();
const clock = new FixedStepClock();
const sfx = new Sfx();
const music = new Music(() => sfx.context);
// A press can unlock the sound and, in the same gesture, mute it again or leave
// the title (M, Start). So the music waits until the press is over and its
// action has been applied before deciding whether to fetch and start a track.
let pressing = false;
const syncMusicSoon = (): void => {
  if (!sfx.context) music.sync(); // sound off: stopping fetches nothing, so it can happen at once
  else if (!pressing) setTimeout(() => music.sync(), 0);
};
sfx.onChange = syncMusicSoon;
// A player who turned the sound on last time gets it back. The browser lets it start only at the first press (see wake()).
if (readSetting(storage, SOUND_KEY) === 'on') sfx.muted = false;
// ?level=2 starts in the locker hall. There is no level select yet; this is how a tester gets there directly.
const startLevel = Math.max(0, Math.min(LEVELS.length - 1, (Number(params.get('level')) || 1) - 1));
const game = new Game(LEVELS, TUNE, storage, {
  intro: !params.has('nointro'),
  start: startLevel,
  stageCards: !(DEBUG_HOOK && params.has('nostagecard')),
  // Only a run begun from the title screen, where the player chose Continue or New Game, may
  // write the save. A link that skips the title (?autostart, ?nointro, ?level=) never touches it.
  saveCampaign: !directLaunch,
  // The scenes between levels are off for now; ?allscenes plays them anyway, for testing and review.
  betweenScenes: BETWEEN_LEVEL_SCENES || params.has('allscenes'),
});

let lang: Lang = chooseLang(params.get('lang'), readSetting(storage, LANG_KEY), navigator.language);
let paused = false;
let touchSeen = false;
// Which wording the captions use. Starts from the device type, then follows
// whichever input the player last used.
let touchCaptions = window.matchMedia('(pointer: coarse)').matches;

type CardKind = 'pause' | 'results' | 'gameover' | 'tardy' | 'loaderror';
let card: CardKind | null = null;
let cardShownAtMs = 0;
let started = false; // true once the artwork is in and the first frame is on its way
let artLoading = false;
// What the artwork card is holding up: the game itself, or the step from a results card into the next level.
let artFor: 'start' | 'next' = 'start';
let gameOverAtMs = 0;

const PORTRAIT_DECK_MIN = 132; // CSS px kept for the touch deck under the playfield
const CARD_LOCKOUT_MS = 500; // results and Game Over ignore presses this long after appearing
const GAME_OVER_DELAY_MS = 600; // lets the last wipeout be seen before the card covers it
const TOAST_MS = 2600;

const t = (key: StringKey): string => STRINGS[lang][key];
let screenWords: ScreenWords; // filled by applyLang()
let titleCampaign: CampaignSnapshot | undefined;
const titleMenu = setupTitleMenu(titleScreen, {
  text: t,
  language: () => lang,
  soundOn: () => !sfx.muted,
  start: () => startGame(false),
  resume: () => startGame(true),
  continueText: () => {
    titleCampaign = readCampaignState(storage, LEVELS.length);
    const { save } = titleCampaign;
    return save ? t('menuContinue').replace('{n}', String(save.level + 1)) : null;
  },
  toggleSound: () => setMuted(!sfx.muted),
  toggleLanguage: () => setLang(lang === 'en' ? 'es' : 'en'),
});

// ---- Language ---------------------------------------------------------------

function applyLang(): void {
  document.documentElement.lang = lang;
  document.title = app.hidden ? `ZornScience · ${t('menuSubtitle')}` : t(game.entry.text.title);
  titleMenu.refresh();
  canvas.setAttribute('aria-label', t(game.entry.text.canvas));
  stageNumber.textContent = t('stageNumber').replace('{n}', String(game.levelIndex + 1));
  stageName.textContent = t(game.entry.text.title).replace(/^ZornScience: /, '');
  fillStageGoal();
  el('buttons').setAttribute('aria-label', t('toolbarLabel'));
  btnRestart.textContent = t('restart');
  btnRestart.setAttribute('aria-label', t('restartLabel'));
  btnLang.textContent = t('langButton');
  btnLang.setAttribute('aria-label', t('langLabel'));
  btnLang.lang = lang === 'en' ? 'es' : 'en'; // the label is in the language it switches to
  btnSkipLabel.textContent = t('skip');
  sceneHint.textContent = t('skipHint');
  sceneReady.textContent = t('sceneReady');
  padLeft.textContent = t('padLeft');
  padRight.textContent = t('padRight');
  padJump.textContent = t('padJump');
  el('lbl-score').textContent = t('hudScore');
  el('lbl-atoms').textContent = t('hudAtoms');
  el('lbl-lives').textContent = t('hudLives');
  el('lbl-health').textContent = t('hudLife');
  syncPauseButton();
  syncMuteButton();
  if (card) fillCard(card);
  screenWords = {
    noSignal: t('osdNoSignal'),
    autofocus: t('osdAutofocus'),
    scalp: t('osdScalp'),
    input: t('osdInput'),
    ok: t('osdOk'),
    brainBreak: [t('ventSignTop'), t('ventSignBottom')],
    champion: [t('championTop'), t('championBottom')],
    lunch: { special: t('wordSpecial'), bread: t('wordBread'), tag: t('wordLunchTag'), please: t('wordTrayPlease'), archive: t('wordArchive') },
    office: {
      staffOnly: t('wordStaffOnly'),
      jam: t('wordPaperJam'),
      card: t('wordCard'),
      capsule: t('wordCapsule'),
      station: t('wordReturnStation'),
      posters: posterLines(lang),
    },
    gym: { backstage: t('wordBackstage'), launchers: t('wordLaunchers') },
    auditorium: { rehearsal: t('wordRehearsal'), seeScreen: t('wordSeeScreen'), survey: t('wordSurvey'), fieldHouse: t('wordFieldHouse'), basement: t('wordBasement') },
    fieldhouse: { lapTimer: t('wordLapTimer'), hatch: t('wordHatch'), down: t('wordDown') },
    basement: { service: t('wordService'), year: t('wordYear'), home: t('wordHome'), away: t('wordAway') },
    opening: { school: t('wordSchool'), later: t('wordLater') },
  };
  lastCaption = '';
  lastChips = '';
  lastHealth = '';
  lastTimeLabel = '';
  bellSecond = -1;
}

function setLang(next: Lang): void {
  lang = next;
  writeSetting(storage, LANG_KEY, lang);
  applyLang();
}

// ---- Cards: pause, results, Game Over ---------------------------------------

// The cards are modal. While one is open, everything behind it is inert: it
// cannot take focus, be clicked, or be reached by Tab in either direction, so
// Restart cannot be pressed from behind a pause. Focus moves onto the card's
// button when the card opens and goes back to the control it came from when
// the card closes. With no such control it lands on the playfield, so Space is
// Jump again and never re-presses a button.
let returnFocus: HTMLElement | null = null;
const behindCard: HTMLElement[] = [el('buttons'), play];

function setBehindCardInert(inert: boolean): void {
  for (const part of behindCard) part.inert = inert;
}
let pointerActivation = false; // true while a mouse or touch click is being handled

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, className?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.textContent = text;
  if (className) n.className = className;
  return n;
}

function fillCard(kind: CardKind): void {
  cardBody.replaceChildren();
  if (kind === 'loaderror') {
    // This card can open before the player has had a chance to pick a language,
    // and the Language button is behind it, so it says everything in both.
    const other: Lang = lang === 'en' ? 'es' : 'en';
    cardNext.hidden = true;
    // When it is the next level that will not load, the level just cleared can still be played.
    cardBack.hidden = artFor !== 'next';
    cardBack.textContent = `${t('replay')} · ${STRINGS[other].replay}`;
    cardTitle.textContent = t('loadErrorTitle');
    cardBody.append(node('p', t('loadErrorText')));
    const second = node('p', `${STRINGS[other].loadErrorTitle}. ${STRINGS[other].loadErrorText}`, 'fine');
    second.lang = other;
    cardBody.append(second);
    const key: StringKey = artLoading ? 'loadBusy' : 'loadRetry';
    cardButton.textContent = `${t(key)} · ${STRINGS[other][key]}`;
    cardButton.setAttribute('aria-disabled', String(artLoading));
    return;
  }
  cardButton.removeAttribute('aria-disabled');
  cardNext.hidden = true;
  cardBack.hidden = true;
  if (kind === 'pause') {
    cardTitle.textContent = t('pausedTitle');
    cardBody.append(node('p', t('pausedText')));
    cardButton.textContent = t('resume');
    return;
  }
  if (kind === 'tardy') {
    cardTitle.textContent = t('tardyTitle');
    cardBody.append(node('p', t('tardyText')));
    cardButton.textContent = t('tardyRetry');
    return;
  }
  if (kind === 'gameover') {
    cardTitle.textContent = t('gameOverTitle');
    cardBody.append(node('p', t(game.entry.text.gameOver)));
    cardButton.textContent = t('retry');
    return;
  }
  const r = game.result;
  const o = game.outcome;
  if (!r || !o) return;
  const words = game.entry.text;
  cardTitle.textContent = t(words.cleared);
  const stamps = node('p', '', 'stamps');
  // A countdown level stamps the hall pass: on time, or late but present. Either way the level is cleared.
  if (r.onTime !== null) stamps.append(node('span', t(r.onTime ? 'resultsOnTime' : 'resultsLate'), r.onTime ? 'stamp ontime' : 'stamp late'));
  if (r.gold) stamps.append(node('span', `${t(words.gold)} · ${r.atoms}/${r.total}`, 'stamp'));
  if (stamps.childElementCount > 0) cardBody.append(stamps);
  cardBody.append(tallyBlock(r));
  const list = document.createElement('dl');
  const row = (label: StringKey, value: string): void => {
    list.append(node('dt', t(label)), node('dd', value));
  };
  row('resultsTime', formatTime(r.timeTicks));
  if (r.spareTicks !== null) row(r.spareTicks >= 0 ? 'resultsSpare' : 'resultsLateBy', formatTime(Math.abs(r.spareTicks)));
  row('resultsWipeouts', String(r.wipeouts));
  if (r.campaignScore !== null && game.hasNext) row('resultsLivesCarried', String(r.livesLeft));
  cardBody.append(list);
  if (!r.gold) cardBody.append(node('p', t(words.goldHint), 'fine'));
  const b = o.bests;
  const anyNew = o.isNew.score || o.isNew.atoms || o.isNew.time;
  // When nothing can be saved, the bests kept in memory are still shown,
  // with a note that they will not be here next time.
  const bestLine =
    `${t(o.persistent ? 'resultsBest' : 'resultsBestSoFar')}: ` +
    `${b.score.toLocaleString(lang)} · ${b.atoms}/${r.total} · ${formatTime(b.timeTicks)}` +
    (anyNew ? ` (${t('resultsNewBest')})` : '');
  cardBody.append(node('p', o.persistent ? bestLine : `${bestLine}. ${t('resultsNoStorage')}`, 'fine'));
  cardBody.append(node('p', t(words.next), 'next'));
  cardBody.append(node('p', t('resultsSignoff')));
  cardBody.append(node('p', t('resultsReplayNote'), 'fine'));
  cardButton.textContent = t('replay');
  // With a level after this one, going on is the main choice. On the last level, the way back to the start is offered.
  cardNext.hidden = !game.hasNext;
  cardNext.textContent = t('nextLevel');
  cardBack.hidden = game.hasNext || game.levelIndex === 0;
  cardBack.textContent = t('backToLab');
}

// ---- Results tally -----------------------------------------------------------
// The results card counts the level's atoms up one at a time, and each one
// flies into the score, which counts up with it. The score is the player's
// running total: the campaign's, or this run's alone on a stand-alone replay.
// When the count is done the score is stamped gold and pulses. A press on the
// card while it counts finishes the count instead of leaving, so the score is
// always seen before the next level starts.

interface Tally {
  atoms: number; // atoms to count
  points: number; // what each atom adds
  from: number; // the score before this level
  bonus: number; // the rest of the level's points (extra-life milestones at the cap), added after the atoms
  stepMs: number; // between atoms
  startMs: number;
  counted: number; // atoms counted so far
  bonusAdded: boolean;
  done: boolean;
}

let tally: Tally | null = null;
let tallyFrame = 0;
const TALLY_DELAY_MS = 450; // the card settles before the count starts
const TALLY_SPAN_MS = 1700; // a full level counts in about this long
const TALLY_BONUS_GAP_MS = 300;
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

function tallyScore(x: Tally): number {
  return x.from + x.counted * x.points + (x.bonusAdded ? x.bonus : 0);
}

/** The tally's part of the results card. It shows the tally's current state, so a refill (a language change) loses nothing. */
function tallyBlock(r: RunResult): HTMLElement {
  const box = node('div', '', 'tally');
  box.id = 'tally';
  const x = tally;
  const atomsRow = node('p', '', 'tally-row');
  const atomsValue = node('b', '', 'tally-atoms');
  atomsValue.id = 'tally-atoms';
  const icon = node('span', '', 'atom-icon');
  icon.setAttribute('aria-hidden', 'true');
  atomsRow.append(node('span', t('resultsAtoms'), 'tally-label'), node('span', '', 'tally-value'));
  atomsRow.lastElementChild!.append(icon, atomsValue);
  // The running total across levels is named for what it is once there is more than one level's score in it.
  const label: StringKey = r.campaignScore !== null && game.levelIndex > 0 ? 'resultsCampaign' : 'resultsScore';
  const scoreRow = node('p', '', 'tally-row tally-total');
  const scoreValue = node('b', '', 'tally-score');
  scoreValue.id = 'tally-score';
  const plus = node('span', '', 'tally-plus');
  plus.id = 'tally-plus';
  plus.setAttribute('aria-hidden', 'true');
  scoreRow.append(node('span', t(label), 'tally-label'), node('span', '', 'tally-value'));
  scoreRow.lastElementChild!.append(plus, scoreValue);
  box.append(atomsRow, scoreRow);
  // Read out as the final numbers, not the count on its way up.
  const finalScore = r.campaignScore ?? r.score;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', `${t('resultsAtoms')} ${r.atoms}/${r.total}. ${t(label)} ${finalScore.toLocaleString(lang)}`);
  atomsRow.setAttribute('aria-hidden', 'true');
  scoreRow.setAttribute('aria-hidden', 'true');
  atomsValue.textContent = `${x ? x.counted : r.atoms}/${r.total}`;
  scoreValue.textContent = (x ? tallyScore(x) : finalScore).toLocaleString(lang);
  if (!x || x.done) box.classList.add('done');
  return box;
}

/** Start the count for a results card that has just opened. */
function startTally(r: RunResult, nowMs: number): void {
  const points = TUNE.atomPoints;
  const finalScore = r.campaignScore ?? r.score;
  tally = {
    atoms: r.atoms,
    points,
    from: finalScore - r.score,
    bonus: r.score - r.atoms * points,
    stepMs: Math.max(35, Math.min(110, TALLY_SPAN_MS / Math.max(1, r.atoms))),
    startMs: nowMs + TALLY_DELAY_MS,
    counted: 0,
    bonusAdded: false,
    done: false,
  };
  if (reducedMotion?.matches) {
    finishTally();
    return;
  }
  cancelAnimationFrame(tallyFrame);
  tallyFrame = requestAnimationFrame(stepTally);
}

function stepTally(nowMs: number): void {
  const x = tally;
  if (!x || x.done || card !== 'results') return;
  const t0 = nowMs - x.startMs;
  const due = Math.max(0, Math.min(x.atoms, Math.floor(t0 / x.stepMs)));
  while (x.counted < due) {
    x.counted += 1;
    sfx.tallyTick(x.counted);
    flyAtom();
    popPlus(x.points);
  }
  const atomsEndMs = x.atoms * x.stepMs;
  if (x.counted === x.atoms && !x.bonusAdded && t0 >= atomsEndMs + TALLY_BONUS_GAP_MS) {
    x.bonusAdded = true;
    if (x.bonus > 0) popPlus(x.bonus);
  }
  showTally();
  if (x.bonusAdded && t0 >= atomsEndMs + TALLY_BONUS_GAP_MS * (x.bonus > 0 ? 2 : 1)) {
    finishTally();
    return;
  }
  tallyFrame = requestAnimationFrame(stepTally);
}

function showTally(): void {
  const x = tally;
  if (!x) return;
  const atoms = document.getElementById('tally-atoms');
  const score = document.getElementById('tally-score');
  const r = game.result;
  if (atoms && r) atoms.textContent = `${x.counted}/${r.total}`;
  if (score) score.textContent = tallyScore(x).toLocaleString(lang);
}

/** Jump the count to its end and stamp the score. Returns true if a count was still running. */
function finishTally(): boolean {
  const x = tally;
  if (!x || x.done) return false;
  cancelAnimationFrame(tallyFrame);
  x.counted = x.atoms;
  x.bonusAdded = true;
  x.done = true;
  showTally();
  document.getElementById('tally')?.classList.add('done');
  sfx.tallyDone();
  return true;
}

/** One atom leaves the atom count and lands in the score. */
function flyAtom(): void {
  const from = document.querySelector('#tally .atom-icon');
  const to = document.getElementById('tally-score');
  if (!from || !to || typeof (from as HTMLElement).animate !== 'function') return;
  const box = cardEl.getBoundingClientRect();
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const fly = node('span', '', 'atom-icon tally-fly');
  fly.setAttribute('aria-hidden', 'true');
  fly.style.left = `${a.left - box.left}px`;
  fly.style.top = `${a.top - box.top}px`;
  cardEl.append(fly);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = fly.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 14}px) scale(1.3)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0.2 },
    ],
    { duration: 380, easing: 'ease-in' },
  );
  anim.onfinish = () => fly.remove();
  anim.oncancel = () => fly.remove();
}

/** A "+100" that rises off the score as points land. */
function popPlus(points: number): void {
  const plus = document.getElementById('tally-plus');
  if (!plus) return;
  plus.textContent = `+${points.toLocaleString(lang)}`;
  if (typeof plus.animate === 'function') {
    plus.animate(
      [
        { transform: 'translateY(4px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1, offset: 0.25 },
        { transform: 'translateY(-8px)', opacity: 0 },
      ],
      { duration: 420, easing: 'ease-out' },
    );
  }
}

/** The card's buttons that are showing, in reading order. */
function cardControls(): HTMLButtonElement[] {
  return [cardNext, cardButton, cardBack].filter((b) => !b.hidden);
}

function showCard(kind: CardKind): void {
  if (card === null) {
    const active = document.activeElement;
    const keep =
      !pointerActivation && active instanceof HTMLElement && active !== document.body && active !== canvas && active !== btnSkip;
    returnFocus = keep ? active : null;
  }
  card = kind;
  cardShownAtMs = performance.now();
  if (kind === 'results' && game.result) startTally(game.result, cardShownAtMs);
  else tally = null;
  fillCard(kind);
  overlay.hidden = false;
  cardControls()[0]!.focus({ preventScroll: true });
  setBehindCardInert(true);
}

function hideCard(): void {
  if (card === null) return;
  const active = document.activeElement;
  // Only move focus if it would otherwise be stranded on the hidden card.
  const stranded = pointerActivation || !active || active === document.body || overlay.contains(active);
  card = null;
  cancelAnimationFrame(tallyFrame);
  tally = null;
  for (const fly of cardEl.querySelectorAll('.tally-fly')) fly.remove();
  overlay.hidden = true;
  setBehindCardInert(false); // before moving focus: an inert control cannot take it
  if (stranded) {
    const target = !pointerActivation && returnFocus && returnFocus.isConnected ? returnFocus : sceneTarget();
    target.focus({ preventScroll: true });
  }
  returnFocus = null;
}

/** Where focus rests when no control has it: the playfield, where Space is Jump (or the next panel during a scene). */
function sceneTarget(): HTMLElement {
  return canvas;
}

// ---- Game flow --------------------------------------------------------------

/** Restart, Retry Level and Replay: a fresh attempt from the entrance. */
function newAttempt(): void {
  if (game.phase === 'stage') return;
  game.newAttempt();
  freshStart();
}

/** From a results card: on to the next level, with the campaign's score and extra lives. */
function nextLevel(): void {
  const next = LEVELS[game.levelIndex + 1];
  if (!game.hasNext || !next) return;
  if (!packReady(next.art)) {
    // Its pictures are not in. Ask for them; the level starts when they arrive, and a card says so if they do not.
    artFor = 'next';
    cardNext.textContent = t('loadBusy');
    loadArt();
    return;
  }
  if (!game.nextLevel()) return;
  applyLang(); // the page's title and the playfield's label are the level's
  freshStart();
}

/** From the last level's results card: a new campaign from Level 1. */
function backToStart(): void {
  game.restartCampaign();
  applyLang();
  freshStart();
}

/** Bring the page in line with a level that has just been (re)started. */
function freshStart(): void {
  artFor = 'start';
  paused = false;
  gameOverAtMs = 0;
  input.dropQueuedJump();
  clock.reset();
  toasts.clear();
  hideCard();
  syncScene();
  syncStageCard();
  syncPauseButton();
}

function canPause(): boolean {
  return game.phase === 'stage' || game.phase === 'intro' || game.phase === 'play' || game.phase === 'outro';
}

function setPaused(next: boolean): void {
  if (!started || paused === next || (next && !canPause())) return;
  paused = next;
  input.dropQueuedJump();
  clock.reset();
  if (paused) showCard('pause');
  else hideCard();
  syncPauseButton();
}

function syncPauseButton(): void {
  btnPause.textContent = paused ? t('resume') : t('pause');
  btnPause.setAttribute('aria-pressed', String(paused));
}

function setMuted(muted: boolean): void {
  sfx.setMuted(muted);
  writeSetting(storage, SOUND_KEY, muted ? 'off' : 'on');
  syncMuteButton();
  titleMenu.refresh();
}

function syncMuteButton(): void {
  btnMute.textContent = sfx.muted ? t('muted') : t('soundOn');
  btnMute.setAttribute('aria-pressed', String(sfx.muted));
  btnMute.setAttribute('aria-label', sfx.muted ? t('mutedLabel') : t('soundOnLabel'));
}

/**
 * Show or hide the Skip control to match the game, and keep focus somewhere
 * useful. Skip never takes focus by itself: Space and Enter turn the page, and
 * only a deliberate click, tap, or Tab to the button ends a scene early.
 */
function syncScene(): void {
  const inScene = game.scene !== null;
  if (inScene && captionEl.parentElement !== picture) picture.append(captionEl);
  if (!inScene && captionEl.parentElement === picture) play.before(captionEl);
  if (inScene === !sceneControls.hidden) return;
  sceneControls.hidden = !inScene;
  document.body.classList.toggle('scene', inScene);
  layout();
  const active = document.activeElement;
  if (inScene) {
    if (!active || active === document.body) canvas.focus({ preventScroll: true });
  } else if (!active || active === document.body || active === btnSkip) {
    canvas.focus({ preventScroll: true });
  }
}

/** The objective on the stage card, if the stage has one, in the current language and for the input in use. */
let stageGoalShown = '';
function fillStageGoal(): void {
  const goal = game.goal;
  const key = `${lang}|${goal}|${touchCaptions}`;
  if (key === stageGoalShown) return;
  stageGoalShown = key;
  stageGoal.hidden = !goal;
  stageCard.classList.toggle('has-goal', !!goal);
  if (!goal) return;
  stageGoalLabel.textContent = t('goalLabel');
  stageGoalText.textContent = t(goal);
  stageGoalStart.textContent = t(touchCaptions ? 'goalStartTouch' : 'goalStartKeys');
}

/** Start the stage from its objective card. Returns false if the card is not up or went up too recently to have been read. */
function startFromGoal(): boolean {
  if (!started || paused || !game.dismissStageCard()) return false;
  input.clearAll();
  afterStep(performance.now());
  if (document.activeElement === stageGoalStart) canvas.focus({ preventScroll: true }); // Space goes back to Jump
  return true;
}
// A tap anywhere on an objective card starts the stage: the touch pads are hidden behind it.
stageCard.addEventListener('pointerdown', (e) => {
  if (startFromGoal()) e.preventDefault();
});
// The Start button does the same for a click, the keyboard, or assistive input that clicks without a pointer.
stageGoalStart.addEventListener('click', () => {
  startFromGoal();
});

function syncStageCard(): void {
  const showing = game.phase === 'stage';
  if (showing) fillStageGoal();
  if (stageCard.hidden === !showing) return;
  stageCard.hidden = !showing;
  app.classList.toggle('stage-card-showing', showing);
  input.clearAll(); // a direction or jump held during the card needs a fresh press
}

function skipScene(): void {
  if (!started || !game.scene || paused) return;
  if (!game.skipScene()) return; // too early in the exit scene
  input.dropQueuedJump();
  afterStep(performance.now());
}

/** Interrupted: drop every held control and stop the clock until the player resumes. */
function interrupt(): void {
  input.clearAll();
  setPaused(true);
  clock.reset();
}

// ---- Toasts -----------------------------------------------------------------
// Short messages in the caption lane for things that also have a sound, so
// they read with the sound off. The most important one shows first; a less
// important one waits for the lane to be free (see toasts.ts). `cancels`
// names waiting messages that the new event has made untrue.

type ToastSpec = Toast<StringKey> & { cancels?: 'all' | StringKey[] };

const TOASTS: Partial<Record<GameEvent, ToastSpec>> = {
  gameover: { key: 'toastGameOver', rank: 9, cancels: 'all' }, // arrives with the last wipeout and replaces its caption
  tardy: { key: 'toastTardy', rank: 9, cancels: 'all' },
  bell: { key: 'toastBell', rank: 8 },
  gagScalp: { key: 'toastScalp', rank: 7 }, // a spoken line: the attendance stamp waits for it
  extraLife: { key: 'toastExtraLife', rank: 7 },
  lifeBonus: { key: 'toastLifeBonus', rank: 7 },
  checkpoint: { key: 'toastCheckpoint', rank: 6 },
  wipeout: { key: 'toastWipeout', rank: 5, cancels: 'all' }, // the respawn undoes whatever was waiting to be announced
  coffee: { key: 'toastCoffee', rank: 4 },
  shield: { key: 'toastShield', rank: 4, cancels: ['toastGoggles'] },
  gagHurt: { key: 'toastHurt', rank: 4 }, // the first hit of an attempt explains the life bar
  goggles: { key: 'toastGoggles', rank: 3 },
  gagGrounded: { key: 'toastGrounded', rank: 3 },
  gagPhysics: { key: 'toastPhysics', rank: 3 },
  gagInput: { key: 'toastInput', rank: 2 },
  coffeeEnd: { key: 'toastCoffeeEnd', rank: 2, cancels: ['toastCoffee'] },
  rush: { key: 'toastRush', rank: 7 }, // the music cue, for a player with the sound off
  notice: { key: 'toastNotice', rank: 6 },
  protein: { key: 'toastProtein', rank: 4 },
  gagRide: { key: 'toastRide', rank: 3 },
  gagLift: { key: 'toastLift', rank: 3 },
  gagBrass: { key: 'toastBrass', rank: 5 },
  gagBelt: { key: 'toastBelt', rank: 3 },
  gagBurst: { key: 'toastBurst', rank: 4 },
  gagCart: { key: 'toastCart', rank: 3 },
  gagBall: { key: 'toastBall', rank: 4 },
  gagDrop: { key: 'toastDrop', rank: 7 }, // a warning: it must show while the tile cracks, even over the attendance stamp
  latch: { key: 'toastLatch', rank: 5 },
  jamCleared: { key: 'toastJam', rank: 7, cancels: ['toastLatch'] },
  // The Brassman's chamber: the outline's hints, at the moment each becomes true.
  capsuleDrop: { key: 'hintCapsule', rank: 7, cancels: ['hintBrass2'] },
  capsule: { key: 'toastCapsule', rank: 7, cancels: ['hintCapsule'] },
};
/** Each level's challenge says its own lines. */
const TASK_TOASTS: Record<TaskKind, Partial<Record<'taskStep' | 'taskReset' | 'taskDone', ToastSpec>>> = {
  hdmi: {
    taskStep: { key: 'toastHdmiStep', rank: 5 },
    taskReset: { key: 'toastHdmiReset', rank: 6, cancels: ['toastHdmiStep'] },
    taskDone: { key: 'toastHdmiDone', rank: 7, cancels: ['toastHdmiStep'] },
  },
  hoist: { taskDone: { key: 'toastHoistDone', rank: 7 } },
  keys: {
    taskStep: { key: 'toastKeyStep', rank: 5 },
    taskDone: { key: 'toastKeysDone', rank: 7, cancels: ['toastKeyStep'] },
  },
  spot: {
    taskStep: { key: 'toastSpotStep', rank: 5 },
    taskDone: { key: 'toastSpotDone', rank: 7, cancels: ['toastSpotStep'] },
  },
  soup: {
    taskStep: { key: 'toastSoupStep', rank: 5 },
    taskDone: { key: 'toastSoupDone', rank: 7, cancels: ['toastSoupStep'] },
  },
};
// On a countdown level the bell rings at its time, mid-hall, and says what it means there.
const BELL_LATE: ToastSpec = { key: 'toastBellLate', rank: 8 };

const JOKES: StringKey[] = ['joke1', 'joke2', 'joke3', 'joke4', 'joke5', 'joke6'];

const toasts = new ToastLane<StringKey>(TOAST_MS);
// The caption lane's own clock. It stops while the game is paused, so a
// message is not used up behind the pause card.
let laneMs = 0;
let lastFrameMs = -1;
let livesBumpUntilMs = 0;

function onEvents(events: GameEvent[], nowMs: number): void {
  for (const event of events) {
    sfx.play(event);
    // The second station has its own line.
    const toast: ToastSpec | undefined =
      event === 'checkpoint' && game.sim.checkpointAt > 0
        ? { key: 'toastCheckpoint2', rank: 6 }
        : event === 'bell' && game.level.countdown && game.phase === 'play'
          ? BELL_LATE
          : (event === 'taskStep' || event === 'taskReset' || event === 'taskDone') && game.level.task
            ? TASK_TOASTS[game.level.task.kind][event]
            : event === 'relay' && game.sim.brass?.relays.filter(Boolean).length === 1
              ? { key: 'hintBrass2', rank: 6 } // the first relay; the second one's news is the capsule dropping
              : TOASTS[event];
    if (toast) {
      if (toast.cancels === 'all') toasts.dropWaiting();
      else if (toast.cancels) toasts.dropWaiting(toast.cancels);
      toasts.push(toast, laneMs);
    }
    if (event === 'extraLife') livesBumpUntilMs = nowMs + 1500;
    if (event === 'gameover' || event === 'tardy') gameOverAtMs = nowMs;
  }
}

/** Bring the page in line with the game after a step or a skip. */
function afterStep(nowMs: number): void {
  onEvents(game.events, nowMs);
  syncScene();
  syncStageCard();
  if (game.phase === 'results' && card !== 'results') showCard('results');
}

// ---- Buttons ----------------------------------------------------------------

function onButton(button: HTMLButtonElement, action: () => void): void {
  button.addEventListener('click', (e) => {
    // detail is 0 for a keyboard activation and 1 or more for mouse or touch.
    pointerActivation = e.detail > 0;
    try {
      action();
      // The mute button confirms itself: turning sound on clicks once audio has resumed.
      if (button !== btnMute) sfx.menu();
    } finally {
      // After a mouse or touch click, give Space back to Jump. A keyboard
      // activation keeps focus where the player put it.
      if (pointerActivation && !overlay.contains(button) && document.activeElement === button) button.blur();
      pointerActivation = false;
    }
  });
}

onButton(btnRestart, newAttempt);
onButton(btnPause, () => setPaused(!paused));
onButton(btnMute, () => setMuted(!sfx.muted));
onButton(btnLang, () => setLang(lang === 'en' ? 'es' : 'en'));
onButton(btnSkip, skipScene);
onButton(cardButton, () => {
  if (card === 'loaderror') loadArt();
  else if (card === 'pause') setPaused(false);
  // Results and Game Over take focus the moment they appear. Ignore presses
  // for a moment so a Jump still in progress cannot restart by accident.
  else if (cardOpenLongEnough() && !finishTally()) newAttempt();
});
// While the results card is still counting, a press finishes the count: the score is always seen before moving on.
onButton(cardNext, () => {
  if (card === 'results' && cardOpenLongEnough() && !finishTally()) nextLevel();
});
onButton(cardBack, () => {
  if (card === 'loaderror') {
    if (artFor === 'next' && !artLoading) newAttempt(); // Replay, offered when the next level's artwork will not load
  } else if (card === 'results' && cardOpenLongEnough() && !finishTally()) backToStart();
});

function cardOpenLongEnough(): boolean {
  return performance.now() - cardShownAtMs > CARD_LOCKOUT_MS;
}

// ---- Keyboard ---------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
  if (app.hidden) {
    // M works on the title screen too, so the theme can be turned on or off from there.
    if (e.code === 'KeyM' && !e.repeat) setMuted(!sfx.muted);
    return; // the menus handle everything else
  }
  if (card !== null && e.code === 'Tab') {
    // Tab and Shift+Tab go round the card's own buttons and nowhere else.
    e.preventDefault();
    const controls = cardControls();
    const at = controls.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? 0 : (at + (e.shiftKey ? controls.length - 1 : 1)) % controls.length;
    controls[next]!.focus({ preventScroll: true });
    return;
  }
  const target = e.target instanceof Element ? e.target.closest('button, a, input, select, textarea') : null;
  if (target && (e.code === 'Space' || e.code === 'Enter')) {
    // Let the focused control activate, but only from a fresh press. A key
    // that was already down when a card or Skip took focus must not press it.
    if (e.repeat) e.preventDefault();
    return;
  }
  if (input.keyDown(e.code, e.repeat)) {
    e.preventDefault(); // stop arrows and Space from scrolling the page
    touchCaptions = false;
    return;
  }
  if (e.repeat || !started) return;
  if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!paused);
  // R is Replay or Retry on the results and Game Over cards, under the same lockout as their buttons.
  else if (e.code === 'KeyR' && (card === null || card === 'pause' || (cardOpenLongEnough() && !finishTally()))) newAttempt();
  else if (e.code === 'KeyM') setMuted(!sfx.muted);
});

window.addEventListener('keyup', (e) => input.keyUp(e.code));

// ---- Touch deck -------------------------------------------------------------
// Pointer Events give every finger its own id, so a direction and Jump are
// tracked separately. Gesture blocking (touch-action: none) is set in CSS on
// the canvas and the two zones only; the rest of the page behaves normally.

function moveActionAt(clientX: number, current: Action | undefined): Action {
  const l = padLeft.getBoundingClientRect();
  const r = padRight.getBoundingClientRect();
  const split = (l.right + r.left) / 2;
  const slop = 6; // a held thumb must cross the middle by this much to switch
  if (current === 'left') return clientX > split + slop ? 'right' : 'left';
  if (current === 'right') return clientX < split - slop ? 'left' : 'right';
  return clientX < split ? 'left' : 'right';
}

function bindZone(zone: HTMLElement, actionAt: (e: PointerEvent, current: Action | undefined) => Action): void {
  const held = new Map<number, Action>();
  zone.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      zone.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a convenience; the release handlers below still run.
    }
    const action = actionAt(e, undefined);
    held.set(e.pointerId, action);
    input.pointerDown(e.pointerId, action);
  });
  zone.addEventListener('pointermove', (e) => {
    const current = held.get(e.pointerId);
    if (current === undefined) return;
    const action = actionAt(e, current);
    if (action !== current) {
      held.set(e.pointerId, action);
      input.pointerMove(e.pointerId, action);
    }
  });
  const release = (e: PointerEvent): void => {
    held.delete(e.pointerId);
    input.pointerUp(e.pointerId);
  };
  zone.addEventListener('pointerup', release);
  zone.addEventListener('pointercancel', release);
  zone.addEventListener('lostpointercapture', release);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());
}

bindZone(zoneMove, (e, current) => moveActionAt(e.clientX, current));
bindZone(zoneJump, () => 'jump');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType !== 'touch') return;
    touchCaptions = true;
    if (touchSeen) return;
    touchSeen = true;
    document.body.classList.add('touch');
    layout();
  },
  { passive: true },
);

// ---- Interruptions ----------------------------------------------------------

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    interrupt();
    sfx.sleep();
  } else {
    clock.reset();
    sfx.wake();
  }
});
// Sound that the system suspended while the page was away comes back with the first press.
// The effects unlock inside the press; the music decides once the press (and the click or key action it makes) is done.
const pressStart = (): void => {
  pressing = true;
  sfx.wake(true);
};
const pressEnd = (): void => {
  if (!pressing) return;
  pressing = false;
  syncMusicSoon();
};
window.addEventListener('pointerdown', pressStart, { capture: true, passive: true });
window.addEventListener('keydown', pressStart, { capture: true });
for (const type of ['pointerup', 'pointercancel', 'keyup']) window.addEventListener(type, pressEnd, { capture: true, passive: true });
window.addEventListener('blur', pressEnd);
window.addEventListener('blur', interrupt);
window.addEventListener('pagehide', interrupt);
window.addEventListener('pageshow', () => {
  clock.reset();
  sfx.wake();
});

// ---- Layout -----------------------------------------------------------------

function layout(): void {
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  const availW = portrait ? play.clientWidth : stage.clientWidth;
  const availH = portrait ? play.clientHeight - PORTRAIT_DECK_MIN : stage.clientHeight;
  const scale = fitScale(availW, availH - sceneControls.offsetHeight, window.devicePixelRatio || 1, VIEW.width, VIEW.height);
  const width = `${VIEW.width * scale}px`;
  frameEl.style.width = width;
  canvas.style.width = width;
  canvas.style.height = `${VIEW.height * scale}px`;
  // CSS px per logical px, for overlays sized in the picture's own pixels (the bell clock).
  document.documentElement.style.setProperty('--lp', `${scale}px`);
  // The sprite art is one pixel per logical pixel and is shown with hard
  // pixel edges. Only on a very small screen, where a logical pixel is under
  // two screen pixels and not a whole number of them, does the browser's
  // smooth scaling take over, so that no row or column is dropped.
  const perPixel = scale * (window.devicePixelRatio || 1);
  const crisp = perPixel >= 2 || Math.abs(perPixel - Math.round(perPixel)) < 0.01;
  canvas.style.imageRendering = crisp ? 'pixelated' : 'auto';
  bellBox = undefined;
}

new ResizeObserver(layout).observe(play);
window.addEventListener('orientationchange', layout);
layout();

// ---- Per-frame page updates ---------------------------------------------------

let lastScore = '';
let lastAtoms = '';
let lastLives = '';
let lastTime = '';
let lastCaption = '';
let lastChips = '';
let lastHealth = '';
let lastTimeLabel = '';

/** The life bar: a box per segment, then a round one while the Safety Goggles are worn. */
function drawHealth(hp: number, armor: boolean): void {
  const key = `${hp}|${armor}`;
  if (key === lastHealth) return;
  lastHealth = key;
  const boxes: HTMLElement[] = [];
  for (let i = 0; i < TUNE.health; i++) {
    const box = document.createElement('i');
    box.className = i < hp ? (hp === 1 ? 'seg full last' : 'seg full') : 'seg';
    boxes.push(box);
  }
  if (armor) {
    const box = document.createElement('i');
    box.className = 'seg armor';
    boxes.push(box);
  }
  hudHealth.replaceChildren(...boxes);
  const value = t('hudHealthValue').replace('{n}', String(hp)).replace('{max}', String(TUNE.health));
  hudHealth.setAttribute('aria-label', `${t('hudHealth')}: ${value}${armor ? `, ${t('hudHealthGoggles')}` : ''}`);
}

function setText(target: HTMLElement, value: string, last: string): string {
  if (value !== last) target.textContent = value;
  return value;
}

/** Where each challenge target still to do is, in the player's language: "classroom 1, under the screen; by the exit". */
function missingTargets(): string {
  const task = game.level.task;
  if (!task) return '';
  return task.targets
    .filter((tg, i) => !game.sim.task.got[i] && tg.where)
    .map((tg) => t(tg.where!))
    .join('; ');
}

/** The level's challenge, in its room: what is next, and for the HDMI switches how long is left. Empty once it is done. */
function taskChip(middle: number): string {
  const task = game.level.task;
  const s = game.sim;
  const brass = game.level.brass;
  if (brass && s.brass && middle >= brass.room.from && s.brass.capsule !== 'home') {
    if (s.brass.capsule === 'carried') return t('hudCapsule');
    if (s.brass.capsule === 'loose') return t('hudCapsuleLoose');
    return t('hudRelays').replace('{n}', String(s.brass.relays.filter(Boolean).length));
  }
  if (!task || s.task.done || middle < task.room.from || middle >= task.room.to) return '';
  if (task.kind === 'hoist') return t('hudHoist');
  if (task.kind === 'soup') return s.task.n < task.targets.length ? t('hudSoup').replace('{n}', String(s.task.n)) : t('hudSoupReady');
  if (task.kind === 'keys') return s.task.n === 0 ? t('hudKeysStart') : t('hudKeys').replace('{n}', String(s.task.n)).replace('{list}', missingTargets());
  if (task.kind === 'spot') return s.task.n === 0 ? t('hudSpotStart') : t('hudSpot').replace('{n}', String(s.task.n)).replace('{list}', missingTargets());
  return s.task.n === 0 ? t('hudHdmiStart') : t('hudHdmi').replace('{n}', String(s.task.n)).replace('{list}', missingTargets());
}

/**
 * The big clock never moves: it stays at the top centre of the playfield (below
 * it in portrait). Only when Mr. Zorn's body actually overlaps it, which takes a
 * high shelf, does it fade so he can be seen through it.
 */
let bellSeeThrough = false;
// The clock's box in logical px, or null over the page's own clock (portrait). Measuring it makes the browser lay
// the page out there and then, so it is measured again only when the clock or the page has changed: each new
// second, a resize, or the clock coming into view. Not every frame. (bellBox is declared at the top.)
function fadeBellClock(): void {
  if (bellBox === undefined) {
    const picW = picture.clientWidth;
    const outside = getComputedStyle(bellClock).getPropertyValue('--bell-outside').trim() === '1';
    bellBox = null;
    if (picW && !outside) {
      const scale = picW / VIEW.width;
      const w = bellClock.offsetWidth / scale;
      const h = bellClock.offsetHeight / scale;
      const x = bellClock.offsetLeft / scale - w / 2; // offsetLeft is the box's centre: it is translated back by half its width
      const y = bellClock.offsetTop / scale;
      bellBox = { x, y, w, h };
    }
  }
  let over = false;
  if (bellBox) {
    const { x, y, w, h } = bellBox;
    const s = game.sim;
    const px = s.player.x - s.camera.x;
    const py = s.player.y - s.camera.y;
    over = px + TUNE.playerWidth > x && px < x + w && py < y + h && py + TUNE.playerHeight > y;
  }
  if (over === bellSeeThrough) return;
  bellSeeThrough = over;
  bellClock.classList.toggle('see-through', over);
}

/** The hall's big countdown on the playfield: it pops and ticks each second, and gets louder towards the bell. */
function syncBellClock(bellAt: number): void {
  const s = game.sim;
  const show = game.level.countdown && (game.phase === 'play' || game.phase === 'stage' || game.phase === 'tardy') && !game.scene;
  if (bellClock.hidden === show) {
    bellClock.hidden = !show;
    bellBox = undefined;
  }
  if (!show) {
    picture.classList.remove('bell-panic');
    bellSecond = -1;
    return;
  }
  fadeBellClock();
  const left = Math.max(0, Math.ceil((bellAt - s.run.ticks) / 60));
  if (left === bellSecond) return;
  bellBox = undefined; // the new second may change the clock's size (warn and panic)
  const ticking = bellSecond !== -1 && s.run.started && game.phase === 'play' && !paused;
  bellSecond = left;
  bellClockLabel.textContent = t('hudBellLoud');
  bellClockTime.textContent = formatCountdown(bellAt - s.run.ticks);
  bellClock.classList.toggle('warn', left <= 30 && left > 10);
  bellClock.classList.toggle('panic', left <= 10);
  picture.classList.toggle('bell-panic', left <= 10 && left > 0);
  if (!ticking) return;
  // Start the pop over: take the class off, let the browser see it gone, put it back.
  bellClock.classList.remove('tick');
  void bellClock.offsetWidth;
  bellClock.classList.add('tick');
  sfx.clockTick(left);
}

function updatePage(nowMs: number): void {
  const s = game.sim;
  const level = game.level;
  lastScore = setText(hudScore, game.shownScore.toLocaleString(lang), lastScore);
  lastAtoms = setText(hudAtoms, `${s.atomCount}/${level.atoms.length}`, lastAtoms);
  lastLives = setText(hudLives, String(s.lives), lastLives);
  // The clock: time taken, or on a countdown level the time left before the
  // bell and, after it, how late he is. The countdown's label is always shown.
  const bellAt = bellTicks(level, TUNE);
  const late = level.countdown && s.run.ticks > bellAt; // only ever true after a tardy, and then the clock reads 0:00
  const timeLabel = !level.countdown ? 'hudTime' : late ? 'hudLate' : 'hudBellIn';
  if (timeLabel !== lastTimeLabel) {
    lastTimeLabel = timeLabel;
    lblTime.textContent = t(timeLabel);
    lblTime.classList.toggle('sr-only', !level.countdown);
  }
  const timeText = !level.countdown ? formatTime(s.run.ticks) : late ? `+${formatTime(s.run.ticks - bellAt)}` : formatCountdown(bellAt - s.run.ticks);
  lastTime = setText(hudTime, timeText, lastTime);
  statTime.classList.toggle('rush', level.countdown && s.rush);
  syncBellClock(bellAt);
  statLives.classList.toggle('bump', nowMs < livesBumpUntilMs);
  drawHealth(s.hp, s.goggles.worn);

  // Effect chips: goggles worn or recovering, and the Coffee countdown.
  const coffeeLeft = s.coffee.timer / 60;
  const coffeeText = s.coffee.timer > 0 ? `${t('hudCoffee')} ${coffeeLeft < 2 ? coffeeLeft.toFixed(1) : Math.ceil(coffeeLeft)} s` : '';
  const gogglesText = s.goggles.worn ? t('hudGoggles') : s.shieldTimer > 0 ? t('hudShield') : '';
  // The jam: in the shared copier's room, which latch is next, until all three are closed.
  const middle = s.player.x + TUNE.playerWidth / 2;
  const inJamRoom = !!level.jam && middle >= level.jam.room.from && middle < level.jam.room.to;
  const latchText = level.latches && inJamRoom && !jamCleared(s, level) ? t('hudLatch').replace('{n}', String(s.latch + 1)) : taskChip(middle);
  const chips = `${gogglesText}|${coffeeText}|${latchText}`;
  if (chips !== lastChips) {
    lastChips = chips;
    chipGoggles.hidden = gogglesText === '';
    chipGoggles.textContent = gogglesText;
    chipCoffee.hidden = coffeeText === '';
    chipCoffee.textContent = coffeeText;
    chipCoffee.classList.toggle('low', s.coffee.timer > 0 && coffeeLeft < 2);
    chipLatch.hidden = latchText === '';
    chipLatch.textContent = latchText;
  }

  // Caption lane: during a scene, the story caption; otherwise a toast, or
  // the hint for this spot. If the bell rang as the player reached the exit,
  // the first exit caption carries the bell cue. A bell that rang earlier, at
  // its time limit, was captioned then and is not announced again.
  const sceneCaption = game.sceneCaption();
  const centre = s.player.x + TUNE.playerWidth / 2;
  const here = captionAt(level, centre, s.player.y + TUNE.playerHeight);
  // A hint that has to be read before the next thing ends the station's line early.
  if (!sceneCaption && here?.takesOver) toasts.giveWay(here.takesOver, laneMs);
  const toastKey = toasts.current(laneMs);
  let caption: string;
  let isToast = false;
  let isBell = false;
  if (sceneCaption) {
    isBell = sceneCaption.bell;
    caption = (isBell ? `${t('toastBell')} ` : '') + t(sceneCaption.key);
  } else if (toastKey) {
    caption = t(toastKey);
    isToast = true;
    isBell = toastKey === 'toastBell' || toastKey === 'toastBellLate';
  } else {
    // The joke keeps the lane for its minimum time even after he walks on past the board.
    const entry = jokeHeld(game.gags, s, level, TUNE) ? level.captions.find((c) => c.joke) : here;
    // Once the late rush has started, a hint that would no longer be true gives way to its rush wording.
    // A hint about the way out says the door is still locked while the jam is not cleared.
    // A hint about one challenge target says nothing once that target is done; the hint at a locked door names what is left.
    const lockedNow = !!entry?.locked && exitLocked(s, level) && (entry.lockedFor === undefined || !s.task.got[entry.lockedFor]);
    caption = entry
      ? t(lockedNow ? entry.locked! : entry.rush && s.rush ? entry.rush : touchCaptions ? entry.touch : entry.keys)
      : '';
    if (lockedNow && entry?.missing) caption = caption.replace('{list}', missingTargets());
    if (entry?.joke) caption = `${caption} ${t(JOKES[game.gags.joke]!)}`;
  }
  const captionKey = `${isToast ? '!' : ''}${isBell ? '*' : ''}${caption}`;
  if (captionKey !== lastCaption) {
    lastCaption = captionKey;
    captionText.textContent = caption;
    captionEl.classList.toggle('toast', isToast);
    captionBell.toggleAttribute('hidden', !isBell);
  }

  padLeft.classList.toggle('on', input.dir === -1);
  padRight.classList.toggle('on', input.dir === 1);
  padJump.classList.toggle('on', input.isHeld('jump'));
}

// ---- Main loop --------------------------------------------------------------

let lastSteps = 0;

/** True once the attempt has ended and a card is due. */
function finished(): boolean {
  return game.phase === 'results' || game.phase === 'gameover' || game.phase === 'tardy';
}
let beforeStep: (() => void) | null = null; // set by the check script's bot (?debug=1)

let laterFetched = false; // see frame()

function frame(nowMs: number): void {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  if (!fpsMeter) return frameWork(nowMs);
  const t0 = performance.now();
  frameWork(nowMs);
  fpsMeter.frame(nowMs, performance.now() - t0);
}

function frameWork(nowMs: number): void {
  if (lastFrameMs >= 0 && !paused) laneMs += Math.min(nowMs - lastFrameMs, 250);
  lastFrameMs = nowMs;
  // The opening borrows sheets from later levels. If any of them did not load, it is skipped, never waited on:
  // Level 1 starts at its objective card as it would after Skip, and the sheets are asked for again behind play.
  if (game.scene?.id === 'intro' && !openingReady() && game.skipScene()) {
    input.dropQueuedJump();
    void loadOpening();
    afterStep(nowMs);
  }

  lastSteps = 0;
  if (paused || finished()) {
    clock.reset();
    input.dropQueuedJump();
    if (game.phase === 'gameover' && card !== 'gameover' && nowMs - gameOverAtMs > GAME_OVER_DELAY_MS) showCard('gameover');
    if (game.phase === 'tardy' && card !== 'tardy' && nowMs - gameOverAtMs > GAME_OVER_DELAY_MS) showCard('tardy');
  } else {
    const steps = clock.advance(nowMs);
    lastSteps = steps;
    for (let i = 0; i < steps; i++) {
      beforeStep?.();
      game.step(input.sample());
      afterStep(nowMs);
      if (finished()) break;
    }
  }

  // Once the player can first move (past the arrival scene and the objective card), mark it and fetch the later
  // levels' sheets behind play. The game plan's 3 MB cold-load budget, which the browser check measures, ends at
  // that mark. A failure here is not reported: it is checked at the step into that level.
  if (!laterFetched && game.phase === 'play' && !game.scene) {
    laterFetched = true;
    performance.mark('zorn-play');
    for (const later of LEVELS) void loadPack(later.art);
  }

  warmLevel();
  // The page-turn cue sits beside the hint, below the picture, where no caption can cover it.
  sceneControls.classList.toggle('ready', game.scene !== null && game.scene.panelT > frames(PANEL_HOLD));
  if (game.scene) {
    drawScene(ctx, game.scene, screenWords);
  } else {
    const still = paused || game.phase !== 'play';
    render(ctx, game.sim, game.level, TUNE, still ? 1 : clock.alpha, { boxes: showBoxes, gags: game.gags, words: screenWords, look: LOOKS[game.level.id] });
  }
  // The level's track plays on the objective card and in play. It fades for the scenes, the results and Game Over
  // cards, and when the hall's late rush starts, so the rush's own bass line stands alone.
  setLevelMusic(levelMusicFor(game.levelIndex, game.phase, game.scene !== null, game.sim.rush, !game.hasNext));
  // The late-rush music plays from the one-minute mark until the bell, while the hall is actually in play.
  sfx.music(!paused && game.phase === 'play' && game.sim.mode === 'play' && game.sim.rush && !game.sim.bellRung);
  updatePage(nowMs);
}

// Each level's sprites are built off screen before they scroll into view (warm.ts): mostly while its objective
// card is up, with a small slice of each frame after that until the whole level has been drawn once.
const WARM_CARD_MS = 6;
const WARM_PLAY_MS = 1.5;
let warmJob: WarmJob | null = null;
function warmLevel(): void {
  if (warmJob?.level !== game.level) {
    const queue = warmPlan(game.level);
    const frames = packFramesFor(LEVELS[game.levelIndex]!.art);
    warmJob = { level: game.level, frames, queue, total: frames.length + queue.length };
  }
  if (warmJob.queue.length === 0 && warmJob.frames.length === 0) return;
  const busy = game.phase === 'play' && !game.scene && !paused;
  warmStep(warmJob, game.sim, TUNE, { boxes: false, gags: game.gags, words: screenWords, look: LOOKS[game.level.id] }, busy ? WARM_PLAY_MS : WARM_CARD_MS);
}

let levelMusic: LoopTrack | null = null;
function setLevelMusic(track: LoopTrack | null): void {
  if (track === levelMusic) return;
  levelMusic = track;
  music.want(track, 1);
}

// ---- Start ------------------------------------------------------------------
// The game starts once the artwork of its first level has loaded. If a sheet
// is missing it does not start: a level drawn without Mr. Zorn, or with a cart
// that hits but cannot be seen, is not playable. The player gets a card that
// says so in both languages, and its button asks again for whatever is missing.
//
// Level 1 does not wait for Level 2's sheets. Those are fetched behind play,
// and checked again at the step into Level 2: if they are not in by then, the
// same card opens there, with Replay beside Try again.

const RETRY_SHOWS_MS = 400; // a retry that fails at once still shows "Loading" this long, so the press visibly did something
let artLoaded = (): void => {};
const artReady = new Promise<void>((resolve) => {
  artLoaded = resolve;
});

function loadArt(): void {
  const purpose = artFor;
  if (artLoading || (purpose === 'start' && started)) return;
  const entry = purpose === 'start' ? game.entry : LEVELS[game.levelIndex + 1];
  if (!entry) return;
  artLoading = true;
  const retrying = card === 'loaderror';
  if (retrying) fillCard('loaderror');
  const shown = new Promise<void>((resolve) => setTimeout(resolve, retrying ? RETRY_SHOWS_MS : 0));
  // The opening's borrowed sheets load beside Level 1's, so the opening is ready for its first frame. Their
  // result never gates the start: a failure only skips the opening (see the frame loop).
  const opening = purpose === 'start' && game.scene?.id === 'intro' ? loadOpening() : Promise.resolve(true);
  void Promise.all([loadPack(entry.art), shown, opening]).then(([ok]) => {
    artLoading = false;
    if (purpose === 'next') {
      if (artFor !== 'next') return; // the player replayed or restarted while it was loading
      if (ok) nextLevel();
      else showCard('loaderror');
      return;
    }
    if (!ok) {
      showCard('loaderror');
      return;
    }
    started = true;
    hideCard();
    input.dropQueuedJump();
    clock.reset();
    requestAnimationFrame(frame);
    artLoaded();
  });
}

function startGame(resume: boolean): void {
  if (!app.hidden) return;
  const current = readCampaignState(storage, LEVELS.length);
  // A click can arrive before the storage event for a change in another tab.
  if (current.rev !== titleCampaign?.rev || current.save?.level !== titleCampaign?.save?.level) {
    titleMenu.refreshCampaign();
    return;
  }
  if (resume) {
    if (!current.save) return;
    game.resumeCampaign(current.save);
  } else if (!game.newCampaign(current)) {
    titleMenu.refreshCampaign();
    return;
  }
  launchGame();
}

function launchGame(): void {
  music.want(null, 1.2); // the title theme fades as the game begins
  titleMenu.hide();
  app.hidden = false;
  input.clearAll();
  applyLang();
  syncScene();
  syncStageCard();
  sceneTarget().focus({ preventScroll: true });
  layout();
  loadArt();
}

if (directLaunch) launchGame();
else {
  applyLang();
  titleMenu.show();
  music.want(TITLE_THEME);
  window.addEventListener('storage', (event) => {
    if (app.hidden && event.storageArea === storage && (event.key === CAMPAIGN_KEY || event.key === null)) {
      titleMenu.refreshCampaign();
    }
  });
}

// ---- Inspection hook (?debug=1) -------------------------------------------------
// For the browser check script only. It can read the running game, place the
// player in a known situation, and switch on the scripted player from bot.ts,
// which presses the real keys or touch pads through DOM events.

if (DEBUG_HOOK) {
  // Readable from the title screen too, before the game hook below exists.
  (window as unknown as Record<string, unknown>).__music = () => ({
    track: music.current === TITLE_THEME ? 'title' : music.current === LAB_THEME ? 'lab' : music.current === CHEM_THEME ? 'chem' : music.current === DASH_THEME ? 'dash' : music.current === BOSS_THEME ? 'boss' : music.current === ENDING_THEME ? 'ending' : music.current ? 'other' : null,
    context: sfx.context?.state ?? null,
    loop: music.loop,
  });
  let maxStepsInFrame = 0;
  const watch = (): void => {
    maxStepsInFrame = Math.max(maxStepsInFrame, lastSteps);
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);

  void Promise.all([import('./bot'), artReady]).then(([bot]) => {
    type RouteName = 'zero' | 'main' | 'all';
    const route = (name: RouteName): import('./bot').BotRoute => bot.ROUTES[game.level.id][name];
    let held = { dir: 0 as -1 | 0 | 1, jump: false };

    const key = (type: 'keydown' | 'keyup', code: string): void => {
      window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
    };
    const pointer = (zone: HTMLElement, pad: HTMLElement, type: string, id: number): void => {
      const r = pad.getBoundingClientRect();
      zone.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          pointerType: 'touch',
          isPrimary: id === 101,
          clientX: r.left + r.width / 2,
          clientY: r.top + r.height / 2,
          bubbles: true,
          cancelable: true,
        }),
      );
    };
    const apply = (mode: 'keys' | 'touch', want: { dir: -1 | 0 | 1; jump: boolean }): void => {
      if (want.dir !== held.dir) {
        if (mode === 'keys') {
          if (held.dir !== 0) key('keyup', held.dir === 1 ? 'ArrowRight' : 'ArrowLeft');
          if (want.dir !== 0) key('keydown', want.dir === 1 ? 'ArrowRight' : 'ArrowLeft');
        } else {
          if (held.dir !== 0) pointer(zoneMove, held.dir === 1 ? padRight : padLeft, 'pointerup', 101);
          if (want.dir !== 0) pointer(zoneMove, want.dir === 1 ? padRight : padLeft, 'pointerdown', 101);
        }
      }
      if (want.jump !== held.jump) {
        if (mode === 'keys') key(want.jump ? 'keydown' : 'keyup', 'Space');
        else pointer(zoneJump, padJump, want.jump ? 'pointerdown' : 'pointerup', 102);
      }
      held = { ...want };
    };

    (window as unknown as Record<string, unknown>).__zorn = {
      art: { ctx, drawZorn, drawText },
      get level() {
        return game.level;
      },
      levels: LEVELS,
      scenes: SCENES,
      autoPanelSeconds,
      tune: TUNE,
      formatTime,
      strings: STRINGS,
      game,
      input,
      snapshot: () => ({
        phase: game.phase,
        levelId: game.level.id,
        levelIndex: game.levelIndex,
        campaign: { ...game.campaign },
        standalone: game.standalone,
        entryLives: game.entryLives,
        shownScore: game.shownScore,
        hasNext: game.hasNext,
        title: document.title,
        scene: game.scene ? { ...game.scene } : null,
        attempt: game.attempt,
        clearsRecorded: game.clearsRecorded,
        result: game.result,
        outcome: game.outcome,
        paused,
        card,
        gags: { ...game.gags, pops: game.gags.pops.length, rolling: eyesRolling(game.gags), thumb: thumbsUp(game.gags, game.sim, game.level, TUNE) },
        cardAgeMs: card ? performance.now() - cardShownAtMs : null,
        tally: tally ? { counted: tally.counted, atoms: tally.atoms, score: tallyScore(tally), done: tally.done } : null,
        nowMs: performance.now(),
        muted: sfx.muted,
        lang,
        storage: storage !== null,
        tick: game.sim.tick,
        mode: game.sim.mode,
        x: game.sim.player.x,
        y: game.sim.player.y,
        vx: game.sim.player.vx,
        vy: game.sim.player.vy,
        grounded: game.sim.player.grounded,
        lives: game.sim.lives,
        score: game.sim.score,
        atomCount: game.sim.atomCount,
        wipeouts: game.sim.wipeouts,
        checkpoint: game.sim.checkpoint,
        checkpointAt: game.sim.checkpointAt,
        hp: game.sim.hp,
        flinch: game.sim.flinch,
        burners: game.sim.burners.map((b) => ({ ...b })),
        staticlings: game.sim.staticlings.map((z) => ({ ...z })),
        goggles: { available: [...game.sim.goggles.available], worn: game.sim.goggles.worn },
        proteins: [...game.sim.proteins],
        shieldTimer: game.sim.shieldTimer,
        coffee: { ...game.sim.coffee },
        rush: game.sim.rush,
        riding: game.sim.riding,
        lift: game.sim.lift,
        belt: game.sim.belt,
        trays: (game.level.trays ?? []).map((def) => trayRect(game.level.belts![def.belt]!, TUNE, def, game.sim.tick)),
        // The body of each tray's rider that is over the belt: null for a tray without one, or with none of it out.
        riders: (game.level.trays ?? []).map((def) => {
          const belt = game.level.belts![def.belt]!;
          const tray = def.rider ? trayRect(belt, TUNE, def, game.sim.tick) : null;
          return tray ? trayRiderRect(belt, tray, TUNE) : null;
        }),
        lifts: game.sim.lifts.map((l) => ({ ...l })),
        ledge: game.sim.ledge,
        ledges: game.sim.ledges.map((l) => ({ ...l })),
        ledgeRects: game.level.ledges.map((d, i) => ledgeRect(d, game.sim.ledges[i]!.phase)),
        cameraY: game.sim.camera.y,
        doors: game.sim.doors.map((d) => ({ ...d })),
        brass: game.sim.brass ? { ...game.sim.brass, relays: [...game.sim.brass.relays] } : null,
        brassWoke: game.sim.brassWoke,
        carts: game.sim.carts.map((c) => ({ ...c })),
        jets: game.sim.jets.map((j) => ({ ...j })),
        latch: game.sim.latch,
        bellRung: game.sim.bellRung,
        vents: game.sim.vents.map((v) => ({ ...v })),
        projectors: game.sim.projectors.map((p) => ({ ...p })),
        flats: game.sim.flats.map((f) => ({ ...f })),
        booms: game.sim.booms.map((b) => ({ ...b })),
        task: { ...game.sim.task, got: [...game.sim.task.got] },
        runTicks: game.sim.run.ticks,
        atoms: [...game.sim.atoms],
        hud: {
          score: hudScore.textContent,
          atoms: hudAtoms.textContent,
          lives: hudLives.textContent,
          time: hudTime.textContent,
          timeLabel: lblTime.textContent,
          timeLabelShown: !lblTime.classList.contains('sr-only'),
          chips: [chipGoggles, chipCoffee].filter((c) => !c.hidden).map((c) => c.textContent),
          health: hudHealth.getAttribute('aria-label'),
          segments: [...hudHealth.children].map((c) => c.className),
        },
        caption: captionText.textContent,
        toast: captionEl.classList.contains('toast'),
        bellIcon: !captionBell.hasAttribute('hidden'),
        focus: document.activeElement ? document.activeElement.id : '',
        cardButtons: card ? cardControls().map((b) => b.id) : [],
        behindInert: behindCard.every((part) => part.inert),
        cameraX: game.sim.camera.x,
        dir: input.dir,
        jumpHeld: input.isHeld('jump'),
        touchSeen,
        maxStepsInFrame,
      }),
      /** How much of the level's off-screen warm-up (warm.ts) is left to draw. */
      warmLeft: () => (warmJob ? warmJob.queue.length + warmJob.frames.length : -1),
      /** Average milliseconds to issue one frame's drawing commands. */
      drawCost: (n: number) => {
        const t0 = performance.now();
        for (let i = 0; i < n; i++) render(ctx, game.sim, game.level, TUNE, 1, { boxes: false, gags: game.gags, words: screenWords, look: LOOKS[game.level.id] });
        return (performance.now() - t0) / n;
      },
      /**
       * Average milliseconds per frame with the drawing actually finished: each
       * frame is followed by a one-pixel read, which waits for the canvas to
       * flush. Headless Chromium draws in software, so this is a regression
       * guard, not a device measurement.
       */
      drawCostFlushed: (n: number) => {
        const t0 = performance.now();
        for (let i = 0; i < n; i++) {
          render(ctx, game.sim, game.level, TUNE, 1, { boxes: false, gags: game.gags, words: screenWords, look: LOOKS[game.level.id] });
          ctx.getImageData(0, 0, 1, 1);
        }
        return (performance.now() - t0) / n;
      },
      /** Move the player and the view to x (px), feet at feetY, standing still. */
      teleport: (x: number, feetY: number) => placePlayer(game.sim, game.level, TUNE, x, feetY),
      resetMaxSteps: () => {
        maxStepsInFrame = 0;
      },
      /** The same scripted run with no page involved, for comparison. */
      dryRun: (name: RouteName) => bot.botDryRun(game.level, TUNE, route(name), game.entryLives),
      /** Put the player somewhere, standing still. Tiles across, pixels for the feet. */
      place: (tileX: number, feetY: number) => {
        const p = game.sim.player;
        p.x = tileX * VIEW.tile - TUNE.playerWidth / 2;
        p.prevX = p.x;
        p.y = feetY - TUNE.playerHeight;
        p.prevY = p.y;
        p.vx = 0;
        p.vy = 0;
      },
      /**
       * Start a fresh attempt with the scripted player in control from its
       * first step, so the run can be compared step for step with dryRun().
       */
      runBot: (name: RouteName, mode: 'keys' | 'touch') => {
        const chosen = route(name);
        const mem = bot.newBotMemory();
        newAttempt();
        let attempt = game.attempt;
        beforeStep = () => {
          if (game.attempt !== attempt) {
            attempt = game.attempt;
            Object.assign(mem, bot.newBotMemory());
          }
          const want = game.phase === 'play' ? bot.botInput(game.sim, mem, game.level, TUNE, chosen) : { dir: 0 as const, jump: false };
          apply(mode, want);
        };
      },
      stopBot: (mode: 'keys' | 'touch') => {
        beforeStep = null;
        apply(mode, { dir: 0, jump: false });
      },
    };
  });
}
