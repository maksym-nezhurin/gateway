import type { Request, Response } from 'express';
import { config } from '../config/env';

const STEP_TIMEOUT_MS = 30_000;

type Fetch = typeof fetch;

async function readJson(res: globalThis.Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

/**
 * POST /v1/admin/demo-accounts/:userId/garage { reset? } (AUT-92): fill a demo account's
 * garage from the admin app. Two services own the pieces, so the gateway composes them:
 *
 * 1. user-service `POST /api/v1/admin/demo-accounts/:userId/garage-check` with the
 *    caller's token: it checks the admin's permission and country, that the account is
 *    an unrevoked demo account, and makes sure the demo workshop exists. Any refusal is
 *    passed back as is.
 * 2. car-service `POST /api/internal/demo-garage/:userId` with the internal secret. That
 *    path is under /api/internal, which no proxy forwards, so only this handler reaches it.
 */
export function createDemoGarageHandler(fetchImpl: Fetch = fetch) {
  return async function demoGarageHandler(req: Request, res: Response) {
    const userId = String(req.params.userId ?? '');
    const authorization = req.headers.authorization;
    if (!authorization) {
      return res.status(401).json({ message: 'Missing authorization token' });
    }
    const userBase = config.authServiceUrl.replace(/\/$/, '');
    const carBase = config.carServiceUrl.replace(/\/$/, '');
    try {
      const check = await fetchImpl(
        `${userBase}/api/v1/admin/demo-accounts/${encodeURIComponent(userId)}/garage-check`,
        {
          method: 'POST',
          headers: { authorization },
          signal: AbortSignal.timeout(STEP_TIMEOUT_MS),
        },
      );
      if (!check.ok) return res.status(check.status).json(await readJson(check));

      const reset = (req.body as { reset?: unknown } | undefined)?.reset === true;
      const fill = await fetchImpl(`${carBase}/api/internal/demo-garage/${encodeURIComponent(userId)}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(config.internalGatewaySecret
            ? { 'x-internal-gateway-secret': config.internalGatewaySecret }
            : {}),
        },
        body: JSON.stringify({ reset }),
        signal: AbortSignal.timeout(STEP_TIMEOUT_MS),
      });
      return res.status(fill.status).json(await readJson(fill));
    } catch {
      return res.status(503).json({ message: 'Demo garage could not be filled right now' });
    }
  };
}

export const demoGarageHandler = createDemoGarageHandler();
