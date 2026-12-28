import type { NextFunction, Request, Response } from 'express';

/**
 * Circuit breaker per backend service (AUT-9).
 *
 * When a service is down, every proxied request used to wait for the upstream to time out
 * (about 30 s on Fly), and clients retried on top of that, so the outage drew more load,
 * not less. The breaker counts consecutive outage answers from one service:
 *
 * - closed: requests pass. After `failureThreshold` failures in a row it opens.
 * - open: requests are answered at once with 503 SERVICE_UNAVAILABLE and Retry-After,
 *   without touching the service, for `openMs`.
 * - half-open: after `openMs`, one trial request passes. Success closes the breaker,
 *   failure opens it for another `openMs`. Other requests keep getting 503 meanwhile.
 *
 * Only outage answers count as failures: no connection, a timeout (the proxy answers 503)
 * and 502/503/504. A 500 is an application error, and 4xx is the caller's; both mean the
 * service is up.
 *
 * Opening and closing are logged on one line each ("[circuit] car OPEN …"), so the logs
 * show when a dependency went down and came back. There is no alert channel yet.
 */

export type CircuitState = 'closed' | 'open' | 'half_open';

export type CircuitSnapshot = {
  service: string;
  state: CircuitState;
  consecutiveFailures: number;
  /** ISO time the breaker last opened; null while it has never opened. */
  openedAt: string | null;
  /** Seconds until a trial request is let through; 0 unless open. */
  retryAfterSeconds: number;
};

export type CircuitBreakerOptions = {
  failureThreshold?: number;
  openMs?: number;
  now?: () => number;
  log?: (line: string) => void;
};

export const OUTAGE_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures = 0;
  private openedAtMs: number | null = null;
  private trialInFlight = false;
  private readonly failureThreshold: number;
  private readonly openMs: number;
  private readonly now: () => number;
  private readonly log: (line: string) => void;

  constructor(
    readonly service: string,
    options: CircuitBreakerOptions = {},
  ) {
    this.failureThreshold = Math.max(1, options.failureThreshold ?? 3);
    this.openMs = Math.max(1_000, options.openMs ?? 30_000);
    this.now = options.now ?? Date.now;
    this.log = options.log ?? ((line) => console.error(line));
  }

  /**
   * Whether this request may go to the service. In half-open state exactly one caller
   * gets true (the trial); it must then report success, failure or abandon.
   */
  tryAcquire(): boolean {
    if (this.state === 'closed') return true;
    if (this.state === 'open') {
      if (this.now() - (this.openedAtMs ?? 0) < this.openMs) return false;
      this.state = 'half_open';
      this.trialInFlight = false;
    }
    if (this.trialInFlight) return false;
    this.trialInFlight = true;
    return true;
  }

  recordSuccess(): void {
    const wasOpen = this.state !== 'closed';
    this.state = 'closed';
    this.failures = 0;
    this.trialInFlight = false;
    if (wasOpen) this.log(`[circuit] ${this.service} CLOSED: service answers again`);
  }

  recordFailure(reason: string): void {
    this.trialInFlight = false;
    if (this.state === 'half_open') {
      this.open(`trial request failed (${reason})`);
      return;
    }
    this.failures += 1;
    if (this.state === 'closed' && this.failures >= this.failureThreshold) {
      this.open(`${this.failures} failures in a row, last: ${reason}`);
    }
  }

  /** The trial request ended without an answer (client went away): let another try. */
  abandonTrial(): void {
    this.trialInFlight = false;
  }

  snapshot(): CircuitSnapshot {
    const open = this.state === 'open';
    const remainingMs = open ? this.openMs - (this.now() - (this.openedAtMs ?? 0)) : 0;
    return {
      service: this.service,
      state: open && remainingMs <= 0 ? 'half_open' : this.state,
      consecutiveFailures: this.failures,
      openedAt: this.openedAtMs === null ? null : new Date(this.openedAtMs).toISOString(),
      retryAfterSeconds: Math.max(0, Math.ceil(remainingMs / 1000)),
    };
  }

  /** Seconds a caller should wait before retrying while the breaker refuses. */
  retryAfterSeconds(): number {
    return Math.max(1, this.snapshot().retryAfterSeconds);
  }

  private open(reason: string): void {
    this.state = 'open';
    this.openedAtMs = this.now();
    this.log(
      `[circuit] ${this.service} OPEN for ${Math.round(this.openMs / 1000)}s: ${reason}`,
    );
  }
}

export type UnavailableBody = {
  error: string;
  code: 'SERVICE_UNAVAILABLE';
  service: string;
  message: string;
};

export function unavailableBody(service: string): UnavailableBody {
  return {
    error: `${service} service unavailable`,
    code: 'SERVICE_UNAVAILABLE',
    service,
    message: `${service} service is temporarily unavailable. Please try again shortly.`,
  };
}

/**
 * Express middleware placed right before a proxy: refuses at once while the breaker is
 * open, and reports how the proxied request ended. Because it sits after the auth
 * middlewares, only answers that came from (or on behalf of) the proxied service count.
 */
export function guardUpstream(breaker: CircuitBreaker) {
  return function circuitGuard(_req: Request, res: Response, next: NextFunction) {
    if (!breaker.tryAcquire()) {
      res.setHeader('Retry-After', String(breaker.retryAfterSeconds()));
      res.status(503).json(unavailableBody(breaker.service));
      return;
    }
    let settled = false;
    res.on('finish', () => {
      settled = true;
      if (OUTAGE_STATUSES.has(res.statusCode)) breaker.recordFailure(`HTTP ${res.statusCode}`);
      else breaker.recordSuccess();
    });
    res.on('close', () => {
      if (!settled) breaker.abandonTrial();
    });
    next();
  };
}
