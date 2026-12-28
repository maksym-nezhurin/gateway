import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';
import { ROUTES } from '../constants/routes';
import { config } from '../config/env';
import { respondProxyUnavailable } from './proxy-error';

/** Companies: /api/v1/companies/* */
export const companiesProxy = createProxyMiddleware({
  target: config.authServiceUrl,
  changeOrigin: true,
  pathRewrite: {
    [`^${ROUTES.COMPANIES}`]: '/api/v1/companies',
  },
  proxyTimeout: config.upstreamTimeoutMs,
  onProxyReq: (proxyReq, req) => {
    fixRequestBody(proxyReq, req);
  },
  onError: respondProxyUnavailable('Companies', config.authServiceUrl),
});

/** Draft companies (garage business picker): /api/v1/draft-companies/* */
export const draftCompaniesProxy = createProxyMiddleware({
  target: config.authServiceUrl,
  changeOrigin: true,
  pathRewrite: {
    [`^${ROUTES.DRAFT_COMPANIES}`]: '/api/v1/draft-companies',
  },
  proxyTimeout: config.upstreamTimeoutMs,
  onProxyReq: (proxyReq, req) => {
    fixRequestBody(proxyReq, req);
  },
  onError: respondProxyUnavailable('Draft companies', config.authServiceUrl),
});

/** Partners catalog + admin listings: /api/v1/partners/* */
export const partnersProxy = createProxyMiddleware({
  target: config.authServiceUrl,
  changeOrigin: true,
  pathRewrite: {
    [`^${ROUTES.PARTNERS}`]: '/api/v1/partners',
  },
  proxyTimeout: config.upstreamTimeoutMs,
  onProxyReq: (proxyReq, req) => {
    fixRequestBody(proxyReq, req);
  },
  onError: respondProxyUnavailable('Partners', config.authServiceUrl),
});
