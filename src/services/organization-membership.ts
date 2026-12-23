import { config } from '../config/env';
import { ORG_ROLES, type OrgMembership, type OrgRole } from '../authz/authz';

/**
 * Which organizations (verified workshops) a user acts for, for the workshop routes under
 * /v1/garage/partner/*. car-service can't know this — membership lives in user-service —
 * so the gateway resolves it and passes it on as x-organization-ids, the same trust model
 * as x-user-id. See docs/V1_4_SERVICES_AND_WORK_ORDERS.md §0a (AUT-81).
 *
 * It asks user-service's GET /v1/companies/me with the user's own token: no extra internal
 * endpoint, and user-service applies its own auth to the answer.
 */

const MEMBERSHIP_TIMEOUT_MS = 5_000;
/** Short, so a new member or a suspended company takes effect within a minute. */
export const MEMBERSHIP_CACHE_TTL_MS = 60_000;

type CompanyLike = {
  status?: unknown;
  organization?: { id?: unknown } | null;
  /** The user's role in this company, from user-service (AUT-144). */
  memberRole?: unknown;
};

function companiesFrom(payload: unknown): CompanyLike[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];
  return list as CompanyLike[];
}

/**
 * Only ACTIVE companies that have an Organization count: a draft or suspended company, or
 * one without the operational layer, can't act on work orders.
 */
export function organizationIdsFromCompanies(payload: unknown): string[] {
  const ids = new Set<string>();
  for (const company of companiesFrom(payload)) {
    const id = company?.organization?.id;
    if (company?.status === 'ACTIVE' && typeof id === 'string' && id) ids.add(id);
  }
  return [...ids];
}

/**
 * The user's role in each organization (ADR-002 §2, AUT-146), for x-organization-roles.
 * Same companies as organizationIdsFromCompanies; a company whose role is missing or
 * unknown is left out here, so car-service never guesses a role.
 */
export function organizationRolesFromCompanies(payload: unknown): OrgMembership[] {
  const byOrg = new Map<string, OrgRole>();
  for (const company of companiesFrom(payload)) {
    const id = company?.organization?.id;
    const role = company?.memberRole;
    if (
      company?.status === 'ACTIVE' &&
      typeof id === 'string' &&
      id &&
      typeof role === 'string' &&
      (ORG_ROLES as readonly string[]).includes(role)
    ) {
      byOrg.set(id, role as OrgRole);
    }
  }
  return [...byOrg].map(([organizationId, role]) => ({ organizationId, role }));
}

/** What the gateway passes on for workshop routes. */
export type Memberships = { ids: string[]; roles: OrgMembership[] };

export class MembershipUnavailableError extends Error {
  constructor(message = 'Workshop membership could not be resolved') {
    super(message);
    this.name = 'MembershipUnavailableError';
  }
}

export type FetchCompanies = (authorization: string) => Promise<unknown>;

/** GET {user-service}/api/v1/companies/me with the caller's Authorization header. */
export const fetchMyCompanies: FetchCompanies = async (authorization) => {
  const base = config.authServiceUrl.replace(/\/$/, '');
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/companies/me`, {
      headers: { authorization },
      signal: AbortSignal.timeout(MEMBERSHIP_TIMEOUT_MS),
    });
  } catch {
    throw new MembershipUnavailableError();
  }
  if (!res.ok) throw new MembershipUnavailableError(`user-service answered ${res.status}`);
  return res.json();
};

type CacheEntry = { memberships: Memberships; expiresAt: number };

/**
 * Resolver with a small per-user cache. Failures are never cached, so a user-service
 * hiccup doesn't lock a workshop out for a minute.
 */
export function createMembershipResolver(
  fetchCompanies: FetchCompanies = fetchMyCompanies,
  ttlMs: number = MEMBERSHIP_CACHE_TTL_MS,
  now: () => number = Date.now,
) {
  const cache = new Map<string, CacheEntry>();
  return async function resolveMemberships(userId: string, authorization: string): Promise<Memberships> {
    const hit = cache.get(userId);
    if (hit && hit.expiresAt > now()) return hit.memberships;
    const payload = await fetchCompanies(authorization);
    const memberships: Memberships = {
      ids: organizationIdsFromCompanies(payload),
      roles: organizationRolesFromCompanies(payload),
    };
    cache.set(userId, { memberships, expiresAt: now() + ttlMs });
    return memberships;
  };
}

export const resolveMemberships = createMembershipResolver();
