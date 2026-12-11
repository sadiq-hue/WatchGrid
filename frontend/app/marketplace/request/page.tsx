'use client'

import { useState, useMemo } from 'react'
import { ArrowRight, ArrowLeft, Shield, Users, MapPin, Calendar, Clock, DollarSign, AlertCircle, CheckCircle, FileText, ChevronDown, ChevronUp, Loader2, X } from 'lucide-react'
import { type CustomerRequest, type ServiceCategory } from '@/data/marketplace'
import { SERVICE_CATEGORIES } from '@/types/marketplace'
import Link from 'next/link'

const steps = [
  { num: 1, label: 'Service Type', desc: 'Select category & details' },
  { num: 2, label: 'Event Details', desc: 'When, where, requirements' },
  { num: 3, label: 'Contact & Submit', desc: 'Your information & review' }
]

type RequestForm = Omit<Partial<CustomerRequest>, 'eventDetails' | 'serviceRequirements' | 'budget'> & {
  eventDetails: NonNullable<CustomerRequest['eventDetails']>
  serviceRequirements: CustomerRequest['serviceRequirements']
  budget: NonNullable<CustomerRequest['budget']>
  organization: string
  contactName: string
  email: string
  phone: string
  agreeTerms: boolean
}

export default function ServiceRequestPage() {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState<RequestForm>({
    categoryId: 'event-security',
    title: '',
    description: '',
    eventDetails: {
      name: '',
      type: '',
      venue: '',
      address: '',
      city: '',
      country: 'Kenya',
      startDate: '',
      endDate: '',
      startTime: '08:00',
      endTime: '18:00',
      estimatedAttendance: 0,
      vipCount: 0,
      crowdProfile: '',
      specialRequirements: ''
    },
    serviceRequirements: {
      personnelCount: 0,
      specialisations: [],
      certificationsRequired: [],
      equipmentRequired: [],
      shiftPattern: ''
    },
    budget: { min: 0, max: 0, currency: 'KES', type: 'event' },
    urgency: 'standard',
    customerType: 'individual',
    organization: '',
    contactName: '',
    email: '',
    phone: '',
    agreeTerms: false
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submissionId, setSubmissionId] = useState('')

  const selectedCategory = useMemo(() => SERVICE_CATEGORIES.find(c => c.id === form.categoryId), [form.categoryId])

  function validateStep(stepNum: number): boolean {
    const newErrors: Record<string, string> = {}
    if (stepNum === 1) {
      if (!form.categoryId) newErrors.categoryId = 'Select a service category'
      if (!form.title?.trim()) newErrors.title = 'Request title is required'
      if (!form.description?.trim()) newErrors.description = 'Describe your security needs'
    } else if (stepNum === 2) {
      const ed = form.eventDetails
      if (!ed?.name?.trim()) newErrors.eventName = 'Event name is required'
      if (!ed?.venue?.trim()) newErrors.venue = 'Venue is required'
      if (!ed?.address?.trim()) newErrors.address = 'Address is required'
      if (!ed?.city?.trim()) newErrors.city = 'City is required'
      if (!ed?.startDate) newErrors.startDate = 'Start date is required'
      if (!ed?.endDate) newErrors.endDate = 'End date is required'
      if (!form.serviceRequirements?.personnelCount || form.serviceRequirements.personnelCount < 1) {
        newErrors.personnelCount = 'At least 1 personnel required'
      }
    } else if (stepNum === 3) {
      if (!form.customerType) newErrors.customerType = 'Select customer type'
      if (!form.organization?.trim()) newErrors.organization = 'Organization/name is required'
      if (!form.contactName?.trim()) newErrors.contactName = 'Contact name is required'
      if (!form.email?.trim()) newErrors.email = 'Email is required'
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Valid email required'
      if (!form.phone?.trim()) newErrors.phone = 'Phone number is required'
      if (!form.agreeTerms) newErrors.agreeTerms = 'You must acknowledge the terms'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validateStep(3)) return
    setLoading(true)
    await new Promise(r => setTimeout(r, 2000))
    const id = `REQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`
    setSubmissionId(id)
    setSubmitted(true)
    setLoading(false)
  }

  function nextStep() {
    if (validateStep(step)) setStep(step + 1)
  }

  function prevStep() {
    setStep(step - 1)
  }

  if (submitted) {
    return (
      <main className="request-shell">
        <div className="request-container">
          <div className="request-brand">
            <span className="request-logo">WATCHGRID</span>
            <span className="request-badge">MARKETPLACE // SERVICE REQUEST</span>
          </div>
          <div className="request-card success">
            <div className="success-icon"><CheckCircle size={48} /></div>
            <h1>Request Submitted</h1>
            <p className="submission-id">Reference: <strong>{submissionId}</strong></p>
            <p>Your service request has been recorded for review. Verified providers in your category and location will be notified. You will receive quotations through the platform.</p>
            <div className="next-steps">
              <h3>What happens next</h3>
              <ul>
                <li>Providers review your request (typically 24-48 hours)</li>
                <li>Receive quotations through the platform</li>
                <li>Compare providers, verification status, and pricing</li>
                <li>Select provider and confirm assignment</li>
              </ul>
            </div>
            <div className="success-actions">
              <Link href="/marketplace" className="button button-primary">Browse Services <ArrowRight /></Link>
              <Link href="/" className="button button-outline">Return to Landing</Link>
            </div>
          </div>
          <div className="request-notice">
            <span>Independent Kenyan security technology company</span>
            <span>Prototype · Review-only · No live transactions</span>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="request-shell">
      <div className="request-container">
        <div className="request-brand">
          <span className="request-logo">WATCHGRID</span>
          <span className="request-badge">MARKETPLACE // SERVICE REQUEST</span>
        </div>

        <div className="request-progress">
          {steps.map((s, i) => (
            <div key={s.num} className={`progress-step ${i + 1 < step ? 'complete' : i + 1 === step ? 'active' : ''} ${i !== steps.length - 1 ? 'has-connector' : ''}`}>
              <span className="step-circle">{i + 1 < step ? <CheckCircle size={16} /> : s.num}</span>
              <div className="step-label">
                <strong>{s.label}</strong>
                <small>{s.desc}</small>
              </div>
              {i !== steps.length - 1 && <span className="step-connector" />}
            </div>
          ))}
        </div>

        <div className="request-card">
          <header className="request-header">
            <h1>Service Request — Step {step} of {steps.length}</h1>
            <p>{steps[step - 1].desc}</p>
          </header>

          <form onSubmit={handleSubmit} className="request-form">
              {step === 1 && (
                <>
                  <div className="form-section">
                    <h3>Select Service Category</h3>
                    <div className="category-grid">
                      {SERVICE_CATEGORIES.map(cat => (
                        <button
                          key={cat.id}
                          type="button"
                          className={`category-card ${form.categoryId === cat.id ? 'selected' : ''}`}
                          onClick={() => setForm({ ...form, categoryId: cat.id })}
                        >
                          <div className="cat-icon">{cat.icon}</div>
                          <h4>{cat.name}</h4>
                          <p>{cat.description}</p>
                          <ul>
                            {cat.services.slice(0, 3).map(s => <li key={s}>{s}</li>)}
                            {cat.services.length > 3 && <li>+{cat.services.length - 3} more</li>}
                          </ul>
                        </button>
                      ))}
                    </div>
                    {errors.categoryId && <span className="field-error">{errors.categoryId}</span>}
                  </div>

                  <div className="form-section">
                    <h3>Request Summary</h3>
                    <div className="form-grid">
                      <label htmlFor="title">
                        Request Title <span className="required" aria-hidden="true">*</span>
                        <input
                          id="title"
                          value={form.title || ''}
                          onChange={e => setForm({ ...form, title: e.target.value })}
                          placeholder="e.g., Annual Conference Security"
                          required
                        />
                        {errors.title && <span className="field-error">{errors.title}</span>}
                      </label>
                      <label htmlFor="description">
                        Description <span className="required" aria-hidden="true">*</span>
                        <textarea
                          id="description"
                          value={form.description || ''}
                          onChange={e => setForm({ ...form, description: e.target.value })}
                          placeholder="Describe your security needs, context, and any special considerations..."
                          required
                          rows={4}
                        />
                        {errors.description && <span className="field-error">{errors.description}</span>}
                      </label>
                    </div>
                  </div>
                </>
              )}

            {step === 2 && (
              <>
                <div className="form-section">
                  <h3>Event Details</h3>
                  <div className="form-grid">
                    <label htmlFor="event-name">
                      Event Name <span className="required" aria-hidden="true">*</span>
                      <input
                        id="event-name"
                        value={form.eventDetails?.name || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, name: e.target.value } })}
                        placeholder="e.g., East Africa Tech Summit 2026"
                        required
                      />
                      {errors.eventName && <span className="field-error">{errors.eventName}</span>}
                    </label>
                    <label htmlFor="event-type">
                      Event Type
                      <select
                        id="event-type"
                        value={form.eventDetails?.type || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, type: e.target.value } })}
                      >
                        <option value="">Select type</option>
                        <option value="conference">Conference / Summit</option>
                        <option value="concert">Concert / Festival</option>
                        <option value="wedding">Wedding / Private Event</option>
                        <option value="corporate">Corporate Function</option>
                        <option value="sporting">Sporting Event</option>
                        <option value="executive_visit">Executive Visit</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label htmlFor="venue">
                      Venue <span className="required" aria-hidden="true">*</span>
                      <input
                        id="venue"
                        value={form.eventDetails?.venue || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, venue: e.target.value } })}
                        placeholder="e.g., KICC, Nairobi"
                        required
                      />
                      {errors.venue && <span className="field-error">{errors.venue}</span>}
                    </label>
                    <label htmlFor="address">
                      Address <span className="required" aria-hidden="true">*</span>
                      <input
                        id="address"
                        value={form.eventDetails?.address || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, address: e.target.value } })}
                        placeholder="Street address"
                        required
                      />
                      {errors.address && <span className="field-error">{errors.address}</span>}
                    </label>
                    <label htmlFor="city">
                      City <span className="required" aria-hidden="true">*</span>
                      <input
                        id="city"
                        value={form.eventDetails?.city || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, city: e.target.value } })}
                        placeholder="Nairobi"
                        required
                      />
                      {errors.city && <span className="field-error">{errors.city}</span>}
                    </label>
                    <label htmlFor="country">
                      Country
                      <input
                        id="country"
                        value={form.eventDetails?.country || 'Kenya'}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, country: e.target.value } })}
                        placeholder="Kenya"
                      />
                    </label>
                    <label htmlFor="start-date">
                      Start Date <span className="required" aria-hidden="true">*</span>
                      <input
                        id="start-date"
                        type="date"
                        value={form.eventDetails?.startDate || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, startDate: e.target.value } })}
                        required
                      />
                      {errors.startDate && <span className="field-error">{errors.startDate}</span>}
                    </label>
                    <label>
                      End Date <span className="required">*</span>
                      <input
                        type="date"
                        value={form.eventDetails?.endDate || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, endDate: e.target.value } })}
                        required
                      />
                      {errors.endDate && <span className="field-error">{errors.endDate}</span>}
                    </label>
                    <label>
                      Start Time
                      <input
                        type="time"
                        value={form.eventDetails?.startTime || '08:00'}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, startTime: e.target.value } })}
                      />
                    </label>
                    <label>
                      End Time
                      <input
                        type="time"
                        value={form.eventDetails?.endTime || '18:00'}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, endTime: e.target.value } })}
                      />
                    </label>
                    <label>
                      Estimated Attendance <span className="required">*</span>
                      <input
                        type="number"
                        min="1"
                        value={form.eventDetails?.estimatedAttendance || 0}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, estimatedAttendance: parseInt(e.target.value) || 0 } })}
                        placeholder="500"
                        required
                      />
                    </label>
                    <label>
                      VIP Count
                      <input
                        type="number"
                        min="0"
                        value={form.eventDetails?.vipCount || 0}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, vipCount: parseInt(e.target.value) || 0 } })}
                        placeholder="0"
                      />
                    </label>
                    <label className="wide">
                      Crowd Profile
                      <textarea
                        value={form.eventDetails?.crowdProfile || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, crowdProfile: e.target.value } })}
                        placeholder="e.g., Professional delegates, international speakers, media"
                        rows={2}
                      />
                    </label>
                    <label className="wide">
                      Special Requirements
                      <textarea
                        value={form.eventDetails?.specialRequirements || ''}
                        onChange={e => setForm({ ...form, eventDetails: { ...form.eventDetails, specialRequirements: e.target.value } })}
                        placeholder="e.g., Speaker protection, equipment security, media management, dietary restrictions"
                        rows={2}
                      />
                    </label>
                  </div>
                </div>

                <div className="form-section">
                  <h3>Service Requirements</h3>
                  <div className="form-grid">
                    <label>
                      Personnel Required <span className="required">*</span>
                      <input
                        type="number"
                        min="1"
                        value={form.serviceRequirements?.personnelCount || 0}
                        onChange={e => setForm({ ...form, serviceRequirements: { ...form.serviceRequirements, personnelCount: parseInt(e.target.value) || 0 } })}
                        placeholder="10"
                        required
                      />
                      {errors.personnelCount && <span className="field-error">{errors.personnelCount}</span>}
                    </label>
                    <label className="wide">
                      Specialisations Required
                      <textarea
                        value={form.serviceRequirements?.specialisations?.join(', ') || ''}
                        onChange={e => setForm({ ...form, serviceRequirements: { ...form.serviceRequirements, specialisations: e.target.value.split(',').map(s => s.trim()).filter(Boolean) } })}
                        placeholder="e.g., Event Security, VIP Protection, Access Control, Crowd Management"
                        rows={2}
                      />
                    </label>
                    <label className="wide">
                      Certifications Required
                      <textarea
                        value={form.serviceRequirements?.certificationsRequired?.join(', ') || ''}
                        onChange={e => setForm({ ...form, serviceRequirements: { ...form.serviceRequirements, certificationsRequired: e.target.value.split(',').map(s => s.trim()).filter(Boolean) } })}
                        placeholder="e.g., PSRA Event Security, First Aid, Fire Safety"
                        rows={2}
                      />
                    </label>
                    <label className="wide">
                      Equipment Required
                      <textarea
                        value={form.serviceRequirements?.equipmentRequired?.join(', ') || ''}
                        onChange={e => setForm({ ...form, serviceRequirements: { ...form.serviceRequirements, equipmentRequired: e.target.value.split(',').map(s => s.trim()).filter(Boolean) } })}
                        placeholder="e.g., Metal Detectors, X-Ray, CCTV, Comms Network"
                        rows={2}
                      />
                    </label>
                    <label>
                      Shift Pattern
                      <input
                        value={form.serviceRequirements?.shiftPattern || ''}
                        onChange={e => setForm({ ...form, serviceRequirements: { ...form.serviceRequirements, shiftPattern: e.target.value } })}
                        placeholder="e.g., 3 shifts of 8 hours, 12-hour shifts"
                      />
                    </label>
                  </div>
                </div>

                <div className="form-section">
                  <h3>Budget & Urgency</h3>
                  <div className="form-grid">
                    <label>
                      Budget Type
                      <select
                        value={form.budget?.type || 'event'}
                        onChange={e => setForm({ ...form, budget: { ...form.budget, type: e.target.value as RequestForm['budget']['type'] } })}
                      >
                        <option value="event">Per Event</option>
                        <option value="daily">Daily Rate</option>
                        <option value="hourly">Hourly Rate</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </label>
                    <label>
                      Currency
                      <select
                        value={form.budget?.currency || 'KES'}
                        onChange={e => setForm({ ...form, budget: { ...form.budget, currency: e.target.value as RequestForm['budget']['currency'] } })}
                      >
                        <option value="KES">KES (Kenya Shilling)</option>
                        <option value="USD">USD (US Dollar)</option>
                      </select>
                    </label>
                    <label>
                      Min Budget
                      <input
                        type="number"
                        min="0"
                        value={form.budget?.min || 0}
                        onChange={e => setForm({ ...form, budget: { ...form.budget, min: parseInt(e.target.value) || 0 } })}
                        placeholder="500000"
                      />
                    </label>
                    <label>
                      Max Budget
                      <input
                        type="number"
                        min="0"
                        value={form.budget?.max || 0}
                        onChange={e => setForm({ ...form, budget: { ...form.budget, max: parseInt(e.target.value) || 0 } })}
                        placeholder="1000000"
                      />
                    </label>
                    <label>
                      Urgency <span className="required">*</span>
                      <select
                        value={form.urgency || 'standard'}
                        onChange={e => setForm({ ...form, urgency: e.target.value as CustomerRequest['urgency'] })}
                        required
                      >
                        <option value="standard">Standard (5-10 business days review)</option>
                        <option value="elevated">Elevated — Active deployment context</option>
                        <option value="critical">Critical — Time-sensitive operation</option>
                      </select>
                    </label>
                  </div>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="form-section">
                  <h3>Your Information</h3>
                  <div className="form-grid">
                    <label>
                      Customer Type <span className="required">*</span>
                      <select
                        value={form.customerType || ''}
                        onChange={e => setForm({ ...form, customerType: e.target.value as CustomerRequest['customerType'] })}
                        required
                      >
                        <option value="">Select type</option>
                        <option value="individual">Individual / Event Organiser</option>
                        <option value="corporate">Corporate Organisation</option>
                        <option value="enterprise">Enterprise / Multi-site</option>
                      </select>
                      {errors.customerType && <span className="field-error">{errors.customerType}</span>}
                    </label>
                    <label>
                      Organization / Name <span className="required">*</span>
                      <input
                        value={form.organization || ''}
                        onChange={e => setForm({ ...form, organization: e.target.value })}
                        placeholder="Acme Security Solutions Ltd."
                        required
                      />
                      {errors.organization && <span className="field-error">{errors.organization}</span>}
                    </label>
                    <label>
                      Contact Name <span className="required">*</span>
                      <input
                        value={form.contactName || ''}
                        onChange={e => setForm({ ...form, contactName: e.target.value })}
                        placeholder="Jane Kamau"
                        required
                      />
                      {errors.contactName && <span className="field-error">{errors.contactName}</span>}
                    </label>
                    <label>
                      Email <span className="required">*</span>
                      <input
                        type="email"
                        value={form.email || ''}
                        onChange={e => setForm({ ...form, email: e.target.value })}
                        placeholder="jane.kamau@acmesecurity.ke"
                        required
                      />
                      {errors.email && <span className="field-error">{errors.email}</span>}
                    </label>
                    <label>
                      Phone (E.164) <span className="required">*</span>
                      <input
                        type="tel"
                        value={form.phone || ''}
                        onChange={e => setForm({ ...form, phone: e.target.value })}
                        placeholder="+254 7XX XXX XXX"
                        required
                      />
                      {errors.phone && <span className="field-error">{errors.phone}</span>}
                    </label>
                  </div>
                </div>

                <div className="form-section terms-section">
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={form.agreeTerms}
                      onChange={e => setForm({ ...form, agreeTerms: e.target.checked })}
                      required
                    />
                    <span className="checkbox-custom" />
                    <span>
                      I acknowledge this is a prototype review process. Submission does not guarantee provider assignment, issue contracts, or constitute a binding agreement. WatchGrid is an independent Kenyan technology company, not a government platform. Provider verification, availability, and pricing are confirmed separately.
                    </span>
                  </label>
                  {errors.agreeTerms && <span className="field-error">{errors.agreeTerms}</span>}
                </div>
              </>
            )}

            <div className="form-actions">
              {step > 1 && <button type="button" className="button button-ghost" onClick={prevStep} disabled={loading}><ArrowLeft /> Back</button>}
              {step < steps.length ? (
                <button type="button" className="button button-primary" onClick={nextStep} disabled={loading}>Continue <ArrowRight /></button>
              ) : (
                <button type="submit" className="button button-primary" disabled={loading}>
                  {loading ? <Loader2 className="spin" /> : <>Submit Request <ArrowRight /></>}
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="request-notice">
          <span>Independent Kenyan security technology company</span>
          <span>Prototype · Review-only · No live transactions</span>
        </div>
      </div>
    </main>
  )
}
