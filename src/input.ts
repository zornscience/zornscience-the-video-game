// Input state shared by keyboard and touch. Every held control is a "source"
// (one key or one pointer). Sources are independent: releasing or cancelling
// one never touches another, and clearAll() drops everything at once when the
// page loses focus or is hidden.

import type { SimInput } from './sim';

export type Action = 'left' | 'right' | 'jump';

const KEY_ACTIONS: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  KeyW: 'jump',
  ArrowUp: 'jump',
};

export function actionForKey(code: string): Action | undefined {
  return KEY_ACTIONS[code];
}

export class InputState {
  private keys = new Map<string, Action>();
  private pointers = new Map<number, Action>();
  private lastDir: 'left' | 'right' = 'right';
  private jumpQueued = false;

  /** Returns true when the key is a gameplay key (so the caller can preventDefault). */
  keyDown(code: string, repeat = false): boolean {
    const action = KEY_ACTIONS[code];
    if (!action) return false;
    // Auto-repeat is ignored. A key that was still physically down when focus
    // was lost keeps repeating after focus returns; it must not re-press.
    if (repeat || this.keys.has(code)) return true;
    this.keys.set(code, action);
    this.pressed(action);
    return true;
  }

  keyUp(code: string): void {
    this.keys.delete(code);
  }

  pointerDown(id: number, action: Action): void {
    this.pointers.set(id, action);
    this.pressed(action);
  }

  /** A held pointer slid to another control (for example Left to Right). Unknown pointers are ignored. */
  pointerMove(id: number, action: Action): void {
    const current = this.pointers.get(id);
    if (current === undefined || current === action) return;
    this.pointers.set(id, action);
    this.pressed(action);
  }

  /** Pointer lifted or cancelled. Only that pointer is released. */
  pointerUp(id: number): void {
    this.pointers.delete(id);
  }

  /** Drop every held control and any pending jump press. */
  clearAll(): void {
    this.keys.clear();
    this.pointers.clear();
    this.jumpQueued = false;
  }

  /** Forget a jump press that has not been used yet (pause, restart, results). */
  dropQueuedJump(): void {
    this.jumpQueued = false;
  }

  isHeld(action: Action): boolean {
    for (const a of this.keys.values()) if (a === action) return true;
    for (const a of this.pointers.values()) if (a === action) return true;
    return false;
  }

  get dir(): -1 | 0 | 1 {
    const left = this.isHeld('left');
    const right = this.isHeld('right');
    if (left && right) return this.lastDir === 'left' ? -1 : 1; // newest wins
    if (left) return -1;
    if (right) return 1;
    return 0;
  }

  /** Was a jump pressed since the last call? Reading clears it. */
  takeJumpPress(): boolean {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }

  /** Input for one simulation step. Consumes the pending jump press. */
  sample(): SimInput {
    return { dir: this.dir, jumpHeld: this.isHeld('jump'), jumpPressed: this.takeJumpPress() };
  }

  private pressed(action: Action): void {
    if (action === 'jump') this.jumpQueued = true;
    else this.lastDir = action;
  }
}
