import { apiRequest } from '@/lib/api'

export interface MarketplaceCategory {
  id: string
  name: string
  description: string
  icon: string
  services: string[]
  verificationRequirements: string[]
  availabilityNote: string | null
}

export interface MarketplaceListing {
  id: string
  providerId: string
  categoryId: string
  category: MarketplaceCategory
  name: string
  description: string
  locations: string[]
  availability: { type: string; schedule: Record<string, unknown>; noticePeriodHours: number | null }
  pricing: { model: string; basePrice: number | null; currency: string; indicativeOnly: boolean }
  personnel: { minCount: number; maxCount: number | null; specialisations: string[]; certifications: string[] }
  equipment: string[]
  requirements: string[]
  publishedAt: string
  provider: { id: string; companyName: string; tradingName: string | null; verificationStatus: string }
}

export interface MarketplaceProvider {
  id: string
  companyName: string
  tradingName: string | null
  registrationNumber: string | null
  website: string | null
  companyType: string
  description: string
  establishedYear: number | null
  employeeCount: number | null
  psraLicenceNumber: string | null
  psraLicenceExpiry: string | null
  verificationStatus: string
  tier: string
  responseTimeHours: number | null
  acceptanceRate: number | null
  completedAssignments: number
  rating: null | {
    average: number
    count: number
    breakdown: { reliability: number; professionalism: number; communication: number; value: number }
  }
  headquarters: { address: string | null; city: string | null; country: string | null; coordinates: number[] | null }
  serviceAreas: string[]
  contactPerson: null | { name: string | null; role: string | null; email: string | null; phone: string | null }
  verificationDocuments?: Array<{
    id: string
    type: string
    name: string
    status: string
    submittedAt: string
    reviewedAt: string | null
    expiryDate: string | null
  }>
  createdAt: string
  updatedAt: string
}

export interface MarketplaceStats {
  providers: number
  verifiedProviders: number
  listings: number
  categories: number
}

export async function loadMarketplaceCatalogue() {
  const [categoryResponse, listingResponse, providerResponse, stats] = await Promise.all([
    apiRequest<{ categories: MarketplaceCategory[] }>('/api/v1/marketplace/categories'),
    apiRequest<{ listings: MarketplaceListing[] }>('/api/v1/marketplace/listings'),
    apiRequest<{ providers: MarketplaceProvider[] }>('/api/v1/marketplace/providers'),
    apiRequest<MarketplaceStats>('/api/v1/marketplace/stats'),
  ])
  return {
    categories: categoryResponse.categories,
    listings: listingResponse.listings,
    providers: providerResponse.providers,
    stats,
  }
}

export function loadMarketplaceProvider(id: string) {
  return apiRequest<{ provider: MarketplaceProvider; listings: MarketplaceListing[] }>(`/api/v1/marketplace/providers/${id}`)
}
