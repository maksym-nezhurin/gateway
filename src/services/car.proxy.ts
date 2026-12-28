import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';
import { ROUTES } from '../constants/routes';
import { config } from '../config/env';
import { respondProxyUnavailable } from './proxy-error';
import { ADMIN_COUNTRIES_HEADER } from './admin-countries';

export const carProxy = createProxyMiddleware({
  target: config.carServiceUrl,
  changeOrigin: true,
  // Before AUT-9 car proxies had no timeout and hung as long as the upstream did.
  // Only proxyTimeout: a client-socket `timeout` of the same length closed the client
  // connection before the 503 could be sent.
  proxyTimeout: config.upstreamTimeoutMs,
  pathRewrite: { [`^${ROUTES.CARS}`]: '/api/cars' },
  onProxyReq: (proxyReq, req) => {
    const userId = (req as any).userId;
    const roles = (req as any).userRoles as string[] | undefined;
    if (proxyReq.headersSent) {
      fixRequestBody(proxyReq, req);
      return;
    }
    if (userId) {
      proxyReq.setHeader('x-user-id', userId);
    }
    if (roles?.length) {
      proxyReq.setHeader('x-user-roles', roles.join(','));
    }
    const adminCountries = (req as any).adminCountries as string | undefined;
    if (adminCountries !== undefined) {
      proxyReq.setHeader(ADMIN_COUNTRIES_HEADER, adminCountries);
    }
    if (config.internalGatewaySecret) {
      proxyReq.setHeader('x-internal-gateway-secret', config.internalGatewaySecret);
    }
    fixRequestBody(proxyReq, req);
  },
  onError: respondProxyUnavailable('Car', config.carServiceUrl),
});