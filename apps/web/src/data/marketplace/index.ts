import {
  ProviderProfile,
  ServiceListing,
  CustomerRequest,
  Quotation,
  Assignment,
  ProviderPersonnel,
  MarketplaceMetrics,
  VerificationStatus,
  ServiceCategoryId,
  VERIFICATION_STATUS_LABELS,
} from '@/types/marketplace'

export type {
  Assignment,
  CustomerRequest,
  ProviderProfile,
  Quotation,
  ServiceCategory,
  ServiceListing,
} from '@/types/marketplace'

export const SAMPLE_PROVIDERS: ProviderProfile[] = [
  {
    id: 'PROV-001',
    userId: 'user-prov-001',
    companyName: 'Sentinel Security Solutions Ltd.',
    tradingName: 'Sentinel Security',
    registrationNumber: 'CPR/2018/04521',
    psraLicenceNumber: 'PSRA/CP/2021/00123',
    psraLicenceExpiry: '2026-12-31',
    companyType: 'private_security_company',
    description: 'Leading provider of executive protection, event security, and consulting services across East Africa. Established 2018 with operations in Kenya, Uganda, and Tanzania. ISO 9001:2015 certified.',
    website: 'https://sentinelsecurity.ke',
    establishedYear: 2018,
    employeeCount: 247,
    headquarters: {
      address: '5th Floor, Delta Corner, Westlands Road',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.8082, -1.2687]
    },
    serviceAreas: ['Nairobi', 'Mombasa', 'Kisumu', 'Kampala', 'Kigali', 'Dar es Salaam'],
    contactPerson: {
      name: 'James Ochieng',
      role: 'Director of Operations',
      email: 'j.ochieng@sentinelsecurity.ke',
      phone: '+254 722 123 456'
    },
    verificationStatus: 'verified',
    verificationDocuments: [
      {
        id: 'doc-001',
        providerId: 'PROV-001',
        type: 'company_registration',
        name: 'Certificate of Incorporation',
        fileUrl: '/docs/prov-001/incorporation.pdf',
        status: 'approved',
        submittedAt: '2024-01-15T10:00:00Z',
        reviewedAt: '2024-01-16T14:30:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-002',
        providerId: 'PROV-001',
        type: 'psra_licence',
        name: 'PSRA Operating Licence',
        fileUrl: '/docs/prov-001/psra-licence.pdf',
        status: 'approved',
        submittedAt: '2024-01-15T10:00:00Z',
        reviewedAt: '2024-01-16T14:30:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2026-12-31'
      },
      {
        id: 'doc-003',
        providerId: 'PROV-001',
        type: 'insurance',
        name: 'Professional Liability Insurance',
        fileUrl: '/docs/prov-001/insurance.pdf',
        status: 'approved',
        submittedAt: '2024-01-15T10:00:00Z',
        reviewedAt: '2024-01-16T14:30:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2025-12-31'
      },
      {
        id: 'doc-004',
        providerId: 'PROV-001',
        type: 'professional_certificate',
        name: 'ISO 9001:2015 Certificate',
        fileUrl: '/docs/prov-001/iso-cert.pdf',
        status: 'approved',
        submittedAt: '2024-01-15T10:00:00Z',
        reviewedAt: '2024-01-16T14:30:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2027-03-01'
      }
    ],
    tier: 'premium',
    rating: {
      average: 4.7,
      count: 34,
      breakdown: {
        reliability: 4.8,
        professionalism: 4.7,
        communication: 4.6,
        value: 4.5
      }
    },
    completedAssignments: 156,
    responseTimeHours: 2.3,
    acceptanceRate: 89,
    isActive: true,
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2025-11-20T08:00:00Z',
    lastActiveAt: '2025-11-28T14:32:00Z'
  },
  {
    id: 'PROV-002',
    userId: 'user-prov-002',
    companyName: 'Coastal Guard Services Ltd.',
    tradingName: 'Coastal Guard',
    registrationNumber: 'CPR/2020/01234',
    psraLicenceNumber: 'PSRA/CP/2022/00456',
    psraLicenceExpiry: '2027-06-30',
    companyType: 'private_security_company',
    description: 'Specialist in coastal and maritime security, port facility protection, and event security for the coastal region. Strong presence in Mombasa, Kilifi, and Kwale counties.',
    website: 'https://coastalguard.ke',
    establishedYear: 2020,
    employeeCount: 89,
    headquarters: {
      address: 'Mombasa Port Authority Building, Moi Avenue',
      city: 'Mombasa',
      country: 'Kenya',
      coordinates: [39.6580, -4.0435]
    },
    serviceAreas: ['Mombasa', 'Kilifi', 'Kwale', 'Malindi', 'Lamu'],
    contactPerson: {
      name: 'Fatuma Hassan',
      role: 'Managing Director',
      email: 'f.hassan@coastalguard.ke',
      phone: '+254 711 987 654'
    },
    verificationStatus: 'verified',
    verificationDocuments: [
      {
        id: 'doc-005',
        providerId: 'PROV-002',
        type: 'company_registration',
        name: 'Certificate of Incorporation',
        fileUrl: '/docs/prov-002/incorporation.pdf',
        status: 'approved',
        submittedAt: '2024-03-10T09:00:00Z',
        reviewedAt: '2024-03-11T11:00:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-006',
        providerId: 'PROV-002',
        type: 'psra_licence',
        name: 'PSRA Operating Licence',
        fileUrl: '/docs/prov-002/psra-licence.pdf',
        status: 'approved',
        submittedAt: '2024-03-10T09:00:00Z',
        reviewedAt: '2024-03-11T11:00:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2027-06-30'
      },
      {
        id: 'doc-007',
        providerId: 'PROV-002',
        type: 'insurance',
        name: 'Public Liability Insurance',
        fileUrl: '/docs/prov-002/insurance.pdf',
        status: 'approved',
        submittedAt: '2024-03-10T09:00:00Z',
        reviewedAt: '2024-03-11T11:00:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2025-09-15'
      }
    ],
    tier: 'standard',
    rating: {
      average: 4.5,
      count: 18,
      breakdown: {
        reliability: 4.6,
        professionalism: 4.4,
        communication: 4.5,
        value: 4.6
      }
    },
    completedAssignments: 67,
    responseTimeHours: 3.1,
    acceptanceRate: 82,
    isActive: true,
    createdAt: '2024-03-10T09:00:00Z',
    updatedAt: '2025-11-15T10:00:00Z',
    lastActiveAt: '2025-11-28T12:00:00Z'
  },
  {
    id: 'PROV-003',
    userId: 'user-prov-003',
    companyName: 'Rift Valley Security Consulting',
    tradingName: 'RV Security Consulting',
    registrationNumber: 'CPR/2019/00789',
    psraLicenceNumber: 'PSRA/CP/2022/00789',
    psraLicenceExpiry: '2027-03-15',
    companyType: 'private_security_company',
    description: 'Boutique security consulting firm specialising in risk assessments, security audits, and policy development for corporate clients, NGOs, and diplomatic missions. Principal consultants hold CPP, PSP, and CISSP certifications.',
    website: 'https://rvconsulting.ke',
    establishedYear: 2019,
    employeeCount: 12,
    headquarters: {
      address: 'Suite 12, The Hub, Karen',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.7129, -1.3197]
    },
    serviceAreas: ['Nairobi', 'Naivasha', 'Nakuru', 'Eldoret', 'Kampala'],
    contactPerson: {
      name: 'Dr. Peter Kamau',
      role: 'Principal Consultant',
      email: 'p.kamau@rvconsulting.ke',
      phone: '+254 733 456 789'
    },
    verificationStatus: 'verified',
    verificationDocuments: [
      {
        id: 'doc-008',
        providerId: 'PROV-003',
        type: 'company_registration',
        name: 'Certificate of Incorporation',
        fileUrl: '/docs/prov-003/incorporation.pdf',
        status: 'approved',
        submittedAt: '2024-02-20T10:00:00Z',
        reviewedAt: '2024-02-21T15:00:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-009',
        providerId: 'PROV-003',
        type: 'psra_licence',
        name: 'PSRA Consulting Licence',
        fileUrl: '/docs/prov-003/psra-licence.pdf',
        status: 'approved',
        submittedAt: '2024-02-20T10:00:00Z',
        reviewedAt: '2024-02-21T15:00:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2027-03-15'
      },
      {
        id: 'doc-010',
        providerId: 'PROV-003',
        type: 'professional_certificate',
        name: 'CPP, PSP, CISSP Certifications',
        fileUrl: '/docs/prov-003/certs.pdf',
        status: 'approved',
        submittedAt: '2024-02-20T10:00:00Z',
        reviewedAt: '2024-02-21T15:00:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-011',
        providerId: 'PROV-003',
        type: 'insurance',
        name: 'Professional Indemnity Insurance',
        fileUrl: '/docs/prov-003/pi-insurance.pdf',
        status: 'approved',
        submittedAt: '2024-02-20T10:00:00Z',
        reviewedAt: '2024-02-21T15:00:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2025-11-30'
      }
    ],
    tier: 'premium',
    rating: {
      average: 4.9,
      count: 23,
      breakdown: {
        reliability: 4.9,
        professionalism: 5.0,
        communication: 4.8,
        value: 4.7
      }
    },
    completedAssignments: 41,
    responseTimeHours: 1.8,
    acceptanceRate: 91,
    isActive: true,
    createdAt: '2024-02-20T10:00:00Z',
    updatedAt: '2025-11-10T14:00:00Z',
    lastActiveAt: '2025-11-27T16:45:00Z'
  },
  {
    id: 'PROV-004',
    userId: 'user-prov-004',
    companyName: 'Apex Technical Security Systems',
    tradingName: 'Apex Technical',
    registrationNumber: 'CPR/2021/00321',
    psraLicenceNumber: 'PSRA/CP/2023/00112',
    psraLicenceExpiry: '2027-11-20',
    companyType: 'private_security_company',
    description: 'Technical security specialist focusing on CCTV, access control, alarm systems, and integrated security technology solutions. Authorised installer for Hikvision, Dahua, and HID Global.',
    website: 'https://apextechnical.ke',
    establishedYear: 2021,
    employeeCount: 45,
    headquarters: {
      address: 'Industrial Area, Enterprise Road',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.8725, -1.3102]
    },
    serviceAreas: ['Nairobi', 'Kiambu', 'Machakos', 'Kajiado', 'Thika'],
    contactPerson: {
      name: 'Michael Njoroge',
      role: 'Technical Director',
      email: 'm.njoroge@apextechnical.ke',
      phone: '+254 700 111 222'
    },
    verificationStatus: 'pending_verification',
    verificationDocuments: [
      {
        id: 'doc-012',
        providerId: 'PROV-004',
        type: 'company_registration',
        name: 'Certificate of Incorporation',
        fileUrl: '/docs/prov-004/incorporation.pdf',
        status: 'approved',
        submittedAt: '2024-06-15T09:00:00Z',
        reviewedAt: '2024-06-16T10:00:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-013',
        providerId: 'PROV-004',
        type: 'psra_licence',
        name: 'PSRA Technical Security Licence',
        fileUrl: '/docs/prov-004/psra-licence.pdf',
        status: 'pending',
        submittedAt: '2024-06-15T09:00:00Z'
      },
      {
        id: 'doc-014',
        providerId: 'PROV-004',
        type: 'professional_certificate',
        name: 'Manufacturer Certifications',
        fileUrl: '/docs/prov-004/mfr-certs.pdf',
        status: 'pending',
        submittedAt: '2024-06-15T09:00:00Z'
      },
      {
        id: 'doc-015',
        providerId: 'PROV-004',
        type: 'insurance',
        name: 'Professional Liability Insurance',
        fileUrl: '/docs/prov-004/insurance.pdf',
        status: 'pending',
        submittedAt: '2024-06-15T09:00:00Z'
      }
    ],
    tier: 'standard',
    completedAssignments: 0,
    isActive: true,
    createdAt: '2024-06-15T09:00:00Z',
    updatedAt: '2025-11-20T09:00:00Z',
    lastActiveAt: '2025-11-26T11:00:00Z'
  },
  {
    id: 'PROV-005',
    userId: 'user-prov-005',
    companyName: 'K9 Tactical Unit Ltd.',
    tradingName: 'K9 Tactical',
    registrationNumber: 'CPR/2017/00999',
    psraLicenceNumber: 'PSRA/CP/2021/00334',
    psraLicenceExpiry: '2026-08-31',
    companyType: 'private_security_company',
    description: 'Specialist K9 services for explosive detection, narcotics detection, and patrol. Fully certified handlers with Kenya Police and private sector experience. 12 operational dogs.',
    website: 'https://k9tactical.ke',
    establishedYear: 2017,
    employeeCount: 28,
    headquarters: {
      address: 'Kasarani, Off Thika Road',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.8934, -1.2189]
    },
    serviceAreas: ['Nairobi', 'Kiambu', 'Machakos', 'Mombasa (on request)'],
    contactPerson: {
      name: 'Commander (Rtd) David Mwangi',
      role: 'Director',
      email: 'd.mwangi@k9tactical.ke',
      phone: '+254 725 555 666'
    },
    verificationStatus: 'verified',
    verificationDocuments: [
      {
        id: 'doc-016',
        providerId: 'PROV-005',
        type: 'company_registration',
        name: 'Certificate of Incorporation',
        fileUrl: '/docs/prov-005/incorporation.pdf',
        status: 'approved',
        submittedAt: '2023-11-01T10:00:00Z',
        reviewedAt: '2023-11-02T14:00:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-017',
        providerId: 'PROV-005',
        type: 'psra_licence',
        name: 'PSRA K9 Specialist Licence',
        fileUrl: '/docs/prov-005/psra-k9.pdf',
        status: 'approved',
        submittedAt: '2023-11-01T10:00:00Z',
        reviewedAt: '2023-11-02T14:00:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2026-08-31'
      },
      {
        id: 'doc-018',
        providerId: 'PROV-005',
        type: 'professional_certificate',
        name: 'Handler Certifications & Dog Passports',
        fileUrl: '/docs/prov-005/handler-certs.pdf',
        status: 'approved',
        submittedAt: '2023-11-01T10:00:00Z',
        reviewedAt: '2023-11-02T14:00:00Z',
        reviewedBy: 'compliance-team'
      },
      {
        id: 'doc-019',
        providerId: 'PROV-005',
        type: 'insurance',
        name: 'Specialist Liability Insurance',
        fileUrl: '/docs/prov-005/insurance.pdf',
        status: 'approved',
        submittedAt: '2023-11-01T10:00:00Z',
        reviewedAt: '2023-11-02T14:00:00Z',
        reviewedBy: 'compliance-team',
        expiryDate: '2025-07-01'
      }
    ],
    tier: 'enterprise',
    rating: {
      average: 4.8,
      count: 12,
      breakdown: {
        reliability: 4.9,
        professionalism: 4.8,
        communication: 4.7,
        value: 4.6
      }
    },
    completedAssignments: 89,
    responseTimeHours: 4.2,
    acceptanceRate: 76,
    isActive: true,
    createdAt: '2023-11-01T10:00:00Z',
    updatedAt: '2025-11-05T10:00:00Z',
    lastActiveAt: '2025-11-25T15:30:00Z'
  }
]

