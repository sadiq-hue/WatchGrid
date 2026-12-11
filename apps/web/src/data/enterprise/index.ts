export type EnterpriseId = string
export type SiteId = string
export type AssignmentId = string
export type ReportId = string

export type EnterpriseTier = 'starter' | 'professional' | 'enterprise' | 'custom'

export type AssignmentPriority = 'low' | 'medium' | 'high' | 'critical'
export type AssignmentStatus = 'draft' | 'requested' | 'assigned' | 'in_progress' | 'completed' | 'cancelled' | 'disputed'

export type ServiceRequestStatus = 'draft' | 'submitted' | 'under_review' | 'quotations_received' | 'provider_selected' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'

export type MessageType = 'text' | 'file' | 'system' | 'checkpoint' | 'report'
export type MessageDirection = 'inbound' | 'outbound'

export interface Enterprise {
  id: EnterpriseId
  name: string
  tradingName?: string
  registrationNumber: string
  tier: EnterpriseTier
  industry: string
  employeeCount: number
  headquarters: {
    address: string
    city: string
    country: string
    coordinates?: [number, number]
  }
  sites: Site[]
  billing: {
    contactEmail: string
    contactName: string
    paymentMethod: 'invoice' | 'card' | 'bank_transfer'
    currency: 'KES' | 'USD'
    taxId?: string
  }
  settings: {
    requireApprovalForRequests: boolean
    defaultAssignmentPriority: AssignmentPriority
    allowedCategories: string[]
    notificationPreferences: {
      email: boolean
      sms: boolean
      inApp: boolean
      webhook: boolean
    }
  }
  subscription: {
    plan: string
    status: 'active' | 'trial' | 'past_due' | 'cancelled'
    currentPeriodStart: string
    currentPeriodEnd: string
    autoRenew: boolean
  }
  createdAt: string
  updatedAt: string
}

export interface Site {
  id: SiteId
  enterpriseId: EnterpriseId
  name: string
  type: 'office' | 'facility' | 'venue' | 'residential' | 'industrial' | 'retail' | 'construction' | 'event' | 'other'
  address: string
  city: string
  country: string
  coordinates: [number, number]
  contactPerson: {
    name: string
    email: string
    phone: string
    role: string
  }
  riskProfile: {
    level: 'low' | 'medium' | 'high' | 'critical'
    factors: string[]
    lastAssessment: string
  }
  securityRequirements: {
    categories: string[]
    personnelMin: number
    personnelMax: number
    specialRequirements: string[]
    operatingHours: { start: string; end: string; timezone: string }
  }
  activeAssignments: AssignmentId[]
  createdAt: string
  updatedAt: string
}

export interface Assignment {
  id: AssignmentId
  enterpriseId: EnterpriseId
  siteId: SiteId
  providerId: string
  customerId: string
  title: string
  description: string
  category: string
  priority: AssignmentPriority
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
  personnel: AssignmentPersonnel[]
  equipment: string[]
  checkpoints: Checkpoint[]
  incidents: string[]
  reports: Report[]
  messages: Message[]
  feedback?: AssignmentFeedback
  payment?: AssignmentPayment
  createdAt: string
  updatedAt: string
  createdBy: string
}

export interface AssignmentPersonnel {
  id: string
  providerPersonnelId: string
  name: string
  role: string
  certifications: string[]
  phone?: string
  checkInTime?: string
  checkOutTime?: string
  status: 'scheduled' | 'on_site' | 'completed' | 'absent'
  gpsLocation?: [number, number]
}

export interface Checkpoint {
  id: string
  assignmentId: AssignmentId
  title: string
  description: string
  type: 'patrol' | 'inspection' | 'meeting' | 'handover' | 'incident_check' | 'custom'
  scheduledTime: string
  completedTime?: string
  completedBy?: string
  status: 'pending' | 'completed' | 'skipped' | 'overdue'
  location?: [number, number]
  notes?: string
  attachments: string[]
  requiredPersonnel: number
}

export interface Report {
  id: ReportId
  assignmentId: AssignmentId
  type: 'daily' | 'incident' | 'completion' | 'post_assignment' | 'weekly' | 'monthly' | 'custom'
  title: string
  content: string
  submittedBy: string
  submittedAt: string
  attachments: string[]
  status: 'draft' | 'submitted' | 'reviewed' | 'approved' | 'rejected'
  reviewedBy?: string
  reviewedAt?: string
}

