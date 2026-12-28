import { config } from '../config/env';
import { CircuitBreaker, type CircuitSnapshot } from './circuit-breaker';

/**
 * One breaker per backend service, shared by every proxy that targets it (AUT-9):
 * user-service serves /v1/auth, /v1/admin, /v1/companies, /v1/partners, /v1/community…;
 * car-service serves /v1/cars and /v1/garage.
 */
const options = {
  failureThreshold: config.circuitFailureThreshold,
  openMs: config.circuitOpenMs,
};

export const upstreamBreakers = {
  user: new CircuitBreaker('user', options),
  car: new CircuitBreaker('car', options),
};

export function circuitSnapshots(): CircuitSnapshot[] {
  return Object.values(upstreamBreakers).map((breaker) => breaker.snapshot());
}
