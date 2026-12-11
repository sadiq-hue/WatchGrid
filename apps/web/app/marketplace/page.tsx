'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Filter,
  Globe2,
  LoaderCircle,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCheck,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import {
  loadMarketplaceCatalogue,
  type MarketplaceCategory,
  type MarketplaceListing,
  type MarketplaceProvider,
  type MarketplaceStats,
} from '@/marketplace/api'
import { ApiClientError } from '@/lib/api'
import { useAuth } from '@/auth/AuthProvider'
import { getDefaultPortalRoute } from '@/auth/access'

type CatalogueView = 'services' | 'providers'

const categoryIcons: Record<string, typeof ShieldCheck> = {
  UserCheck,
  Users,
  Shield: ShieldCheck,
  Briefcase: BriefcaseBusiness,
  Wrench,
  Zap,
}

const emptyStats: MarketplaceStats = { providers: 0, verifiedProviders: 0, listings: 0, categories: 0 }

const humanize = (value: string) => value.replaceAll('_', ' ')
const formatPrice = (listing: MarketplaceListing) => listing.pricing.basePrice === null
  ? 'Custom quotation'
  : new Intl.NumberFormat('en-KE', { style: 'currency', currency: listing.pricing.currency, maximumFractionDigits: 0 }).format(listing.pricing.basePrice)

