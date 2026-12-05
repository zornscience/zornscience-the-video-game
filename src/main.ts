// Browser entry point: page wiring, the 60 Hz loop, keyboard and touch
// binding. All game rules live in sim.ts.

import './style.css';
import { Sfx } from './audio';
import { InputState, type Action } from './input';
import { LEVEL } from './level';
import { FixedStepClock, fitScale } from './loop';
import { render } from './render';
import { createState, step, type SimState } from './sim';
import { TUNE, VIEW } from './tunables';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

const canvas = el<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d', { alpha: false })!;
ctx.imageSmoothingEnabled = false;

const play = el('play');
const stage = el('stage');
const timerEl = el('timer');
const hitsEl = el('hits');
const captionEl = el('caption');
const overlay = el('overlay');
const cardTitle = el('card-title');
const cardText = el('card-text');
const cardButton = el<HTMLButtonElement>('card-button');
const btnRestart = el<HTMLButtonElement>('btn-restart');
const btnPause = el<HTMLButtonElement>('btn-pause');
const btnMute = el<HTMLButtonElement>('btn-mute');
const zoneMove = el('zone-move');
const zoneJump = el('zone-jump');
const padLeft = el('pad-left');
const padRight = el('pad-right');
const padJump = el('pad-jump');

const params = new URLSearchParams(location.search);
const showBoxes = params.has('boxes');

const input = new InputState();
const clock = new FixedStepClock();
const sfx = new Sfx();

let state: SimState = createState(LEVEL, TUNE);
let paused = false;
let touchSeen = false;
// Which wording the captions use. Starts from the device type, then follows
// whichever input the player last used.
let touchCaptions = window.matchMedia('(pointer: coarse)').matches;
let bestTicks: number | null = null; // this page visit only; nothing is stored
let clearedAtMs = 0;

const PORTRAIT_DECK_MIN = 132; // CSS px kept for the touch deck under the playfield
const REPLAY_LOCKOUT_MS = 500;

// ---- Game flow --------------------------------------------------------------

function seconds(ticks: number): string {
  return (ticks / 60).toFixed(1) + ' s';
}

// Keyboard focus follows the pause and results cards: it moves onto the card's
// button when the card opens, and goes back to the control it came from when
// the card closes. With no such control (focus was on the page, or the card
// was opened or closed by mouse or touch) it lands on the playfield, so Space
// is Jump again and never re-presses a button.
let returnFocus: HTMLElement | null = null;
let pointerActivation = false; // true while a mouse or touch click is being handled

function showCard(title: string, text: string, button: string): void {
  cardTitle.textContent = title;
  cardText.textContent = text;
  cardButton.textContent = button;
  if (overlay.hidden) {
    const active = document.activeElement;
    const keep = !pointerActivation && active instanceof HTMLElement && active !== document.body && active !== canvas;
    returnFocus = keep ? active : null;
  }
  overlay.hidden = false;
  cardButton.focus({ preventScroll: true });
}

function hideCard(): void {
  if (overlay.hidden) return;
  const active = document.activeElement;
  // Only move focus if it would otherwise be stranded on the hidden card.
  // If the player has already put it somewhere else, leave it there.
  const stranded = pointerActivation || !active || active === document.body || overlay.contains(active);
  overlay.hidden = true;
  if (stranded) {
    const target = !pointerActivation && returnFocus && returnFocus.isConnected ? returnFocus : canvas;
    target.focus({ preventScroll: true });
  }
  returnFocus = null;
}

function restart(): void {
  state = createState(LEVEL, TUNE);
  paused = false;
  input.dropQueuedJump();
  clock.reset();
  hideCard();
  syncPauseButton();
}

function setPaused(next: boolean): void {
  if (state.mode === 'cleared' || paused === next) return;
  paused = next;
  input.dropQueuedJump();
  clock.reset();
  if (paused) showCard('Paused', 'Nothing moves while paused.', 'Resume');
  else hideCard();
  syncPauseButton();
}

function syncPauseButton(): void {
  btnPause.textContent = paused ? 'Resume' : 'Pause';
  btnPause.setAttribute('aria-pressed', String(paused));
}

function setMuted(muted: boolean): void {
  sfx.setMuted(muted);
  btnMute.textContent = muted ? 'Muted' : 'Sound on';
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMute.setAttribute('aria-label', muted ? 'Sound is off. Turn sound on.' : 'Sound is on. Mute.');
}

function onClear(nowMs: number): void {
  clearedAtMs = nowMs;
  const ticks = state.run.ticks;
  const isBest = bestTicks === null || ticks < bestTicks;
  if (isBest) bestTicks = ticks;
  const hits = state.run.hits;
  const hitText = hits === 0 ? 'No vent hits.' : hits === 1 ? '1 vent hit.' : `${hits} vent hits.`;
  const bestText = isBest ? 'Best this visit.' : `Best this visit: ${seconds(bestTicks!)}.`;
  showCard('Route clear', `Time ${seconds(ticks)}. ${hitText} ${bestText}`, 'Play again');
}

/** Interrupted: drop every held control and stop the clock until the player resumes. */
function interrupt(): void {
  input.clearAll();
  setPaused(true);
  clock.reset();
}

// ---- Buttons ----------------------------------------------------------------

