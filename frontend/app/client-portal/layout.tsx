import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function ClientPortalLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['individual']}>{children}</AccessGuard>
}