export interface Message {
  id: string
  assignmentId: AssignmentId
  senderId: string
  senderType: 'enterprise' | 'provider' | 'personnel' | 'system'
  type: MessageType
  content: string
  attachments: string[]
  timestamp: string
  readAt?: string
  direction: MessageDirection
}

export interface AssignmentFeedback {
  enterpriseRating: number
  enterpriseComment?: string
  providerRating: number
  providerComment?: string
  submittedAt: string
}

export interface AssignmentPayment {
  status: 'pending' | 'partial' | 'paid' | 'disputed' | 'refunded'
  amount: number
  currency: 'KES' | 'USD'
  invoiceUrl?: string
  paidAt?: string
  dueDate: string
  lineItems: PaymentLineItem[]
}

export interface PaymentLineItem {
  description: string
  quantity: number
  unitPrice: number
  total: number
}

export interface EnterpriseServiceRequest {
  id: string
  enterpriseId: EnterpriseId
  siteId?: SiteId
  categoryId: string
  title: string
  description: string
  eventDetails?: {
    name: string
    type: string
    venue: string
    address: string
    city: string
    country: string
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
  status: ServiceRequestStatus
  submittedAt: string
  updatedAt: string
  expiresAt?: string
  assignedProviderId?: string
  quotations: Quotation[]
  createdBy: string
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
    breakdown: PaymentLineItem[]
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
  status: 'pending' | 'sent' | 'viewed' | 'accepted' | 'declined' | 'expired' | 'withdrawn'
  submittedAt: string
  viewedAt?: string
  respondedAt?: string
  expiresAt: string
}

export interface OperationalReport {
  id: string
  enterpriseId: EnterpriseId
  type: 'assignment_summary' | 'provider_performance' | 'site_security' | 'cost_analysis' | 'incident_trends' | 'compliance' | 'personnel_utilization' | 'custom'
  title: string
  period: { start: string; end: string }
  generatedAt: string
  generatedBy: string
  format: 'pdf' | 'excel' | 'json'
  status: 'generating' | 'ready' | 'failed'
  downloadUrl?: string
  filters: Record<string, any>
  summary: {
    totalAssignments: number
    completedAssignments: number
    activeAssignments: number
    totalCost: number
    averageRating: number
    incidentsCount: number
  }
}

export interface EnterpriseMetrics {
  enterpriseId: EnterpriseId
  period: { start: string; end: string }
  assignments: {
    total: number
    byStatus: Record<AssignmentStatus, number>
    byPriority: Record<AssignmentPriority, number>
    byCategory: Record<string, number>
    completionRate: number
    averageDuration: number
  }
  providers: {
    total: number
    active: number
    averageRating: number
    averageResponseTime: number
    topProviders: Array<{ providerId: string; name: string; assignments: number; rating: number }>
  }
  sites: {
    total: number
    active: number
    byRiskLevel: Record<string, number>
    assignmentsPerSite: Record<string, number>
  }
  costs: {
    total: number
    byCategory: Record<string, number>
    byMonth: Record<string, number>
    averagePerAssignment: number
    budgetUtilization: number
  }
  incidents: {
    total: number
    bySeverity: Record<string, number>
    responseTime: number
    resolutionRate: number
  }
  personnel: {
    totalDeployed: number
    utilizationRate: number
    overtimeHours: number
    certificationsExpiring: number
  }
}

export const SAMPLE_ENTERPRISE: Enterprise = {
  id: 'ENT-001',
  name: 'Acme Security Solutions Ltd.',
  tradingName: 'Acme Security',
  registrationNumber: 'CPR/2015/001234',
  tier: 'enterprise',
  industry: 'Technology / Corporate Security',
  employeeCount: 2500,
  headquarters: {
    address: '5th Floor, Delta Corner, Westlands Road',
    city: 'Nairobi',
    country: 'Kenya',
    coordinates: [36.8082, -1.2687]
  },
  sites: [
    {
      id: 'SITE-001',
      enterpriseId: 'ENT-001',
      name: 'Nairobi HQ',
      type: 'office',
      address: '5th Floor, Delta Corner, Westlands Road',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.8082, -1.2687],
      contactPerson: { name: 'Jane Kamau', email: 'jane.kamau@acmesecurity.ke', phone: '+254 722 123 456', role: 'Security Manager' },
      riskProfile: { level: 'medium', factors: ['Urban location', 'High-value assets', 'Public access'], lastAssessment: '2025-11-15' },
      securityRequirements: { categories: ['guarding', 'technical'], personnelMin: 4, personnelMax: 12, specialRequirements: ['24/7 reception', 'CCTV monitoring', 'Access control'], operatingHours: { start: '06:00', end: '22:00', timezone: 'Africa/Nairobi' } },
      activeAssignments: ['ASG-001', 'ASG-003'],
      createdAt: '2024-01-15T00:00:00Z',
      updatedAt: '2025-11-01T00:00:00Z'
    },
    {
      id: 'SITE-002',
      enterpriseId: 'ENT-001',
      name: 'Mombasa Data Center',
      type: 'facility',
      address: 'Mombasa Port Zone, Container Terminal 2',
      city: 'Mombasa',
      country: 'Kenya',
      coordinates: [39.6580, -4.0435],
      contactPerson: { name: 'Ali Hassan', email: 'ali.hassan@acmesecurity.ke', phone: '+254 711 987 654', role: 'Facility Manager' },
      riskProfile: { level: 'high', factors: ['Critical infrastructure', 'Port zone', 'High traffic'], lastAssessment: '2025-10-20' },
      securityRequirements: { categories: ['guarding', 'event-security', 'technical'], personnelMin: 8, personnelMax: 20, specialRequirements: ['Perimeter patrol', 'CCTV', 'Access control', 'Fire suppression monitoring'], operatingHours: { start: '00:00', end: '23:59', timezone: 'Africa/Nairobi' } },
      activeAssignments: ['ASG-002'],
      createdAt: '2024-03-10T00:00:00Z',
      updatedAt: '2025-10-15T00:00:00Z'
    },
    {
      id: 'SITE-003',
      enterpriseId: 'ENT-001',
      name: 'Kampala Regional Office',
      type: 'office',
      address: 'Plot 12, Kololo Hill Drive',
      city: 'Kampala',
      country: 'Uganda',
      coordinates: [32.5825, 0.3136],
      contactPerson: { name: 'Grace Nakato', email: 'grace.nakato@acmesecurity.ug', phone: '+256 772 345 678', role: 'Regional Security Lead' },
      riskProfile: { level: 'medium', factors: ['Urban', 'Diplomatic zone'], lastAssessment: '2025-11-01' },
      securityRequirements: { categories: ['guarding', 'close-protection'], personnelMin: 2, personnelMax: 6, specialRequirements: ['Executive protection', 'Visitor screening'], operatingHours: { start: '07:00', end: '19:00', timezone: 'Africa/Kampala' } },
      activeAssignments: [],
      createdAt: '2024-06-15T00:00:00Z',
      updatedAt: '2025-11-01T00:00:00Z'
    }
  ],
  billing: {
    contactEmail: 'billing@acmesecurity.ke',
    contactName: 'Finance Team',
    paymentMethod: 'invoice',
    currency: 'KES',
    taxId: 'P051234567X'
  },
  settings: {
    requireApprovalForRequests: true,
    defaultAssignmentPriority: 'medium',
    allowedCategories: ['guarding', 'event-security', 'close-protection', 'technical', 'consulting'],
    notificationPreferences: { email: true, sms: true, inApp: true, webhook: false }
  },
  subscription: {
    plan: 'Enterprise Annual',
    status: 'active',
    currentPeriodStart: '2026-01-01',
    currentPeriodEnd: '2026-12-31',
    autoRenew: true
  },
  createdAt: '2024-01-15T00:00:00Z',
  updatedAt: '2025-11-28T00:00:00Z'
}