export const SAMPLE_LISTINGS: ServiceListing[] = [
  {
    id: 'LIST-001',
    providerId: 'PROV-001',
    categoryId: 'close-protection',
    name: 'Executive Protection Detail',
    description: 'Close protection for C-suite executives, VIPs, and high-net-worth individuals. Includes advance team, close protection officers, secure transport, and real-time threat monitoring.',
    locations: ['Nairobi', 'Mombasa', 'Kampala', 'Kigali'],
    availability: { type: 'on_call', noticePeriodHours: 4 },
    pricing: { model: 'daily', basePrice: 120000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 2, maxCount: 8, specialisations: ['Close Protection', 'Advanced Driving', 'First Aid'], certifications: ['PSRA Close Protection', 'BTEC Level 3'] },
    equipment: ['Armoured Vehicle (on request)', 'Comms Equipment', 'Medical Kit', 'GPS Tracking'],
    requirements: ['Client itinerary 48h advance', 'Risk assessment briefing', 'Local liaison coordination'],
    images: [],
    isActive: true,
    createdAt: '2024-02-01T10:00:00Z',
    updatedAt: '2025-11-01T10:00:00Z'
  },
  {
    id: 'LIST-002',
    providerId: 'PROV-001',
    categoryId: 'event-security',
    name: 'Conference & Summit Security Package',
    description: 'Comprehensive security for international conferences, diplomatic summits, and corporate AGMs. Includes perimeter security, access control, VIP protection, and incident response.',
    locations: ['Nairobi', 'Mombasa', 'Kampala'],
    availability: { type: 'event_based', noticePeriodHours: 72 },
    pricing: { model: 'event', basePrice: 850000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 10, maxCount: 50, specialisations: ['Event Security', 'Crowd Management', 'Access Control'], certifications: ['PSRA Event Security', 'Crowd Safety'] },
    equipment: ['Walkthrough Metal Detectors', 'X-Ray Baggage', 'Comms Network', 'CCTV Mobile'],
    requirements: ['Venue layout 2 weeks prior', 'Attendee list for screening', 'Local police liaison'],
    images: [],
    isActive: true,
    createdAt: '2024-02-15T10:00:00Z',
    updatedAt: '2025-10-15T10:00:00Z'
  },
  {
    id: 'LIST-003',
    providerId: 'PROV-002',
    categoryId: 'event-security',
    name: 'Coastal Festival & Concert Security',
    description: 'Specialist event security for large-scale concerts, festivals, and beach events on the Kenyan coast. Includes crowd management, perimeter security, and marine patrol coordination.',
    locations: ['Mombasa', 'Kilifi', 'Malindi', 'Diani'],
    availability: { type: 'event_based', noticePeriodHours: 96 },
    pricing: { model: 'event', basePrice: 1200000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 20, maxCount: 100, specialisations: ['Crowd Management', 'Marine Patrol', 'VIP Protection'], certifications: ['PSRA Event Security', 'Maritime Security', 'Water Rescue'] },
    equipment: ['Patrol Boats', 'Jet Skis', 'Watchtowers', 'Comms Network', 'Medical Stations'],
    requirements: ['Event licence copy', 'Expected attendance', 'Coast Guard coordination'],
    images: [],
    isActive: true,
    createdAt: '2024-04-01T10:00:00Z',
    updatedAt: '2025-11-01T10:00:00Z'
  },
  {
    id: 'LIST-004',
    providerId: 'PROV-002',
    categoryId: 'guarding',
    name: 'Port & Maritime Facility Guarding',
    description: 'Static guarding and mobile patrols for port facilities, warehouses, and logistics centres. 24/7 operations with CCTV integration and access control.',
    locations: ['Mombasa', 'Kilifi'],
    availability: { type: 'full_time' },
    pricing: { model: 'monthly', basePrice: 350000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 4, maxCount: 20, specialisations: ['Static Guarding', 'Access Control', 'CCTV Monitoring'], certifications: ['PSRA Guarding', 'Port Security'] },
    equipment: ['CCTV System', 'Access Control', 'Patrol Vehicle', 'Radio Network'],
    requirements: ['Site survey', 'Key holding agreement', 'Emergency procedures'],
    images: [],
    isActive: true,
    createdAt: '2024-04-15T10:00:00Z',
    updatedAt: '2025-10-01T10:00:00Z'
  },
  {
    id: 'LIST-005',
    providerId: 'PROV-003',
    categoryId: 'consulting',
    name: 'Corporate Security Risk Assessment',
    description: 'Comprehensive security risk assessment for corporate facilities, including threat analysis, vulnerability assessment, and mitigation recommendations. Delivered as detailed report with executive summary.',
    locations: ['Nairobi', 'Naivasha', 'Nakuru', 'Eldoret', 'Kampala'],
    availability: { type: 'on_call', noticePeriodHours: 24 },
    pricing: { model: 'event', basePrice: 450000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 2, maxCount: 4, specialisations: ['Risk Assessment', 'Physical Security', 'Cyber-Physical Convergence'], certifications: ['CPP', 'PSP', 'CISSP'] },
    equipment: ['Assessment Tools', 'Reporting Software', 'Photographic Evidence Kit'],
    requirements: ['Site access authorisation', 'Stakeholder interviews', 'Existing policy review'],
    images: [],
    isActive: true,
    createdAt: '2024-03-01T10:00:00Z',
    updatedAt: '2025-10-15T10:00:00Z'
  },
  {
    id: 'LIST-006',
    providerId: 'PROV-003',
    categoryId: 'consulting',
    name: 'Event Security Planning & Audit',
    description: 'Pre-event security planning, risk assessment, and post-event audit for conferences, concerts, and sporting events. Includes contingency planning and emergency procedures.',
    locations: ['Nairobi', 'Kampala'],
    availability: { type: 'event_based', noticePeriodHours: 72 },
    pricing: { model: 'event', basePrice: 280000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 2, maxCount: 3, specialisations: ['Event Planning', 'Risk Assessment', 'Emergency Management'], certifications: ['PSP', 'Event Safety'] },
    equipment: ['Planning Software', 'Venue Assessment Tools'],
    requirements: ['Event details', 'Venue access', 'Local authority contacts'],
    images: [],
    isActive: true,
    createdAt: '2024-03-15T10:00:00Z',
    updatedAt: '2025-11-01T10:00:00Z'
  },
  {
    id: 'LIST-007',
    providerId: 'PROV-004',
    categoryId: 'technical',
    name: 'Integrated CCTV & Access Control Installation',
    description: 'Design, installation, and maintenance of IP CCTV systems with integrated access control. Supports Hikvision, Dahua, and HID Global. Includes 12-month warranty and remote monitoring.',
    locations: ['Nairobi', 'Kiambu', 'Machakos', 'Kajiado', 'Thika'],
    availability: { type: 'on_call', noticePeriodHours: 48 },
    pricing: { model: 'quote_only', currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 2, maxCount: 6, specialisations: ['CCTV Installation', 'Access Control', 'Network Integration'], certifications: ['Hikvision Certified', 'Dahua Certified', 'HID Certified'] },
    equipment: ['IP Cameras', 'NVRs', 'Access Controllers', 'Readers', 'Cabling'],
    requirements: ['Site survey', 'Network infrastructure', 'Power availability'],
    images: [],
    isActive: true,
    createdAt: '2024-07-01T10:00:00Z',
    updatedAt: '2025-11-01T10:00:00Z'
  },
  {
    id: 'LIST-008',
    providerId: 'PROV-005',
    categoryId: 'specialist',
    name: 'Explosive Detection K9 Unit',
    description: 'Certified explosive detection dog teams for venue screening, vehicle checks, and perimeter sweeps. Handlers ex-Kenya Police K9 Unit. Dogs certified to international standards.',
    locations: ['Nairobi', 'Kiambu', 'Machakos', 'Mombasa (on request)'],
    availability: { type: 'event_based', noticePeriodHours: 48 },
    pricing: { model: 'daily', basePrice: 85000, currency: 'KES', indicativeOnly: true },
    personnel: { minCount: 1, maxCount: 4, specialisations: ['Explosive Detection', 'K9 Handling', 'Venue Screening'], certifications: ['K9 Handler Cert', 'Explosive Detection Cert', 'Animal Welfare'] },
    equipment: ['Detection Dogs', 'Handler Kit', 'Reward System', 'Transport Crate'],
    requirements: ['Venue access for familiarisation', 'Controlled environment', 'Veterinary clearance'],
    images: [],
    isActive: true,
    createdAt: '2023-12-01T10:00:00Z',
    updatedAt: '2025-10-01T10:00:00Z'
  }
]

