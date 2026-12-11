import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['internal']} requireActive>{children}</AccessGuard>
}
