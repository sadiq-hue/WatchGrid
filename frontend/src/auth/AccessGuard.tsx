'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { useAuth } from './AuthProvider'
import { getDefaultPortalRoute, hasActiveOrganizationType, hasOrganizationType, type OrganizationType } from './access'

export function AccessGuard({
  children,
  allowedOrganizationTypes,
  requireActive = false,
}: {
  children: ReactNode
  allowedOrganizationTypes?: OrganizationType[]
  requireActive?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { authenticated, loading, memberships } = useAuth()
  const authorized = authenticated && (
    !allowedOrganizationTypes || (requireActive
      ? hasActiveOrganizationType(memberships, allowedOrganizationTypes)
      : hasOrganizationType(memberships, allowedOrganizationTypes))
  )

  useEffect(() => {
    if (loading) return
    if (!authenticated) {
      router.replace(`/auth/login?returnTo=${encodeURIComponent(pathname)}`)
      return
    }
    if (!authorized) router.replace(getDefaultPortalRoute(memberships))
  }, [authenticated, authorized, loading, memberships, pathname, router])

  if (loading || !authorized) {
    return (
      <main className="portal-access-loading">
        <RefreshCw className="spin" aria-label="Checking portal access" />
        <p>Checking organization access...</p>
      </main>
    )
  }

  return children
}