export const SAMPLE_REQUESTS: CustomerRequest[] = [
  {
    id: 'REQ-2025-001',
    customerId: 'CUST-001',
    customerType: 'corporate',
    categoryId: 'event-security',
    title: 'Annual Tech Conference Security',
    description: 'Security for 3-day international technology conference with 500+ attendees including international speakers.',
    eventDetails: {
      name: 'East Africa Tech Summit 2026',
      type: 'Conference',
      venue: 'KICC, Nairobi',
      address: 'Kenyatta Avenue',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.8172, -1.2864],
      startDate: '2026-02-15',
      endDate: '2026-02-17',
      startTime: '08:00',
      endTime: '18:00',
      estimatedAttendance: 600,
      vipCount: 15,
      crowdProfile: 'Professional, international delegates',
      specialRequirements: 'Speaker protection, equipment security, media management'
    },
    serviceRequirements: {
      personnelCount: 25,
      specialisations: ['Event Security', 'VIP Protection', 'Access Control', 'Crowd Management'],
      certificationsRequired: ['PSRA Event Security', 'First Aid'],
      equipmentRequired: ['Metal Detectors', 'X-Ray', 'CCTV', 'Comms'],
      shiftPattern: '3 shifts of 8 hours'
    },
    budget: { min: 1500000, max: 2500000, currency: 'KES', type: 'event' },
    urgency: 'standard',
    status: 'quotations_received',
    submittedAt: '2025-11-10T10:00:00Z',
    updatedAt: '2025-11-20T14:00:00Z',
    expiresAt: '2026-01-15T23:59:59Z'
  },
  {
    id: 'REQ-2025-002',
    customerId: 'CUST-002',
    customerType: 'individual',
    categoryId: 'close-protection',
    title: 'Personal Protection - Business Visit',
    description: 'Close protection for 5-day business visit to Nairobi and Mombasa.',
    eventDetails: {
      name: 'Business Visit - Executive',
      type: 'Executive Visit',
      venue: 'Multiple locations',
      address: 'Various',
      city: 'Nairobi',
      country: 'Kenya',
      startDate: '2026-01-20',
      endDate: '2026-01-24',
      startTime: '07:00',
      endTime: '20:00',
      estimatedAttendance: 1,
      vipCount: 1,
      specialRequirements: 'Airport transfers, hotel security, meeting venue security'
    },
    serviceRequirements: {
      personnelCount: 2,
      specialisations: ['Close Protection', 'Advanced Driving'],
      certificationsRequired: ['PSRA Close Protection', 'Advanced Driving'],
      equipmentRequired: ['Secure Vehicle', 'Comms'],
      shiftPattern: '12-hour shifts'
    },
    budget: { min: 500000, max: 800000, currency: 'KES', type: 'daily' },
    urgency: 'elevated',
    status: 'under_review',
    submittedAt: '2025-11-22T09:00:00Z',
    updatedAt: '2025-11-22T09:00:00Z',
    expiresAt: '2026-01-10T23:59:59Z'
  }
]

