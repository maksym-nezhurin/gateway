import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoGarageHandler } from './demo-garage';

type Call = { url: string; init: RequestInit };

function fakeFetch(answers: Array<{ status: number; body: unknown }>) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = answers.shift()!;
    return new Response(JSON.stringify(next.body), { status: next.status });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

async function run(fetchImpl: typeof fetch, req: Record<string, unknown>) {
  const out = { status: 200, body: undefined as unknown };
  const res = {
    status(code: number) {
      out.status = code;
      return this;
    },
    json(body: unknown) {
      out.body = body;
      return this;
    },
  };
  await createDemoGarageHandler(fetchImpl)(req as never, res as never);
  return out;
}

const req = (body: unknown = {}) => ({
  params: { userId: 'u-1' },
  headers: { authorization: 'Bearer admin' },
  body,
});

describe('demo garage route (AUT-92)', () => {
  it('asks user-service first, then has car-service fill the garage', async () => {
    const { impl, calls } = fakeFetch([
      { status: 200, body: { userId: 'u-1', ready: true } },
      { status: 200, body: { found: 0, deleted: 0, created: ['Skoda Octavia'] } },
    ]);
    const out = await run(impl, req({ reset: true }));
    assert.equal(out.status, 200);
    assert.deepEqual(out.body, { found: 0, deleted: 0, created: ['Skoda Octavia'] });
    assert.match(calls[0].url, /\/api\/v1\/admin\/demo-accounts\/u-1\/garage-check$/);
    assert.equal((calls[0].init.headers as Record<string, string>).authorization, 'Bearer admin');
    assert.match(calls[1].url, /\/api\/internal\/demo-garage\/u-1$/);
    assert.deepEqual(JSON.parse(String(calls[1].init.body)), { reset: true });
    assert.equal((calls[1].init.headers as Record<string, string>).authorization, undefined);
  });

  it('passes a user-service refusal back and never calls car-service', async () => {
    const { impl, calls } = fakeFetch([{ status: 400, body: { message: 'Not a demo account' } }]);
    const out = await run(impl, req());
    assert.equal(out.status, 400);
    assert.deepEqual(out.body, { message: 'Not a demo account' });
    assert.equal(calls.length, 1);
  });

  it('reset is only true when sent as true', async () => {
    const { impl, calls } = fakeFetch([
      { status: 200, body: {} },
      { status: 200, body: {} },
    ]);
    await run(impl, req({ reset: 'yes' }));
    assert.deepEqual(JSON.parse(String(calls[1].init.body)), { reset: false });
  });

  it('needs a token, and answers 503 when a service cannot be reached', async () => {
    const noToken = await run(fakeFetch([]).impl, { params: { userId: 'u-1' }, headers: {}, body: {} });
    assert.equal(noToken.status, 401);
    const down = await run((async () => {
      throw new Error('down');
    }) as unknown as typeof fetch, req());
    assert.equal(down.status, 503);
  });
});
