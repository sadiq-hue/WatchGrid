import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function CommandLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['internal', 'intelligence_customer', 'security_provider']} requireActive>{children}</AccessGuard>
}
