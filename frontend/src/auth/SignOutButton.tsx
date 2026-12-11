'use client'

import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { useAuth } from './AuthProvider'

export function SignOutButton({ icon = true }: { icon?: boolean }) {
  const router = useRouter()
  const { logout } = useAuth()

  async function signOut() {
    await logout()
    router.replace('/auth/login')
  }

  return <button type="button" className="button button-ghost" onClick={signOut}>{icon && <LogOut />} Sign Out</button>
}
