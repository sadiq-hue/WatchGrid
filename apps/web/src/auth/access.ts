import type { Membership } from './AuthProvider'

export type OrganizationType = 'individual' | 'enterprise' | 'security_provider' | 'data_partner' | 'intelligence_customer' | 'internal'

const portalPriority: Array<{ type: OrganizationType; path: string }> = [
  { type: 'security_provider', path: '/provider-portal' },
  { type: 'enterprise', path: '/enterprise-portal' },
  { type: 'data_partner', path: '/developers' },
  { type: 'individual', path: '/client-portal' },
]

export function getDefaultPortalRoute(memberships: Membership[]) {
  const activeMemberships = memberships.filter((membership) => membership.organization_status !== 'closed')
  const internalMembership = activeMemberships.find((membership) => membership.organization_type === 'internal' && membership.organization_status === 'active')
  if (internalMembership) {
    const canReviewOrganizations = internalMembership.role === 'owner'
      || internalMembership.role === 'admin'
      || internalMembership.permissions.includes('organizations:review')
      || internalMembership.permissions.includes('organization:*')
    return canReviewOrganizations ? '/admin' : '/command'
  }
  const intelligenceMembership = activeMemberships.find((membership) => ['intelligence_customer', 'security_provider'].includes(membership.organization_type))
  if (intelligenceMembership) return intelligenceMembership.organization_status === 'active' ? '/command' : '/command-access'

  for (const portal of portalPriority) {
    if (activeMemberships.some((membership) => membership.organization_type === portal.type)) return portal.path
  }
  return '/marketplace'
}

export function hasActiveOrganizationType(memberships: Membership[], allowedTypes: OrganizationType[]) {
  return memberships.some((membership) =>
    membership.organization_status === 'active' && allowedTypes.includes(membership.organization_type as OrganizationType),
  )
}

export function hasOrganizationType(memberships: Membership[], allowedTypes: OrganizationType[]) {
  return memberships.some((membership) =>
    membership.organization_status !== 'closed' && allowedTypes.includes(membership.organization_type as OrganizationType),
  )
}

export function getMembershipForTypes(memberships: Membership[], allowedTypes: OrganizationType[]) {
  return memberships.find((membership) =>
    membership.organization_status !== 'closed' && allowedTypes.includes(membership.organization_type as OrganizationType),
  )
}

const protectedRoutes: Array<{ prefix: string; types?: OrganizationType[]; activeOnly?: boolean }> = [
  { prefix: '/command-access', types: ['intelligence_customer', 'security_provider'] },
  { prefix: '/command', types: ['internal', 'intelligence_customer', 'security_provider'], activeOnly: true },
  { prefix: '/access-reviews', types: ['internal'], activeOnly: true },
  { prefix: '/enterprise-portal', types: ['enterprise'] },
  { prefix: '/provider-portal', types: ['security_provider'] },
  { prefix: '/client-portal', types: ['individual'] },
  { prefix: '/developers/keys', types: ['data_partner', 'internal'] },
  { prefix: '/developers/usage', types: ['data_partner', 'internal'] },
  { prefix: '/developers/webhooks', types: ['data_partner', 'internal'] },
  { prefix: '/marketplace/request' },
]

export function canAccessRoute(path: string, memberships: Membership[]) {
  const rule = protectedRoutes.find((candidate) => path.startsWith(candidate.prefix))
  if (!rule) return false
  if (!rule.types) return memberships.length > 0
  return rule.activeOnly ? hasActiveOrganizationType(memberships, rule.types) : hasOrganizationType(memberships, rule.types)
}

export function getPostAuthRoute(memberships: Membership[], requestedPath?: string | null) {
  if (requestedPath?.startsWith('/') && !requestedPath.startsWith('//') && canAccessRoute(requestedPath, memberships)) {
    return requestedPath
  }
  return getDefaultPortalRoute(memberships)
}
