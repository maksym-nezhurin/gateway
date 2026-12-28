import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';
import { ROUTES } from '../constants/routes';
import { config } from '../config/env';
import { respondProxyUnavailable } from './proxy-error';

/** Admin panel API: /api/v1/admin/* */
export const adminProxy = createProxyMiddleware({
  target: config.authServiceUrl,
  changeOrigin: true,
  pathRewrite: {
    [`^${ROUTES.ADMIN}`]: '/api/v1/admin',
  },
  proxyTimeout: config.upstreamTimeoutMs,
  onProxyReq: (proxyReq, req) => {
    fixRequestBody(proxyReq, req);
  },
  onError: respondProxyUnavailable('Admin', config.authServiceUrl),
});
