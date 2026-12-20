import type { StringKey } from './strings';

interface TitleMenuOptions {
  text: (key: StringKey) => string;
  soundOn: () => boolean;
  start: (confirmed?: boolean) => void;
  replayStages: () => { index: number; title: string }[];
  replay: (index: number) => void;
  musicOn: () => boolean;
  effectsOn: () => boolean;
  reducedOn: () => boolean;
  toggleMusic: () => void;
  toggleEffects: () => void;
  toggleReduced: () => void;
  /** The Continue button's words when there is a saved campaign, or null for none. */
  continueText: () => string | null;
  resume: () => void;
  toggleSound: () => void;
}

type Panel = 'main' | 'help' | 'about' | 'options' | 'confirm' | 'replay';

export function setupTitleMenu(root: HTMLElement, options: TitleMenuOptions) {
  const find = <T extends HTMLElement = HTMLElement>(id: string): T => root.querySelector<T>(`#title-${id}`)!;
  const panels = { main: find('main'), help: find('help-panel'), about: find('about-panel'), options: find('options-panel'), confirm: find('confirm-panel'), replay: find('replay-panel') };
  const start = find<HTMLButtonElement>('start');
  const resume = find<HTMLButtonElement>('continue');
  const help = find<HTMLButtonElement>('help');
  const about = find<HTMLButtonElement>('about');
  const settings = find<HTMLButtonElement>('options');
  const sound = find<HTMLButtonElement>('sound');
  const replay = find<HTMLButtonElement>('replay');
  const music = find<HTMLButtonElement>('music');
  const effects = find<HTMLButtonElement>('effects');
  const reduced = find<HTMLButtonElement>('reduced');
  // The same switch on the main panel, so the title theme is one press away.
  const quickSound = find<HTMLButtonElement>('quick-sound');
  const fullscreen = find<HTMLButtonElement>('fullscreen');
  const status = find('fullscreen-status');
  let panel: Panel = 'main';
  let fullscreenFailed = false;

  const labels = {
    subtitle: 'menuSubtitle',
    ferpa: 'menuFerpa',
    options: 'menuOptions',
    about: 'menuAbout',
    help: 'menuHelp',
    'help-heading': 'menuHelp',
    'help-goal': 'menuHelpGoal',
    'help-pickups': 'menuHelpPickups',
    replay: 'menuReplay',
    'replay-heading': 'menuReplay',
    'replay-copy': 'menuReplayCopy',
    'replay-back': 'menuBack',
    'confirm-heading': 'menuConfirmNew',
    'confirm-copy': 'menuConfirmCopy',
    'confirm-cancel': 'menuCancel',
    'confirm-yes': 'menuReplace',
    'music-label': 'menuMusicOnly',
    'effects-label': 'menuEffects',
    'reduced-label': 'menuReduced',
    'help-touch-heading': 'menuHelpTouch',
    'help-pad-left': 'padLeft',
    'help-pad-right': 'padRight',
    'help-pad-jump': 'padJump',
    'help-touch-move': 'menuHelpTouchMove',
    'help-touch-jump': 'menuHelpTouchJump',
    'help-touch-turn': 'menuHelpTouchTurn',
    'help-keys-heading': 'menuHelpKeys',
    'help-or': 'menuHelpOr',
    'help-key-space': 'menuHelpSpace',
    'help-keys-move': 'menuHelpKeysMove',
    'help-keys-jump': 'menuHelpKeysJump',
    'help-keys-pause': 'menuHelpKeysPause',
    'help-keys-sound': 'menuHelpKeysSound',
    'help-keys-restart': 'menuHelpKeysRestart',
    'help-back': 'menuBack',
    'about-heading': 'menuAbout',
    'about-copy': 'menuAboutCopy',
    'about-back': 'menuBack',
    'options-heading': 'menuOptions',
    'options-back': 'menuBack',
    'sound-label': 'menuSound',
    'quick-sound-label': 'menuMusic',
    'fullscreen-label': 'menuFullscreen',
  } as const satisfies Record<string, StringKey>;

  const toggle = (button: HTMLButtonElement, value: HTMLElement, enabled: boolean): void => {
    button.setAttribute('aria-pressed', String(enabled));
    value.textContent = options.text(enabled ? 'menuOn' : 'menuOff');
  };

  function refreshCampaign(): void {
    const wasHidden = resume.hidden;
    const focused = document.activeElement;
    const saved = options.continueText();
    resume.hidden = saved === null;
    resume.textContent = saved ?? '';
    start.textContent = options.text(saved === null ? 'menuStart' : 'menuNewGame');
    start.classList.toggle('title-primary', saved === null);
    replay.hidden = options.replayStages().length === 0;
    // Keep focus on the primary action when it changes in an open title menu.
    if (wasHidden && !resume.hidden && focused === start) resume.focus({ preventScroll: true });
    if (!wasHidden && resume.hidden && focused === resume) start.focus({ preventScroll: true });
  }

  function refresh(): void {
    for (const [id, key] of Object.entries(labels)) find(id).textContent = options.text(key);
    refreshCampaign();
    toggle(sound, find('sound-value'), options.soundOn());
    toggle(music, find('music-value'), options.musicOn());
    toggle(effects, find('effects-value'), options.effectsOn());
    toggle(reduced, find('reduced-value'), options.reducedOn());
    toggle(quickSound, find('quick-sound-value'), options.soundOn());
    const active = Boolean(document.fullscreenElement);
    const supported = document.fullscreenEnabled === true && typeof document.documentElement.requestFullscreen === 'function';
    fullscreen.disabled = !supported && !active;
    toggle(fullscreen, find('fullscreen-value'), active);
    status.hidden = supported && !fullscreenFailed;
    status.textContent = status.hidden ? '' : options.text(fullscreenFailed ? 'menuFullscreenBlocked' : 'menuFullscreenUnavailable');
  }

  function showPanel(next: Panel, focus: HTMLElement): void {
    panel = next;
    // How to Play needs the room the title picture takes, so it hides the picture while open.
    root.classList.toggle('title-help-open', next === 'help');
    root.classList.toggle('title-about-open', next === 'about');
    fullscreenFailed = false;
    for (const name of Object.keys(panels) as Panel[]) panels[name].hidden = name !== next;
    refresh();
    focus.focus({ preventScroll: true });
    // A panel's heading is above the button that opened it, and on a short or
    // zoomed window it can start off screen: bring it into view. Back keeps the
    // menu where it was.
    if (next !== 'main') focus.scrollIntoView({ block: 'nearest' });
  }

  start.addEventListener('click', () => options.start());
  find('confirm-cancel').addEventListener('click', () => showPanel('main', start));
  find('confirm-yes').addEventListener('click', () => options.start(true));
  replay.addEventListener('click', () => {
    const list = find('replay-list');
    list.replaceChildren(...options.replayStages().map(({index, title}) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `Stage ${index + 1}: ${title}`;
      button.addEventListener('click', () => options.replay(index));
      return button;
    }));
    showPanel('replay', find('replay-heading'));
  });
  find('replay-back').addEventListener('click', () => showPanel('main', replay));
  music.addEventListener('click', options.toggleMusic);
  effects.addEventListener('click', options.toggleEffects);
  reduced.addEventListener('click', options.toggleReduced);
  resume.addEventListener('click', options.resume);
  help.addEventListener('click', () => showPanel('help', find('help-heading')));
  about.addEventListener('click', () => showPanel('about', find('about-heading')));
  settings.addEventListener('click', () => showPanel('options', find('options-heading')));
  find('help-back').addEventListener('click', () => showPanel('main', help));
  find('about-back').addEventListener('click', () => showPanel('main', about));
  find('options-back').addEventListener('click', () => showPanel('main', settings));
  sound.addEventListener('click', options.toggleSound);
  quickSound.addEventListener('click', options.toggleSound);
  fullscreen.addEventListener('click', async () => {
    fullscreenFailed = false;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      fullscreenFailed = true;
    }
    refresh();
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreenFailed = false;
    refresh();
  });

  root.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && panel !== 'main' && !document.fullscreenElement) {
      event.preventDefault();
      showPanel('main', { help, about, options: settings, confirm: start, replay }[panel]);
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const buttons = Array.from(panels[panel].querySelectorAll<HTMLButtonElement>('button:not(:disabled):not([hidden]):not(.title-quick)'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const offset = event.key === 'ArrowDown' ? 1 : -1;
    const next = index < 0 ? (offset > 0 ? 0 : buttons.length - 1) : (index + offset + buttons.length) % buttons.length;
    const target = buttons[next];
    if (!target) return;
    target.focus({ preventScroll: true });
    // A long list (Replay Stages) scrolls inside itself: keep the focused entry in view.
    target.scrollIntoView({ block: 'nearest' });
  });

  return {
    refresh,
    refreshCampaign,
    confirmNewGame(): void { showPanel('confirm', find('confirm-cancel')); },
    show(): void {
      root.hidden = false;
      refresh();
      showPanel('main', resume.hidden ? start : resume);
    },
    hide(): void {
      root.hidden = true;
    },
  };
}
