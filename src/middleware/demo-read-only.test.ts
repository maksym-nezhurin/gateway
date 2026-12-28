import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  createDemoReadOnlyMiddleware,
  DEMO_READ_ONLY_BODY,
  isAllowedForDemo,
  isDemoRequest,
} from './demo-read-only.middleware';

const SECRET = 'test-secret';
const token = (claims: Record<string, unknown>, secret = SECRET) =>
  `Bearer ${jwt.sign({ sub: 'u1', roles: ['USER'], ...claims }, secret)}`;

function run(
  method: string,
  path: string,
  authorization: string | undefined,
  enabled = true,
) {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  let passed = false;
  createDemoReadOnlyMiddleware({ enabled, secret: SECRET })(
    { method, path, headers: { authorization } } as never,
    res as never,
    () => {
      passed = true;
    },
  );
  return { passed, res };
}

describe('demo accounts are read-only (AUT-89)', () => {
  it('refuses writes from a demo token with 403 DEMO_READ_ONLY', () => {
    for (const [method, path] of [
      ['POST', '/v1/garage/vehicles'],
      ['PATCH', '/v1/auth/me'],
      ['DELETE', '/v1/garage/vehicles/v1'],
      ['PUT', '/v1/companies/c1'],
    ]) {
      const { passed, res } = run(method, path, token({ demo: true }));
      assert.equal(passed, false, `${method} ${path}`);
      assert.equal(res.statusCode, 403);
      assert.deepEqual(res.body, DEMO_READ_ONLY_BODY);
    }
  });

  it('lets a demo account read and handle its session', () => {
    assert.equal(run('GET', '/v1/garage/vehicles', token({ demo: true })).passed, true);
    assert.equal(run('POST', '/v1/auth/refresh', token({ demo: true })).passed, true);
    assert.equal(run('POST', '/v1/auth/logout/', token({ demo: true })).passed, true);
  });

  it('leaves normal users, anonymous calls and forged demo tokens alone', () => {
    assert.equal(run('POST', '/v1/garage/vehicles', token({})).passed, true);
    assert.equal(run('POST', '/v1/garage/vehicles', undefined).passed, true);
    assert.equal(run('POST', '/v1/garage/vehicles', token({ demo: true }, 'other-secret')).passed, true);
    assert.equal(isDemoRequest(token({ demo: 'true' }), SECRET), false);
  });

  it('DEMO_READ_ONLY=false (staging) lets demo accounts write', () => {
    assert.equal(run('POST', '/v1/garage/vehicles', token({ demo: true }), false).passed, true);
  });

  it('only GET/HEAD/OPTIONS and the session routes are allowed', () => {
    assert.equal(isAllowedForDemo('head', '/v1/cars'), true);
    assert.equal(isAllowedForDemo('POST', '/v1/auth/login'), true);
    assert.equal(isAllowedForDemo('POST', '/v1/auth/register'), false);
    assert.equal(isAllowedForDemo('DELETE', '/v1/auth/sessions/u1/all'), false);
  });
});
