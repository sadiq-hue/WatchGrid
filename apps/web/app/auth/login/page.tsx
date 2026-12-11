'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { getDefaultPortalRoute, getPostAuthRoute } from '@/auth/access'
import { apiRequest, ApiClientError } from '@/lib/api'

export default function LoginPage() {
  const router = useRouter()
  const { login, authenticated, loading: sessionLoading, memberships } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [recoverySent, setRecoverySent] = useState(false)

  useEffect(() => {
    if (!sessionLoading && authenticated) router.replace(getDefaultPortalRoute(memberships))
  }, [authenticated, memberships, router, sessionLoading])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email address and password.')
      return
    }

    setLoading(true)
    try {
      const session = await login(email.trim(), password)
      const requestedPath = new URLSearchParams(window.location.search).get('returnTo')
      router.replace(getPostAuthRoute(session.memberships, requestedPath))
    } catch (loginError) {
      setError(loginError instanceof ApiClientError ? loginError.message : 'Unable to sign in to WatchGrid.')
    } finally {
      setLoading(false)
    }
  }

  async function handleRecovery(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    if (!email.trim()) {
      setError('Enter the email address associated with your account.')
      return
    }
    setLoading(true)
    try {
      await apiRequest('/api/v1/auth/password/forgot', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      })
      setRecoverySent(true)
    } catch (recoveryError) {
      setError(recoveryError instanceof ApiClientError ? recoveryError.message : 'Unable to start password recovery.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="watchgrid-login">
      <section className="watchgrid-login-story">
        <div className="watchgrid-login-grid" />
        <Link href="/" className="watchgrid-login-brand"><span>WG</span><div><strong>WATCHGRID</strong><small>Security infrastructure & services</small></div></Link>

        <div className="watchgrid-login-story-copy">
          <span className="watchgrid-login-eyebrow"><ShieldCheck /> One secure identity</span>
          <h1>Your organization.<br /><em>The right workspace.</em></h1>
          <p>Sign in once. WatchGrid routes you to the services, operations, intelligence, or developer environment authorized for your organization.</p>

          <div className="watchgrid-login-destinations">
            <article><Building2 /><div><strong>Enterprise operations</strong><span>Sites, procurement, assignments, reports, and billing.</span></div></article>
            <article><BadgeCheck /><div><strong>Security provider operations</strong><span>Services, quotations, personnel, and delivery.</span></div></article>
            <article><LockKeyhole /><div><strong>Intelligence access</strong><span>Restricted command tools for separately authorized teams.</span></div></article>
          </div>
        </div>

        <div className="watchgrid-login-boundary"><BadgeCheck /><span>Organization-aware access controls</span><i /><span>HTTP-only session security</span></div>
      </section>

      <section className="watchgrid-login-panel">
        <div className="watchgrid-login-form-wrap">
          <Link href="/" className="watchgrid-login-back"><ArrowLeft /> Return to WatchGrid</Link>
          <div className="watchgrid-login-heading">
            <span>{recoveryMode ? 'Account recovery' : 'Secure account access'}</span>
            <h2>{recoveryMode ? 'Reset your password' : 'Sign in to WatchGrid'}</h2>
            <p>{recoveryMode ? 'Enter your account email. If it exists, WatchGrid will start the secure reset process.' : 'Use your organization credentials. Your workspace is selected automatically after authentication.'}</p>
          </div>

          {error && <div className="watchgrid-login-error" role="alert"><AlertCircle /><span>{error}</span></div>}

          {recoverySent ? (
            <div className="watchgrid-login-recovery-success"><CheckCircle2 /><h3>Recovery request accepted</h3><p>Check your registered email for the next step. For security, WatchGrid does not confirm whether an address exists.</p><button onClick={() => { setRecoveryMode(false); setRecoverySent(false) }}>Return to sign in</button></div>
          ) : <form onSubmit={recoveryMode ? handleRecovery : handleSubmit} className="watchgrid-login-form" noValidate>
            <div className="watchgrid-login-field">
              <label htmlFor="login-email">Email address</label>
              <div><Mail /><input id="login-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@organization.com" autoComplete="email" disabled={loading} required /></div>
            </div>

            {!recoveryMode && <div className="watchgrid-login-field">
              <div className="watchgrid-login-label-row"><label htmlFor="login-password">Password</label><button type="button" onClick={() => { setRecoveryMode(true); setError(null) }}>Forgot password?</button></div>
              <div><KeyRound /><input id="login-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" disabled={loading} required /><button type="button" className="watchgrid-login-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff /> : <Eye />}</button></div>
            </div>}

            <button type="submit" className="watchgrid-login-submit" disabled={loading || sessionLoading}>
              {loading ? <><Loader2 className="spin" /> {recoveryMode ? 'Submitting...' : 'Authenticating...'}</> : <>{recoveryMode ? 'Send recovery instructions' : 'Continue to your workspace'} <ArrowRight /></>}
            </button>
            {recoveryMode && <button type="button" className="watchgrid-login-cancel" onClick={() => { setRecoveryMode(false); setError(null) }}>Return to sign in</button>}
          </form>}

          <div className="watchgrid-login-divider"><span>New to WatchGrid?</span></div>
          <Link href="/auth/create" className="watchgrid-login-create"><UserRound /> Create an account <ArrowRight /></Link>

          <div className="watchgrid-login-assurance">
            <CheckCircle2 />
            <p><strong>Access follows your organization.</strong> Marketplace browsing remains public; protected portal functions require an authenticated membership.</p>
          </div>
        </div>

        <footer className="watchgrid-login-footer"><span>Independent Kenyan technology company</span><div><span>Secure organizational access</span><span>Kenya & East Africa</span></div></footer>
      </section>
    </main>
  )
}