export default function MarketplacePage() {
  const { authenticated, memberships } = useAuth()
  const [view, setView] = useState<CatalogueView>('services')
  const [mobileFilters, setMobileFilters] = useState(false)
  const [categories, setCategories] = useState<MarketplaceCategory[]>([])
  const [listings, setListings] = useState<MarketplaceListing[]>([])
  const [providers, setProviders] = useState<MarketplaceProvider[]>([])
  const [stats, setStats] = useState<MarketplaceStats>(emptyStats)
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [location, setLocation] = useState('all')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadMarketplaceCatalogue()
      .then((catalogue) => {
        setCategories(catalogue.categories)
        setListings(catalogue.listings)
        setProviders(catalogue.providers)
        setStats(catalogue.stats)
      })
      .catch((catalogueError) => setError(catalogueError instanceof ApiClientError ? catalogueError.message : 'Unable to load the marketplace.'))
      .finally(() => setLoading(false))
  }, [])

  const locations = useMemo(() => Array.from(new Set([
    ...listings.flatMap((listing) => listing.locations),
    ...providers.flatMap((provider) => provider.serviceAreas),
  ])).sort(), [listings, providers])

  const filteredListings = useMemo(() => listings.filter((listing) => {
    const searchTarget = `${listing.name} ${listing.description} ${listing.provider.companyName} ${listing.category.name}`.toLowerCase()
    return (selectedCategory === 'all' || listing.categoryId === selectedCategory)
      && (location === 'all' || listing.locations.includes(location))
      && (!query.trim() || searchTarget.includes(query.trim().toLowerCase()))
  }), [listings, location, query, selectedCategory])

  const filteredProviders = useMemo(() => providers.filter((provider) => {
    const searchTarget = `${provider.companyName} ${provider.tradingName ?? ''} ${provider.description}`.toLowerCase()
    return (location === 'all' || provider.serviceAreas.includes(location))
      && (!query.trim() || searchTarget.includes(query.trim().toLowerCase()))
  }), [location, providers, query])

  const portalRoute = authenticated ? getDefaultPortalRoute(memberships) : '/auth/login'
  const activeFilters = Number(selectedCategory !== 'all') + Number(location !== 'all') + Number(Boolean(query.trim()))

  function resetFilters() {
    setSelectedCategory('all')
    setLocation('all')
    setQuery('')
  }

  return (
    <main className="services-marketplace">
      <header className="marketplace-nav">
        <Link href="/" className="marketplace-wordmark"><span>WG</span><div><strong>WatchGrid</strong><small>Security services marketplace</small></div></Link>
        <nav aria-label="Marketplace navigation">
          <a href="#catalogue">Browse services</a>
          <button type="button" onClick={() => { setView('providers'); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }) }}>Verified providers</button>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="marketplace-nav-actions">
          <Link href={portalRoute} className="marketplace-account-link">{authenticated ? 'My workspace' : 'Sign in'}</Link>
          <Link href="/marketplace/request" className="marketplace-nav-cta">Request a service <ArrowRight /></Link>
        </div>
      </header>

      <section className="marketplace-hero">
        <div className="marketplace-hero-grid" />
        <div className="marketplace-hero-copy">
          <span className="marketplace-eyebrow"><ShieldCheck /> Verified security partners across East Africa</span>
          <h1>Security services,<br /><em>properly sourced.</em></h1>
          <p>Compare verified providers, understand capabilities, and request the right team for your site, event, or operation.</p>
          <div className="marketplace-hero-search">
            <Search />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guarding, executive protection, CCTV..." aria-label="Search marketplace" />
            <select value={location} onChange={(event) => setLocation(event.target.value)} aria-label="Service location">
              <option value="all">All locations</option>
              {locations.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <button type="button" onClick={() => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' })}>Search <ArrowRight /></button>
          </div>
          <div className="marketplace-popular">
            <span>Popular:</span>
            {categories.slice(0, 4).map((category) => <button key={category.id} onClick={() => { setSelectedCategory(category.id); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }) }}>{category.name}</button>)}
          </div>
        </div>
        <aside className="marketplace-trust-card">
          <div className="marketplace-trust-icon"><BadgeCheck /></div>
          <span>WatchGrid verification</span>
          <h2>Every public provider passes a structured review.</h2>
          <ul>
            <li><CheckCircle2 /> Organization identity</li>
            <li><CheckCircle2 /> Operating licences</li>
            <li><CheckCircle2 /> Personnel capability</li>
            <li><CheckCircle2 /> Insurance evidence</li>
          </ul>
          <small>Verification status and service availability are continuously reviewed.</small>
        </aside>
      </section>

      <section className="marketplace-proof" aria-label="Marketplace statistics">
        <div><strong>{stats.verifiedProviders}</strong><span>Verified providers</span></div>
        <div><strong>{stats.listings}</strong><span>Published services</span></div>
        <div><strong>{stats.categories}</strong><span>Service categories</span></div>
        <div><strong>{locations.length}</strong><span>Coverage locations</span></div>
        <p><BadgeCheck /> Only verified and active providers appear publicly</p>
      </section>

      <section id="catalogue" className="marketplace-catalogue">
        <header className="marketplace-section-heading">
          <div><span>Security services network</span><h2>Find the right operational partner</h2><p>Filter by service type, coverage area, and provider capability.</p></div>
          <div className="marketplace-view-switch" role="tablist" aria-label="Catalogue view">
            <button className={view === 'services' ? 'active' : ''} onClick={() => setView('services')}>Services <b>{filteredListings.length}</b></button>
            <button className={view === 'providers' ? 'active' : ''} onClick={() => setView('providers')}>Providers <b>{filteredProviders.length}</b></button>
          </div>
        </header>

        <button type="button" className="marketplace-mobile-filter" onClick={() => setMobileFilters(true)}><SlidersHorizontal /> Filters {activeFilters > 0 && <b>{activeFilters}</b>}</button>

        <div className="marketplace-catalogue-layout">
          <aside className={`marketplace-filter-panel ${mobileFilters ? 'open' : ''}`}>
            <header><div><Filter /><strong>Filter catalogue</strong></div><button type="button" onClick={() => setMobileFilters(false)} aria-label="Close filters"><X /></button></header>
            <div className="marketplace-filter-group">
              <div className="marketplace-filter-title"><span>Service category</span>{selectedCategory !== 'all' && <button onClick={() => setSelectedCategory('all')}>Clear</button>}</div>
              <label className={selectedCategory === 'all' ? 'selected' : ''}><input type="radio" name="category" checked={selectedCategory === 'all'} onChange={() => setSelectedCategory('all')} /><span>All services</span><b>{listings.length}</b></label>
              {categories.map((category) => {
                const CategoryIcon = categoryIcons[category.icon] ?? ShieldCheck
                const count = listings.filter((listing) => listing.categoryId === category.id).length
                return <label key={category.id} className={selectedCategory === category.id ? 'selected' : ''}><input type="radio" name="category" checked={selectedCategory === category.id} onChange={() => setSelectedCategory(category.id)} /><CategoryIcon /><span>{category.name}</span><b>{count}</b></label>
              })}
            </div>
            <div className="marketplace-filter-group">
              <div className="marketplace-filter-title"><span>Coverage area</span></div>
              <div className="marketplace-select-wrap"><MapPin /><select value={location} onChange={(event) => setLocation(event.target.value)}><option value="all">All locations</option>{locations.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown /></div>
            </div>
            <div className="marketplace-filter-assurance"><BadgeCheck /><div><strong>Verified catalogue</strong><span>Results automatically exclude inactive, suspended, or unpublished providers.</span></div></div>
            {activeFilters > 0 && <button type="button" className="marketplace-reset" onClick={resetFilters}>Reset all filters</button>}
          </aside>

          {mobileFilters && <button className="marketplace-filter-scrim" onClick={() => setMobileFilters(false)} aria-label="Close filters" />}

          <div className="marketplace-results">
            <div className="marketplace-results-toolbar">
              <div><strong>{view === 'services' ? filteredListings.length : filteredProviders.length} results</strong><span>{location === 'all' ? 'Across all available locations' : `Available in ${location}`}</span></div>
              <span className="marketplace-live-indicator"><i /> Live catalogue</span>
            </div>

            {loading && <MarketplaceState icon={LoaderCircle} title="Loading verified services" message="Retrieving the latest provider catalogue." spinning />}
            {error && <MarketplaceState icon={ShieldCheck} title="Catalogue unavailable" message={error} />}
            {!loading && !error && view === 'services' && (
              filteredListings.length
                ? <div className="marketplace-service-grid">{filteredListings.map((listing) => <ServiceCard key={listing.id} listing={listing} />)}</div>
                : <MarketplaceState icon={Search} title="No matching services" message="Adjust the category, location, or search phrase." action={resetFilters} />
            )}
            {!loading && !error && view === 'providers' && (
              filteredProviders.length
                ? <div className="marketplace-provider-grid">{filteredProviders.map((provider) => <ProviderCard key={provider.id} provider={provider} listings={listings.filter((listing) => listing.providerId === provider.id)} />)}</div>
                : <MarketplaceState icon={Building2} title="No matching providers" message="Adjust the location or search phrase." action={resetFilters} />
            )}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="marketplace-process">
        <header><span>A safer procurement path</span><h2>From requirement to deployment</h2></header>
        <div>
          <article><b>01</b><Search /><h3>Describe the need</h3><p>Define the site, schedule, personnel, equipment, and operating context.</p></article>
          <article><b>02</b><BadgeCheck /><h3>Compare verified providers</h3><p>Review coverage, capabilities, indicative pricing, and verification status.</p></article>
          <article><b>03</b><CircleDollarSign /><h3>Receive quotations</h3><p>Compare structured proposals, conditions, availability, and pricing.</p></article>
          <article><b>04</b><ShieldCheck /><h3>Coordinate delivery</h3><p>Track assignments, checkpoints, reporting, and operational evidence.</p></article>
        </div>
        <Link href="/marketplace/request">Start a service request <ArrowRight /></Link>
      </section>
    </main>
  )
}

