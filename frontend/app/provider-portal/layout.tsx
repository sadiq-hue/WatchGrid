import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function ProviderPortalLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['security_provider']}>{children}</AccessGuard>
}
