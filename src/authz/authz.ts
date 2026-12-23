// GENERATED from the monorepo's packages/authz/src/authz.ts by scripts/sync-authz.sh. Do not edit: change the source and run the script again.
// authz-sha256: b69fe226c4bdd3f7fbebdb23f2351fcff620576c04702b923f41146f11865dcd
/**
 * Motorhaven permissions (ADR-002, docs/ADR_002_PERMISSIONS_MODEL.md).
 *
 * The one place that says who may do what. Services copy this file with
 * scripts/sync-authz.sh; never edit a copy. It has no imports and uses only plain
 * TypeScript (no enums), so it compiles the same in every service.
 *
 * Model:
 * - Platform roles sit on the user (from the JWT) and may be limited to countries.
 * - Organization roles sit on the company membership, per organization.
 * - Owning a vehicle is a condition on the resource, not a role.
 * Code checks permission codes with can(), never role names.
 */

// ── Roles ─────────────────────────────────────────────────────────────────

export const PLATFORM_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'MODERATOR',
  'SUPPORT',
  'USER',
] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const ORG_ROLES = ['OWNER', 'MANAGER', 'STAFF'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

// ── Permission codes: scope.resource.action ───────────────────────────────

/** Acting on your own things. Granted to USER; checked against the resource owner. */
export const OWNER_PERMISSIONS = [
  'vehicle.create',
  'vehicle.read',
  'vehicle.update',
  'vehicle.delete',
  'vehicle.history.read',
  'vehicle.history.create',
  'workorder.request',
  'workorder.cancel',
  'review.create',
  'company.create',
] as const;

/** Acting for an organization (a workshop). Checked against the organization in the request. */
export const ORG_PERMISSIONS = [
  'org.profile.update',
  'org.listing.publish',
  'org.service.manage',
  'org.schedule.manage',
  'org.request.read',
  'org.request.accept',
  'org.request.decline',
  'org.workorder.read',
  'org.workorder.update',
  'org.workorder.complete',
  'org.workorder.cancel',
  'org.review.reply',
  'org.member.manage',
  'org.billing.manage',
] as const;

/** Platform staff. Limited to the countries of the role assignment. */
export const ADMIN_PERMISSIONS = [
  'admin.user.read',
  'admin.user.verify',
  'admin.user.suspend',
  'admin.user.role.assign',
  'admin.org.read',
  'admin.org.verify',
  'admin.org.suspend',
  'admin.order.read',
  'admin.listing.moderate',
  'admin.review.moderate',
  'admin.history.moderate',
  'admin.catalog.moderate',
  'admin.flag.manage',
] as const;

export type OwnerPermission = (typeof OWNER_PERMISSIONS)[number];
export type OrgPermission = (typeof ORG_PERMISSIONS)[number];
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];
export type Permission = OwnerPermission | OrgPermission | AdminPermission;

/** Owner codes that create something new, so there is no owner to compare yet. */
const CREATE_PERMISSIONS: readonly Permission[] = [
  'vehicle.create',
  'workorder.request',
  'review.create',
  'company.create',
];

// ── Role → permissions ────────────────────────────────────────────────────

const ALL_ADMIN: readonly AdminPermission[] = ADMIN_PERMISSIONS;

export const PLATFORM_ROLE_PERMISSIONS: Record<
  PlatformRole,
  readonly Permission[]
> = {
  SUPER_ADMIN: [...ALL_ADMIN, ...OWNER_PERMISSIONS],
  ADMIN: [
    ...ALL_ADMIN.filter((p) => p !== 'admin.flag.manage'),
    ...OWNER_PERMISSIONS,
  ],
  MODERATOR: [
    'admin.user.read',
    'admin.org.read',
    'admin.listing.moderate',
    'admin.review.moderate',
    'admin.history.moderate',
    'admin.catalog.moderate',
    ...OWNER_PERMISSIONS,
  ],
  SUPPORT: [
    'admin.user.read',
    'admin.org.read',
    'admin.order.read',
    ...OWNER_PERMISSIONS,
  ],
  USER: OWNER_PERMISSIONS,
};

export const ORG_ROLE_PERMISSIONS: Record<OrgRole, readonly OrgPermission[]> = {
  OWNER: ORG_PERMISSIONS,
  MANAGER: ORG_PERMISSIONS.filter(
    (p) => p !== 'org.member.manage' && p !== 'org.billing.manage',
  ),
  STAFF: ['org.request.read', 'org.workorder.read', 'org.workorder.update'],
};

// ── Principal and resources ───────────────────────────────────────────────

export type PlatformRoleAssignment = {
  role: PlatformRole;
  /** Markets this role acts in. Empty = every market, which only SUPER_ADMIN may have. */
  countryCodes: readonly string[];
};

export type OrgMembership = { organizationId: string; role: OrgRole };

/** Who is asking. Build it from the verified JWT and the gateway headers, never from the client. */
export type Principal = {
  userId: string | null;
  platformRoles: readonly PlatformRoleAssignment[];
  organizations: readonly OrgMembership[];
};

/**
 * What the action is on. Each kind of code needs its own field:
 * - admin.*: `countryCode`, the resource's market, or `null` when the resource has no
 *   market (catalog). Leaving it out is refused, so a caller can't skip the country check.
 * - org.*: `organizationId`.
 * - owner codes: `ownerUserId`, except the create codes.
 */
export type Resource = {
  countryCode?: string | null;
  organizationId?: string;
  ownerUserId?: string | null;
};

const ownerSet = new Set<string>(OWNER_PERMISSIONS);
const orgSet = new Set<string>(ORG_PERMISSIONS);
const adminSet = new Set<string>(ADMIN_PERMISSIONS);