export const SAMPLE_QUOTATIONS: Quotation[] = [
  {
    id: 'QUO-2025-001',
    requestId: 'REQ-2025-001',
    providerId: 'PROV-001',
    providerName: 'Sentinel Security Solutions Ltd.',
    pricing: {
      model: 'event',
      amount: 2200000,
      currency: 'KES',
      breakdown: [
        { item: 'Security Personnel (25 x 3 days)', quantity: 75, unitPrice: 18000, total: 1350000 },
        { item: 'VIP Protection Detail (3 officers)', quantity: 3, unitPrice: 45000, total: 135000 },
        { item: 'Equipment Hire (Metal detectors, X-ray, CCTV)', quantity: 1, unitPrice: 280000, total: 280000 },
        { item: 'Management & Coordination', quantity: 3, unitPrice: 85000, total: 255000 },
        { item: 'Transport & Logistics', quantity: 1, unitPrice: 180000, total: 180000 }
      ],
      terms: '50% deposit on confirmation, balance 7 days post-event. Cancellation: 30+ days = 25%, 7-30 days = 50%, <7 days = 100%.'
    },
    personnel: {
      count: 28,
      roles: ['Team Leader', 'Close Protection Officers', 'Access Control', 'Crowd Management', 'CCTV Operators'],
      certifications: ['PSRA Event Security', 'First Aid', 'Fire Safety'],
      profiles: [
        { name: 'Team Leader - J. Ochieng', role: 'Team Leader', certifications: ['PSRA Event Security', 'Crowd Management'], experience: '12 years, 200+ events' },
        { name: 'Deputy - M. Wambui', role: 'Deputy Team Leader', certifications: ['PSRA Close Protection', 'Advanced Driving'], experience: '8 years, VIP protection' }
      ]
    },
    equipment: [
      { item: 'Walkthrough Metal Detectors', quantity: 4, specification: 'Garrett PD 6500i' },
      { item: 'X-Ray Baggage Scanners', quantity: 2, specification: 'Smiths Detection HI-SCAN 6040i' },
      { item: 'CCTV Mobile Units', quantity: 4, specification: 'Rapid deployment, 4K recording' },
      { item: 'Encrypted Comms Network', quantity: 1, specification: 'AES-256, 30+ channels' }
    ],
    timeline: { mobilisationHours: 4, availabilityConfirmation: '2025-11-25T10:00:00Z' },
    conditions: ['Client provides venue layout by 2026-01-31', 'Local police liaison confirmed by provider', 'Force majeure clause applies'],
    validityDays: 30,
    status: 'sent',
    submittedAt: '2025-11-20T14:00:00Z',
    viewedAt: '2025-11-21T09:30:00Z',
    expiresAt: '2025-12-20T23:59:59Z'
  },
  {
    id: 'QUO-2025-002',
    requestId: 'REQ-2025-001',
    providerId: 'PROV-002',
    providerName: 'Coastal Guard Services Ltd.',
    pricing: {
      model: 'event',
      amount: 1950000,
      currency: 'KES',
      breakdown: [
        { item: 'Security Personnel (22 x 3 days)', quantity: 66, unitPrice: 15000, total: 990000 },
        { item: 'VIP Protection (2 officers)', quantity: 2, unitPrice: 40000, total: 80000 },
        { item: 'Equipment Hire', quantity: 1, unitPrice: 250000, total: 250000 },
        { item: 'Management & Coordination', quantity: 3, unitPrice: 75000, total: 225000 },
        { item: 'Transport & Logistics', quantity: 1, unitPrice: 150000, total: 150000 },
        { item: 'Marine Standby (if required)', quantity: 1, unitPrice: 255000, total: 255000 }
      ],
      terms: '40% deposit, balance 14 days post-event. Equipment damage liability on client.'
    },
    personnel: {
      count: 24,
      roles: ['Team Leader', 'Event Security', 'Access Control', 'Crowd Management'],
      certifications: ['PSRA Event Security', 'Crowd Safety'],
      profiles: [
        { name: 'Team Leader - F. Hassan', role: 'Team Leader', certifications: ['PSRA Event Security', 'Maritime Security'], experience: '15 years, coastal events' }
      ]
    },
    equipment: [
      { item: 'Metal Detectors', quantity: 4, specification: 'Standard walkthrough' },
      { item: 'CCTV Coverage', quantity: 6, specification: 'Fixed + PTZ cameras' },
      { item: 'Comms', quantity: 1, specification: 'VHF/UHF radio network' }
    ],
    timeline: { mobilisationHours: 6, availabilityConfirmation: '2025-11-24T16:00:00Z' },
    conditions: ['Marine standby optional', 'Client arranges parking for patrol boats', 'Weather contingency for marine assets'],
    validityDays: 21,
    status: 'sent',
    submittedAt: '2025-11-22T11:00:00Z',
    viewedAt: '2025-11-23T10:00:00Z',
    expiresAt: '2025-12-13T23:59:59Z'
  }
]

