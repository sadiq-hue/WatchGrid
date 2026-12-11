'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiRequest } from '@/lib/api'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  status: string
}

export interface Membership {
  organization_id: string
  legal_name: string
  organization_type: string
  organization_status: string
  role: string
  permissions: string[]
}

interface RegisterInput {
  email: string
  password: string
  fullName: string
  phone?: string
  organizationName: string
  organizationType: 'individual' | 'enterprise' | 'security_provider' | 'data_partner' | 'intelligence_customer'
  intendedUse?: string
  requestedAccessScope?: string[]
}

interface AuthContextValue {
  user: AuthUser | null
  memberships: Membership[]
  accessToken: string | null
  loading: boolean
  authenticated: boolean
  login(email: string, password: string): Promise<MeResponse>
  register(input: RegisterInput): Promise<MeResponse>
  logout(): Promise<void>
  refresh(): Promise<boolean>
}

interface TokenResponse {
  accessToken: string
}

interface MeResponse {
  user: AuthUser
  memberships: Membership[]
}

const AuthContext = createContext<AuthContextValue | null>(null)
let pendingRefresh: Promise<TokenResponse> | null = null

function requestRefresh() {
  pendingRefresh ??= apiRequest<TokenResponse>('/api/v1/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({}),
  }).finally(() => {
    pendingRefresh = null
  })
  return pendingRefresh
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadSession(token: string) {
    const session = await apiRequest<MeResponse>('/api/v1/auth/me', {}, token)
    setAccessToken(token)
    setUser(session.user)
    setMemberships(session.memberships)
    return session
  }

  async function refresh() {
    try {
      const tokens = await requestRefresh()
      await loadSession(tokens.accessToken)
      return true
    } catch {
      setAccessToken(null)
      setUser(null)
      setMemberships([])
      return false
    }
  }

  useEffect(() => {
    void refresh().finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!accessToken) return
    const claims = JSON.parse(atob(accessToken.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))) as { exp: number }
    const timer = setTimeout(() => void refresh(), Math.max(1_000, claims.exp * 1_000 - Date.now() - 60_000))
    return () => clearTimeout(timer)
  }, [accessToken])

  async function login(email: string, password: string) {
    const tokens = await apiRequest<TokenResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    return loadSession(tokens.accessToken)
  }

  async function register(input: RegisterInput) {
    const tokens = await apiRequest<TokenResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return loadSession(tokens.accessToken)
  }

  async function logout() {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({}) })
    } finally {
      setAccessToken(null)
      setUser(null)
      setMemberships([])
    }
  }

  return (
    <AuthContext.Provider value={{
      user,
      memberships,
      accessToken,
      loading,
      authenticated: Boolean(user && accessToken),
      login,
      register,
      logout,
      refresh,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
