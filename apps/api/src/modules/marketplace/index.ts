import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { queryOne } from '../../database.js'
import { ApiError } from '../../errors.js'

const catalogueQuerySchema = z.object({
  category: z.string().trim().min(1).max(80).optional(),
  search: z.string().trim().max(160).optional(),
  location: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})
const providerParamsSchema = z.object({ id: z.uuid() })

interface ListingRow {
  id: string
  provider_id: string
  category_id: string
  category_slug: string
  category_name: string
  category_icon: string | null
  category_description: string
  verification_requirements: string[]
  service_examples: string[]
  availability_note: string | null
  name: string
  description: string
  locations: string[]
  availability_type: string
  schedule: Record<string, unknown>
  notice_period_hours: number | null
  pricing_model: string
  base_price: string | null
  currency: string
  indicative_only: boolean
  minimum_personnel: number
  maximum_personnel: number | null
  specialisations: string[]
  certifications: string[]
  equipment: string[]
  requirements: string[]
  published_at: Date
  company_name: string
  trading_name: string | null
  verification_status: string
}

interface ProviderRow {
  id: string
  company_name: string
  trading_name: string | null
  registration_number: string | null
  website: string | null
  company_type: string
  description: string
  established_year: number | null
  employee_count: number | null
  psra_licence_number: string | null
  psra_licence_expiry: string | null
  verification_status: string
  tier: string
  response_time_hours: string | null
  acceptance_rate: string | null
  public_email: string | null
  public_phone: string | null
  public_contact_name: string | null
  public_contact_role: string | null
  address_line_1: string | null
  city: string | null
  country_code: string | null
  longitude: number | null
  latitude: number | null
  service_areas: string[]
  completed_assignments: string
  rating_average: string | null
  rating_count: string
  reliability: string | null
  professionalism: string | null
  communication: string | null
  value: string | null
  created_at: Date
  updated_at: Date
}

function mapListing(row: ListingRow) {
  return {
    id: row.id,
    providerId: row.provider_id,
    categoryId: row.category_slug,
    category: {
      id: row.category_slug,
      name: row.category_name,
      icon: row.category_icon,
      description: row.category_description,
      verificationRequirements: row.verification_requirements,
      services: row.service_examples,
      availabilityNote: row.availability_note,
    },
    name: row.name,
    description: row.description,
    locations: row.locations,
    availability: {
      type: row.availability_type,
      schedule: row.schedule,
      noticePeriodHours: row.notice_period_hours,
    },
    pricing: {
      model: row.pricing_model,
      basePrice: row.base_price === null ? null : Number(row.base_price),
      currency: row.currency.trim(),
      indicativeOnly: row.indicative_only,
    },
    personnel: {
      minCount: row.minimum_personnel,
      maxCount: row.maximum_personnel,
      specialisations: row.specialisations,
      certifications: row.certifications,
    },
    equipment: row.equipment,
    requirements: row.requirements,
    publishedAt: row.published_at,
    provider: {
      id: row.provider_id,
      companyName: row.company_name,
      tradingName: row.trading_name,
      verificationStatus: row.verification_status,
    },
  }
}

