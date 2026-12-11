export type ServiceCategoryId =
  | 'close-protection'
  | 'event-security'
  | 'guarding'
  | 'consulting'
  | 'technical'
  | 'specialist'

export type VerificationStatus =
  | 'registered'
  | 'submitted'
  | 'pending_verification'
  | 'verified'
  | 'suspended'
  | 'rejected'

export type ProviderTier = 'standard' | 'premium' | 'enterprise'

export type RequestStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'quotations_received'
  | 'provider_selected'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'disputed'

export type QuotationStatus =
  | 'pending'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'withdrawn'

export type AssignmentStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'disputed'

export interface ServiceCategory {
  id: ServiceCategoryId
  name: string
  description: string
  icon: string
  services: string[]
  verificationRequirements: string[]
  availabilityNote: string
}

export interface ServiceListing {
  id: string
  providerId: string
  categoryId: ServiceCategoryId
  name: string
  description: string
  locations: string[]
  availability: {
    type: 'full_time' | 'part_time' | 'on_call' | 'event_based'
    schedule?: string
    noticePeriodHours?: number
  }
  pricing: {
    model: 'hourly' | 'daily' | 'event' | 'monthly' | 'custom' | 'quote_only'
    basePrice?: number
    currency: 'KES' | 'USD'
    indicativeOnly: boolean
  }
  personnel: {
    minCount: number
    maxCount: number
    specialisations: string[]
    certifications: string[]
  }
  equipment: string[]
  requirements: string[]
  images: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface VerificationDocument {
  id: string
  providerId: string
  type: 'company_registration' | 'psra_licence' | 'professional_certificate' | 'identity' | 'insurance' | 'service_authorisation' | 'other'
  name: string
  fileUrl: string
  status: 'pending' | 'approved' | 'rejected' | 'expired'
  submittedAt: string
  reviewedAt?: string
  reviewedBy?: string
  expiryDate?: string
  rejectionReason?: string
}

export interface ProviderProfile {
  id: string
  userId: string
  companyName: string
  tradingName?: string
  registrationNumber: string
  psraLicenceNumber?: string
  psraLicenceExpiry?: string
  companyType: 'private_security_company' | 'corporate_security_division' | 'government_agency' | 'ngo_international_org' | 'diplomatic_mission' | 'logistics_infrastructure' | 'individual_professional' | 'other'
  description: string
  website?: string
  establishedYear?: number
  employeeCount?: number
  headquarters: {
    address: string
    city: string
    country: string
    coordinates?: [number, number]
  }
  serviceAreas: string[]
  contactPerson: {
    name: string
    role: string
    email: string
    phone: string
  }
  verificationStatus: VerificationStatus
  verificationDocuments: VerificationDocument[]
  tier: ProviderTier
  rating?: {
    average: number
    count: number
    breakdown: {
      reliability: number
      professionalism: number
      communication: number
      value: number
    }
  }
  completedAssignments: number
  responseTimeHours?: number
  acceptanceRate?: number
  isActive: boolean
  createdAt: string
  updatedAt: string
  lastActiveAt?: string
}

export interface CustomerRequest {
  id: string
  customerId: string
  customerType: 'individual' | 'corporate' | 'enterprise'
  categoryId: ServiceCategoryId
  title: string
  description: string
  eventDetails?: {
    name: string
    type: string
    venue: string
    address: string
    city: string
    country: string
    coordinates?: [number, number]
    startDate: string
    endDate: string
    startTime: string
    endTime: string
    estimatedAttendance: number
    vipCount?: number
    crowdProfile?: string
    specialRequirements?: string
  }
  serviceRequirements: {
    personnelCount: number
    specialisations: string[]
    certificationsRequired: string[]
    equipmentRequired: string[]
    shiftPattern?: string
  }
  budget?: {
    min: number
    max: number
    currency: 'KES' | 'USD'
    type: 'hourly' | 'daily' | 'event' | 'monthly'
  }
  urgency: 'standard' | 'elevated' | 'critical'
  preferredProviderIds?: string[]
  status: RequestStatus
  submittedAt: string
  updatedAt: string
  expiresAt?: string
  assignedProviderId?: string
  assignedAt?: string
  completedAt?: string
}

export interface Quotation {
  id: string
  requestId: string
  providerId: string
  providerName: string
  pricing: {
    model: 'hourly' | 'daily' | 'event' | 'monthly'
    amount: number
    currency: 'KES' | 'USD'
    breakdown: Array<{ item: string; quantity: number; unitPrice: number; total: number }>
    terms: string
  }
  personnel: {
    count: number
    roles: string[]
    certifications: string[]
    profiles: Array<{ name: string; role: string; certifications: string[]; experience: string }>
  }
  equipment: Array<{ item: string; quantity: number; specification: string }>
  timeline: {
    mobilisationHours: number
    availabilityConfirmation: string
  }
  conditions: string[]
  validityDays: number
  status: QuotationStatus
  submittedAt: string
  viewedAt?: string
  respondedAt?: string
  expiresAt: string
}

export interface Assignment {
  id: string
  requestId: string
  quotationId: string
  providerId: string
  customerId: string
  title: string
  status: AssignmentStatus
  scheduledStart: string
  scheduledEnd: string
  actualStart?: string
  actualEnd?: string
  location: {
    address: string
    city: string
    country: string
    coordinates?: [number, number]
  }
  personnel: Array<{
    id: string
    name: string
    role: string
    certifications: string[]
    phone?: string
  }>
  equipment: string[]
  checkpoints: Array<{
    id: string
    title: string
    description: string
    scheduledTime: string
    completedTime?: string
    completedBy?: string
    status: 'pending' | 'completed' | 'skipped'
    notes?: string
  }>
  incidents: string[]
  reports: Array<{
    id: string
    type: 'daily' | 'incident' | 'completion' | 'post_assignment'
    title: string
    content: string
    submittedBy: string
    submittedAt: string
    attachments: string[]
  }>
  feedback?: {
    customerRating?: number
    customerComment?: string
    providerRating?: number
    providerComment?: string
    submittedAt?: string
  }
  payment?: {
    status: 'pending' | 'partial' | 'paid' | 'disputed' | 'refunded'
    amount: number
    currency: 'KES' | 'USD'
    paidAt?: string
    invoiceUrl?: string
  }
  createdAt: string
  updatedAt: string
}

export interface ProviderPersonnel {
  id: string
  providerId: string
  fullName: string
  role: string
  certifications: string[]
  psraCertificationNumber?: string
  psraExpiry?: string
  identityVerified: boolean
  backgroundCheckStatus: 'pending' | 'clear' | 'flagged' | 'expired'
  backgroundCheckDate?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface MarketplaceMetrics {
  totalProviders: number
  verifiedProviders: number
  activeListings: number
  totalRequests: number
  activeRequests: number
  completedAssignments: number
  averageResponseTimeHours: number
  customerSatisfactionScore: number
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'close-protection',
    name: 'Close Protection',
    description: 'Executive, personal, VIP, and delegation protection',
    icon: 'UserCheck',
    services: [
      'Executive protection',
      'Personal security',
      'VIP protection',
      'Corporate delegation protection',
      'Protective transport coordination'
    ],
    verificationRequirements: [
      'Company registration',
      'PSRA close protection licence',
      'Personnel certifications',
      'Insurance (professional liability)',
      'Background checks for all personnel'
    ],
    availabilityNote: 'Providers define service locations. 24/7 on-call available from verified providers.'
  },
  {
    id: 'event-security',
    name: 'Event Security',
    description: 'Conferences, concerts, weddings, corporate functions',
    icon: 'Users',
    services: [
      'Conferences & summits',
      'Concerts & festivals',
      'Private events & weddings',
      'Corporate functions',
      'Sporting events',
      'Crowd management',
      'Event access control',
      'Security planning'
    ],
    verificationRequirements: [
      'Company registration',
      'PSRA event security licence',
      'Crowd management certifications',
      'Public liability insurance',
      'Event-specific risk assessment capability'
    ],
    availabilityNote: 'Subject to provider location and advance booking. Minimum 72 hours for standard events.'
  },
  {
    id: 'guarding',
    name: 'Guarding & Site Security',
    description: 'Static, residential, commercial, and industrial security',
    icon: 'Shield',
    services: [
      'Static guarding',
      'Residential security',
      'Commercial premises',
      'Industrial site security',
      'Mobile patrols',
      'Temporary staffing'
    ],
    verificationRequirements: [
      'Company registration',
      'PSRA guarding licence',
      'Personnel vetting',
      'Insurance (public liability)',
      'Key holding procedures'
    ],
    availabilityNote: 'Available in major urban centres. Rural coverage by arrangement.'
  },
  {
    id: 'consulting',
    name: 'Security Consulting',
    description: 'Risk assessments, audits, planning, and policy development',
    icon: 'Briefcase',
    services: [
      'Security risk assessments',
      'Security audits',
      'Event security planning',
      'Operational consulting',
      'Security policy development'
    ],
    verificationRequirements: [
      'Company registration',
      'Professional indemnity insurance',
      'Consultant certifications',
      'Relevant experience portfolio',
      'PSRA consulting recognition (where applicable)'
    ],
    availabilityNote: 'Remote and on-site consulting available. Lead time varies by scope.'
  },
  {
    id: 'technical',
    name: 'Technical Security',
    description: 'CCTV, access control, alarms, and intrusion detection',
    icon: 'Wrench',
    services: [
      'CCTV installation & monitoring',
      'Access control systems',
      'Alarm & intrusion detection',
      'Security technology integration',
      'Infrastructure maintenance'
    ],
    verificationRequirements: [
      'Company registration',
      'Technical certifications (manufacturer-specific)',
      'Installation licences',
      'Insurance (professional liability)',
      'Maintenance SLA capability'
    ],
    availabilityNote: 'Site survey required before quotation. Installation scheduling by agreement.'
  },
  {
    id: 'specialist',
    name: 'Specialist Services',
    description: 'K9, training, protective driving, and authorised specialties',
    icon: 'Zap',
    services: [
      'K9 services',
      'Security training',
      'Protective driving',
      'Authorised specialist services'
    ],
    verificationRequirements: [
      'Company registration',
      'Specialist licences (K9, driving, etc.)',
      'Handler certifications',
      'Animal welfare compliance (K9)',
      'Specialist insurance'
    ],
    availabilityNote: 'Highly limited availability. Specialist providers by application only.'
  }
]

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  registered: 'Registered',
  submitted: 'Submitted',
  pending_verification: 'Pending Verification',
  verified: 'Verified',
  suspended: 'Suspended',
  rejected: 'Rejected'
}

export const VERIFICATION_STATUS_COLORS: Record<VerificationStatus, string> = {
  registered: '#8B9BAA',
  submitted: '#26C6DA',
  pending_verification: '#F0B44C',
  verified: '#42B883',
  suspended: '#E05252',
  rejected: '#E05252'
}

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under Review',
  quotations_received: 'Quotations Received',
  provider_selected: 'Provider Selected',
  confirmed: 'Confirmed',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed'
}

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  pending: 'Pending',
  sent: 'Sent',
  viewed: 'Viewed',
  accepted: 'Accepted',
  declined: 'Declined',
  expired: 'Expired',
  withdrawn: 'Withdrawn'
}

export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  scheduled: 'Scheduled',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed'
}