export const SAMPLE_ASSIGNMENTS: Assignment[] = [
  {
    id: 'ASG-001',
    enterpriseId: 'ENT-001',
    siteId: 'SITE-001',
    providerId: 'PROV-001',
    customerId: 'CUST-001',
    title: 'Nairobi HQ - 24/7 Guarding & Access Control',
    description: 'Continuous guarding of Nairobi headquarters with access control, CCTV monitoring, and visitor management.',
    category: 'guarding',
    priority: 'high',
    status: 'in_progress',
    scheduledStart: '2026-01-01T00:00:00Z',
    scheduledEnd: '2026-12-31T23:59:59Z',
    actualStart: '2026-01-01T00:00:00Z',
    location: { address: '5th Floor, Delta Corner, Westlands Road', city: 'Nairobi', country: 'Kenya', coordinates: [36.8082, -1.2687] },
    personnel: [
      { id: 'PER-ASG-001-01', providerPersonnelId: 'PER-001', name: 'James Ochieng', role: 'Team Leader', certifications: ['PSRA Guarding', 'PSRA Close Protection', 'Crowd Management'], phone: '+254 722 123 456', checkInTime: '2026-01-15T06:00:00Z', status: 'on_site', gpsLocation: [36.8082, -1.2687] },
      { id: 'PER-ASG-001-02', providerPersonnelId: 'PER-002', name: 'Mary Wambui', role: 'Deputy Team Leader', certifications: ['PSRA Close Protection', 'Advanced Driving'], phone: '+254 733 987 654', checkInTime: '2026-01-15T06:00:00Z', status: 'on_site', gpsLocation: [36.8082, -1.2687] },
      { id: 'PER-ASG-001-03', providerPersonnelId: 'PER-003', name: 'Peter Mwangi', role: 'Access Control Officer', certifications: ['PSRA Guarding', 'First Aid'], phone: '+254 700 111 222', checkInTime: '2026-01-15T06:00:00Z', status: 'on_site', gpsLocation: [36.8082, -1.2687] }
    ],
    equipment: ['CCTV System (16 cameras)', 'Access Control System', 'Patrol Vehicle', 'Radio Network', 'Metal Detector'],
    checkpoints: [
      { id: 'CP-001', assignmentId: 'ASG-001', title: 'Shift Handover - Morning', description: 'Incoming team briefing, equipment check, log review', type: 'handover', scheduledTime: '2026-01-15T06:00:00Z', completedTime: '2026-01-15T06:15:00Z', completedBy: 'PER-ASG-001-01', status: 'completed', notes: 'All equipment operational. No incidents overnight.', attachments: [], requiredPersonnel: 3 },
      { id: 'CP-002', assignmentId: 'ASG-001', title: 'Perimeter Patrol - 08:00', description: 'Complete perimeter walk, check fence integrity, verify camera feeds', type: 'patrol', scheduledTime: '2026-01-15T08:00:00Z', completedTime: '2026-01-15T08:30:00Z', completedBy: 'PER-ASG-001-02', status: 'completed', location: [36.8082, -1.2687], attachments: [], requiredPersonnel: 1 },
      { id: 'CP-003', assignmentId: 'ASG-001', title: 'Visitor Log Audit', description: 'Review visitor entries for previous 24 hours, flag anomalies', type: 'inspection', scheduledTime: '2026-01-15T09:00:00Z', status: 'pending', attachments: [], requiredPersonnel: 1 },
      { id: 'CP-004', assignmentId: 'ASG-001', title: 'Shift Handover - Afternoon', description: 'Outgoing team briefing, incident log transfer', type: 'handover', scheduledTime: '2026-01-15T14:00:00Z', status: 'pending', attachments: [], requiredPersonnel: 3 }
    ],
    incidents: [],
    reports: [
      { id: 'RPT-001', assignmentId: 'ASG-001', type: 'daily', title: 'Daily Operations Report - 2026-01-14', content: 'All checkpoints completed. No incidents. Equipment operational. Visitor count: 142.', submittedBy: 'James Ochieng', submittedAt: '2026-01-14T18:00:00Z', attachments: [], status: 'approved', reviewedBy: 'Jane Kamau', reviewedAt: '2026-01-15T08:00:00Z' }
    ],
    messages: [
      { id: 'MSG-001', assignmentId: 'ASG-001', senderId: 'Jane Kamau', senderType: 'enterprise', type: 'text', content: 'Please ensure all visitor badges are collected at end of day.', attachments: [], timestamp: '2026-01-15T09:30:00Z', readAt: '2026-01-15T09:35:00Z', direction: 'outbound' },
      { id: 'MSG-002', assignmentId: 'ASG-001', senderId: 'James Ochieng', senderType: 'provider', type: 'text', content: 'Acknowledged. Badge collection procedure enforced.', attachments: [], timestamp: '2026-01-15T09:36:00Z', readAt: '2026-01-15T09:40:00Z', direction: 'inbound' }
    ],
    payment: { status: 'paid', amount: 1250000, currency: 'KES', paidAt: '2026-01-10T00:00:00Z', dueDate: '2026-01-10', lineItems: [{ description: 'Guarding Services - January', quantity: 1, unitPrice: 1000000, total: 1000000 }, { description: 'CCTV Monitoring', quantity: 1, unitPrice: 150000, total: 150000 }, { description: 'Access Control Management', quantity: 1, unitPrice: 100000, total: 100000 }] },
    createdAt: '2025-12-15T00:00:00Z',
    updatedAt: '2026-01-15T06:15:00Z',
    createdBy: 'Jane Kamau'
  },
  {
    id: 'ASG-002',
    enterpriseId: 'ENT-001',
    siteId: 'SITE-002',
    providerId: 'PROV-002',
    customerId: 'CUST-001',
    title: 'Mombasa Data Center - Perimeter Security & Monitoring',
    description: '24/7 perimeter security for critical data center infrastructure including patrol, CCTV, and access control.',
    category: 'guarding',
    priority: 'critical',
    status: 'in_progress',
    scheduledStart: '2026-01-01T00:00:00Z',
    scheduledEnd: '2026-12-31T23:59:59Z',
    actualStart: '2026-01-01T00:00:00Z',
    location: { address: 'Mombasa Port Zone, Container Terminal 2', city: 'Mombasa', country: 'Kenya', coordinates: [39.6580, -4.0435] },
    personnel: [
      { id: 'PER-ASG-002-01', providerPersonnelId: 'PER-004', name: 'Fatuma Hassan', role: 'Team Leader', certifications: ['PSRA Guarding', 'Port Security'], phone: '+254 711 987 654', checkInTime: '2026-01-15T06:00:00Z', status: 'on_site', gpsLocation: [39.6580, -4.0435] }
    ],
    equipment: ['Patrol Boat', 'Jet Ski', 'Watchtowers (4)', 'CCTV System', 'Access Control', 'Radio Network', 'Medical Station'],
    checkpoints: [
      { id: 'CP-005', assignmentId: 'ASG-002', title: 'Marine Perimeter Patrol', description: 'Boat patrol around facility perimeter', type: 'patrol', scheduledTime: '2026-01-15T06:30:00Z', completedTime: '2026-01-15T07:15:00Z', completedBy: 'PER-ASG-002-01', status: 'completed', location: [39.6580, -4.0435], attachments: [], requiredPersonnel: 2 },
      { id: 'CP-006', assignmentId: 'ASG-002', title: 'Access Point Inspection', description: 'Verify all entry points secured, badge readers functional', type: 'inspection', scheduledTime: '2026-01-15T08:00:00Z', status: 'pending', attachments: [], requiredPersonnel: 1 }
    ],
    incidents: [],
    reports: [],
    messages: [],
    payment: { status: 'paid', amount: 3500000, currency: 'KES', paidAt: '2026-01-10T00:00:00Z', dueDate: '2026-01-10', lineItems: [{ description: 'Port Facility Guarding - January', quantity: 1, unitPrice: 3000000, total: 3000000 }, { description: 'Marine Patrol', quantity: 1, unitPrice: 500000, total: 500000 }] },
    createdAt: '2025-12-20T00:00:00Z',
    updatedAt: '2026-01-15T07:15:00Z',
    createdBy: 'Ali Hassan'
  },
  {
    id: 'ASG-003',
    enterpriseId: 'ENT-001',
    siteId: 'SITE-001',
    providerId: 'PROV-001',
    customerId: 'CUST-001',
    title: 'Annual Board Meeting - Executive Protection',
    description: 'Close protection for board members attending quarterly board meeting at Nairobi HQ.',
    category: 'close-protection',
    priority: 'high',
    status: 'completed',
    scheduledStart: '2026-01-10T07:00:00Z',
    scheduledEnd: '2026-01-10T14:00:00Z',
    actualStart: '2026-01-10T06:45:00Z',
    actualEnd: '2026-01-10T13:30:00Z',
    location: { address: '5th Floor, Delta Corner, Westlands Road', city: 'Nairobi', country: 'Kenya', coordinates: [36.8082, -1.2687] },
    personnel: [
      { id: 'PER-ASG-003-01', providerPersonnelId: 'PER-001', name: 'James Ochieng', role: 'Team Leader', certifications: ['PSRA Close Protection', 'Advanced Driving', 'Crowd Management'], phone: '+254 722 123 456', checkInTime: '2026-01-10T06:45:00Z', checkOutTime: '2026-01-10T13:30:00Z', status: 'completed', gpsLocation: [36.8082, -1.2687] },
      { id: 'PER-ASG-003-02', providerPersonnelId: 'PER-002', name: 'Mary Wambui', role: 'Close Protection Officer', certifications: ['PSRA Close Protection', 'Advanced Driving', 'Tactical First Aid'], phone: '+254 733 987 654', checkInTime: '2026-01-10T06:45:00Z', checkOutTime: '2026-01-10T13:30:00Z', status: 'completed', gpsLocation: [36.8082, -1.2687] }
    ],
    equipment: ['Armoured Vehicle', 'Comms Equipment', 'Medical Kit', 'GPS Tracking'],
    checkpoints: [
      { id: 'CP-007', assignmentId: 'ASG-003', title: 'Advance Team Arrival', description: 'Venue sweep, secure perimeter, establish comms', type: 'patrol', scheduledTime: '2026-01-10T06:30:00Z', completedTime: '2026-01-10T06:45:00Z', completedBy: 'PER-ASG-003-01', status: 'completed', attachments: [], requiredPersonnel: 2 },
      { id: 'CP-008', assignmentId: 'ASG-003', title: 'Principal Escort - Arrival', description: 'Board members escorted from vehicles to boardroom', type: 'patrol', scheduledTime: '2026-01-10T08:00:00Z', completedTime: '2026-01-10T08:15:00Z', completedBy: 'PER-ASG-003-01', status: 'completed', attachments: [], requiredPersonnel: 2 },
      { id: 'CP-009', assignmentId: 'ASG-003', title: 'Meeting Monitoring', description: 'Continuous monitoring during board meeting', type: 'inspection', scheduledTime: '2026-01-10T08:30:00Z', completedTime: '2026-01-10T12:30:00Z', completedBy: 'PER-ASG-003-02', status: 'completed', attachments: [], requiredPersonnel: 1 },
      { id: 'CP-010', assignmentId: 'ASG-003', title: 'Principal Escort - Departure', description: 'Board members escorted from boardroom to vehicles', type: 'patrol', scheduledTime: '2026-01-10T13:00:00Z', completedTime: '2026-01-10T13:15:00Z', completedBy: 'PER-ASG-003-01', status: 'completed', attachments: [], requiredPersonnel: 2 },
      { id: 'CP-011', assignmentId: 'ASG-003', title: 'Post-Operation Debrief', description: 'Team debrief, equipment check, log finalization', type: 'handover', scheduledTime: '2026-01-10T13:15:00Z', completedTime: '2026-01-10T13:30:00Z', completedBy: 'PER-ASG-003-01', status: 'completed', attachments: [], requiredPersonnel: 2 }
    ],
    incidents: [],
    reports: [
      { id: 'RPT-002', assignmentId: 'ASG-003', type: 'completion', title: 'Board Meeting Protection - Completion Report', content: 'Operation completed successfully. All principals transported safely. No incidents. Equipment returned. Team debriefed.', submittedBy: 'James Ochieng', submittedAt: '2026-01-10T14:00:00Z', attachments: ['ASG-003_checklist.pdf', 'ASG-003_photos.zip'], status: 'approved', reviewedBy: 'Jane Kamau', reviewedAt: '2026-01-11T09:00:00Z' }
    ],
    messages: [
      { id: 'MSG-003', assignmentId: 'ASG-003', senderId: 'Jane Kamau', senderType: 'enterprise', type: 'text', content: 'Meeting running 30 mins late. Adjust departure timeline.', attachments: [], timestamp: '2026-01-10T12:00:00Z', readAt: '2026-01-10T12:02:00Z', direction: 'outbound' },
      { id: 'MSG-004', assignmentId: 'ASG-003', senderId: 'James Ochieng', senderType: 'provider', type: 'text', content: 'Adjusted. Vehicles repositioned. Departure at 13:30 confirmed.', attachments: [], timestamp: '2026-01-10T12:03:00Z', readAt: '2026-01-10T12:05:00Z', direction: 'inbound' }
    ],
    feedback: { enterpriseRating: 5, enterpriseComment: 'Professional, punctual, excellent communication throughout.', providerRating: 5, providerComment: 'Well-organized client. Clear requirements. Smooth operation.', submittedAt: '2026-01-11T10:00:00Z' },
    payment: { status: 'paid', amount: 240000, currency: 'KES', paidAt: '2026-01-15T00:00:00Z', dueDate: '2026-01-20', lineItems: [{ description: 'Executive Protection (2 officers, 7 hours)', quantity: 14, unitPrice: 15000, total: 210000 }, { description: 'Armoured Vehicle', quantity: 1, unitPrice: 30000, total: 30000 }] },
    createdAt: '2026-01-05T00:00:00Z',
    updatedAt: '2026-01-10T14:00:00Z',
    createdBy: 'Jane Kamau'
  }
]

