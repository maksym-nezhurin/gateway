import { config } from '../config/env';

/**
 * The markets an admin acts in, per permission code (ADR-002 §1, AUT-148), for
 * car-service's admin routes. The JWT carries role names only; the countries live in
 * user-service, which answers GET /v1/auth/me/permissions with the caller's own token.
 *
 * Passed on as one header, x-admin-countries:
 *   admin.history.moderate=PL,SK;admin.catalog.moderate=*
 * `*` is every market (SUPER_ADMIN). A code that is missing grants nothing.
 */
export const ADMIN_COUNTRIES_HEADER = 'x-admin-countries';

const TIMEOUT_MS = 5_000;
/** Same as memberships: a revoked or narrowed role takes effect within a minute. */
export const ADMIN_COUNTRIES_CACHE_TTL_MS = 60_000;

export type AdminCountries = { permission: string; countryCodes: string[] }[];

const CODE = /^admin\.[a-z.]+$/;
const COUNTRY = /^[A-Z]{2}$/;

/** The `admin` part of /auth/me/permissions; anything malformed is left out. */
export function adminCountriesFrom(payload: unknown): AdminCountries {
  const body =
    payload && typeof payload === 'object' && 'data' in payload
      ? (payload as { data: unknown }).data
      : payload;
  const admin = (body as { admin?: unknown } | null)?.admin;
  if (!Array.isArray(admin)) return [];
  const out: AdminCountries = [];
  for (const entry of admin) {
    const permission = (entry as { permission?: unknown })?.permission;
    const countryCodes = (entry as { countryCodes?: unknown })?.countryCodes;
    if (typeof permission !== 'string' || !CODE.test(permission)) continue;
    if (!Array.isArray(countryCodes)) continue;
    const codes = countryCodes
      .filter((c): c is string => typeof c === 'string')
      .map((c) => c.trim().toUpperCase())
      .filter((c) => COUNTRY.test(c));
    // An empty list from user-service means every market (only SUPER_ADMIN gets one).
    if (countryCodes.length > 0 && codes.length === 0) continue;
    out.push({ permission, countryCodes: codes });
  }
  return out;
}

export function formatAdminCountries(countries: AdminCountries): string {
  return countries
    .map((c) => `${c.permission}=${c.countryCodes.length === 0 ? '*' : c.countryCodes.join(',')}`)
    .join(';');
}

export class AdminCountriesUnavailableError extends Error {
  constructor(message = 'Admin countries could not be resolved') {
    super(message);
    this.name = 'AdminCountriesUnavailableError';
  }
}

export type FetchPermissions = (authorization: string) => Promise<unknown>;

/** GET {user-service}/api/v1/auth/me/permissions with the caller's Authorization header. */
export const fetchMyPermissions: FetchPermissions = async (authorization) => {
  const base = config.authServiceUrl.replace(/\/$/, '');
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/auth/me/permissions`, {
      headers: { authorization },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new AdminCountriesUnavailableError();
  }
  if (!res.ok) throw new AdminCountriesUnavailableError(`user-service answered ${res.status}`);
  return res.json();
};

/** Per-user cache; failures are never cached. */
export function createAdminCountriesResolver(
  fetchPermissions: FetchPermissions = fetchMyPermissions,
  ttlMs: number = ADMIN_COUNTRIES_CACHE_TTL_MS,
  now: () => number = Date.now,
) {
  const cache = new Map<string, { value: string; expiresAt: number }>();
  return async function resolveAdminCountries(userId: string, authorization: string): Promise<string> {
    const hit = cache.get(userId);
    if (hit && hit.expiresAt > now()) return hit.value;
    const value = formatAdminCountries(adminCountriesFrom(await fetchPermissions(authorization)));
    cache.set(userId, { value, expiresAt: now() + ttlMs });
    return value;
  };
}

export const resolveAdminCountries = createAdminCountriesResolver();
