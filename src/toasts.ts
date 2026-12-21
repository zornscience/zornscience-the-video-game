// The caption lane's short messages ("toasts"). One shows at a time. A more
// important message replaces the one showing. A less important one waits and
// shows when the lane is free, so it is delayed instead of lost.

export interface Toast<K> {
  key: K;
  rank: number; // higher is more important
  ms?: number; // how long it shows, when it needs longer than the lane's usual time
}

const MAX_WAITING = 3;

export class ToastLane<K> {
  private showing: Toast<K> | null = null;
  private until = 0;
  private waiting: Toast<K>[] = [];

  constructor(private readonly durationMs: number) {}

  private timeFor(toast: Toast<K> | null): number {
    return toast?.ms ?? this.durationMs;
  }

  /** The message to show at this time, or null. Times must not go backwards. */
  current(nowMs: number): K | null {
    if (this.showing && nowMs >= this.until) {
      const next = this.waiting.shift() ?? null;
      this.showing = next;
      // The next message gets its full time from the moment it can be seen.
      this.until = nowMs + this.timeFor(next);
    }
    return this.showing ? this.showing.key : null;
  }

  push(toast: Toast<K>, nowMs: number): void {
    this.current(nowMs);
    this.waiting = this.waiting.filter((w) => w.key !== toast.key);
    if (!this.showing || toast.rank >= this.showing.rank) {
      this.showing = toast;
      this.until = nowMs + this.timeFor(toast);
      return;
    }
    // Most important first; among equals, the one that arrived first.
    let at = this.waiting.length;
    while (at > 0 && this.waiting[at - 1]!.rank < toast.rank) at--;
    this.waiting.splice(at, 0, toast);
    if (this.waiting.length > MAX_WAITING) this.waiting.length = MAX_WAITING;
  }

  /**
   * End the named messages now, showing or waiting, so the lane is free for
   * something the player needs sooner. Whatever was waiting behind shows next.
   */
  giveWay(keys: readonly K[], nowMs: number): void {
    this.current(nowMs);
    this.waiting = this.waiting.filter((w) => !keys.includes(w.key));
    if (this.showing && keys.includes(this.showing.key)) {
      this.showing = this.waiting.shift() ?? null;
      this.until = nowMs + this.timeFor(this.showing);
    }
  }

  /** Forget waiting messages that are no longer true: the named ones, or all of them. */
  dropWaiting(keys?: readonly K[]): void {
    this.waiting = keys ? this.waiting.filter((w) => !keys.includes(w.key)) : [];
  }

  clear(): void {
    this.showing = null;
    this.waiting = [];
  }
}
