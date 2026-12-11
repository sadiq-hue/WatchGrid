export const organizationRoles = [
  'owner',
  'admin',
  'analyst',
  'operator',
  'procurement',
  'provider_manager',
  'developer',
  'viewer',
  'supervisor',
  'integrations_admin',
  'tenant_admin',
  'auditor',
] as const

export type OrganizationRole = (typeof organizationRoles)[number]

const rolePermissions: Record<OrganizationRole, readonly string[]> = {
  owner: ['organization:*'],
  admin: ['organization:read', 'organization:manage', 'organizations:review', 'members:manage', 'access_requests:review', 'intelligence:read', 'intelligence:manage', 'incidents:operate', 'integrations:read', 'integrations:manage', 'cases:read', 'cases:manage', 'subscriptions:read', 'subscriptions:manage', 'notifications:read', 'notifications:manage', 'notifications:send', 'playbooks:read', 'playbooks:manage', 'playbooks:execute', 'playbooks:approve'],
  analyst: ['organization:read', 'intelligence:read', 'intelligence:review', 'incidents:operate', 'access_requests:review', 'cases:read', 'cases:manage', 'notifications:read', 'notifications:send'],
  operator: ['organization:read', 'intelligence:read', 'incidents:operate', 'assignments:operate', 'cases:read', 'notifications:read'],
  procurement: ['organization:read', 'requests:manage', 'quotations:manage'],
  provider_manager: ['organization:read', 'provider:manage', 'listings:manage'],
  developer: ['organization:read', 'intelligence:read', 'integrations:read', 'integrations:manage', 'api_keys:manage', 'webhooks:manage', 'subscriptions:read', 'subscriptions:manage', 'notifications:read', 'notifications:manage', 'notifications:send', 'playbooks:read', 'playbooks:manage', 'playbooks:execute'],
  viewer: ['organization:read', 'intelligence:read'],
  supervisor: ['organization:read', 'intelligence:read', 'intelligence:review', 'incidents:operate', 'assignments:operate', 'access_requests:review', 'cases:read', 'cases:manage', 'subscriptions:read', 'notifications:read', 'notifications:send', 'notifications:manage', 'playbooks:read', 'playbooks:approve'],
  integrations_admin: ['organization:read', 'intelligence:read', 'integrations:read', 'integrations:manage', 'api_keys:manage', 'webhooks:manage', 'subscriptions:read', 'subscriptions:manage', 'notifications:read', 'notifications:manage', 'notifications:send', 'playbooks:read', 'playbooks:manage', 'playbooks:execute'],
  tenant_admin: ['organization:read', 'organization:manage', 'members:manage', 'access_requests:review', 'intelligence:read', 'intelligence:manage', 'incidents:operate', 'cases:read', 'cases:manage', 'subscriptions:read', 'subscriptions:manage', 'integrations:read', 'integrations:manage', 'notifications:read', 'notifications:manage', 'notifications:send', 'playbooks:read', 'playbooks:manage', 'playbooks:execute', 'playbooks:approve'],
  auditor: ['organization:read', 'intelligence:read', 'audit:read', 'cases:read', 'subscriptions:read', 'notifications:read', 'integrations:read', 'playbooks:read'],
}

export function hasPermission(role: OrganizationRole, explicitPermissions: string[], permission: string): boolean {
  const permissions = [...rolePermissions[role], ...explicitPermissions]
  return permissions.includes('organization:*') || permissions.includes(permission) || permissions.some((p) => p.endsWith(':*') && permission.startsWith(p.slice(0, -1)))
}

// ABAC attribute evaluation
export interface AbacContext {
  tenantId: string
  userId: string
  role: OrganizationRole
  permissions: string[]
  attributes?: Record<string, unknown>
}

export function evaluateAbac(context: AbacContext, action: string, resource: { type: string; attributes?: Record<string, unknown> }): boolean {
  // Base RBAC check
  if (!hasPermission(context.role, context.permissions, action)) return false
  // Tenant isolation: resource must belong to same tenant
  if (resource.attributes?.tenantId && resource.attributes.tenantId !== context.tenantId) return false
  // Feed entitlement check
  if (resource.attributes?.requiredFeed && Array.isArray(context.attributes?.feedEntitlements)) {
    if (!context.attributes.feedEntitlements.includes(resource.attributes.requiredFeed)) return false
  }
  // Geography check
  if (resource.attributes?.region && Array.isArray(context.attributes?.allowedRegions)) {
    if (!context.attributes.allowedRegions.includes(resource.attributes.region)) return false
  }
  // Classification check
  if (resource.attributes?.classification && Array.isArray(context.attributes?.clearanceLevels)) {
    const levels = ['public', 'internal', 'restricted', 'confidential']
    const userLevel = Math.max(...context.attributes.clearanceLevels.map((l: string) => levels.indexOf(l)))
    const resourceLevel = levels.indexOf(resource.attributes.classification as string)
    if (resourceLevel > userLevel) return false
  }
  return true
}
