'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Shield, Star, MapPin, Users, Building2, Clock, Check, Award, ExternalLink, ArrowRight, FileText, ChevronDown, ChevronUp, MapPin as MapPinIcon, Phone, Mail, Globe, Calendar, Verified, AlertCircle, XCircle } from 'lucide-react'
import { loadMarketplaceProvider, type MarketplaceListing, type MarketplaceProvider } from '@/marketplace/api'
import Link from 'next/link'

export default function ProviderProfilePage() {
  const params = useParams()
  const providerId = params.id as string
  const [provider, setProvider] = useState<MarketplaceProvider | null>(null)
  const [listings, setListings] = useState<MarketplaceListing[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [expandedListing, setExpandedListing] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'services' | 'verification' | 'about' | 'reviews'>('services')

  useEffect(() => {
    void loadMarketplaceProvider(providerId)
      .then((result) => {
        setProvider(result.provider)
        setListings(result.listings)
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false))
  }, [providerId])

  if (loading) {
    return <main className="provider-shell"><div className="not-found"><Clock className="not-found-icon spin" /><h1>Loading provider</h1></div></main>
  }

  if (!provider || loadError) {
    return (
      <main className="provider-shell">
        <div className="not-found">
          <Award className="not-found-icon" />
          <h1>Provider not found</h1>
          <p>The requested provider profile does not exist.</p>
          <Link href="/marketplace" className="button button-primary"><ArrowRight /> Browse Marketplace</Link>
        </div>
      </main>
    )
  }

  const statusColor = provider.verificationStatus === 'verified' ? '#27694d' : '#9a6a00'
  const statusLabel = provider.verificationStatus === 'verified' ? 'Verified' : provider.verificationStatus.replaceAll('_', ' ')
  const rating = provider.rating

  return (
    <main className="provider-shell">
      <header className="provider-header">
        <div className="header-background" />
        <div className="header-content">
          <div className="provider-identity">
            <div className="provider-avatar">
              {provider.companyName.charAt(0)}
            </div>
            <div className="provider-name-block">
              <div className="name-row">
                <h1>{provider.companyName}</h1>
                <span className={`verification-badge-large ${provider.verificationStatus}`} style={{ borderColor: statusColor, color: statusColor }}>
                  <Verified /> {statusLabel}
                </span>
              </div>
              {provider.tradingName && <p className="trading-name">Trading as {provider.tradingName}</p>}
              <div className="provider-meta-row">
                <span className="meta-item"><MapPinIcon /> {provider.headquarters.city}, {provider.headquarters.country}</span>
                <span className="meta-item"><Building2 /> {provider.companyType.replace('_', ' ')}</span>
                <span className="meta-item"><Users /> {provider.employeeCount} staff</span>
                <span className="meta-item"><Calendar /> Est. {provider.establishedYear}</span>
              </div>
            </div>
          </div>
          <div className="provider-actions-header">
            {rating && (
              <div className="rating-summary">
                <div className="rating-score">{rating.average.toFixed(1)}</div>
                <div className="rating-stars">{[...Array(5)].map((_, i) => <Star key={i} className={i < Math.floor(rating.average) ? 'filled' : 'empty'} />)}</div>
                <div className="rating-count">{rating.count} reviews</div>
              </div>
            )}
            <div className="action-buttons">
              <Link href={`/marketplace/request?provider=${provider.id}`} className="button button-outline"><FileText /> Request Quote</Link>
              <Link href={`/marketplace/request?provider=${provider.id}`} className="button button-primary"><ArrowRight /> Contact Provider</Link>
            </div>
          </div>
        </div>
      </header>

      <nav className="provider-tabs">
        <button className={activeTab === 'services' ? 'active' : ''} onClick={() => setActiveTab('services')}>Services ({listings.length})</button>
        <button className={activeTab === 'verification' ? 'active' : ''} onClick={() => setActiveTab('verification')}>Verification</button>
        <button className={activeTab === 'about' ? 'active' : ''} onClick={() => setActiveTab('about')}>About</button>
        <button className={activeTab === 'reviews' ? 'active' : ''} onClick={() => setActiveTab('reviews')}>Reviews {rating ? `(${rating.count})` : ''}</button>
      </nav>

      <div className="provider-body">
        <aside className="provider-sidebar">
          {provider.contactPerson && <div className="sidebar-card">
            <h3>Contact</h3>
            <div className="contact-info">
              {provider.contactPerson.email && <div className="contact-item"><Mail /> {provider.contactPerson.email}</div>}
              {provider.contactPerson.phone && <div className="contact-item"><Phone /> {provider.contactPerson.phone}</div>}
              {provider.website && <div className="contact-item"><Globe /> <a href={provider.website} target="_blank" rel="noopener noreferrer">{provider.website}</a></div>}
            </div>
            <div className="contact-person">
              <strong>{provider.contactPerson.name}</strong>
              <span>{provider.contactPerson.role}</span>
            </div>
          </div>}

          <div className="sidebar-card">
            <h3>Service Areas</h3>
            <ul className="service-areas">
              {provider.serviceAreas.map(area => (
                <li key={area}><MapPinIcon /> {area}</li>
              ))}
            </ul>
          </div>

          <div className="sidebar-card">
            <h3>Headquarters</h3>
            <address>
              {provider.headquarters.address}<br />
              {provider.headquarters.city}, {provider.headquarters.country}
            </address>
          </div>

          <div className="sidebar-card stats">
            <h3>Performance</h3>
            <div className="stat-row">
              <div className="stat"><span className="stat-value">{provider.completedAssignments}</span><span className="stat-label">Completed</span></div>
              <div className="stat"><span className="stat-value">{provider.acceptanceRate}%</span><span className="stat-label">Acceptance</span></div>
              <div className="stat"><span className="stat-value">{provider.responseTimeHours}h</span><span className="stat-label">Avg Response</span></div>
            </div>
            {rating && (
              <div className="rating-breakdown">
                {Object.entries(rating.breakdown).map(([key, value]) => (
                  <div key={key} className="rating-bar">
                    <span>{key.charAt(0).toUpperCase() + key.slice(1)}</span>
                    <div className="bar"><div className="bar-fill" style={{ width: `${(value / 5) * 100}%` }} /></div>
                    <span>{value.toFixed(1)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="provider-main">
          {activeTab === 'services' && (
            <div className="tab-panel">
              <h2>Service Offerings</h2>
              {listings.length === 0 ? (
                <p className="empty-state">No active service listings.</p>
              ) : (
                <div className="services-list">
                  {listings.map(listing => (
                    <article key={listing.id} className={`service-card ${expandedListing === listing.id ? 'expanded' : ''}`}>
                      <div className="service-header" onClick={() => setExpandedListing(expandedListing === listing.id ? null : listing.id)}>
                        <div className="service-info">
                          <h3>{listing.name}</h3>
                          <p>{listing.description}</p>
                        </div>
                        <div className="service-meta">
                          <span className="meta"><MapPinIcon /> {listing.locations.join(', ')}</span>
                          <span className="meta"><Clock /> {listing.availability.type.replace('_', ' ')}</span>
                          <span className={`meta price ${listing.pricing.indicativeOnly ? 'indicative' : ''}`}>
                            {listing.pricing.basePrice ? `${listing.pricing.basePrice.toLocaleString()} ${listing.pricing.currency}/${listing.pricing.model}` : 'Quote on request'}
                          </span>
                        </div>
                        <span className="expand-indicator">{expandedListing === listing.id ? <ChevronUp /> : <ChevronDown />}</span>
                      </div>

                      {expandedListing === listing.id && (
                        <div className="service-expanded">
                          <div className="expanded-grid">
                            <div className="expanded-section">
                              <h4>Personnel</h4>
                              <p>Min: {listing.personnel.minCount} | Max: {listing.personnel.maxCount}</p>
                              <p>Specialisations: {listing.personnel.specialisations.join(', ')}</p>
                              <p>Certifications: {listing.personnel.certifications.join(', ')}</p>
                            </div>
                            <div className="expanded-section">
                              <h4>Equipment</h4>
                              <ul>{listing.equipment.map(e => <li key={e}>{e}</li>)}</ul>
                            </div>
                            <div className="expanded-section">
                              <h4>Requirements</h4>
                              <ul>{listing.requirements.map(r => <li key={r}>{r}</li>)}</ul>
                            </div>
                            <div className="expanded-section">
                              <h4>Availability</h4>
                              <p>Type: {listing.availability.type.replace('_', ' ')}</p>
                              {listing.availability.noticePeriodHours && <p>Notice period: {listing.availability.noticePeriodHours} hours</p>}
                            </div>
                            <div className="expanded-section">
                              <h4>Pricing</h4>
                              <p>Model: {listing.pricing.model}</p>
                              <p>Currency: {listing.pricing.currency}</p>
                              <p>{listing.pricing.indicativeOnly ? 'Indicative pricing only — final quote provided after requirements review.' : 'Fixed pricing available.'}</p>
                            </div>
                          </div>
                          <div className="service-actions">
                            <button className="button button-primary"><ArrowRight /> Request Quote for This Service</button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'verification' && (
            <div className="tab-panel">
              <h2>Verification Status</h2>
              <div className="verification-overview">
                <div className="status-badge" style={{ borderColor: statusColor, color: statusColor }}>
                  <span className="status-icon">{provider.verificationStatus === 'verified' ? <Verified /> : provider.verificationStatus === 'rejected' ? <XCircle /> : provider.verificationStatus === 'suspended' ? <AlertCircle /> : <Clock />}</span>
                  <div>
                    <strong>{statusLabel}</strong>
                    <p>{provider.verificationStatus === 'verified' ? 'All verification checks passed. Provider is active in marketplace.' : 'Verification in progress or requires attention.'}</p>
                  </div>
                </div>
              </div>

              <h3>Verification Documents</h3>
              <div className="documents-table">
                <table>
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Type</th>
                      <th>Status</th>
                      <th>Submitted</th>
                      <th>Reviewed</th>
                      <th>Expiry</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(provider.verificationDocuments ?? []).map(doc => (
                      <tr key={doc.id}>
                        <td>{doc.name}</td>
                        <td>{doc.type.replace('_', ' ')}</td>
                        <td><span className={`doc-status ${doc.status}`}>{doc.status}</span></td>
                        <td>{new Date(doc.submittedAt).toLocaleDateString()}</td>
                        <td>{doc.reviewedAt ? new Date(doc.reviewedAt).toLocaleDateString() : '—'}</td>
                        <td>{doc.expiryDate ? new Date(doc.expiryDate).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>Verification Requirements</h3>
              <ul className="requirements-list">
                <li><Check /> Company registration</li>
                <li><Check /> PSRA operating licence</li>
                <li><Check /> Professional certifications</li>
                <li><Check /> Insurance coverage</li>
                <li><Check /> Personnel background checks</li>
                <li><Check /> Identity verification</li>
              </ul>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="tab-panel">
              <h2>About {provider.companyName}</h2>
              <div className="about-content">
                <p>{provider.description}</p>
                <div className="about-details">
                  <div className="detail-item"><strong>Registration Number:</strong> {provider.registrationNumber}</div>
                  {provider.psraLicenceNumber && <div className="detail-item"><strong>PSRA Licence:</strong> {provider.psraLicenceNumber}</div>}
                  {provider.psraLicenceExpiry && <div className="detail-item"><strong>PSRA Expiry:</strong> {new Date(provider.psraLicenceExpiry).toLocaleDateString()}</div>}
                  <div className="detail-item"><strong>Company Type:</strong> {provider.companyType.replace('_', ' ')}</div>
                  <div className="detail-item"><strong>Employees:</strong> {provider.employeeCount}</div>
                  <div className="detail-item"><strong>Established:</strong> {provider.establishedYear}</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="tab-panel">
              <h2>Reviews & Ratings</h2>
              {rating ? (
                <div className="reviews-content">
                  <div className="rating-summary-large">
                    <div className="overall-score">{rating.average.toFixed(1)}</div>
                    <div className="overall-stars">{[...Array(5)].map((_, i) => <Star key={i} className={i < Math.floor(rating.average) ? 'filled' : 'empty'} />)}</div>
                    <div className="overall-count">{rating.count} reviews</div>
                  </div>
                  <div className="rating-breakdown-large">
                    {Object.entries(rating.breakdown).map(([key, value]) => (
                      <div key={key} className="rating-bar-large">
                        <span>{key.charAt(0).toUpperCase() + key.slice(1)}</span>
                        <div className="bar"><div className="bar-fill" style={{ width: `${(value / 5) * 100}%` }} /></div>
                        <span>{value.toFixed(1)}/5.0</span>
                      </div>
                    ))}
                  </div>
                   <p className="reviews-note">Published ratings are calculated from completed marketplace assignments.</p>
                </div>
              ) : (
                <p className="empty-state">No reviews yet. Be the first to review after a completed assignment.</p>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
