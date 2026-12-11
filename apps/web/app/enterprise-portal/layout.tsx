import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function EnterprisePortalLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['enterprise']}>{children}</AccessGuard>
}