export function isPermission(value: string): value is Permission {
  return ownerSet.has(value) || orgSet.has(value) || adminSet.has(value);
}

function sameCountry(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

/** An assignment with no countries counts only for SUPER_ADMIN; for others it grants nothing. */
function assignmentCoversCountry(
  assignment: PlatformRoleAssignment,
  countryCode: string | null,
): boolean {
  if (assignment.countryCodes.length === 0)
    return assignment.role === 'SUPER_ADMIN';
  if (countryCode === null) return true;
  return assignment.countryCodes.some((c) => sameCountry(c, countryCode));
}

// ── The check ─────────────────────────────────────────────────────────────

export function can(
  principal: Principal,
  permission: Permission,
  resource: Resource = {},
): boolean {
  if (adminSet.has(permission)) {
    if (resource.countryCode === undefined) return false;
    const countryCode = resource.countryCode;
    return principal.platformRoles.some(
      (a) =>
        PLATFORM_ROLE_PERMISSIONS[a.role]?.includes(permission) &&
        assignmentCoversCountry(a, countryCode),
    );
  }

  if (orgSet.has(permission)) {
    const organizationId = resource.organizationId;
    if (!organizationId) return false;
    return principal.organizations.some(
      (m) =>
        m.organizationId === organizationId &&
        (
          ORG_ROLE_PERMISSIONS[m.role] as readonly Permission[] | undefined
        )?.includes(permission) === true,
    );
  }

  if (ownerSet.has(permission)) {
    if (!principal.userId) return false;
    const granted = principal.platformRoles.some((a) =>
      PLATFORM_ROLE_PERMISSIONS[a.role]?.includes(permission),
    );
    if (!granted) return false;
    if (CREATE_PERMISSIONS.includes(permission)) return true;
    return !!resource.ownerUserId && resource.ownerUserId === principal.userId;
  }

  return false;
}

// ── What a user may do (GET /auth/me/permissions) ─────────────────────────

export type PermissionSummary = {
  /** Owner codes: allowed on the user's own things. */
  owner: OwnerPermission[];
  /** Admin codes and the markets each one covers ([] = every market). */
  admin: { permission: AdminPermission; countryCodes: string[] }[];
  /** Organization codes per organization. */
  organizations: {
    organizationId: string;
    role: OrgRole;
    permissions: OrgPermission[];
  }[];
};

export function summarizePermissions(principal: Principal): PermissionSummary {
  const owner = new Set<OwnerPermission>();
  const admin = new Map<AdminPermission, Set<string> | 'all'>();

  for (const a of principal.platformRoles) {
    const codes = PLATFORM_ROLE_PERMISSIONS[a.role] ?? [];
    const allMarkets = a.countryCodes.length === 0;
    if (allMarkets && a.role !== 'SUPER_ADMIN') {
      // Same rule as can(): no countries grants admin codes only to SUPER_ADMIN.
      codes
        .filter((c) => ownerSet.has(c))
        .forEach((c) => owner.add(c as OwnerPermission));
      continue;
    }
    for (const code of codes) {
      if (ownerSet.has(code)) owner.add(code as OwnerPermission);
      if (!adminSet.has(code)) continue;
      const key = code as AdminPermission;
      const current = admin.get(key);
      if (allMarkets || current === 'all') {
        admin.set(key, 'all');
      } else {
        const set = current ?? new Set<string>();
        a.countryCodes.forEach((c) => set.add(c.trim().toUpperCase()));
        admin.set(key, set);
      }
    }
  }

  return {
    owner: OWNER_PERMISSIONS.filter((p) => owner.has(p)),
    admin: ADMIN_PERMISSIONS.filter((p) => admin.has(p)).map((permission) => {
      const scope = admin.get(permission);
      return {
        permission,
        countryCodes: scope === 'all' || !scope ? [] : [...scope].sort(),
      };
    }),
    organizations: principal.organizations
      .filter((m) => ORG_ROLES.includes(m.role))
      .map((m) => ({
        organizationId: m.organizationId,
        role: m.role,
        permissions: [...ORG_ROLE_PERMISSIONS[m.role]],
      })),
  };
}

// ── x-organization-roles header (gateway → services) ──────────────────────

/** `orgId:ROLE,orgId:ROLE`. Organization ids are UUIDs, so they never contain `:` or `,`. */
export function formatOrganizationRoles(
  memberships: readonly OrgMembership[],
): string {
  return memberships.map((m) => `${m.organizationId}:${m.role}`).join(',');
}

/** Parses the header; drops malformed pairs and unknown roles instead of guessing. */
export function parseOrganizationRoles(
  header: string | readonly string[] | undefined,
): OrgMembership[] {
  const raw = Array.isArray(header)
    ? header.join(',')
    : ((header as string | undefined) ?? '');
  const out: OrgMembership[] = [];
  for (const pair of raw.split(',')) {
    const [organizationId, role, ...rest] = pair.trim().split(':');
    if (rest.length > 0 || !organizationId || !role) continue;
    const upper = role.trim().toUpperCase();
    if ((ORG_ROLES as readonly string[]).includes(upper)) {
      out.push({
        organizationId: organizationId.trim(),
        role: upper as OrgRole,
      });
    }
  }
  return out;
}

/** Platform roles from the JWT `roles` claim; unknown names (e.g. old COMPANY_ADMIN) are dropped. */
export function platformRolesFromClaims(roles: unknown): PlatformRole[] {
  if (!Array.isArray(roles)) return [];
  return roles.filter(
    (r): r is PlatformRole =>
      typeof r === 'string' &&
      (PLATFORM_ROLES as readonly string[]).includes(r),
  );
}
