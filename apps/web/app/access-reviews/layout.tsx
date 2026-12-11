import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function AccessReviewsLayout({ children }: { children: ReactNode }) {
  return <AccessGuard allowedOrganizationTypes={['internal']} requireActive>{children}</AccessGuard>
}