function mapProvider(row: ProviderRow) {
  const rating = row.rating_average === null ? null : {
    average: Number(row.rating_average),
    count: Number(row.rating_count),
    breakdown: {
      reliability: Number(row.reliability),
      professionalism: Number(row.professionalism),
      communication: Number(row.communication),
      value: Number(row.value),
    },
  }
  return {
    id: row.id,
    companyName: row.company_name,
    tradingName: row.trading_name,
    registrationNumber: row.registration_number,
    website: row.website,
    companyType: row.company_type,
    description: row.description,
    establishedYear: row.established_year,
    employeeCount: row.employee_count,
    psraLicenceNumber: row.psra_licence_number,
    psraLicenceExpiry: row.psra_licence_expiry,
    verificationStatus: row.verification_status,
    tier: row.tier,
    responseTimeHours: row.response_time_hours === null ? null : Number(row.response_time_hours),
    acceptanceRate: row.acceptance_rate === null ? null : Number(row.acceptance_rate),
    completedAssignments: Number(row.completed_assignments),
    rating,
    headquarters: {
      address: row.address_line_1,
      city: row.city,
      country: row.country_code,
      coordinates: row.longitude === null || row.latitude === null ? null : [row.longitude, row.latitude],
    },
    serviceAreas: row.service_areas,
    contactPerson: row.public_email || row.public_phone ? {
      name: row.public_contact_name,
      role: row.public_contact_role,
      email: row.public_email,
      phone: row.public_phone,
    } : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

const listingSelect = `
  SELECT l.id, l.provider_id, c.id AS category_id, c.slug AS category_slug,
    c.name AS category_name, c.icon AS category_icon, c.description AS category_description,
    c.verification_requirements, c.service_examples, c.availability_note,
    l.name, l.description, l.availability_type, l.schedule, l.notice_period_hours,
    l.pricing_model, l.base_price, l.currency, l.indicative_only,
    l.minimum_personnel, l.maximum_personnel, l.specialisations, l.certifications,
    l.equipment, l.requirements, l.published_at,
    o.legal_name AS company_name, o.trading_name, p.verification_status,
    COALESCE(array_agg(DISTINCT a.label) FILTER (WHERE a.id IS NOT NULL), '{}') AS locations
  FROM marketplace.service_listings l
  JOIN marketplace.service_categories c ON c.id = l.category_id
  JOIN marketplace.provider_profiles p ON p.organization_id = l.provider_id
  JOIN core.organizations o ON o.id = p.organization_id
  LEFT JOIN marketplace.listing_service_areas la ON la.listing_id = l.id
  LEFT JOIN marketplace.provider_service_areas a ON a.id = la.service_area_id AND a.is_active = true
`

const providerSelect = `
  SELECT o.id, o.legal_name AS company_name, o.trading_name, o.registration_number,
    o.website, p.company_type, p.description, p.established_year, p.employee_count,
    p.psra_licence_number, p.psra_licence_expiry, p.verification_status, p.tier,
    p.response_time_hours, p.acceptance_rate, p.public_email::text, p.public_phone,
    p.public_contact_name, p.public_contact_role,
    ad.address_line_1, ad.city, ad.country_code,
    CASE WHEN ad.location IS NULL THEN NULL ELSE ST_X(ad.location::geometry) END AS longitude,
    CASE WHEN ad.location IS NULL THEN NULL ELSE ST_Y(ad.location::geometry) END AS latitude,
    COALESCE(areas.service_areas, '{}') AS service_areas,
    COALESCE(performance.completed_assignments, '0') AS completed_assignments,
    ratings.rating_average, COALESCE(ratings.rating_count, '0') AS rating_count,
    ratings.reliability, ratings.professionalism, ratings.communication, ratings.value,
    p.created_at, p.updated_at
  FROM marketplace.provider_profiles p
  JOIN core.organizations o ON o.id = p.organization_id
  LEFT JOIN core.addresses ad ON ad.id = p.headquarters_address_id
  LEFT JOIN LATERAL (
    SELECT array_agg(a.label ORDER BY a.label) AS service_areas
    FROM marketplace.provider_service_areas a
    WHERE a.provider_id = p.organization_id AND a.is_active = true
  ) areas ON true
  LEFT JOIN LATERAL (
    SELECT count(*)::text AS completed_assignments
    FROM marketplace.assignments a
    WHERE a.provider_id = p.organization_id AND a.status = 'completed'
  ) performance ON true
  LEFT JOIN LATERAL (
    SELECT round(avg((f.reliability + f.professionalism + f.communication + f.value) / 4.0), 1)::text AS rating_average,
      count(*)::text AS rating_count, round(avg(f.reliability), 1)::text AS reliability,
      round(avg(f.professionalism), 1)::text AS professionalism,
      round(avg(f.communication), 1)::text AS communication,
      round(avg(f.value), 1)::text AS value
    FROM marketplace.assignment_feedback f
    WHERE f.subject_organization_id = p.organization_id AND f.moderation_status = 'published'
  ) ratings ON true
`

export const marketplaceModule: FastifyPluginAsync = async (app) => {
  app.get('/categories', async () => {
    const result = await app.database.query(`
      SELECT slug AS id, name, description, icon, service_examples AS services,
        verification_requirements AS "verificationRequirements", availability_note AS "availabilityNote"
      FROM marketplace.service_categories
      WHERE is_active = true
      ORDER BY sort_order, name
    `)
    return { categories: result.rows }
  })

  app.get('/listings', async (request) => {
    const query = catalogueQuerySchema.parse(request.query)
    const result = await app.database.query<ListingRow>(`${listingSelect}
      WHERE l.is_active = true AND l.published_at IS NOT NULL
        AND c.is_active = true AND p.is_active = true
        AND p.verification_status = 'verified' AND o.status = 'active'
        AND ($1::text IS NULL OR c.slug = $1)
        AND ($2::text IS NULL OR to_tsvector('english', l.name || ' ' || l.description) @@ plainto_tsquery('english', $2))
        AND ($3::text IS NULL OR EXISTS (
          SELECT 1 FROM marketplace.listing_service_areas la2
          JOIN marketplace.provider_service_areas a2 ON a2.id = la2.service_area_id
          WHERE la2.listing_id = l.id AND a2.is_active = true AND a2.label = $3
        ))
      GROUP BY l.id, c.id, o.id, p.organization_id
      ORDER BY l.published_at DESC, l.id
      LIMIT $4
    `, [query.category ?? null, query.search ?? null, query.location ?? null, query.limit])
    return { listings: result.rows.map(mapListing) }
  })

  app.get('/providers', async (request) => {
    const query = catalogueQuerySchema.pick({ search: true, location: true, limit: true }).parse(request.query)
    const result = await app.database.query<ProviderRow>(`${providerSelect}
      WHERE p.verification_status = 'verified' AND p.is_active = true AND o.status = 'active'
        AND ($1::text IS NULL OR o.legal_name ILIKE '%' || $1 || '%' OR p.description ILIKE '%' || $1 || '%')
        AND ($2::text IS NULL OR $2 = ANY(COALESCE(areas.service_areas, '{}')))
      ORDER BY p.tier DESC, o.legal_name
      LIMIT $3
    `, [query.search ?? null, query.location ?? null, query.limit])
    return { providers: result.rows.map(mapProvider) }
  })

  app.get('/providers/:id', async (request) => {
    const { id } = providerParamsSchema.parse(request.params)
    const row = await queryOne<ProviderRow>(app.database, `${providerSelect}
      WHERE p.organization_id = $1 AND p.verification_status = 'verified'
        AND p.is_active = true AND o.status = 'active'
    `, [id])
    if (!row) throw new ApiError(404, 'provider_not_found', 'Verified provider was not found')

    const listings = await app.database.query<ListingRow>(`${listingSelect}
      WHERE l.provider_id = $1 AND l.is_active = true AND l.published_at IS NOT NULL
        AND c.is_active = true AND p.is_active = true AND p.verification_status = 'verified'
      GROUP BY l.id, c.id, o.id, p.organization_id
      ORDER BY l.published_at DESC
    `, [id])
    const documents = await app.database.query(`
      SELECT d.id, d.document_type AS type, f.original_name AS name, d.status,
        d.created_at AS "submittedAt", d.reviewed_at AS "reviewedAt", d.expires_at AS "expiryDate"
      FROM marketplace.verification_documents d
      JOIN core.files f ON f.id = d.file_id
      WHERE d.provider_id = $1 AND d.status IN ('approved', 'expired')
      ORDER BY d.document_type
    `, [id])
    return { provider: { ...mapProvider(row), verificationDocuments: documents.rows }, listings: listings.rows.map(mapListing) }
  })

  app.get('/stats', async () => {
    const stats = await queryOne<{
      providers: string
      verified_providers: string
      listings: string
      categories: string
    }>(app.database, `
      SELECT
        (SELECT count(*) FROM marketplace.provider_profiles p JOIN core.organizations o ON o.id = p.organization_id WHERE p.is_active AND o.status = 'active')::text AS providers,
        (SELECT count(*) FROM marketplace.provider_profiles p JOIN core.organizations o ON o.id = p.organization_id WHERE p.is_active AND p.verification_status = 'verified' AND o.status = 'active')::text AS verified_providers,
        (SELECT count(*) FROM marketplace.service_listings l JOIN marketplace.provider_profiles p ON p.organization_id = l.provider_id JOIN core.organizations o ON o.id = p.organization_id WHERE l.is_active AND l.published_at IS NOT NULL AND p.verification_status = 'verified' AND o.status = 'active')::text AS listings,
        (SELECT count(*) FROM marketplace.service_categories WHERE is_active)::text AS categories
    `)
    return {
      providers: Number(stats?.providers ?? 0),
      verifiedProviders: Number(stats?.verified_providers ?? 0),
      listings: Number(stats?.listings ?? 0),
      categories: Number(stats?.categories ?? 0),
    }
  })
}
