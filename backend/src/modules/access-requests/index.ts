import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, transaction } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireInternalPermission } from '../../security/organization-access.js'

const accessRequestSchema = z.object({
  organizationName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(7).max(30),
  applicantRole: z.enum(['individual', 'corporate', 'provider', 'developer']),
  desiredAccess: z.string().trim().min(2).max(160),
  intendedUse: z.string().trim().min(50).max(5_000),
  termsAccepted: z.literal(true),
})
const listQuerySchema = z.object({
  status: z.enum(['submitted', 'under_review', 'approved', 'declined', 'converted']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  before: z.iso.datetime().optional(),
})
const reviewParams = z.object({ id: z.uuid() })
const reviewSchema = z.object({
  status: z.enum(['under_review', 'approved', 'declined']),
  reviewerNote: z.string().trim().max(2_000).optional(),
})

export async function accessRequestsModule(app: FastifyInstance) {
  app.post('/', async (request, reply) => {
    const input = accessRequestSchema.parse(request.body)
    const created = await transaction(async (client) => {
      const record = await queryOne<{ id: string; status: string; submitted_at: Date }>(client, `
        INSERT INTO core.access_requests (
          organization_name, contact_name, email, phone, applicant_role,
          desired_access, intended_use, terms_accepted_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
        RETURNING id, status, submitted_at
      `, [
        input.organizationName,
        input.contactName,
        input.email,
        input.phone,
        input.applicantRole,
        input.desiredAccess,
        input.intendedUse,
      ])
      if (!record) throw new ApiError(500, 'access_request_failed', 'Unable to submit access request')
      await writeOutbox(client, 'access_request', record.id, 'access_request.submitted', {
        accessRequestId: record.id,
        applicantRole: input.applicantRole,
      })
      return record
    })
    return reply.status(201).send({ accessRequest: created })
  })

  app.get('/', { preHandler: authenticate }, async (request) => {
    await requireInternalPermission(app, request, 'access_requests:review')
    const query = listQuerySchema.parse(request.query)
    const result = await app.database.query(`
      SELECT id, organization_name, contact_name, email::text, phone, applicant_role,
        desired_access, intended_use, status, assigned_reviewer_id, reviewer_note,
        submitted_at, reviewed_at
      FROM core.access_requests
      WHERE ($1::text IS NULL OR status = $1)
        AND ($2::timestamptz IS NULL OR submitted_at < $2)
      ORDER BY submitted_at DESC
      LIMIT $3
    `, [query.status ?? null, query.before ?? null, query.limit])
    return { accessRequests: result.rows }
  })

  app.patch('/:id/review', { preHandler: authenticate }, async (request) => {
    await requireInternalPermission(app, request, 'access_requests:review')
    const { id } = reviewParams.parse(request.params)
    const input = reviewSchema.parse(request.body)
    const updated = await transaction(async (client) => {
      const previous = await queryOne<{ status: string; assigned_reviewer_id: string | null }>(client, `
        SELECT status, assigned_reviewer_id FROM core.access_requests WHERE id = $1 FOR UPDATE
      `, [id])
      if (!previous) throw new ApiError(404, 'access_request_not_found', 'Access request was not found')
      if (['approved', 'declined', 'converted'].includes(previous.status)) {
        throw new ApiError(409, 'access_request_finalized', 'This access request is already finalized')
      }
      const record = await queryOne<{ id: string; status: string; reviewed_at: Date }>(client, `
        UPDATE core.access_requests
        SET status = $1, reviewer_note = $2, assigned_reviewer_id = $3,
          reviewed_at = CASE WHEN $1 IN ('approved', 'declined') THEN now() ELSE reviewed_at END
        WHERE id = $4
        RETURNING id, status, reviewed_at
      `, [input.status, input.reviewerNote ?? null, request.currentUser!.id, id])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        action: 'access_request.reviewed',
        entitySchema: 'core',
        entityTable: 'access_requests',
        entityId: id,
        requestId: request.id,
        beforeData: previous,
        afterData: input,
      })
      if (input.status === 'approved' || input.status === 'declined') {
        await writeOutbox(client, 'access_request', id, `access_request.${input.status}`, { accessRequestId: id })
      }
      return record
    })
    return { accessRequest: updated }
  })
}
