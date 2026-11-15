// backend/src/features/roles/router.ts
// Canonical Roles & Capabilities Catalog (/api/v2/roles)

import { Hono } from 'hono';
import type { Env } from '../../types/env';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { CANONICAL_ROLES } from '../../database/schema/users';

export const rolesRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

rolesRouter.use('*', authMiddleware);

export const ROLE_DEFINITIONS = [
  {
    role: 'SUPER_ADMIN',
    name: 'System Super Administrator',
    scope: 'NATIONAL',
    description:
      'Nationwide electoral administration authority. Sole role authorized to edit or correct submitted electoral results (Rule A).',
    permissions: [
      'users:manage_all',
      'assignments:manage_all',
      'geography:manage',
      'elections:manage',
      'results:view_national',
      'results:modify_submitted', // EXCLUSIVE TO SUPER_ADMIN
      'audit:view_tamper_log',
    ],
    canEditResults: true,
  },
  {
    role: 'STATE_ADMIN',
    name: 'State Resident Electoral Administrator',
    scope: 'STATE',
    description:
      'State-level administrative oversight. Can provision LGA Admins, Ward Supervisors, and Election Officers within assigned state. Cannot edit submitted results.',
    permissions: [
      'users:manage_state',
      'assignments:manage_state',
      'results:view_state',
      'collation:monitor_state',
    ],
    canEditResults: false,
  },
  {
    role: 'LGA_ADMIN',
    name: 'LGA Electoral Officer Administrator',
    scope: 'LGA',
    description:
      'Local Government Area coordination. Can provision Ward Supervisors and Election Officers within assigned LGA. Cannot edit submitted results.',
    permissions: [
      'users:manage_lga',
      'assignments:manage_lga',
      'results:view_lga',
      'collation:monitor_lga',
    ],
    canEditResults: false,
  },
  {
    role: 'WARD_SUPERVISOR',
    name: 'Ward Supervisory Presiding Officer',
    scope: 'WARD',
    description:
      'Registration Area / Ward supervisory oversight. Monitors submissions across assigned polling units. Cannot edit submitted results.',
    permissions: [
      'results:view_ward',
      'submissions:verify_ward',
    ],
    canEditResults: false,
  },
  {
    role: 'ELECTION_OFFICER',
    name: 'Polling Unit Presiding Officer',
    scope: 'POLLING_UNIT',
    description:
      'Frontline polling unit official. Submits election results and EC8A evidence photos. Cannot edit results once submitted.',
    permissions: [
      'results:submit_assigned_pu',
      'evidence:upload_assigned_pu',
      'results:view_assigned_pu',
    ],
    canEditResults: false,
  },
];

rolesRouter.get('/', async (c) => {
  return c.json({
    success: true,
    canonicalRoles: CANONICAL_ROLES,
    ruleANote: 'Authoritative Business Rule A: Only SUPER_ADMIN accounts are permitted to modify submitted results.',
    roles: ROLE_DEFINITIONS,
  });
});
