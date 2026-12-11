// Rate limiter shared by the Node fetcher and the browser fetcher (no Node imports here).
/**
 * Spaces calls to a per-minute budget. `burst` lets the first few calls of a quiet period go out
 * together (a report's four CoinGecko calls), while the long-run rate never exceeds perMinute:
 * in any 60 s window at most burst + perMinute calls are made.
 */
export class RateLimiter {
  constructor(perMinute, { burst = 1, now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
    this.interval = Math.ceil(60000 / perMinute);
    this.burst = Math.max(1, burst);
    this.next = 0; // theoretical time of the next call at the steady rate
    this.now = now;
    this.sleep = sleep;
  }
  delay() {
    const t = this.now();
    const due = Math.max(t, this.next);
    const wait = Math.max(0, due - (this.burst - 1) * this.interval - t);
    this.next = due + this.interval;
    return wait;
  }
  async take() {
    const wait = this.delay();
    if (wait > 0) await this.sleep(wait);
    return wait;
  }
}

/** Calls a report or screen may send at once before the steady per-minute spacing applies. */
export const BURST = 4;
