import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env';
import {
  AdminCountriesUnavailableError,
  adminCountriesFrom,
  createAdminCountriesResolver,
  formatAdminCountries,
} from './admin-countries';
import { createCarsAuthMiddleware, type CarsRequest } from '../middleware/cars-auth.middleware';

const ME = {
  userId: 'u1',
  owner: [],
  admin: [
    { permission: 'admin.user.read', countryCodes: ['PL'] },
    { permission: 'admin.history.moderate', countryCodes: ['pl', 'SK'] },
    { permission: 'admin.catalog.moderate', countryCodes: [] },
  ],
  organizations: [],
};

describe('adminCountriesFrom / formatAdminCountries', () => {
  it('formats each code with its markets, * for every market', () => {
    assert.equal(
      formatAdminCountries(adminCountriesFrom(ME)),
      'admin.user.read=PL;admin.history.moderate=PL,SK;admin.catalog.moderate=*',
    );
  });

  it('accepts a { data } envelope', () => {
    assert.equal(formatAdminCountries(adminCountriesFrom({ data: ME })).split(';').length, 3);
  });

  it('drops malformed entries; a list of only bad codes never becomes "every market"', () => {
    assert.deepEqual(
      adminCountriesFrom({
        admin: [
          { permission: 'admin.x', countryCodes: ['POLAND', 'P;'] },
          { permission: 'admin.y=*;admin.z', countryCodes: [] },
          { permission: 'admin.ok', countryCodes: 'PL' },
          null,
        ],
      }),
      [],
    );
    assert.deepEqual(adminCountriesFrom({}), []);
    assert.deepEqual(adminCountriesFrom(null), []);
  });
});

describe('createAdminCountriesResolver', () => {
  it('caches per user for the TTL and does not cache failures', async () => {
    let calls = 0;
    let fail = true;
    let t = 0;
    const resolve = createAdminCountriesResolver(
      async () => {
        calls++;
        if (fail) throw new AdminCountriesUnavailableError();
        return ME;
      },
      1000,
      () => t,
    );
    await assert.rejects(resolve('u1', 'Bearer x'), AdminCountriesUnavailableError);
    fail = false;
    await resolve('u1', 'Bearer x');
    await resolve('u1', 'Bearer x');
    assert.equal(calls, 2);
    t = 2000;
    await resolve('u1', 'Bearer x');
    assert.equal(calls, 3);
  });
});

describe('carsAuthMiddleware: admin countries (AUT-148)', () => {
  const token = (roles: string[]) =>
    `Bearer ${jwt.sign({ sub: 'u1', roles }, config.jwtSecret)}`;
  const run = (
    path: string,
    headers: Record<string, string>,
    resolve: (u: string, a: string) => Promise<string>,
  ) =>
    new Promise<{ req: CarsRequest; status?: number; nextCalled: boolean }>((done) => {
      const req = { method: 'GET', path, headers: { ...headers } } as unknown as CarsRequest;
      const res = {
        status(code: number) {
          return { json: () => done({ req, status: code, nextCalled: false }) };
        },
      } as unknown as Response;
      const next = (() => done({ req, nextCalled: true })) as NextFunction;
      createCarsAuthMiddleware(resolve)(req as Request, res, next);
    });

  it('sets the countries on admin routes and strips a client-sent header', async () => {
    const out = await run(
      '/admin/service-history/change-requests',
      { authorization: token(['MODERATOR']), 'x-admin-countries': 'admin.history.moderate=*' },
      async () => 'admin.history.moderate=PL',
    );
    assert.equal(out.nextCalled, true);
    assert.equal(out.req.adminCountries, 'admin.history.moderate=PL');
    assert.equal(out.req.headers['x-admin-countries'], undefined);
  });

  it('does not ask user-service on other routes, and still strips the header', async () => {
    let asked = false;
    const out = await run('/my', { authorization: token(['USER']), 'x-admin-countries': 'x=*' }, async () => {
      asked = true;
      return '';
    });
    assert.equal(out.nextCalled, true);
    assert.equal(asked, false);
    assert.equal(out.req.adminCountries, undefined);
    assert.equal(out.req.headers['x-admin-countries'], undefined);
  });

  it('answers 503 when user-service is unavailable', async () => {
    const out = await run('/admin/service-history/change-requests', { authorization: token(['ADMIN']) }, async () => {
      throw new AdminCountriesUnavailableError();
    });
    assert.equal(out.status, 503);
  });

  it('still refuses a non-moderator before asking anything', async () => {
    const out = await run('/admin/service-history/change-requests', { authorization: token(['USER']) }, async () => '');
    assert.equal(out.status, 403);
  });
});
