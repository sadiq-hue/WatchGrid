import { z } from 'zod'

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
})

export const identifierSchema = z.uuid()

export const incidentSeveritySchema = z.enum(['low', 'medium', 'high', 'critical'])
export const incidentStatusSchema = z.enum([
  'new',
  'triaged',
  'acknowledged',
  'pending_review',
  'under_verification',
  'investigating',
  'contained',
  'monitoring',
  'confirmed',
  'resolved',
  'closed',
  'false_positive',
  'duplicate',
  'archived',
  'retracted',
])
export const marketplaceRequestStatusSchema = z.enum([
  'draft',
  'submitted',
  'under_review',
  'quotations_received',
  'provider_selected',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'disputed',
])

export const paginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

export const openIntelligenceProviderSchema = z.enum([
  'gdelt',
  'cisa_kev',
  'nvd',
  'noaa',
  'gdacs',
  'usgs',
  'acled',
])

export const sourceOperationalStatusSchema = z.enum([
  'healthy',
  'stale',
  'degraded',
  'paused',
  'never_received',
])

export const commandIncidentSchema = z.object({
  id: z.uuid(), incidentNumber: z.union([z.string(), z.number()]), title: z.string(), summary: z.string(),
  severity: incidentSeveritySchema, status: z.string(), confidence: z.number().min(0).max(1),
  firstObservedAt: z.string(), lastObservedAt: z.string(), locationLabel: z.string().nullable().optional(),
  assignedAnalystId: z.uuid().nullable().optional(), isSimulated: z.boolean(), tenantOwned: z.boolean(),
  version: z.number().int().positive(), geometry: z.unknown().nullable().optional(), tags: z.array(z.string()),
})
export const commandSourceSchema = z.object({
  id: z.uuid(), code: z.string(), name: z.string(), sourceType: z.string(), status: z.string(),
  lastObservationAt: z.string().nullable().optional(), freshnessSla: z.string().nullable().optional(),
  connectors: z.array(z.object({
    id: z.uuid(), enabled: z.boolean(), provider: z.string().nullable(),
    lastSuccessAt: z.string().nullable().optional(), lastErrorAt: z.string().nullable().optional(),
    lastError: z.string().nullable().optional(), nextRunAt: z.string().nullable().optional(),
    consecutiveFailures: z.number().int().nonnegative(),
  })),
})
const geoJsonPositionSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
])
const geoJsonLineSchema = z.array(geoJsonPositionSchema).min(2)
const geoJsonRingSchema = z.array(geoJsonPositionSchema).min(4).superRefine((positions, context) => {
  const first = positions[0]
  const last = positions.at(-1)
  if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) {
    context.addIssue({ code: 'custom', message: 'Polygon rings must be closed' })
  }
})
export const geoJsonGeometrySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('Point'), coordinates: geoJsonPositionSchema }),
  z.object({ type: z.literal('LineString'), coordinates: geoJsonLineSchema }),
  z.object({ type: z.literal('Polygon'), coordinates: z.array(geoJsonRingSchema).min(1) }),
  z.object({ type: z.literal('MultiPoint'), coordinates: z.array(geoJsonPositionSchema).min(1) }),
  z.object({ type: z.literal('MultiLineString'), coordinates: z.array(geoJsonLineSchema).min(1) }),
  z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(z.array(geoJsonRingSchema).min(1)).min(1) }),
])
export const commandAssetSchema = z.object({
  id: z.uuid(), assetType: z.string(), name: z.string(), description: z.string().nullable().optional(),
  criticality: incidentSeveritySchema, geometry: geoJsonGeometrySchema.nullable().optional(),
  tags: z.array(z.string()), isActive: z.boolean(), version: z.number().int().positive(),
})
export const commandWatchAreaSchema = z.object({
  id: z.uuid(), name: z.string(), geometry: geoJsonGeometrySchema,
  eventTypes: z.array(z.string()), minimumSeverity: incidentSeveritySchema,
  minimumConfidence: z.number().min(0).max(1), isActive: z.boolean(), version: z.number().int().positive(),
})
export const commandSnapshotSchema = z.object({
  generatedAt: z.string(),
  freshness: z.object({ staleSources: z.number().int().nonnegative(), degradedSources: z.number().int().nonnegative() }),
  incidents: z.array(commandIncidentSchema), sources: z.array(commandSourceSchema),
  assets: z.array(commandAssetSchema), watchAreas: z.array(commandWatchAreaSchema), map: z.unknown(),
})
export const assetInputSchema = z.object({
  organizationId: z.uuid(),
  assetType: z.enum(['facility', 'person', 'fleet', 'route', 'device', 'network', 'supplier', 'service', 'cyber_asset', 'other']),
  name: z.string().trim().min(2).max(300), description: z.string().trim().max(5_000).optional(),
  criticality: incidentSeveritySchema.default('medium'), geometry: geoJsonGeometrySchema.nullable().optional(),
  operatingHours: z.record(z.string(), z.unknown()).default({}), tags: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  metadata: z.record(z.string(), z.unknown()).default({}), isActive: z.boolean().default(true),
})
export const watchAreaInputSchema = z.object({
  organizationId: z.uuid(), name: z.string().trim().min(2).max(300), geometry: geoJsonGeometrySchema,
  eventTypes: z.array(z.string().trim().min(1).max(120)).max(100).default([]), minimumSeverity: incidentSeveritySchema.default('medium'),
  minimumConfidence: z.number().min(0).max(1).default(0.6),
  notificationPolicy: z.record(z.string(), z.unknown()).default({}), validUntil: z.iso.datetime().nullable().optional(),
  isActive: z.boolean().default(true),
})

export type HealthResponse = z.infer<typeof healthResponseSchema>
export type IncidentSeverity = z.infer<typeof incidentSeveritySchema>
export type IncidentStatus = z.infer<typeof incidentStatusSchema>
export type MarketplaceRequestStatus = z.infer<typeof marketplaceRequestStatusSchema>
export type OpenIntelligenceProvider = z.infer<typeof openIntelligenceProviderSchema>
export type SourceOperationalStatus = z.infer<typeof sourceOperationalStatusSchema>
export type CommandIncident = z.infer<typeof commandIncidentSchema>
export type CommandSource = z.infer<typeof commandSourceSchema>
export type GeoJsonGeometry = z.infer<typeof geoJsonGeometrySchema>
export type CommandAsset = z.infer<typeof commandAssetSchema>
export type CommandWatchArea = z.infer<typeof commandWatchAreaSchema>
export type CommandSnapshot = z.infer<typeof commandSnapshotSchema>
export type AssetInput = z.infer<typeof assetInputSchema>
export type WatchAreaInput = z.infer<typeof watchAreaInputSchema>