export const SAMPLE_SERVICE_REQUESTS: EnterpriseServiceRequest[] = [
  {
    id: 'REQ-ENT-001',
    enterpriseId: 'ENT-001',
    siteId: 'SITE-001',
    categoryId: 'event-security',
    title: 'Q2 Town Hall Meeting Security',
    description: 'Security for quarterly all-hands meeting with 500+ employees.',
    eventDetails: { name: 'Acme Q2 Town Hall 2026', type: 'Corporate Function', venue: 'Nairobi HQ - Main Auditorium', address: '5th Floor, Delta Corner, Westlands Road', city: 'Nairobi', country: 'Kenya', startDate: '2026-04-15', endDate: '2026-04-15', startTime: '08:00', endTime: '12:00', estimatedAttendance: 550, vipCount: 10, crowdProfile: 'Employees, executives, board members', specialRequirements: 'Executive protection for CEO/CTO, equipment security for presentation gear, media management' },
    serviceRequirements: { personnelCount: 8, specialisations: ['Event Security', 'VIP Protection', 'Access Control'], certificationsRequired: ['PSRA Event Security', 'First Aid'], equipmentRequired: ['Metal Detectors', 'Comms Network', 'CCTV'], shiftPattern: 'Single shift 06:00-13:00' },
    budget: { min: 400000, max: 600000, currency: 'KES', type: 'event' },
    urgency: 'standard',
    preferredProviderIds: ['PROV-001'],
    status: 'quotations_received',
    submittedAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-01-12T14:00:00Z',
    expiresAt: '2026-03-15T23:59:59Z',
    quotations: [
      { id: 'QUO-ENT-001', requestId: 'REQ-ENT-001', providerId: 'PROV-001', providerName: 'Sentinel Security Solutions Ltd.', pricing: { model: 'event', amount: 480000, currency: 'KES', breakdown: [{ description: 'Event Security Officers (6)', quantity: 6, unitPrice: 40000, total: 240000 }, { description: 'VIP Protection (2)', quantity: 2, unitPrice: 60000, total: 120000 }, { description: 'Equipment Hire', quantity: 1, unitPrice: 80000, total: 80000 }, { description: 'Management & Coordination', quantity: 1, unitPrice: 40000, total: 40000 }], terms: '50% deposit on confirmation, balance 7 days post-event.' }, personnel: { count: 8, roles: ['Team Leader', 'Event Security', 'VIP Protection', 'Access Control'], certifications: ['PSRA Event Security', 'First Aid'], profiles: [{ name: 'James Ochieng', role: 'Team Leader', certifications: ['PSRA Event Security', 'Crowd Management'], experience: '12 years, 200+ events' }] }, equipment: [{ item: 'Walkthrough Metal Detectors', quantity: 2, specification: 'Garrett PD 6500i' }, { item: 'Comms Network', quantity: 1, specification: 'Encrypted, 10+ channels' }], timeline: { mobilisationHours: 4, availabilityConfirmation: '2026-01-15T10:00:00Z' }, conditions: ['Client provides attendee list by 2026-04-01'], validityDays: 30, status: 'sent', submittedAt: '2026-01-12T14:00:00Z', viewedAt: '2026-01-12T15:00:00Z', expiresAt: '2026-02-11T23:59:59Z' }
    ],
    createdBy: 'Jane Kamau'
  }
]

