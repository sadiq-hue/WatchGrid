import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function DeveloperUsageLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['data_partner', 'internal']}>{children}</AccessGuard>
}
