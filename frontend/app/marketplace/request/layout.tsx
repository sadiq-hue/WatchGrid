import type { ReactNode } from 'react'
import { AccessGuard } from '@/auth/AccessGuard'

export default function MarketplaceRequestLayout({ children }: { children: ReactNode }) {
  return <AccessGuard>{children}</AccessGuard>
}
