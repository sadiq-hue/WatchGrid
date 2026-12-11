'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, ArrowRight, Building2, CheckCircle, Eye, EyeOff, Loader2, Lock, Mail, Phone, Shield, User } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { ApiClientError } from '@/lib/api'
import { getDefaultPortalRoute } from '@/auth/access'

const organizationTypes = [
  { value: 'individual', label: 'Individual Professional' },
  { value: 'security_provider', label: 'Private Security Provider' },
  { value: 'enterprise', label: 'Enterprise / Corporate Team' },
  { value: 'data_partner', label: 'Data or Technology Partner' },
  { value: 'intelligence_customer', label: 'Security Intelligence / Command Room' },
] as const

type OrganizationType = (typeof organizationTypes)[number]['value']

export default function CreateAccountPage() {
  const router = useRouter()
  const { register } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState(false)
  const [destination, setDestination] = useState('/marketplace')
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    organizationName: '',
    organizationType: 'individual' as OrganizationType,
    intendedUse: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function validate() {
    const nextErrors: Record<string, string> = {}
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.email = 'Enter a valid email address'
    if (form.phone.trim().length < 7) nextErrors.phone = 'Enter a valid phone number'
    if (form.organizationName.trim().length < 2) nextErrors.organizationName = 'Enter an organization name'
    if (form.organizationType === 'intelligence_customer' && form.intendedUse.trim().length < 20) nextErrors.intendedUse = 'Describe the intended security intelligence use in at least 20 characters'
    if (form.password.length < 12) nextErrors.password = 'Password must contain at least 12 characters'
    if (form.password !== form.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match'
    if (!form.agreeTerms) nextErrors.agreeTerms = 'You must accept the account terms'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    if (!validate()) return

    setLoading(true)
    try {
      const session = await register({
        email: form.email,
        password: form.password,
        fullName: form.fullName,
        phone: form.phone,
        organizationName: form.organizationName,
        organizationType: form.organizationType,
        intendedUse: form.intendedUse || undefined,
        requestedAccessScope: form.organizationType === 'intelligence_customer' ? ['command_room'] : undefined,
      })
      const portal = getDefaultPortalRoute(session.memberships)
      setDestination(portal)
      setCreated(true)
      setTimeout(() => router.replace(portal), 900)
    } catch (registrationError) {
      setError(registrationError instanceof ApiClientError ? registrationError.message : 'Unable to create account')
    } finally {
      setLoading(false)
    }
  }

  if (created) {
    return (
      <main className="auth-shell">
        <div className="auth-container">
          <div className="auth-brand">
            <span className="auth-logo">WATCHGRID</span>
            <span className="auth-badge">SECURE INTEL NODE // KE-EAC</span>
          </div>
          <div className="auth-card success-card">
            <div className="success-icon"><CheckCircle size={48} /></div>
            <h1>Account Created</h1>
            <p>Your account is authenticated. Redirecting to the correct organization portal.</p>
            <div className="success-actions">
              <Link href={destination} className="button button-primary">Continue <ArrowRight /></Link>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="auth-shell">
      <div className="auth-container auth-container-wide">
        <div className="auth-brand">
          <span className="auth-logo">WATCHGRID</span>
          <span className="auth-badge">SECURE INTEL NODE // KE-EAC</span>
        </div>

        <div className="auth-card account-create-card">
          <header className="auth-header">
            <h1>Create WatchGrid Account</h1>
            <p>Create your identity and organization workspace. Provider and enterprise organizations remain subject to verification.</p>
          </header>

          {error && <div className="auth-alert error"><AlertCircle /><span>{error}</span></div>}

          <form onSubmit={handleSubmit} className="auth-form account-create-form" noValidate>
            <div className="form-field">
              <label htmlFor="fullName">Full name <span className="required">*</span></label>
              <div className="input-wrapper">
                <User />
                <input id="fullName" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="Jane Kamau" autoComplete="name" required disabled={loading} aria-invalid={Boolean(errors.fullName)} />
              </div>
              {errors.fullName && <span className="field-error">{errors.fullName}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="email">Email address <span className="required">*</span></label>
              <div className="input-wrapper">
                <Mail />
                <input id="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="jane@organization.com" autoComplete="email" required disabled={loading} aria-invalid={Boolean(errors.email)} />
              </div>
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="phone">Phone number <span className="required">*</span></label>
              <div className="input-wrapper">
                <Phone />
                <input id="phone" type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+254 700 000 000" autoComplete="tel" inputMode="tel" required disabled={loading} aria-invalid={Boolean(errors.phone)} />
              </div>
              {errors.phone && <span className="field-error">{errors.phone}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="organizationName">Organization name <span className="required">*</span></label>
              <div className="input-wrapper">
                <Building2 />
                <input id="organizationName" value={form.organizationName} onChange={(event) => setForm({ ...form, organizationName: event.target.value })} placeholder="Organization or independent practice" autoComplete="organization" required disabled={loading} aria-invalid={Boolean(errors.organizationName)} />
              </div>
              {errors.organizationName && <span className="field-error">{errors.organizationName}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="organizationType">Organization type <span className="required">*</span></label>
              <div className="input-wrapper">
                <Shield />
                <select id="organizationType" value={form.organizationType} onChange={(event) => setForm({ ...form, organizationType: event.target.value as OrganizationType })} disabled={loading}>
                  {organizationTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </div>
            </div>

            {form.organizationType === 'intelligence_customer' && (
              <div className="form-field account-form-wide">
                <label htmlFor="intendedUse">Intended security intelligence use <span className="required">*</span></label>
                <textarea id="intendedUse" value={form.intendedUse} onChange={(event) => setForm({ ...form, intendedUse: event.target.value })} placeholder="Describe your operational use case, geographic scope, users, and the decisions this intelligence will support." rows={4} required disabled={loading} aria-invalid={Boolean(errors.intendedUse)} />
                {errors.intendedUse && <span className="field-error">{errors.intendedUse}</span>}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="password">Password <span className="required">*</span></label>
              <div className="input-wrapper">
                <Lock />
                <input id="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Minimum 12 characters" autoComplete="new-password" required disabled={loading} aria-invalid={Boolean(errors.password)} />
                <button type="button" className="toggle-password" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.password && <span className="field-error">{errors.password}</span>}
              <p className="field-hint">Use at least 12 characters.</p>
            </div>

            <div className="form-field">
              <label htmlFor="confirmPassword">Confirm password <span className="required">*</span></label>
              <div className="input-wrapper">
                <Lock />
                <input id="confirmPassword" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} placeholder="Repeat your password" autoComplete="new-password" required disabled={loading} aria-invalid={Boolean(errors.confirmPassword)} />
              </div>
              {errors.confirmPassword && <span className="field-error">{errors.confirmPassword}</span>}
            </div>

            <div className="form-field checkbox-field account-form-wide">
              <label className="checkbox-label">
                <input type="checkbox" checked={form.agreeTerms} onChange={(event) => setForm({ ...form, agreeTerms: event.target.checked })} required />
                <span className="checkbox-custom" />
                <span>I agree to the account terms and acknowledge that access to restricted feeds depends on organization verification.</span>
              </label>
              {errors.agreeTerms && <span className="field-error">{errors.agreeTerms}</span>}
            </div>

            <button type="submit" className="auth-submit account-form-wide" disabled={loading}>
              {loading ? <Loader2 className="spin" /> : <>Create account <ArrowRight /></>}
            </button>
          </form>

          <footer className="auth-footer">
            <Link href="/auth/login" className="auth-link">Already have an account? Sign in <ArrowRight /></Link>
            <Link href="/" className="auth-link back-link"><ArrowRight /> Return to landing</Link>
          </footer>
        </div>

        <div className="auth-notice">
          <span>Independent Kenyan security technology company</span>
          <span>Authenticated organizational access</span>
        </div>
      </div>
    </main>
  )
}
