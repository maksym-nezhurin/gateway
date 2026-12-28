import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { CircuitBreaker, guardUpstream } from './circuit-breaker';

function breaker(clock: { t: number }, logs: string[] = []) {
  return new CircuitBreaker('car', {
    failureThreshold: 3,
    openMs: 30_000,
    now: () => clock.t,
    log: (line) => logs.push(line),
  });
}

describe('CircuitBreaker (AUT-9)', () => {
  it('opens after 3 outage answers in a row and logs it once', () => {
    const clock = { t: 0 };
    const logs: string[] = [];
    const b = breaker(clock, logs);
    for (let i = 0; i < 2; i += 1) {
      assert.equal(b.tryAcquire(), true);
      b.recordFailure('HTTP 503');
    }
    assert.equal(b.snapshot().state, 'closed');
    assert.equal(b.tryAcquire(), true);
    b.recordFailure('HTTP 503');
    assert.equal(b.snapshot().state, 'open');
    assert.equal(b.tryAcquire(), false);
    assert.equal(logs.length, 1);
    assert.match(logs[0], /^\[circuit\] car OPEN for 30s: 3 failures in a row/);
  });

  it('a success in between resets the count', () => {
    const b = breaker({ t: 0 });
    b.recordFailure('HTTP 502');
    b.recordFailure('HTTP 502');
    b.recordSuccess();
    b.recordFailure('HTTP 502');
    b.recordFailure('HTTP 502');
    assert.equal(b.snapshot().state, 'closed');
  });

  it('refuses while open, then lets exactly one trial through', () => {
    const clock = { t: 0 };
    const b = breaker(clock);
    for (let i = 0; i < 3; i += 1) b.recordFailure('HTTP 504');
    clock.t = 29_000;
    assert.equal(b.tryAcquire(), false);
    assert.equal(b.retryAfterSeconds(), 1);
    clock.t = 30_000;
    assert.equal(b.snapshot().state, 'half_open');
    assert.equal(b.tryAcquire(), true);
    assert.equal(b.tryAcquire(), false, 'only one trial at a time');
  });

  it('a successful trial closes the breaker and logs recovery', () => {
    const clock = { t: 0 };
    const logs: string[] = [];
    const b = breaker(clock, logs);
    for (let i = 0; i < 3; i += 1) b.recordFailure('HTTP 503');
    clock.t = 31_000;
    assert.equal(b.tryAcquire(), true);
    b.recordSuccess();
    assert.equal(b.snapshot().state, 'closed');
    assert.equal(b.tryAcquire(), true);
    assert.match(logs[1], /^\[circuit\] car CLOSED/);
  });

  it('a failed trial opens it for another period', () => {
    const clock = { t: 0 };
    const b = breaker(clock);
    for (let i = 0; i < 3; i += 1) b.recordFailure('HTTP 503');
    clock.t = 31_000;
    b.tryAcquire();
    b.recordFailure('HTTP 503');
    assert.equal(b.snapshot().state, 'open');
    assert.equal(b.snapshot().retryAfterSeconds, 30);
    clock.t = 60_000;
    assert.equal(b.tryAcquire(), false);
  });

  it('an abandoned trial lets the next request try', () => {
    const clock = { t: 0 };
    const b = breaker(clock);
    for (let i = 0; i < 3; i += 1) b.recordFailure('HTTP 503');
    clock.t = 31_000;
    assert.equal(b.tryAcquire(), true);
    b.abandonTrial();
    assert.equal(b.tryAcquire(), true);
  });
});

type FakeRes = EventEmitter & {
  statusCode: number;
  headers: Record<string, string>;
  body?: unknown;
  setHeader(name: string, value: string): void;
  status(code: number): FakeRes;
  json(body: unknown): FakeRes;
};

function fakeRes(): FakeRes {
  const res = new EventEmitter() as FakeRes;
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (name, value) => {
    res.headers[name] = value;
  };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
}

function run(guard: ReturnType<typeof guardUpstream>, upstreamStatus: number | null) {
  const res = fakeRes();
  let passed = false;
  guard({} as never, res as never, () => {
    passed = true;
  });
  if (passed && upstreamStatus !== null) {
    res.statusCode = upstreamStatus;
    res.emit('finish');
    res.emit('close');
  }
  return { res, passed };
}

describe('guardUpstream (AUT-9)', () => {
  it('counts only 502/503/504 as outages: 500 and 4xx mean the service is up', () => {
    const b = breaker({ t: 0 });
    const guard = guardUpstream(b);
    for (const status of [500, 404, 401, 500, 500]) run(guard, status);
    assert.equal(b.snapshot().state, 'closed');
    for (const status of [502, 503, 504]) run(guard, status);
    assert.equal(b.snapshot().state, 'open');
  });

  it('answers 503 SERVICE_UNAVAILABLE with Retry-After at once while open', () => {
    const b = breaker({ t: 0 });
    const guard = guardUpstream(b);
    for (let i = 0; i < 3; i += 1) run(guard, 503);
    const { res, passed } = run(guard, null);
    assert.equal(passed, false);
    assert.equal(res.statusCode, 503);
    assert.equal(res.headers['Retry-After'], '30');
    assert.deepEqual(res.body, {
      error: 'car service unavailable',
      code: 'SERVICE_UNAVAILABLE',
      service: 'car',
      message: 'car service is temporarily unavailable. Please try again shortly.',
    });
  });

  it('a client that hangs up during the trial frees it for the next request', () => {
    const clock = { t: 0 };
    const b = breaker(clock);
    const guard = guardUpstream(b);
    for (let i = 0; i < 3; i += 1) run(guard, 503);
    clock.t = 31_000;
    const res = fakeRes();
    guard({} as never, res as never, () => undefined);
    res.emit('close');
    assert.equal(run(guard, 200).passed, true);
    assert.equal(b.snapshot().state, 'closed');
  });
});
