import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { adminAuthMiddleware } from './admin-auth.middleware';

function call(authorization?: string) {
  const out: { status?: number; body?: unknown; next: boolean } = { next: false };
  const req = { headers: authorization ? { authorization } : {} };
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
  adminAuthMiddleware(req as never, res as never, (() => {
    out.next = true;
  }) as never);
  return out;
}

const tokenWith = (roles: unknown) =>
  `Bearer ${jwt.sign({ sub: 'user-1', roles }, config.jwtSecret, { expiresIn: '5m' })}`;

describe('adminAuthMiddleware (/v1/admin/*, AUT-146)', () => {
  it('answers 401 without a valid token', () => {
    assert.equal(call().status, 401);
    assert.equal(call('Bearer not-a-jwt').status, 401);
    assert.equal(call().next, false);
  });

  it('answers 403 for a user with no platform staff role', () => {
    assert.equal(call(tokenWith(['USER'])).status, 403);
    // Old global roles mean nothing now.
    assert.equal(call(tokenWith(['USER', 'COMPANY_ADMIN'])).status, 403);
    assert.equal(call(tokenWith(undefined)).status, 403);
  });

  it('lets every staff role through; user-service decides the rest', () => {
    for (const role of ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'SUPPORT']) {
      const out = call(tokenWith(['USER', role]));
      assert.equal(out.next, true, role);
      assert.equal(out.status, undefined, role);
    }
  });
});
