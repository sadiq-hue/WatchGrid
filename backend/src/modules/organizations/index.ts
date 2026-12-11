import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, transaction } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireInternalPermission, requireOrganizationPermission } from '../../security/organization-access.js'
import { createOpaqueToken, hashToken } from '../../security/tokens.js'

const idParams = z.object({ id: z.uuid() })
const memberParams = idParams.extend({ userId: z.uuid() })
const createOrganizationSchema = z.object({
  legalName: z.string().trim().min(2).max(160),
  organizationType: z.enum(['individual', 'enterprise', 'security_provider', 'data_partner', 'intelligence_customer']),
  tradingName: z.string().trim().max(160).optional(),
  registrationNumber: z.string().trim().max(100).optional(),
  defaultCurrency: z.string().length(3).default('KES'),
  timezone: z.string().min(1).max(80).default('Africa/Nairobi'),
})
const invitationSchema = z.object({
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  role: z.enum(['admin', 'analyst', 'operator', 'procurement', 'provider_manager', 'developer', 'viewer']),
  permissions: z.array(z.string().min(1).max(100)).max(50).default([]),
})
const invitationTokenSchema = z.object({ token: z.string().min(32) })
const updateMembershipSchema = z.object({
  role: z.enum(['admin', 'analyst', 'operator', 'procurement', 'provider_manager', 'developer', 'viewer']),
  permissions: z.array(z.string().min(1).max(100)).max(50).default([]),
  status: z.enum(['active', 'suspended']).default('active'),
})
const updateOrganizationStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'declined', 'closed']),
  reason: z.string().trim().min(3).max(1_000),
})
const accessReviewQuerySchema = z.object({
  status: z.enum(['pending', 'active', 'suspended', 'declined', 'closed', 'all']).default('pending'),
  organizationType: z.enum(['intelligence_customer', 'enterprise', 'security_provider', 'data_partner', 'all']).default('intelligence_customer'),
  search: z.string().trim().max(160).optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})
const accessReviewDecisionSchema = z.object({
  decision: z.enum(['approve', 'decline', 'suspend']),
  reason: z.string().trim().min(10).max(2_000),
})
const adminDirectoryQuerySchema = z.object({
  search: z.string().trim().max(160).optional(),
  organizationType: z.enum(['individual', 'intelligence_customer', 'enterprise', 'security_provider', 'data_partner', 'all']).default('all'),
  status: z.enum(['pending', 'active', 'suspended', 'declined', 'closed', 'all']).default('all'),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})

const reviewTransitions: Record<string, Record<string, string>> = {
  pending: { approve: 'active', decline: 'declined' },
  active: { suspend: 'suspended' },
  suspended: { approve: 'active', decline: 'declined' },
  declined: { approve: 'active' },
}