export const SAMPLE_OPERATIONAL_REPORTS: OperationalReport[] = [
  {
    id: 'RPT-OPS-001',
    enterpriseId: 'ENT-001',
    type: 'assignment_summary',
    title: 'Q1 2026 Assignment Summary',
    period: { start: '2026-01-01', end: '2026-03-31' },
    generatedAt: '2026-04-01T10:00:00Z',
    generatedBy: 'Jane Kamau',
    format: 'pdf',
    status: 'ready',
    downloadUrl: '/reports/RPT-OPS-001.pdf',
    filters: { sites: ['SITE-001', 'SITE-002'], categories: ['guarding', 'close-protection'] },
    summary: { totalAssignments: 3, completedAssignments: 1, activeAssignments: 2, totalCost: 4990000, averageRating: 5.0, incidentsCount: 0 }
  },
  {
    id: 'RPT-OPS-002',
    enterpriseId: 'ENT-001',
    type: 'cost_analysis',
    title: 'Q1 2026 Security Cost Analysis',
    period: { start: '2026-01-01', end: '2026-03-31' },
    generatedAt: '2026-04-01T10:30:00Z',
    generatedBy: 'Finance Team',
    format: 'excel',
    status: 'ready',
    downloadUrl: '/reports/RPT-OPS-002.xlsx',
    filters: { sites: ['SITE-001', 'SITE-002', 'SITE-003'] },
    summary: { totalAssignments: 3, completedAssignments: 1, activeAssignments: 2, totalCost: 4990000, averageRating: 5.0, incidentsCount: 0 }
  },
  {
    id: 'RPT-OPS-003',
    enterpriseId: 'ENT-001',
    type: 'provider_performance',
    title: 'Provider Performance Review - Q1 2026',
    period: { start: '2026-01-01', end: '2026-03-31' },
    generatedAt: '2026-04-01T11:00:00Z',
    generatedBy: 'Jane Kamau',
    format: 'pdf',
    status: 'generating',
    filters: { providers: ['PROV-001', 'PROV-002'] },
    summary: { totalAssignments: 3, completedAssignments: 1, activeAssignments: 2, totalCost: 4990000, averageRating: 5.0, incidentsCount: 0 }
  }
]

