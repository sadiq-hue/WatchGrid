'use client'

import Link from 'next/link'
import { ArrowRight, BadgeCheck, Building2, CheckCircle2, Clock3, FileCheck2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { getMembershipForTypes } from '@/auth/access'
import { SignOutButton } from '@/auth/SignOutButton'

export default function CommandAccessPage() {
  const { user, memberships } = useAuth()
  const membership = getMembershipForTypes(memberships, ['intelligence_customer', 'security_provider'])
  const approved = membership?.organization_status === 'active'

  return (
    <main className="command-access-page">
      <header className="command-access-nav">
        <Link href="/" className="command-access-brand"><span>WG</span><div><strong>WATCHGRID</strong><small>Security intelligence access</small></div></Link>
        <SignOutButton />
      </header>

      <section className="command-access-hero">
        <div className="command-access-grid" />
        <div className={`command-access-status-icon ${approved ? 'approved' : ''}`}>{approved ? <BadgeCheck /> : <Clock3 />}</div>
        <span>Command room access</span>
        <h1>{approved ? 'Your organization is approved.' : 'Your access review is underway.'}</h1>
        <p>{approved
          ? 'Your organization has an active security-intelligence membership and can enter the WatchGrid command room.'
          : 'Security intelligence access is reviewed separately from normal account creation. WatchGrid will verify your organization, intended use, and access scope before activation.'}</p>
        {approved
          ? <Link href="/command" className="command-access-primary">Enter command room <ArrowRight /></Link>
          : <div className="command-access-reference"><span>Organization</span><strong>{membership?.legal_name}</strong><span>Account</span><strong>{user?.email}</strong><span>Status</span><strong>{membership?.organization_status ?? 'pending'}</strong></div>}
      </section>

      <section className="command-access-body">
        <div className="command-access-steps">
          <article className="complete"><div><CheckCircle2 /></div><span>01</span><h2>Account created</h2><p>Your identity and organization membership have been securely registered.</p></article>
          <article className={approved ? 'complete' : 'current'}><div>{approved ? <CheckCircle2 /> : <Building2 />}</div><span>02</span><h2>Organization review</h2><p>Legal identity, business role, and security-intelligence use case are reviewed.</p></article>
          <article className={approved ? 'complete' : ''}><div>{approved ? <CheckCircle2 /> : <FileCheck2 />}</div><span>03</span><h2>Scope confirmation</h2><p>Approved feeds, geographic coverage, retention, and user permissions are confirmed.</p></article>
          <article className={approved ? 'complete' : ''}><div>{approved ? <CheckCircle2 /> : <LockKeyhole />}</div><span>04</span><h2>Command activation</h2><p>Authorized users receive command-room access under the approved organization scope.</p></article>
        </div>

        <aside className="command-access-boundary">
          <ShieldCheck />
          <div><span>Authority boundary</span><h2>Account creation does not grant intelligence access.</h2><p>WatchGrid is an independent technology company. Access approval does not represent a government clearance or guarantee availability of restricted third-party feeds.</p></div>
        </aside>

        <div className="command-access-alternatives">
          <div><span>Available while review is pending</span><h2>Continue using public WatchGrid services</h2></div>
          <div><Link href="/marketplace">Browse marketplace <ArrowRight /></Link><Link href="/developers/docs">Review developer documentation <ArrowRight /></Link></div>
        </div>
      </section>
    </main>
  )
}