export const SAMPLE_ASSIGNMENTS: Assignment[] = [
  {
    id: 'ASG-2025-001',
    requestId: 'REQ-2025-001',
    quotationId: 'QUO-2025-001',
    providerId: 'PROV-001',
    customerId: 'CUST-001',
    title: 'East Africa Tech Summit 2026',
    status: 'scheduled',
    scheduledStart: '2026-02-15T06:00:00Z',
    scheduledEnd: '2026-02-17T20:00:00Z',
    location: {
      address: 'Kenyatta Avenue',
      city: 'Nairobi',
      country: 'Kenya',
      coordinates: [36.8172, -1.2864]
    },
    personnel: [
      { id: 'PER-001', name: 'James Ochieng', role: 'Team Leader', certifications: ['PSRA Event Security', 'Crowd Management'], phone: '+254 722 123 456' },
      { id: 'PER-002', name: 'Mary Wambui', role: 'Deputy Team Leader', certifications: ['PSRA Close Protection', 'Advanced Driving'], phone: '+254 733 987 654' }
    ],
    equipment: ['Metal Detectors (4)', 'X-Ray Scanners (2)', 'CCTV Units (4)', 'Comms Network'],
    checkpoints: [
      { id: 'CP-001', title: 'Pre-event Briefing', description: 'Team briefing, role assignment, comms check', scheduledTime: '2026-02-15T06:00:00Z', status: 'pending' },
      { id: 'CP-002', title: 'Perimeter Establishment', description: 'Perimeter security, access control points active', scheduledTime: '2026-02-15T07:00:00Z', status: 'pending' },
      { id: 'CP-003', title: 'VIP Arrival Protocol', description: 'Speaker/VIP reception and escort', scheduledTime: '2026-02-15T08:30:00Z', status: 'pending' },
      { id: 'CP-004', title: 'Day 1 Operations', description: 'Continuous monitoring, incident response ready', scheduledTime: '2026-02-15T09:00:00Z', status: 'pending' },
      { id: 'CP-005', title: 'Day 2 Operations', description: 'Continuous monitoring, session transitions', scheduledTime: '2026-02-16T08:00:00Z', status: 'pending' },
      { id: 'CP-006', title: 'Day 3 & Closeout', description: 'Final sessions, equipment recovery, debrief', scheduledTime: '2026-02-17T08:00:00Z', status: 'pending' }
    ],
    incidents: [],
    reports: [],
    payment: { status: 'pending', amount: 2200000, currency: 'KES' },
    createdAt: '2025-11-25T10:00:00Z',
    updatedAt: '2025-11-25T10:00:00Z'
  }
]

