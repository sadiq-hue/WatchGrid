import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function CommandAccessLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['intelligence_customer']}>{children}</AccessGuard>
}
