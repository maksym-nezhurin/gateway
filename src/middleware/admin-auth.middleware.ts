import { Request, Response, NextFunction } from 'express';
import { platformRolesFromClaims, type PlatformRole } from '../authz/authz';
import { verifyBearer } from './cars-auth.middleware';

/** Platform staff roles (ADR-002 §1). USER alone never reaches the admin API. */
export const STAFF_ROLES: ReadonlySet<PlatformRole> = new Set<PlatformRole>([
  'SUPER_ADMIN',
  'ADMIN',
  'MODERATOR',
  'SUPPORT',
]);

/**
 * Coarse gate for /v1/admin/* (AUT-146): a verified token with a platform staff role.
 * user-service still makes the real decision per route (permission codes, AUT-145);
 * this only stops everyone else at the edge.
 */
export function adminAuthMiddleware(req: Request, res: Response, next: NextFunction) {
  const identity = verifyBearer(req);
  if (!identity) {
    return res.status(401).json({ message: 'Missing or invalid authorization token' });
  }
  const staff = platformRolesFromClaims(identity.roles).some((r) => STAFF_ROLES.has(r));
  if (!staff) {
    return res.status(403).json({ message: 'Platform staff role required' });
  }
  return next();
}