function onButton(button: HTMLButtonElement, action: () => void): void {
  button.addEventListener('click', (e) => {
    // detail is 0 for a keyboard activation and 1 or more for mouse or touch.
    pointerActivation = e.detail > 0;
    try {
      action();
    } finally {
      // After a mouse or touch click, give Space back to Jump. A keyboard
      // activation keeps focus where the player put it.
      if (pointerActivation && button !== cardButton && document.activeElement === button) button.blur();
      pointerActivation = false;
    }
  });
}

onButton(btnRestart, restart);
onButton(btnPause, () => setPaused(!paused));
onButton(btnMute, () => setMuted(!sfx.muted));
onButton(cardButton, () => {
  if (state.mode !== 'cleared') setPaused(false);
  // The results card takes focus the moment the route is cleared. Ignore
  // presses for a moment so a Jump still in progress cannot replay by accident.
  else if (performance.now() - clearedAtMs > REPLAY_LOCKOUT_MS) restart();
});

// ---- Keyboard ---------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
  const target = e.target instanceof Element ? e.target.closest('button, a, input, select, textarea') : null;
  if (target && (e.code === 'Space' || e.code === 'Enter')) {
    // Let the focused control activate, but only from a fresh press. A key
    // that was already down when a card took focus must not press its button.
    if (e.repeat) e.preventDefault();
    return;
  }
  if (input.keyDown(e.code, e.repeat)) {
    e.preventDefault(); // stop arrows and Space from scrolling the page
    touchCaptions = false;
    return;
  }
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!paused);
  else if (e.code === 'KeyR') restart();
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
  if (document.hidden) interrupt();
  else clock.reset();
});
window.addEventListener('blur', interrupt);
window.addEventListener('pagehide', interrupt);
window.addEventListener('pageshow', () => clock.reset());

// ---- Layout -----------------------------------------------------------------

function layout(): void {
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  const availW = portrait ? play.clientWidth : stage.clientWidth;
  const availH = portrait ? play.clientHeight - PORTRAIT_DECK_MIN : stage.clientHeight;
  const scale = fitScale(availW, availH, window.devicePixelRatio || 1, VIEW.width, VIEW.height);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
}

new ResizeObserver(layout).observe(play);
window.addEventListener('orientationchange', layout);
layout();

// ---- Per-frame page updates ---------------------------------------------------

let lastTimer = '';
let lastHits = '';
let lastCaption = '';

function updatePage(): void {
  const timer = seconds(state.run.ticks);
  if (timer !== lastTimer) timerEl.textContent = lastTimer = timer;
  const hits = state.run.hits === 0 ? '' : state.run.hits === 1 ? '1 vent hit' : `${state.run.hits} vent hits`;
  if (hits !== lastHits) hitsEl.textContent = lastHits = hits;

  const centre = state.player.x + TUNE.playerWidth / 2;
  const entry = LEVEL.captions.find((c) => centre >= c.from && centre < c.to);
  const caption = entry ? (touchCaptions ? entry.touch : entry.keys) : '';
  if (caption !== lastCaption) captionEl.textContent = lastCaption = caption;

  padLeft.classList.toggle('on', input.dir === -1);
  padRight.classList.toggle('on', input.dir === 1);
  padJump.classList.toggle('on', input.isHeld('jump'));
}

// ---- Main loop --------------------------------------------------------------

let lastSteps = 0;

function frame(nowMs: number): void {
  requestAnimationFrame(frame);
  if (document.hidden) return;

  lastSteps = 0;
  if (state.mode === 'cleared') {
    clock.reset();
    // A fresh Jump press replays, once the results have been up for a moment.
    if (input.takeJumpPress() && nowMs - clearedAtMs > REPLAY_LOCKOUT_MS) restart();
  } else if (paused) {
    clock.reset();
    input.dropQueuedJump();
  } else {
    const steps = clock.advance(nowMs);
    lastSteps = steps;
    for (let i = 0; i < steps; i++) {
      step(state, input.sample(), LEVEL, TUNE);
      for (const event of state.events) sfx.play(event);
      if (state.events.includes('clear')) {
        onClear(nowMs);
        break;
      }
    }
  }

  render(ctx, state, LEVEL, TUNE, paused || state.mode === 'cleared' ? 1 : clock.alpha, { boxes: showBoxes });
  updatePage();
}

setMuted(true);
syncPauseButton();
requestAnimationFrame(frame);

// ---- Inspection hook (?debug=1) -------------------------------------------------
// Read-only view of the running game for the browser check script.

if (params.has('debug')) {
  let maxStepsInFrame = 0;
  const watch = (): void => {
    maxStepsInFrame = Math.max(maxStepsInFrame, lastSteps);
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
  (window as unknown as Record<string, unknown>).__zorn = {
    level: LEVEL,
    tune: TUNE,
    snapshot: () => ({
      tick: state.tick,
      mode: state.mode,
      paused,
      muted: sfx.muted,
      x: state.player.x,
      y: state.player.y,
      vx: state.player.vx,
      vy: state.player.vy,
      grounded: state.player.grounded,
      vent: { ...state.vent },
      hits: state.run.hits,
      runTicks: state.run.ticks,
      cameraX: state.camera.x,
      dir: input.dir,
      jumpHeld: input.isHeld('jump'),
      touchSeen,
      maxStepsInFrame,
    }),
    resetMaxSteps: () => {
      maxStepsInFrame = 0;
    },
  };
}