function ServiceCard({ listing }: { listing: MarketplaceListing }) {
  const CategoryIcon = categoryIcons[listing.category.icon] ?? ShieldCheck
  return (
    <article className="marketplace-service-card">
      <header>
        <div className="marketplace-service-icon"><CategoryIcon /></div>
        <div className="marketplace-service-category"><span>{listing.category.name}</span><b><BadgeCheck /> Verified provider</b></div>
      </header>
      <h3>{listing.name}</h3>
      <p>{listing.description}</p>
      <div className="marketplace-service-provider"><div>{listing.provider.companyName.charAt(0)}</div><span>Provided by<strong>{listing.provider.tradingName ?? listing.provider.companyName}</strong></span><Link href={`/marketplace/provider/${listing.providerId}`}>View profile</Link></div>
      <div className="marketplace-service-facts">
        <span><MapPin /> {listing.locations.slice(0, 2).join(', ')}{listing.locations.length > 2 ? ` +${listing.locations.length - 2}` : ''}</span>
        <span><Clock3 /> {listing.availability.noticePeriodHours ? `${listing.availability.noticePeriodHours}h notice` : humanize(listing.availability.type)}</span>
        <span><Users /> {listing.personnel.minCount}{listing.personnel.maxCount ? `–${listing.personnel.maxCount}` : '+'} personnel</span>
      </div>
      <div className="marketplace-tags">{listing.personnel.specialisations.slice(0, 3).map((item) => <span key={item}>{item}</span>)}</div>
      <footer><div><span>{listing.pricing.indicativeOnly ? 'Indicative from' : 'Starting at'}</span><strong>{formatPrice(listing)}</strong>{listing.pricing.basePrice !== null && <small>/ {humanize(listing.pricing.model)}</small>}</div><Link href={`/marketplace/request?service=${listing.id}&provider=${listing.providerId}`}>Request quote <ArrowRight /></Link></footer>
    </article>
  )
}

function ProviderCard({ provider, listings }: { provider: MarketplaceProvider; listings: MarketplaceListing[] }) {
  return (
    <article className="marketplace-provider-card">
      <header><div className="marketplace-provider-avatar">{provider.companyName.charAt(0)}</div><div><span><BadgeCheck /> Verified provider</span><h3>{provider.tradingName ?? provider.companyName}</h3><p>{provider.companyName}</p></div>{provider.tier !== 'standard' && <b>{provider.tier}</b>}</header>
      <p className="marketplace-provider-description">{provider.description}</p>
      <div className="marketplace-provider-metrics"><div><strong>{listings.length}</strong><span>services</span></div><div><strong>{provider.serviceAreas.length}</strong><span>locations</span></div><div><strong>{provider.responseTimeHours ? `${provider.responseTimeHours}h` : '—'}</strong><span>response</span></div><div><strong>{provider.rating ? provider.rating.average.toFixed(1) : 'New'}</strong><span>{provider.rating ? 'rating' : 'provider'}</span></div></div>
      <div className="marketplace-provider-coverage"><MapPin /><span>{provider.serviceAreas.slice(0, 4).join(' · ')}</span></div>
      <div className="marketplace-provider-services">{listings.slice(0, 3).map((listing) => <span key={listing.id}>{listing.name}</span>)}</div>
      <footer><Link href={`/marketplace/provider/${provider.id}`}>View provider <ArrowRight /></Link><Link href={`/marketplace/request?provider=${provider.id}`}>Request quote</Link></footer>
    </article>
  )
}

function MarketplaceState({ icon: Icon, title, message, spinning, action }: { icon: typeof Search; title: string; message: string; spinning?: boolean; action?: () => void }) {
  return <div className="marketplace-state"><Icon className={spinning ? 'spin' : ''} /><h3>{title}</h3><p>{message}</p>{action && <button onClick={action}>Reset filters</button>}</div>
}
