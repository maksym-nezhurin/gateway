import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';

/**
 * Demo accounts are read-only (AUT-89). user-service puts `demo: true` in the access token
 * of an account with `users.is_demo`; any request that would change something is refused
 * here, before it reaches a service. Signing in, refreshing the session and signing out
 * still work.
 *
 * DEMO_READ_ONLY=false turns it off: on a staging gateway the same accounts are
 * full-access testers (AUT-91). Only a token this gateway verifies counts; a forged or
 * expired one is left to the routes, which refuse it anyway.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const SESSION_PATHS = new Set(['/v1/auth/login', '/v1/auth/refresh', '/v1/auth/logout']);

export const DEMO_READ_ONLY_BODY = {
  error: 'Demo account is read-only',
  code: 'DEMO_READ_ONLY',
  message: 'This is a demo account: you can look around, but changes are not saved.',
} as const;

/** True when the request carries a valid access token of a demo account. */
export function isDemoRequest(authorization: string | undefined, secret: string): boolean {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  if (!token) return false;
  try {
    const payload = jwt.verify(token, secret) as jwt.JwtPayload & { demo?: unknown };
    return payload.demo === true;
  } catch {
    return false;
  }
}

export function isAllowedForDemo(method: string, path: string): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  return SESSION_PATHS.has(path.replace(/\/+$/, ''));
}

export function createDemoReadOnlyMiddleware(
  options: { enabled: boolean; secret: string } = {
    enabled: config.demoReadOnly,
    secret: config.jwtSecret,
  },
) {
  return function demoReadOnly(req: Request, res: Response, next: NextFunction) {
    if (!options.enabled || isAllowedForDemo(req.method, req.path)) return next();
    if (!isDemoRequest(req.headers.authorization, options.secret)) return next();
    res.status(403).json(DEMO_READ_ONLY_BODY);
  };
}

export const demoReadOnlyMiddleware = createDemoReadOnlyMiddleware();
