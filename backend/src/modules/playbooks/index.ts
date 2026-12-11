import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { writeAudit, writeOutbox } from '../../audit.js'
import { queryOne, withTenantContext } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { requireOrganizationPermission } from '../../security/organization-access.js'

const playbookSchema = z.object({
  organizationId: z.uuid(),
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2_000).optional(),
  definition: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  riskTier: z.number().int().min(0).max(3).default(0),
  maintenanceWindowStart: z.iso.datetime().optional(),
  maintenanceWindowEnd: z.iso.datetime().optional(),
  autoSuspendAfterFailures: z.number().int().min(1).max(100).default(5),
  canaryScope: z.string().trim().max(500).optional(),
  stepUpAuthRequired: z.boolean().default(false),
})

const playbookPatchSchema = playbookSchema.partial().required({ organizationId: true })

const listQuerySchema = z.object({
  organizationId: z.uuid(),
  status: z.enum(['draft', 'published', 'archived', 'all']).default('all'),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(250).default(100),
})

const executionSchema = z.object({
  organizationId: z.uuid(),
  playbookId: z.uuid().optional(),
  actionType: z.string().trim().min(2).max(100),
  target: z.string().trim().max(500).optional(),
  input: z.record(z.string(), z.unknown()).default({}),
})

export async function playbooksModule(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const query = listQuerySchema.parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'playbooks:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT id, name, description, version, definition, status, risk_tier AS "riskTier",
          maintenance_window_start AS "maintenanceWindowStart", maintenance_window_end AS "maintenanceWindowEnd",
          auto_suspend_after_failures AS "autoSuspendAfterFailures", canary_scope AS "canaryScope",
          step_up_auth_required AS "stepUpAuthRequired",
          created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"
        FROM intelligence.playbooks
        WHERE owner_organization_id = $1
          AND ($2::text = 'all' OR status = $2)
          AND ($3::timestamptz IS NULL OR created_at < $3)
        ORDER BY created_at DESC, id DESC LIMIT $4
      `, [query.organizationId, query.status, query.before ?? null, query.limit + 1])
      const playbooks = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { playbooks, nextCursor: result.rows.length > query.limit ? playbooks.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/', async (request, reply) => {
    const input = playbookSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'playbooks:manage')
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.playbooks (owner_organization_id, name, description, version, definition, status, risk_tier, created_by, maintenance_window_start, maintenance_window_end, auto_suspend_after_failures, canary_scope, step_up_auth_required)
        VALUES ($1,$2,$3,1,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12)
        RETURNING id, name, description, version, definition, status, risk_tier AS "riskTier", created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt",
          maintenance_window_start AS "maintenanceWindowStart", maintenance_window_end AS "maintenanceWindowEnd",
          auto_suspend_after_failures AS "autoSuspendAfterFailures", canary_scope AS "canaryScope",
          step_up_auth_required AS "stepUpAuthRequired"
      `, [input.organizationId, input.name, input.description ?? null, JSON.stringify(input.definition), input.status, input.riskTier, request.currentUser!.id,
          input.maintenanceWindowStart ?? null, input.maintenanceWindowEnd ?? null, input.autoSuspendAfterFailures, input.canaryScope ?? null, input.stepUpAuthRequired])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.playbook_created', entitySchema: 'intelligence', entityTable: 'playbooks', entityId: record!.id, requestId: request.id, afterData: record })
      return record
    })
    return reply.status(201).send({ playbook: created })
  })

  app.patch('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = playbookPatchSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'playbooks:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.playbooks WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!current) throw new ApiError(404, 'playbook_not_found', 'Playbook was not found')
      const updated = await queryOne<any>(client, `UPDATE intelligence.playbooks SET
        name=COALESCE($1,name), description=COALESCE($2,description), definition=COALESCE($3::jsonb,definition),
        status=COALESCE($4,status), risk_tier=COALESCE($5,risk_tier),
        maintenance_window_start=COALESCE($6,maintenance_window_start),
        maintenance_window_end=COALESCE($7,maintenance_window_end),
        auto_suspend_after_failures=COALESCE($8,auto_suspend_after_failures),
        canary_scope=COALESCE($9,canary_scope),
        step_up_auth_required=COALESCE($10,step_up_auth_required),
        version=version+1, updated_at=now()
        WHERE id=$11 RETURNING id, name, description, version, definition, status, risk_tier AS "riskTier", updated_at AS "updatedAt"`,
      [input.name ?? null, input.description ?? null, input.definition ? JSON.stringify(input.definition) : null, input.status ?? null, input.riskTier ?? null,
       input.maintenanceWindowStart ?? null, input.maintenanceWindowEnd ?? null, input.autoSuspendAfterFailures ?? null, input.canaryScope ?? null, input.stepUpAuthRequired ?? null, id])
      if (!updated) throw new ApiError(404, 'playbook_not_found', 'Playbook was not found')
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.playbook_updated', entitySchema: 'intelligence', entityTable: 'playbooks', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { playbook: updated }
    })
  })

  app.delete('/:id', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'playbooks:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.playbooks WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'playbook_not_found', 'Playbook was not found')
      await client.query('DELETE FROM intelligence.playbooks WHERE id=$1', [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.playbook_deleted', entitySchema: 'intelligence', entityTable: 'playbooks', entityId: id, requestId: request.id, beforeData: current })
      return { deleted: true }
    })
  })

  // Publish
  app.post('/:id/simulate', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = z.object({ organizationId: z.uuid(), incidentId: z.uuid().optional(), dryRun: z.boolean().default(true) }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'playbooks:manage')
    return withTenantContext(input.organizationId, async (client) => {
      const playbook = await queryOne<any>(client, 'SELECT * FROM intelligence.playbooks WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!playbook) throw new ApiError(404, 'playbook_not_found', 'Playbook was not found')
      let context = {}
      if (input.incidentId) {
        const incident = await queryOne<any>(client, 'SELECT id, title, severity, status, risk_score FROM intelligence.incidents WHERE id=$1 AND owner_organization_id=$2', [input.incidentId, input.organizationId])
        if (incident) context = { incident }
      }
      const result = {
        playbookId: id,
        simulated: true,
        dryRun: input.dryRun,
        context,
        wouldExecute: playbook.status === 'published',
        steps: Array.isArray(playbook.definition?.steps) ? playbook.definition.steps : [],
        message: playbook.status === 'published' ? 'Simulation passed: playbook would execute' : 'Playbook is not published; simulation only',
      }
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.playbook_simulated', entitySchema: 'intelligence', entityTable: 'playbooks', entityId: id, requestId: request.id, metadata: { incidentId: input.incidentId, dryRun: input.dryRun } })
      return { simulation: result }
    })
  })

  app.post('/:id/execute', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const input = z.object({ organizationId: z.uuid(), target: z.string().trim().max(500).optional(), inputData: z.record(z.string(), z.unknown()).default({}), stepUpToken: z.string().trim().max(200).optional() }).parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'playbooks:execute')
    return withTenantContext(input.organizationId, async (client) => {
      const playbook = await queryOne<any>(client, 'SELECT * FROM intelligence.playbooks WHERE id=$1 AND owner_organization_id=$2', [id, input.organizationId])
      if (!playbook) throw new ApiError(404, 'playbook_not_found', 'Playbook was not found')
      if (playbook.status !== 'published') throw new ApiError(409, 'playbook_not_published', 'Playbook must be published before execution')
      if (playbook.step_up_auth_required && !input.stepUpToken) throw new ApiError(403, 'step_up_auth_required', 'Step-up authentication token is required for this playbook')
      // Maintenance window check
      const now = new Date()
      if (playbook.maintenance_window_start && playbook.maintenance_window_end) {
        if (now < new Date(playbook.maintenance_window_start) || now > new Date(playbook.maintenance_window_end)) {
          throw new ApiError(409, 'outside_maintenance_window', 'Execution is only allowed within the maintenance window')
        }
      }
      // Auto-suspension check
      const recentFailures = await client.query(`SELECT COUNT(*)::int AS c FROM intelligence.action_executions WHERE playbook_id=$1 AND status='failed' AND created_at > now() - interval '1 hour'`, [id])
      if (playbook.auto_suspend_after_failures && recentFailures.rows[0]?.c >= playbook.auto_suspend_after_failures) {
        throw new ApiError(409, 'playbook_auto_suspended', 'Playbook auto-suspended due to repeated failures')
      }
      const requiresApproval = playbook.risk_tier >= 2
      const requiresSecondApproval = playbook.risk_tier >= 3
      const execution = await queryOne<any>(client, `
        INSERT INTO intelligence.action_executions (owner_organization_id, playbook_id, action_type, target, status, input, created_by, requires_second_approval)
        VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8)
        RETURNING id, playbook_id AS "playbookId", action_type AS "actionType", target, status, input, created_by AS "createdBy", created_at AS "createdAt", requires_second_approval AS "requiresSecondApproval"
      `, [input.organizationId, id, 'playbook_execute', input.target ?? null, requiresApproval ? 'awaiting_approval' : 'running', JSON.stringify(input.inputData), request.currentUser!.id, requiresSecondApproval])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.playbook_executed', entitySchema: 'intelligence', entityTable: 'playbooks', entityId: id, requestId: request.id, metadata: { executionId: execution!.id, riskTier: playbook.risk_tier, requiresApproval } })
      await writeOutbox(client, 'action', execution!.id, 'action.execution_requested', execution, input.organizationId)
      if (!requiresApproval) {
        await client.query(`UPDATE intelligence.action_executions SET status='succeeded', started_at=now(), completed_at=now(), result=$1::jsonb, updated_at=now() WHERE id=$2`, [JSON.stringify({ message: 'Execution completed (MVP)' }), execution!.id])
        execution.status = 'succeeded'
      }
      return reply.status(201).send({ execution, requiresApproval })
    })
  })

  app.post('/:id/publish', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'playbooks:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.playbooks WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'playbook_not_found', 'Playbook was not found')
      const updated = await queryOne<any>(client, `UPDATE intelligence.playbooks SET status='published', updated_at=now() WHERE id=$1 RETURNING id, name, status, version, updated_at AS "updatedAt"`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.playbook_published', entitySchema: 'intelligence', entityTable: 'playbooks', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { playbook: updated }
    })
  })

  // Executions
  app.get('/executions', async (request) => {
    const query = z.object({ organizationId: z.uuid(), status: z.enum(['pending', 'awaiting_approval', 'approved', 'running', 'succeeded', 'failed', 'cancelled', 'rolled_back', 'all']).default('all'), before: z.iso.datetime().optional(), limit: z.coerce.number().int().min(1).max(250).default(100) }).parse(request.query)
    await requireOrganizationPermission(app, request, query.organizationId, 'playbooks:read')
    return withTenantContext(query.organizationId, async (client) => {
      const result = await client.query(`
        SELECT id, playbook_id AS "playbookId", action_type AS "actionType", target, status, input, result,
          approved_by AS "approvedBy", approved_at AS "approvedAt", started_at AS "startedAt",
          completed_at AS "completedAt", error, created_by AS "createdBy", created_at AS "createdAt"
        FROM intelligence.action_executions
        WHERE owner_organization_id = $1
          AND ($2::text = 'all' OR status = $2)
          AND ($3::timestamptz IS NULL OR created_at < $3)
        ORDER BY created_at DESC, id DESC LIMIT $4
      `, [query.organizationId, query.status, query.before ?? null, query.limit + 1])
      const executions = result.rows.length > query.limit ? result.rows.slice(0, query.limit) : result.rows
      return { executions, nextCursor: result.rows.length > query.limit ? executions.at(-1)?.createdAt ?? null : null }
    })
  })

  app.post('/executions', async (request, reply) => {
    const input = executionSchema.parse(request.body)
    await requireOrganizationPermission(app, request, input.organizationId, 'playbooks:execute')
    const created = await withTenantContext(input.organizationId, async (client) => {
      const record = await queryOne<any>(client, `
        INSERT INTO intelligence.action_executions (owner_organization_id, playbook_id, action_type, target, status, input, created_by)
        VALUES ($1,$2,$3,$4,'pending',$5::jsonb,$6)
        RETURNING id, playbook_id AS "playbookId", action_type AS "actionType", target, status, input, created_by AS "createdBy", created_at AS "createdAt"
      `, [input.organizationId, input.playbookId ?? null, input.actionType, input.target ?? null, JSON.stringify(input.input), request.currentUser!.id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: input.organizationId, action: 'intelligence.action_execution_created', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: record!.id, requestId: request.id, afterData: record })
      await writeOutbox(client, 'action', record!.id, 'action.execution_requested', record, input.organizationId)
      return record
    })
    return reply.status(201).send({ execution: created })
  })

  app.post('/executions/:id/approve', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'playbooks:approve')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.action_executions WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'execution_not_found', 'Action execution was not found')
      if (current.status !== 'awaiting_approval' && current.status !== 'pending') throw new ApiError(409, 'execution_not_approvable', 'Execution is not awaiting approval')
      // Two-person approval for high-risk tiers
      if (current.requires_second_approval && !current.approved_by && !current.second_approved_by) {
        const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET approved_by=$1, approved_at=now(), updated_at=now() WHERE id=$2 RETURNING id, status, approved_by AS "approvedBy", approved_at AS "approvedAt", requires_second_approval AS "requiresSecondApproval"`, [request.currentUser!.id, id])
        await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.action_approved', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
        return { execution: updated, message: 'First approval recorded; second approval required' }
      }
      if (current.requires_second_approval && current.approved_by && !current.second_approved_by && current.approved_by !== request.currentUser!.id) {
        const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET second_approved_by=$1, second_approved_at=now(), status='approved', updated_at=now() WHERE id=$2 RETURNING id, status, approved_by AS "approvedBy", approved_at AS "approvedAt", second_approved_by AS "secondApprovedBy", second_approved_at AS "secondApprovedAt"`, [request.currentUser!.id, id])
        await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.action_second_approved', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
        return { execution: updated, message: 'Second approval recorded; execution approved' }
      }
      if (current.requires_second_approval && current.approved_by && !current.second_approved_by && current.approved_by === request.currentUser!.id) {
        throw new ApiError(409, 'second_approval_required', 'A different user must provide the second approval')
      }
      // Standard single approval
      const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET status='approved', approved_by=COALESCE(approved_by,$1), approved_at=COALESCE(approved_at,now()), updated_at=now() WHERE id=$2 RETURNING id, status, approved_by AS "approvedBy", approved_at AS "approvedAt"`, [request.currentUser!.id, id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.action_approved', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { execution: updated }
    })
  })

  app.post('/executions/:id/cancel', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'playbooks:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.action_executions WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'execution_not_found', 'Action execution was not found')
      if (['succeeded', 'failed', 'cancelled', 'rolled_back'].includes(current.status)) throw new ApiError(409, 'execution_terminal', 'Execution is already in a terminal state')
      const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET status='cancelled', completed_at=now(), updated_at=now() WHERE id=$1 RETURNING id, status, completed_at AS "completedAt"`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.action_cancelled', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { execution: updated }
    })
  })

  app.post('/executions/:id/reject', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const body = z.object({ organizationId: z.uuid(), reason: z.string().trim().min(1).max(2000) }).parse(request.body)
    await requireOrganizationPermission(app, request, body.organizationId, 'playbooks:approve')
    return withTenantContext(body.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.action_executions WHERE id=$1 AND owner_organization_id=$2', [id, body.organizationId])
      if (!current) throw new ApiError(404, 'execution_not_found', 'Action execution was not found')
      if (current.status !== 'awaiting_approval' && current.status !== 'pending') throw new ApiError(409, 'execution_not_rejectable', 'Execution is not awaiting approval')
      const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET status='cancelled', error=$1, completed_at=now(), updated_at=now() WHERE id=$2 RETURNING id, status, error, completed_at AS "completedAt"`, [body.reason, id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: body.organizationId, action: 'intelligence.action_rejected', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      return { execution: updated }
    })
  })

  app.post('/executions/:id/retry', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const { organizationId } = z.object({ organizationId: z.uuid() }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'playbooks:manage')
    return withTenantContext(organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.action_executions WHERE id=$1 AND owner_organization_id=$2', [id, organizationId])
      if (!current) throw new ApiError(404, 'execution_not_found', 'Action execution was not found')
      if (!['failed', 'cancelled'].includes(current.status)) throw new ApiError(409, 'execution_not_retryable', 'Only failed or cancelled executions can be retried')
      const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET status='pending', retry_count=retry_count+1, error=NULL, started_at=NULL, completed_at=NULL, updated_at=now() WHERE id=$1 RETURNING id, status, retry_count AS "retryCount"`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.action_retried', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated })
      await writeOutbox(client, 'action', id, 'action.execution_requested', updated, organizationId)
      return { execution: updated }
    })
  })

  app.post('/executions/:id/rollback', async (request) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const body = z.object({ organizationId: z.uuid(), reason: z.string().trim().min(1).max(2000) }).parse(request.body)
    await requireOrganizationPermission(app, request, body.organizationId, 'playbooks:manage')
    return withTenantContext(body.organizationId, async (client) => {
      const current = await queryOne<any>(client, 'SELECT * FROM intelligence.action_executions WHERE id=$1 AND owner_organization_id=$2', [id, body.organizationId])
      if (!current) throw new ApiError(404, 'execution_not_found', 'Action execution was not found')
      if (current.status !== 'succeeded') throw new ApiError(409, 'execution_not_rollbackable', 'Only succeeded executions can be rolled back')
      const updated = await queryOne<any>(client, `UPDATE intelligence.action_executions SET status='rolled_back', completed_at=now(), updated_at=now() WHERE id=$1 RETURNING id, status, completed_at AS "completedAt"`, [id])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId: body.organizationId, action: 'intelligence.action_rolled_back', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: id, requestId: request.id, beforeData: current, afterData: updated, metadata: { reason: body.reason } })
      return { execution: updated }
    })
  })

  app.post('/executions/kill-switch', async (request) => {
    const { organizationId, reason } = z.object({ organizationId: z.uuid(), reason: z.string().trim().min(1).max(2000) }).parse(request.body)
    await requireOrganizationPermission(app, request, organizationId, 'playbooks:manage')
    return withTenantContext(organizationId, async (client) => {
      const result = await client.query(`UPDATE intelligence.action_executions SET status='cancelled', error=$1, completed_at=now(), updated_at=now() WHERE owner_organization_id=$2 AND status IN ('pending','awaiting_approval','running') RETURNING id`, [reason, organizationId])
      await writeAudit(client, { actorUserId: request.currentUser!.id, organizationId, action: 'intelligence.kill_switch_activated', entitySchema: 'intelligence', entityTable: 'action_executions', entityId: organizationId, requestId: request.id, metadata: { cancelledCount: result.rowCount, reason } })
      return { cancelledCount: result.rowCount, reason }
    })
  })
}
