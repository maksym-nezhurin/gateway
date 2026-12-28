export const config = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  /** Nest authz (user-service) — proxied as /v1/auth */
  authServiceUrl: process.env.AUTH_SERVICE_URL || 'http://localhost:3003',
  /** Optional Express/Keycloak auth (Fly) — monitored only, not proxied */
  expressAuthServiceUrl: process.env.EXPRESS_AUTH_SERVICE_URL || '',
  carServiceUrl: process.env.CAR_SERVICE_URL || 'http://localhost:3002',
  /** Must match user-service JWT_ACCESS_SECRET (access token signing). */
  jwtSecret:
    process.env.JWT_SECRET ||
    process.env.JWT_ACCESS_SECRET ||
    'default-secret-key',
  /**
   * Attached to every proxied car-service request so car-service's admin routes can
   * require it in addition to the role header — defense in depth in case car-service's
   * own URL is ever reachable directly, bypassing this gateway's auth entirely. Must
   * match car-service's GATEWAY_INTERNAL_SECRET. Empty in dev = header omitted.
   */
  internalGatewaySecret: process.env.GATEWAY_INTERNAL_SECRET || '',
  /**
   * How long a proxied request may wait for a backend (AUT-9). 30 s: a Fly machine that
   * wakes from sleep needs 20–30 s, and some car-service requests upload to Cloudinary.
   */
  upstreamTimeoutMs: Number(process.env.UPSTREAM_TIMEOUT_MS) > 0 ? Number(process.env.UPSTREAM_TIMEOUT_MS) : 30_000,
  /** Outage answers in a row before a service's circuit breaker opens (AUT-9). */
  circuitFailureThreshold: Number(process.env.CIRCUIT_FAILURE_THRESHOLD) > 0 ? Number(process.env.CIRCUIT_FAILURE_THRESHOLD) : 3,
  /** How long an open breaker refuses requests before letting one trial through. */
  /**
   * Demo accounts (token claim `demo`) may only read (AUT-89). Off on a staging gateway,
   * where the same accounts are full-access testers (AUT-91).
   */
  demoReadOnly: process.env.DEMO_READ_ONLY !== 'false',
  circuitOpenMs: Number(process.env.CIRCUIT_OPEN_MS) > 0 ? Number(process.env.CIRCUIT_OPEN_MS) : 30_000,
};