export async function organizationsModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const result = await app.database.query(`
      SELECT o.id, o.legal_name, o.trading_name, o.organization_type, o.status,
        o.default_currency, o.timezone, m.role, m.permissions, m.joined_at
      FROM core.organization_memberships m
      JOIN core.organizations o ON o.id = m.organization_id
      WHERE m.user_id = $1 AND m.status = 'active'
      ORDER BY o.created_at
    `, [request.currentUser!.id])
    return { organizations: result.rows }
  })

  app.post('/', async (request, reply) => {
    const input = createOrganizationSchema.parse(request.body)
    const organization = await transaction(async (client) => {
      const created = await queryOne<{ id: string; legal_name: string; organization_type: string; status: string }>(client, `
        INSERT INTO core.organizations (
          legal_name, organization_type, trading_name, registration_number,
          default_currency, timezone, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, legal_name, organization_type, status
      `, [
        input.legalName,
        input.organizationType,
        input.tradingName ?? null,
        input.registrationNumber ?? null,
        input.defaultCurrency.toUpperCase(),
        input.timezone,
        input.organizationType === 'individual' ? 'active' : 'pending',
      ])
      if (!created) throw new ApiError(500, 'organization_create_failed', 'Unable to create organization')
      await client.query(`
        INSERT INTO core.organization_memberships (organization_id, user_id, role)
        VALUES ($1, $2, 'owner')
      `, [created.id, request.currentUser!.id])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        organizationId: created.id,
        action: 'organization.created',
        entitySchema: 'core',
        entityTable: 'organizations',
        entityId: created.id,
        requestId: request.id,
        afterData: created,
      })
      return created
    })
    return reply.status(201).send({ organization })
  })

  app.get('/admin/directory', async (request) => {
    const query = adminDirectoryQuerySchema.parse(request.query)
    await requireInternalPermission(app, request, 'organizations:review')
    const result = await app.database.query(`
      SELECT o.id, o.legal_name AS "legalName", o.organization_type AS "organizationType",
        o.status, o.created_at AS "createdAt", o.reviewed_at AS "reviewedAt",
        COALESCE(members.total, 0)::int AS "memberCount",
        COALESCE(members.active, 0)::int AS "activeMemberCount",
        owner.id AS "ownerId", owner.full_name AS "ownerName", owner.email::text AS "ownerEmail",
        owner.status AS "ownerStatus", owner.last_login_at AS "ownerLastLoginAt"
      FROM core.organizations o
      LEFT JOIN LATERAL (
        SELECT count(*) AS total, count(*) FILTER (WHERE m.status = 'active') AS active
        FROM core.organization_memberships m WHERE m.organization_id = o.id
      ) members ON true
      LEFT JOIN LATERAL (
        SELECT u.id, u.full_name, u.email, u.status, u.last_login_at
        FROM core.organization_memberships m JOIN core.users u ON u.id = m.user_id
        WHERE m.organization_id = o.id AND m.role = 'owner'
        ORDER BY m.joined_at LIMIT 1
      ) owner ON true
      WHERE o.organization_type <> 'internal'
        AND ($1::text = 'all' OR o.organization_type = $1)
        AND ($2::text = 'all' OR o.status = $2)
        AND ($3::text IS NULL OR o.legal_name ILIKE '%' || $3 || '%' OR owner.email::text ILIKE '%' || $3 || '%')
        AND ($4::timestamptz IS NULL OR o.created_at < $4)
      ORDER BY o.created_at DESC
      LIMIT $5
    `, [query.organizationType, query.status, query.search ?? null, query.before ?? null, query.limit + 1])
    const hasMore = result.rows.length > query.limit
    const organizations = hasMore ? result.rows.slice(0, query.limit) : result.rows
    return {
      organizations,
      nextCursor: hasMore ? organizations.at(-1)?.createdAt ?? null : null,
    }
  })

  app.get('/admin/overview', async (request) => {
    await requireInternalPermission(app, request, 'organizations:review')
    const [organizationSummary, identitySummary, reviewSummary, sourceSummary, organizationBreakdown, recentActivity, pendingApplications] = await Promise.all([
      app.database.query(`
        SELECT count(*) FILTER (WHERE organization_type <> 'internal')::int AS total,
          count(*) FILTER (WHERE organization_type <> 'internal' AND status = 'active')::int AS active,
          count(*) FILTER (WHERE organization_type <> 'internal' AND status = 'pending')::int AS pending,
          count(*) FILTER (WHERE organization_type <> 'internal' AND status = 'suspended')::int AS suspended
        FROM core.organizations
      `),
      app.database.query(`
        SELECT count(DISTINCT u.id)::int AS users,
          count(DISTINCT u.id) FILTER (WHERE u.status = 'active')::int AS "activeUsers",
          count(DISTINCT m.user_id) FILTER (WHERE m.status = 'active')::int AS "activeMembers",
          count(DISTINCT u.id) FILTER (WHERE c.locked_until > now())::int AS "lockedAccounts",
          count(DISTINCT u.id) FILTER (WHERE c.failed_login_attempts > 0)::int AS "accountsWithFailures"
        FROM core.users u
        LEFT JOIN core.auth_credentials c ON c.user_id = u.id
        LEFT JOIN core.organization_memberships m ON m.user_id = u.id
      `),
      app.database.query(`
        SELECT count(*) FILTER (WHERE status = 'pending' AND organization_type <> 'internal')::int AS pending,
          EXTRACT(EPOCH FROM (now() - min(created_at) FILTER (WHERE status = 'pending' AND organization_type <> 'internal'))) / 3600 AS "oldestPendingHours",
          count(*) FILTER (WHERE reviewed_at >= now() - interval '7 days' AND organization_type <> 'internal')::int AS "reviewedLastSevenDays"
        FROM core.organizations
      `),
      app.database.query(`
        SELECT count(DISTINCT s.id) FILTER (WHERE s.status = 'active')::int AS active,
          count(DISTINCT s.id) FILTER (WHERE s.status = 'degraded')::int AS degraded,
          count(DISTINCT c.id) FILTER (WHERE c.enabled)::int AS "enabledConnectors",
          count(DISTINCT c.id) FILTER (WHERE c.enabled AND c.consecutive_failures > 0)::int AS "failingConnectors",
          max(c.last_success_at) AS "lastSuccessAt"
        FROM intelligence.sources s
        LEFT JOIN intelligence.source_connectors c ON c.source_id = s.id
      `),
      app.database.query(`
        SELECT organization_type AS type, status, count(*)::int AS count
        FROM core.organizations
        WHERE organization_type <> 'internal'
        GROUP BY organization_type, status
        ORDER BY organization_type, status
      `),
      app.database.query(`
        SELECT a.id::text, a.action, a.entity_table AS "entityTable", a.entity_id AS "entityId",
          a.occurred_at AS "occurredAt", u.full_name AS "actorName", u.email::text AS "actorEmail",
          o.legal_name AS "organizationName"
        FROM audit.activity_log a
        LEFT JOIN core.users u ON u.id = a.actor_user_id
        LEFT JOIN core.organizations o ON o.id = a.organization_id
        ORDER BY a.occurred_at DESC
        LIMIT 12
      `),
      app.database.query(`
        SELECT o.id, o.legal_name AS "legalName", o.organization_type AS "organizationType",
          o.created_at AS "submittedAt", applicant.full_name AS "applicantName",
          applicant.email::text AS "applicantEmail", o.requested_access_scope AS "requestedAccessScope"
        FROM core.organizations o
        LEFT JOIN LATERAL (
          SELECT u.full_name, u.email FROM core.organization_memberships m
          JOIN core.users u ON u.id = m.user_id
          WHERE m.organization_id = o.id AND m.role = 'owner'
          ORDER BY m.joined_at LIMIT 1
        ) applicant ON true
        WHERE o.status = 'pending' AND o.organization_type <> 'internal'
        ORDER BY o.created_at
        LIMIT 6
      `),
    ])

    return {
      generatedAt: new Date().toISOString(),
      organizations: organizationSummary.rows[0],
      identities: identitySummary.rows[0],
      reviews: reviewSummary.rows[0],
      sources: sourceSummary.rows[0],
      organizationBreakdown: organizationBreakdown.rows,
      recentActivity: recentActivity.rows,
      pendingApplications: pendingApplications.rows,
    }
  })

  app.get('/access-reviews', async (request) => {
    const query = accessReviewQuerySchema.parse(request.query)
    await requireInternalPermission(app, request, 'organizations:review')
    const result = await app.database.query(`
      SELECT o.id, o.legal_name AS "legalName", o.trading_name AS "tradingName",
        o.organization_type AS "organizationType", o.status, o.registration_number AS "registrationNumber",
        o.intended_use AS "intendedUse", o.requested_access_scope AS "requestedAccessScope",
        o.review_note AS "reviewNote", o.reviewed_at AS "reviewedAt", o.created_at AS "submittedAt",
        applicant.id AS "applicantUserId", applicant.full_name AS "applicantName",
        applicant.email::text AS "applicantEmail", applicant.phone AS "applicantPhone",
        reviewer.full_name AS "reviewerName", reviewer.email::text AS "reviewerEmail"
      FROM core.organizations o
      LEFT JOIN LATERAL (
        SELECT u.id, u.full_name, u.email, u.phone
        FROM core.organization_memberships m JOIN core.users u ON u.id=m.user_id
        WHERE m.organization_id=o.id AND m.role='owner' ORDER BY m.joined_at LIMIT 1
      ) applicant ON true
      LEFT JOIN core.users reviewer ON reviewer.id=o.reviewed_by
      WHERE o.organization_type <> 'internal'
        AND ($1::text = 'all' OR o.status=$1)
        AND ($2::text = 'all' OR o.organization_type=$2)
        AND ($3::text IS NULL OR o.legal_name ILIKE '%' || $3 || '%' OR applicant.email::text ILIKE '%' || $3 || '%')
      ORDER BY CASE WHEN o.status='pending' THEN 0 ELSE 1 END, o.created_at DESC
      LIMIT $4
    `, [query.status, query.organizationType, query.search ?? null, query.limit])
    const counts = await app.database.query(`SELECT status,count(*)::int AS count FROM core.organizations
      WHERE organization_type <> 'internal' GROUP BY status`)
    return { applications: result.rows, counts: Object.fromEntries(counts.rows.map((row) => [row.status, row.count])) }
  })

  app.get('/access-reviews/:id', async (request) => {
    const { id } = idParams.parse(request.params)
    await requireInternalPermission(app, request, 'organizations:review')
    const application = await queryOne<any>(app.database, `
      SELECT o.id, o.legal_name AS "legalName", o.trading_name AS "tradingName",
        o.organization_type AS "organizationType", o.status, o.registration_number AS "registrationNumber",
        o.intended_use AS "intendedUse", o.requested_access_scope AS "requestedAccessScope",
        o.review_note AS "reviewNote", o.reviewed_at AS "reviewedAt", o.created_at AS "submittedAt",
        o.default_currency AS "defaultCurrency", o.timezone,
        applicant.id AS "applicantUserId", applicant.full_name AS "applicantName",
        applicant.email::text AS "applicantEmail", applicant.phone AS "applicantPhone",
        reviewer.full_name AS "reviewerName", reviewer.email::text AS "reviewerEmail"
      FROM core.organizations o
      LEFT JOIN LATERAL (
        SELECT u.id,u.full_name,u.email,u.phone FROM core.organization_memberships m
        JOIN core.users u ON u.id=m.user_id WHERE m.organization_id=o.id AND m.role='owner'
        ORDER BY m.joined_at LIMIT 1
      ) applicant ON true
      LEFT JOIN core.users reviewer ON reviewer.id=o.reviewed_by
      WHERE o.id=$1 AND o.organization_type <> 'internal'
    `, [id])
    if (!application) throw new ApiError(404, 'access_review_not_found', 'Access review application was not found')
    const history = await app.database.query(`SELECT id,action,before_data AS "beforeData",after_data AS "afterData",
      metadata,occurred_at AS "occurredAt",actor_user_id AS "actorUserId"
      FROM audit.activity_log WHERE organization_id=$1 AND action LIKE 'organization.%review%'
      ORDER BY occurred_at DESC`, [id])
    return { application: { ...application, history: history.rows } }
  })

  app.post('/access-reviews/:id/decision', async (request) => {
    const { id } = idParams.parse(request.params)
    const input = accessReviewDecisionSchema.parse(request.body)
    await requireInternalPermission(app, request, 'organizations:review')
    const application = await transaction(async (client) => {
      const previous = await queryOne<{ status: string; organization_type: string; legal_name: string }>(client, `
        SELECT status,organization_type,legal_name FROM core.organizations WHERE id=$1 FOR UPDATE
      `, [id])
      if (!previous || previous.organization_type === 'internal') throw new ApiError(404, 'access_review_not_found', 'Access review application was not found')
      const nextStatus = reviewTransitions[previous.status]?.[input.decision]
      if (!nextStatus) throw new ApiError(409, 'invalid_review_transition', `Cannot ${input.decision} an application with status ${previous.status}`)
      const decisionEvent = input.decision === 'approve' ? 'approved' : input.decision === 'decline' ? 'declined' : 'suspended'
      const updated = await queryOne<any>(client, `UPDATE core.organizations SET
        status=$1,review_note=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now()
        WHERE id=$4 RETURNING id,legal_name AS "legalName",organization_type AS "organizationType",
        status,review_note AS "reviewNote",reviewed_at AS "reviewedAt"`,
      [nextStatus,input.reason,request.currentUser!.id,id])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id, organizationId: id,
        action: `organization.access_review_${decisionEvent}`, entitySchema: 'core', entityTable: 'organizations',
        entityId: id, requestId: request.id, beforeData: previous, afterData: updated,
        metadata: { decision: input.decision, reason: input.reason },
      })
      await writeOutbox(client, 'organization', id, `organization.access_review_${decisionEvent}`, {
        organizationId: id, previousStatus: previous.status, status: nextStatus, reviewedBy: request.currentUser!.id,
      }, id)
      return updated
    })
    return { application }
  })

  app.get('/:id/members', async (request) => {
    const { id } = idParams.parse(request.params)
    await requireOrganizationPermission(app, request, id, 'organization:read')
    const members = await app.database.query(`
      SELECT u.id, u.email::text, u.full_name, u.status AS user_status,
        m.role, m.permissions, m.status, m.joined_at
      FROM core.organization_memberships m
      JOIN core.users u ON u.id = m.user_id
      WHERE m.organization_id = $1
      ORDER BY m.joined_at
    `, [id])
    return { members: members.rows }
  })

  app.post('/:id/invitations', async (request, reply) => {
    const { id } = idParams.parse(request.params)
    const input = invitationSchema.parse(request.body)
    await requireOrganizationPermission(app, request, id, 'members:manage')
    const invitation = await transaction(async (client) => {
      const token = createOpaqueToken(32)
      const expiresAt = new Date(Date.now() + 7 * 86_400_000)
      const created = await queryOne<{ id: string }>(client, `
        INSERT INTO core.organization_invitations (
          organization_id, email, role, permissions, token_hash, invited_by, expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
      `, [id, input.email, input.role, input.permissions, hashToken(token), request.currentUser!.id, expiresAt])
      if (!created) throw new ApiError(500, 'invitation_failed', 'Unable to create invitation')
      await writeOutbox(client, 'organization', id, 'organization.member_invited', {
        invitationId: created.id,
        email: input.email,
        token,
        expiresAt,
      })
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        organizationId: id,
        action: 'organization.member_invited',
        entitySchema: 'core',
        entityTable: 'organization_invitations',
        entityId: created.id,
        requestId: request.id,
        afterData: { email: input.email, role: input.role, permissions: input.permissions },
      })
      return { id: created.id, expiresAt }
    })
    return reply.status(201).send({ invitation })
  })

  app.post('/invitations/accept', async (request) => {
    const input = invitationTokenSchema.parse(request.body)
    return transaction(async (client) => {
      const invitation = await queryOne<{
        id: string
        organization_id: string
        email: string
        role: string
        permissions: string[]
      }>(client, `
        SELECT id, organization_id, email::text, role, permissions
        FROM core.organization_invitations
        WHERE token_hash = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()
        FOR UPDATE
      `, [hashToken(input.token)])
      if (!invitation) throw new ApiError(400, 'invalid_invitation', 'Invitation is invalid or expired')
      if (invitation.email.toLowerCase() !== request.currentUser!.email.toLowerCase()) {
        throw new ApiError(403, 'invitation_email_mismatch', 'Invitation belongs to a different email address')
      }
      await client.query(`
        INSERT INTO core.organization_memberships (organization_id, user_id, role, permissions, status)
        VALUES ($1, $2, $3, $4, 'active')
        ON CONFLICT (organization_id, user_id)
        DO UPDATE SET role = EXCLUDED.role, permissions = EXCLUDED.permissions, status = 'active'
      `, [invitation.organization_id, request.currentUser!.id, invitation.role, invitation.permissions])
      await client.query('UPDATE core.organization_invitations SET accepted_at = now() WHERE id = $1', [invitation.id])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        organizationId: invitation.organization_id,
        action: 'organization.invitation_accepted',
        entitySchema: 'core',
        entityTable: 'organization_memberships',
        entityId: request.currentUser!.id,
        requestId: request.id,
      })
      return { status: 'accepted', organizationId: invitation.organization_id }
    })
  })

  app.patch('/:id/members/:userId', async (request) => {
    const { id, userId } = memberParams.parse(request.params)
    const input = updateMembershipSchema.parse(request.body)
    await requireOrganizationPermission(app, request, id, 'members:manage')
    if (userId === request.currentUser!.id) {
      throw new ApiError(400, 'self_membership_change', 'You cannot change your own membership through this endpoint')
    }
    const updated = await transaction(async (client) => {
      const membership = await queryOne<{ role: string }>(client, `
        SELECT role FROM core.organization_memberships
        WHERE organization_id = $1 AND user_id = $2 FOR UPDATE
      `, [id, userId])
      if (!membership) throw new ApiError(404, 'membership_not_found', 'Membership was not found')
      if (membership.role === 'owner') {
        throw new ApiError(409, 'owner_protected', 'Organization ownership must be transferred explicitly')
      }
      await client.query(`
        UPDATE core.organization_memberships
        SET role = $1, permissions = $2, status = $3
        WHERE organization_id = $4 AND user_id = $5
      `, [input.role, input.permissions, input.status, id, userId])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        organizationId: id,
        action: 'organization.membership_updated',
        entitySchema: 'core',
        entityTable: 'organization_memberships',
        entityId: userId,
        requestId: request.id,
        beforeData: membership,
        afterData: input,
      })
      return input
    })
    return { membership: { userId, ...updated } }
  })

  app.patch('/:id/status', async (request) => {
    const { id } = idParams.parse(request.params)
    const input = updateOrganizationStatusSchema.parse(request.body)
    await requireInternalPermission(app, request, 'organizations:review')
    const organization = await transaction(async (client) => {
      const previous = await queryOne<{ status: string; organization_type: string }>(client, `
        SELECT status, organization_type FROM core.organizations WHERE id = $1 FOR UPDATE
      `, [id])
      if (!previous) throw new ApiError(404, 'organization_not_found', 'Organization was not found')
      if (previous.organization_type === 'internal') {
        throw new ApiError(409, 'internal_organization_protected', 'Internal organization status cannot be changed here')
      }
      const updated = await queryOne<{ id: string; status: string }>(client, `
        UPDATE core.organizations SET status = $1, review_note=$2, reviewed_by=$3, reviewed_at=now(), updated_at=now()
        WHERE id = $4 RETURNING id, status
      `, [input.status, input.reason, request.currentUser!.id, id])
      await writeAudit(client, {
        actorUserId: request.currentUser!.id,
        organizationId: id,
        action: 'organization.status_changed',
        entitySchema: 'core',
        entityTable: 'organizations',
        entityId: id,
        requestId: request.id,
        beforeData: previous,
        afterData: input,
      })
      return updated
    })
    return { organization }
  })
}