export const SAMPLE_ENTERPRISE_METRICS: EnterpriseMetrics = {
  enterpriseId: 'ENT-001',
  period: { start: '2026-01-01', end: '2026-03-31' },
  assignments: {
    total: 3,
    byStatus: { in_progress: 2, completed: 1, draft: 0, requested: 0, assigned: 0, cancelled: 0, disputed: 0 },
    byPriority: { low: 0, medium: 0, high: 2, critical: 1 },
    byCategory: { guarding: 2, 'close-protection': 1 },
    completionRate: 33.3,
    averageDuration: 720
  },
  providers: {
    total: 2,
    active: 2,
    averageRating: 5.0,
    averageResponseTime: 2.6,
    topProviders: [
      { providerId: 'PROV-001', name: 'Sentinel Security Solutions Ltd.', assignments: 2, rating: 5.0 },
      { providerId: 'PROV-002', name: 'Coastal Guard Services Ltd.', assignments: 1, rating: 5.0 }
    ]
  },
  sites: {
    total: 3,
    active: 2,
    byRiskLevel: { low: 0, medium: 2, high: 1, critical: 0 },
    assignmentsPerSite: { 'SITE-001': 2, 'SITE-002': 1, 'SITE-003': 0 }
  },
  costs: {
    total: 4990000,
    byCategory: { guarding: 4750000, 'close-protection': 240000 },
    byMonth: { '2026-01': 4990000 },
    averagePerAssignment: 1663333,
    budgetUtilization: 83.2
  },
  incidents: {
    total: 0,
    bySeverity: { critical: 0, warning: 0, routine: 0 },
    responseTime: 0,
    resolutionRate: 100
  },
  personnel: {
    totalDeployed: 6,
    utilizationRate: 94.5,
    overtimeHours: 12.5,
    certificationsExpiring: 2
  }
}

