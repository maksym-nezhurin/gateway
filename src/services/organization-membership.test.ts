import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { authzCopyIsIntact } from '../authz/authz-integrity';
import {
  createMembershipResolver,
  organizationIdsFromCompanies,
  organizationRolesFromCompanies,
} from './organization-membership';

describe('organizationIdsFromCompanies', () => {
  it('keeps only ACTIVE companies that have an organization', () => {
    assert.deepEqual(
      organizationIdsFromCompanies([
        { status: 'ACTIVE', organization: { id: 'org-1' } },
        { status: 'PENDING_REVIEW', organization: { id: 'org-2' } },
        { status: 'SUSPENDED', organization: { id: 'org-3' } },
        { status: 'ACTIVE', organization: null },
        { status: 'ACTIVE' },
        { status: 'ACTIVE', organization: { id: 'org-1' } },
      ]),
      ['org-1'],
    );
  });

  it('accepts a { data } envelope and ignores anything else', () => {
    assert.deepEqual(
      organizationIdsFromCompanies({ data: [{ status: 'ACTIVE', organization: { id: 'org-9' } }] }),
      ['org-9'],
    );
    assert.deepEqual(organizationIdsFromCompanies(null), []);
    assert.deepEqual(organizationIdsFromCompanies({ message: 'nope' }), []);
  });
});

describe('createMembershipResolver', () => {
  it('caches per user until the TTL passes', async () => {
    let calls = 0;
    let clock = 1_000;
    const resolve = createMembershipResolver(
      async () => {
        calls += 1;
        return [{ status: 'ACTIVE', organization: { id: `org-${calls}` } }];
      },
      60_000,
      () => clock,
    );

    assert.deepEqual((await resolve('user-1', 'Bearer a')).ids, ['org-1']);
    assert.deepEqual((await resolve('user-1', 'Bearer a')).ids, ['org-1']);
    assert.equal(calls, 1);

    assert.deepEqual((await resolve('user-2', 'Bearer b')).ids, ['org-2']);
    assert.equal(calls, 2);

    clock += 60_001;
    assert.deepEqual((await resolve('user-1', 'Bearer a')).ids, ['org-3']);
    assert.equal(calls, 3);
  });

  it('does not cache a failure', async () => {
    let fail = true;
    const resolve = createMembershipResolver(async () => {
      if (fail) throw new Error('down');
      return [{ status: 'ACTIVE', organization: { id: 'org-1' } }];
    });
    await assert.rejects(resolve('user-1', 'Bearer a'));
    fail = false;
    assert.deepEqual((await resolve('user-1', 'Bearer a')).ids, ['org-1']);
  });
});

describe('organizationRolesFromCompanies (AUT-146)', () => {
  it("pairs each ACTIVE company's organization with the user's role in it", () => {
    assert.deepEqual(
      organizationRolesFromCompanies([
        { status: 'ACTIVE', organization: { id: 'org-1' }, memberRole: 'OWNER' },
        { status: 'ACTIVE', organization: { id: 'org-2' }, memberRole: 'STAFF' },
        { status: 'PENDING_REVIEW', organization: { id: 'org-3' }, memberRole: 'OWNER' },
        { status: 'ACTIVE', organization: null, memberRole: 'OWNER' },
      ]),
      [
        { organizationId: 'org-1', role: 'OWNER' },
        { organizationId: 'org-2', role: 'STAFF' },
      ],
    );
  });

  it('leaves out a company with a missing or unknown role instead of guessing', () => {
    assert.deepEqual(
      organizationRolesFromCompanies({
        data: [
          { status: 'ACTIVE', organization: { id: 'org-1' } },
          { status: 'ACTIVE', organization: { id: 'org-2' }, memberRole: 'owner' },
          { status: 'ACTIVE', organization: { id: 'org-3' }, memberRole: 'ADMIN' },
          { status: 'ACTIVE', organization: { id: 'org-4' }, memberRole: 'MANAGER' },
        ],
      }),
      [{ organizationId: 'org-4', role: 'MANAGER' }],
    );
  });

  it('the resolver returns ids and roles together', async () => {
    const resolve = createMembershipResolver(async () => [
      { status: 'ACTIVE', organization: { id: 'org-1' }, memberRole: 'MANAGER' },
    ]);
    assert.deepEqual(await resolve('user-1', 'Bearer a'), {
      ids: ['org-1'],
      roles: [{ organizationId: 'org-1', role: 'MANAGER' }],
    });
  });
});

describe('src/authz copy', () => {
  it('is an unedited copy of packages/authz (run scripts/sync-authz.sh to update)', () => {
    const content = readFileSync(join(__dirname, '../authz/authz.ts'), 'utf8');
    assert.equal(authzCopyIsIntact(content), true);
  });
});
