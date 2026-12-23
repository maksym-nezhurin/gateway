import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';

export type VerifiedIdentity = { userId: string; roles: string[] };

import { PLATFORM_ROLE_PERMISSIONS, platformRolesFromClaims } from '../authz/authz';
import {
  ADMIN_COUNTRIES_HEADER,
  AdminCountriesUnavailableError,
  resolveAdminCountries,
} from '../services/admin-countries';

/**
 * Roles that may reach car-service's admin routes: catalog and service-history
 * moderation (ADR-002). SUPER_ADMIN, ADMIN and MODERATOR today; car-service checks
 * the exact code per route (AUT-147).
 */
export function canModerateCars(roles: readonly string[]): boolean {
  return platformRolesFromClaims(roles).some((role) => {
    const codes = PLATFORM_ROLE_PERMISSIONS[role];
    return codes.includes('admin.catalog.moderate') || codes.includes('admin.history.moderate');
  });
}

/**
 * Ownership-scoped, admin, and ops catalog routes — everything else under /cars (catalog
 * browsing, brand/attribute lists, single-car reads) stays public. Path is relative to
 * the /v1/cars mount, matching how car-service's own controllers see it.
 */
export function isProtectedCarsRoute(req: Pick<Request, 'method' | 'path'>): boolean {
  const path = req.path ?? '';
  if (isAdminCarsRoute(req)) return true;
  if (isInternalCatalogExportRoute(req)) return true;
  if (path === '/my') return true;
  if (req.method === 'POST' && (path === '' || path === '/')) return true;
  if (
    (req.method === 'PATCH' || req.method === 'DELETE') &&
    /^\/[^/]+$/.test(path) &&
    !path.startsWith('/catalog')
  ) {
    return true;
  }
  return false;
}

/**
 * Requires ADMIN/SUPER_ADMIN on top of a valid token: catalog moderation (/catalog/admin/*)
 * and service-history moderation (/admin/*, e.g. /admin/service-history/change-requests).
 */
export function isAdminCarsRoute(req: Pick<Request, 'path'>): boolean {
  const path = req.path ?? '';
  return (
    path.startsWith('/catalog/admin') || path === '/admin' || path.startsWith('/admin/')
  );
}

/**
 * Full-tree community seed export. Gateway always attaches GATEWAY_INTERNAL_SECRET to
 * proxied requests, so car-service's secret guard alone is not enough on this path —
 * anonymous callers would still get the dump. Require a verified JWT (any user is fine;
 * the dump is not user-scoped) so the export is not a public scrape surface.
 * Ops seed script should hit car-service directly with the internal secret header.
 */
export function isInternalCatalogExportRoute(req: Pick<Request, 'path'>): boolean {
  return (req.path ?? '').startsWith('/catalog/export');
}

export function verifyBearer(req: Request): VerifiedIdentity | null {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : authHeader?.split(' ')[1];
  if (!token) return null;

  try {
    const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload & {
      sub?: string;
      roles?: unknown;
    };
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    const roles = Array.isArray(payload.roles)
      ? payload.roles.filter((r): r is string => typeof r === 'string')
      : [];
    return { userId: payload.sub, roles };
  } catch {
    return null;
  }
}

type ResolveAdminCountries = (userId: string, authorization: string) => Promise<string>;

export type CarsRequest = Request & {
  userId?: string;
  userRoles?: string[];
  /** x-admin-countries for car-service, set only on admin routes (AUT-148). */
  adminCountries?: string;
};

/**
 * car-service trusts x-user-id / x-user-roles / x-admin-countries verbatim from whatever
 * hits it, so this is the only place those headers may be set: always stripped first,
 * then re-set only from a verified JWT. Public routes (catalog browsing, single-car reads)
 * work anonymously; ownership routes (POST/PATCH/DELETE /cars, GET /cars/my) and
 * /cars/catalog/export/* require a valid token; /cars/catalog/admin/* and /cars/admin/*
 * additionally require a role that can moderate (SUPER_ADMIN, ADMIN, MODERATOR), and get
 * the admin's countries per code from user-service. car-service checks the exact
 * permission per route, and the country where the row has one.
 */
export function createCarsAuthMiddleware(resolve: ResolveAdminCountries = resolveAdminCountries) {
  return function carsAuthMiddleware(req: Request, res: Response, next: NextFunction) {
    delete req.headers['x-user-id'];
    delete req.headers['x-user-roles'];
    delete req.headers[ADMIN_COUNTRIES_HEADER];

    const identity = verifyBearer(req);
    const target = req as CarsRequest;

    if (isProtectedCarsRoute(req)) {
      if (!identity) {
        return res.status(401).json({ message: 'Missing or invalid authorization token' });
      }
      if (isAdminCarsRoute(req) && !canModerateCars(identity.roles)) {
        return res.status(403).json({ message: 'Moderator or admin role required' });
      }
    }

    if (identity) {
      target.userId = identity.userId;
      target.userRoles = identity.roles;
    }

    if (!identity || !isAdminCarsRoute(req)) return next();

    resolve(identity.userId, req.headers.authorization ?? '').then(
      (countries) => {
        target.adminCountries = countries;
        next();
      },
      (err) => {
        if (err instanceof AdminCountriesUnavailableError) {
          res.status(503).json({ message: 'Admin permissions are temporarily unavailable' });
          return;
        }
        next(err);
      },
    );
  };
}

export const carsAuthMiddleware = createCarsAuthMiddleware();