export function getEnterpriseById(id: EnterpriseId): Enterprise | undefined {
  return id === 'ENT-001' ? SAMPLE_ENTERPRISE : undefined
}

export function getAssignmentsByEnterprise(enterpriseId: EnterpriseId): Assignment[] {
  return SAMPLE_ASSIGNMENTS.filter(a => a.enterpriseId === enterpriseId)
}

export function getAssignmentsBySite(siteId: SiteId): Assignment[] {
  return SAMPLE_ASSIGNMENTS.filter(a => a.siteId === siteId)
}

export function getAssignmentsByProvider(providerId: string): Assignment[] {
  return SAMPLE_ASSIGNMENTS.filter(a => a.providerId === providerId)
}

export function getAssignmentById(id: AssignmentId): Assignment | undefined {
  return SAMPLE_ASSIGNMENTS.find(a => a.id === id)
}

export function getServiceRequestsByEnterprise(enterpriseId: EnterpriseId): EnterpriseServiceRequest[] {
  return SAMPLE_SERVICE_REQUESTS.filter(r => r.enterpriseId === enterpriseId)
}

export function getOperationalReportsByEnterprise(enterpriseId: EnterpriseId): OperationalReport[] {
  return SAMPLE_OPERATIONAL_REPORTS.filter(r => r.enterpriseId === enterpriseId)
}

export function getEnterpriseMetrics(enterpriseId: EnterpriseId): EnterpriseMetrics | undefined {
  return enterpriseId === 'ENT-001' ? SAMPLE_ENTERPRISE_METRICS : undefined
}
