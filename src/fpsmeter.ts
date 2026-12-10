// An on-screen frame meter, shown only with ?fps in the address. For checking
// smoothness on a real phone: frames per second, the longest gap between two
// frames, and how long the game's own work took per frame (average and worst),
// over the last second.

export class FpsMeter {
  private readonly box: HTMLElement;
  private frames = 0;
  private workSum = 0;
  private workMax = 0;
  private gapMax = 0;
  private last = -1;
  private since = -1;

  constructor(parent: HTMLElement) {
    const box = document.createElement('div');
    box.id = 'fps-meter';
    box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, {
      position: 'fixed',
      left: '4px',
      top: '4px',
      zIndex: '99',
      padding: '2px 5px',
      font: '11px/1.3 ui-monospace, monospace',
      color: '#bfffbf',
      background: 'rgba(0, 0, 0, 0.7)',
      pointerEvents: 'none',
      whiteSpace: 'pre',
    } satisfies Partial<CSSStyleDeclaration>);
    parent.appendChild(box);
    this.box = box;
  }

  /** Call once per animation frame with its timestamp and the milliseconds the game spent on it. */
  frame(nowMs: number, workMs: number): void {
    if (this.last >= 0) this.gapMax = Math.max(this.gapMax, nowMs - this.last);
    this.last = nowMs;
    if (this.since < 0) this.since = nowMs;
    this.frames += 1;
    this.workSum += workMs;
    this.workMax = Math.max(this.workMax, workMs);
    const span = nowMs - this.since;
    if (span < 1000) return;
    const fps = (this.frames * 1000) / span;
    this.box.textContent = `${fps.toFixed(0)} fps  gap max ${this.gapMax.toFixed(0)} ms\nwork ${(this.workSum / this.frames).toFixed(1)} avg ${this.workMax.toFixed(1)} max ms`;
    this.frames = 0;
    this.workSum = 0;
    this.workMax = 0;
    this.gapMax = 0;
    this.since = nowMs;
  }
}