export const SAMPLE_PERSONNEL: ProviderPersonnel[] = [
  {
    id: 'PER-001',
    providerId: 'PROV-001',
    fullName: 'James Ochieng',
    role: 'Team Leader / Operations Director',
    certifications: ['PSRA Event Security', 'PSRA Close Protection', 'Crowd Management', 'Advanced First Aid'],
    psraCertificationNumber: 'PSRA/IND/2020/00123',
    psraExpiry: '2026-12-31',
    identityVerified: true,
    backgroundCheckStatus: 'clear',
    backgroundCheckDate: '2024-01-15T10:00:00Z',
    isActive: true,
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2025-11-01T10:00:00Z'
  },
  {
    id: 'PER-002',
    providerId: 'PROV-001',
    fullName: 'Mary Wambui',
    role: 'Deputy Team Leader / Close Protection Officer',
    certifications: ['PSRA Close Protection', 'Advanced Driving', 'Tactical First Aid', 'Firearms Proficiency (where licensed)'],
    psraCertificationNumber: 'PSRA/IND/2021/00456',
    psraExpiry: '2026-11-30',
    identityVerified: true,
    backgroundCheckStatus: 'clear',
    backgroundCheckDate: '2024-02-01T10:00:00Z',
    isActive: true,
    createdAt: '2024-02-01T10:00:00Z',
    updatedAt: '2025-11-01T10:00:00Z'
  }
]

