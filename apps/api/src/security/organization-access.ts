import type { FastifyInstance, FastifyRequest } from 'fastify'
import { queryOne } from '../database.js'
import { ApiError } from '../errors.js'
import { hasPermission, organizationRoles, type OrganizationRole } from './permissions.js'

export interface Membership {
  organizationId: string
  organizationType: 'individual' | 'enterprise' | 'security_provider' | 'data_partner' | 'intelligence_customer' | 'internal'
  organizationStatus: 'pending' | 'active' | 'suspended' | 'closed'
  role: OrganizationRole
  permissions: string[]
}

export async function getMembership(app: FastifyInstance, userId: string, organizationId: string) {
  return queryOne<{
    organization_id: string
    organization_type: Membership['organizationType']
    organization_status: Membership['organizationStatus']
    role: OrganizationRole
    permissions: string[]
  }>(app.database, `
    SELECT m.organization_id, o.organization_type, o.status AS organization_status,
      m.role, m.permissions
    FROM core.organization_memberships m
    JOIN core.organizations o ON o.id = m.organization_id
    WHERE m.user_id = $1 AND m.organization_id = $2 AND m.status = 'active'
  `, [userId, organizationId])
}

export async function requireOrganizationPermission(
  app: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  permission: string,
) {
  const membership = await getMembership(app, request.currentUser!.id, organizationId)
  if (!membership || !organizationRoles.includes(membership.role)) {
    throw new ApiError(403, 'forbidden', 'You do not have access to this organization')
  }
  if (!hasPermission(membership.role, membership.permissions, permission)) {
    throw new ApiError(403, 'forbidden', 'You do not have permission to perform this action')
  }
  return membership
}

export async function requireInternalPermission(
  app: FastifyInstance,
  request: FastifyRequest,
  permission: string,
) {
  const membership = await queryOne<{ role: OrganizationRole; permissions: string[] }>(app.database, `
    SELECT m.role, m.permissions
    FROM core.organization_memberships m
    JOIN core.organizations o ON o.id = m.organization_id
    WHERE m.user_id = $1 AND m.status = 'active' AND o.organization_type = 'internal' AND o.status = 'active'
    LIMIT 1
  `, [request.currentUser!.id])
  if (!membership || !hasPermission(membership.role, membership.permissions, permission)) {
    throw new ApiError(403, 'forbidden', 'Internal platform permission is required')
  }
  return membership
}