export const MARKETPLACE_METRICS: MarketplaceMetrics = {
  totalProviders: 5,
  verifiedProviders: 4,
  activeListings: 8,
  totalRequests: 2,
  activeRequests: 2,
  completedAssignments: 353,
  averageResponseTimeHours: 2.6,
  customerSatisfactionScore: 4.65
}

export function getProviderById(id: string): ProviderProfile | undefined {
  return SAMPLE_PROVIDERS.find(p => p.id === id)
}

export function getListingsByProvider(providerId: string): ServiceListing[] {
  return SAMPLE_LISTINGS.filter(l => l.providerId === providerId && l.isActive)
}

export function getListingsByCategory(categoryId: ServiceCategoryId): ServiceListing[] {
  return SAMPLE_LISTINGS.filter(l => l.categoryId === categoryId && l.isActive)
}

export function getRequestsByCustomer(customerId: string): CustomerRequest[] {
  return SAMPLE_REQUESTS.filter(r => r.customerId === customerId)
}

export function getQuotationsByRequest(requestId: string): Quotation[] {
  return SAMPLE_QUOTATIONS.filter(q => q.requestId === requestId)
}

export function getAssignmentsByProvider(providerId: string): Assignment[] {
  return SAMPLE_ASSIGNMENTS.filter(a => a.providerId === providerId)
}

export function getAssignmentsByCustomer(customerId: string): Assignment[] {
  return SAMPLE_ASSIGNMENTS.filter(a => a.customerId === customerId)
}

export function getVerificationStatusLabel(status: VerificationStatus): string {
  return VERIFICATION_STATUS_LABELS[status]
}

export function getVerificationStatusColor(status: VerificationStatus): string {
  const colors: Record<VerificationStatus, string> = {
    registered: '#8B9BAA',
    submitted: '#26C6DA',
    pending_verification: '#F0B44C',
    verified: '#42B883',
    suspended: '#E05252',
    rejected: '#E05252'
  }
  return colors[status]
}
