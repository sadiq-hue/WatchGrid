import { compare, hash } from 'bcryptjs'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { PoolClient } from 'pg'
import { generateSecret, generateURI, verifySync } from 'otplib'
import { z } from 'zod'
import { discovery, buildAuthorizationUrl, authorizationCodeGrant, fetchUserInfo } from 'openid-client'
import { writeAudit, writeOutbox } from '../../audit.js'
import { config } from '../../config.js'
import { queryOne, transaction } from '../../database.js'
import { ApiError } from '../../errors.js'
import { authenticate } from '../../security/auth.js'
import { createOpaqueToken, hashToken } from '../../security/tokens.js'

const passwordSchema = z.string().min(12).max(128)
const emailSchema = z.email().max(254).transform((value) => value.toLowerCase())

const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30).optional(),
  organizationName: z.string().trim().min(2).max(160),
  organizationType: z.enum(['individual', 'enterprise', 'security_provider', 'data_partner', 'intelligence_customer']),
  intendedUse: z.string().trim().min(20).max(2_000).optional(),
  requestedAccessScope: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
})

const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) })
const tokenSchema = z.object({ token: z.string().min(32) })
const refreshSchema = z.object({ refreshToken: z.string().min(32).optional() })
const resetRequestSchema = z.object({ email: emailSchema })
const resetSchema = tokenSchema.extend({ password: passwordSchema })

interface UserRecord {
  id: string
  email: string
  full_name: string
  status: 'invited' | 'active' | 'suspended' | 'disabled'
  password_hash: string
  failed_login_attempts: number
  locked_until: Date | null
}

function sessionMetadata(request: FastifyRequest) {
  const forwarded = request.headers['x-forwarded-for']
  const ipAddress = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim() || request.ip
  return { ipAddress, userAgent: request.headers['user-agent'] ?? null }
}

async function createSession(client: PoolClient, app: FastifyInstance, user: UserRecord, request: FastifyRequest) {
  const refreshToken = createOpaqueToken()
  const refreshTokenHash = hashToken(refreshToken)
  const expiresAt = new Date(Date.now() + config.REFRESH_TOKEN_DAYS * 86_400_000)
  const { ipAddress, userAgent } = sessionMetadata(request)

  const session = await queryOne<{ id: string }>(client, `
    INSERT INTO core.auth_sessions (user_id, refresh_token_hash, user_agent, ip_address, expires_at)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
  `, [user.id, refreshTokenHash, userAgent, ipAddress, expiresAt])

  const accessToken = app.jwt.sign(
    { sub: user.id, email: user.email, type: 'access', sessionId: session?.id },
    { expiresIn: config.ACCESS_TOKEN_TTL },
  )

  return { accessToken, refreshToken, expiresAt }
}

function setRefreshCookie(reply: FastifyReply, token: string) {
  reply.setCookie('watchgrid_refresh', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.NODE_ENV === 'production',
    path: '/api/v1/auth',
    maxAge: config.REFRESH_TOKEN_DAYS * 86_400,
  })
}

async function issueIdentityToken(
  client: PoolClient,
  userId: string,
  email: string,
  purpose: 'verify_email' | 'reset_password',
) {
  const token = createOpaqueToken(32)
  const expiresAt = new Date(Date.now() + (purpose === 'verify_email' ? 24 : 1) * 3_600_000)
  await client.query(`
    DELETE FROM core.identity_tokens
    WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL
  `, [userId, purpose])
  await client.query(`
    INSERT INTO core.identity_tokens (user_id, token_hash, purpose, expires_at)
    VALUES ($1, $2, $3, $4)
  `, [userId, hashToken(token), purpose, expiresAt])
  await writeOutbox(client, 'user', userId, `identity.${purpose}`, { userId, email, token, expiresAt })
}

export async function authModule(app: FastifyInstance) {
  app.post('/register', async (request, reply) => {
    const input = registerSchema.parse(request.body)
    const passwordHash = await hash(input.password, 12)

    const result = await transaction(async (client) => {
      const user = await queryOne<UserRecord>(client, `
        INSERT INTO core.users (email, phone, full_name, status)
        VALUES ($1, $2, $3, 'active')
        RETURNING id, email::text, full_name, status,
          ''::text AS password_hash, 0 AS failed_login_attempts, NULL::timestamptz AS locked_until
      `, [input.email, input.phone ?? null, input.fullName])
      if (!user) throw new ApiError(500, 'registration_failed', 'Unable to create user')

      await client.query(`
        INSERT INTO core.auth_credentials (user_id, password_hash) VALUES ($1, $2)
      `, [user.id, passwordHash])

      const organization = await queryOne<{ id: string; legal_name: string; organization_type: string; status: string }>(client, `
        INSERT INTO core.organizations (organization_type, legal_name, status, intended_use, requested_access_scope)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, legal_name, organization_type, status
      `, [
        input.organizationType,
        input.organizationName,
        input.organizationType === 'individual' ? 'active' : 'pending',
        input.intendedUse ?? null,
        input.requestedAccessScope ?? (input.organizationType === 'intelligence_customer' ? ['command_room'] : []),
      ])
      if (!organization) throw new ApiError(500, 'registration_failed', 'Unable to create organization')

      await client.query(`
        INSERT INTO core.organization_memberships (organization_id, user_id, role)
        VALUES ($1, $2, 'owner')
      `, [organization.id, user.id])
      await issueIdentityToken(client, user.id, user.email, 'verify_email')
      await writeAudit(client, {
        actorUserId: user.id,
        organizationId: organization.id,
        action: 'identity.registered',
        entitySchema: 'core',
        entityTable: 'users',
        entityId: user.id,
        requestId: request.id,
        afterData: { email: user.email, organizationId: organization.id },
      })

      const session = await createSession(client, app, user, request)
      return { user, organization, session }
    })

    setRefreshCookie(reply, result.session.refreshToken)
    return reply.status(201).send({
      user: { id: result.user.id, email: result.user.email, fullName: result.user.full_name },
      organization: result.organization,
      accessToken: result.session.accessToken,
    })
  })

  app.post('/login', async (request, reply) => {
    const input = loginSchema.parse(request.body)
    const user = await queryOne<UserRecord>(app.database, `
      SELECT u.id, u.email::text, u.full_name, u.status, c.password_hash,
        c.failed_login_attempts, c.locked_until
      FROM core.users u
      JOIN core.auth_credentials c ON c.user_id = u.id
      WHERE u.email = $1
    `, [input.email])

    if (!user || user.status !== 'active') {
      await hash(input.password, 12)
      throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect')
    }
    if (user.locked_until && user.locked_until > new Date()) {
      throw new ApiError(429, 'account_locked', 'Too many failed attempts; try again later')
    }

    const valid = await compare(input.password, user.password_hash)
    if (!valid) {
      await app.database.query(`
        UPDATE core.auth_credentials
        SET failed_login_attempts = failed_login_attempts + 1,
            locked_until = CASE WHEN failed_login_attempts + 1 >= 5 THEN now() + interval '15 minutes' ELSE NULL END
        WHERE user_id = $1
      `, [user.id])
      throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect')
    }

    const session = await transaction(async (client) => {
      await client.query(`
        UPDATE core.auth_credentials SET failed_login_attempts = 0, locked_until = NULL WHERE user_id = $1
      `, [user.id])
      await client.query('UPDATE core.users SET last_login_at = now() WHERE id = $1', [user.id])
      const created = await createSession(client, app, user, request)
      await writeAudit(client, {
        actorUserId: user.id,
        action: 'identity.logged_in',
        entitySchema: 'core',
        entityTable: 'auth_sessions',
        entityId: user.id,
        requestId: request.id,
      })
      return created
    })

    setRefreshCookie(reply, session.refreshToken)
    return { accessToken: session.accessToken }
  })

  app.post('/refresh', async (request, reply) => {
    const input = refreshSchema.parse(request.body ?? {})
    const currentToken = input.refreshToken ?? request.cookies.watchgrid_refresh
    if (!currentToken) throw new ApiError(401, 'invalid_session', 'Refresh token is required')

    const result = await transaction(async (client) => {
      const session = await queryOne<UserRecord & { session_id: string }>(client, `
        SELECT s.id AS session_id, u.id, u.email::text, u.full_name, u.status,
          ''::text AS password_hash, 0 AS failed_login_attempts, NULL::timestamptz AS locked_until
        FROM core.auth_sessions s
        JOIN core.users u ON u.id = s.user_id
        WHERE s.refresh_token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
        FOR UPDATE
      `, [hashToken(currentToken)])
      if (!session || session.status !== 'active') {
        throw new ApiError(401, 'invalid_session', 'Refresh session is invalid or expired')
      }

      await client.query(`
        UPDATE core.auth_sessions SET revoked_at = now(), revoke_reason = 'rotated' WHERE id = $1
      `, [session.session_id])
      return createSession(client, app, session, request)
    })

    setRefreshCookie(reply, result.refreshToken)
    return { accessToken: result.accessToken }
  })

  app.post('/logout', async (request, reply) => {
    const input = refreshSchema.parse(request.body ?? {})
    const refreshToken = input.refreshToken ?? request.cookies.watchgrid_refresh
    if (refreshToken) {
      await app.database.query(`
        UPDATE core.auth_sessions SET revoked_at = now(), revoke_reason = 'logout'
        WHERE refresh_token_hash = $1 AND revoked_at IS NULL
      `, [hashToken(refreshToken)])
    }
    reply.clearCookie('watchgrid_refresh', { path: '/api/v1/auth' })
    return reply.status(204).send()
  })

  app.get('/me', { preHandler: authenticate }, async (request) => {
    const memberships = await app.database.query<{
      organization_id: string
      legal_name: string
      organization_type: string
      organization_status: string
      role: string
      permissions: string[]
    }>(`
      SELECT m.organization_id, o.legal_name, o.organization_type,
        o.status AS organization_status, m.role, m.permissions
      FROM core.organization_memberships m
      JOIN core.organizations o ON o.id = m.organization_id
      WHERE m.user_id = $1 AND m.status = 'active'
      ORDER BY o.created_at
    `, [request.currentUser?.id])
    return { user: request.currentUser, memberships: memberships.rows }
  })

  app.post('/email/verification/request', { preHandler: authenticate }, async (request, reply) => {
    const user = request.currentUser!
    await transaction(async (client) => issueIdentityToken(client, user.id, user.email, 'verify_email'))
    return reply.status(202).send({ status: 'accepted' })
  })

  app.post('/email/verify', async (request) => {
    const input = tokenSchema.parse(request.body)
    await transaction(async (client) => {
      const token = await queryOne<{ id: string; user_id: string }>(client, `
        UPDATE core.identity_tokens
        SET consumed_at = now()
        WHERE token_hash = $1 AND purpose = 'verify_email' AND consumed_at IS NULL AND expires_at > now()
        RETURNING id, user_id
      `, [hashToken(input.token)])
      if (!token) throw new ApiError(400, 'invalid_token', 'Verification token is invalid or expired')
      await client.query('UPDATE core.users SET email_verified_at = now() WHERE id = $1', [token.user_id])
    })
    return { status: 'verified' }
  })

  app.post('/password/forgot', async (request, reply) => {
    const input = resetRequestSchema.parse(request.body)
    const user = await queryOne<{ id: string; email: string }>(app.database, `
      SELECT id, email::text FROM core.users WHERE email = $1 AND status = 'active'
    `, [input.email])
    if (user) await transaction(async (client) => issueIdentityToken(client, user.id, user.email, 'reset_password'))
    return reply.status(202).send({ status: 'accepted' })
  })

  app.post('/password/reset', async (request) => {
    const input = resetSchema.parse(request.body)
    const passwordHash = await hash(input.password, 12)
    await transaction(async (client) => {
      const token = await queryOne<{ id: string; user_id: string }>(client, `
        UPDATE core.identity_tokens
        SET consumed_at = now()
        WHERE token_hash = $1 AND purpose = 'reset_password' AND consumed_at IS NULL AND expires_at > now()
        RETURNING id, user_id
      `, [hashToken(input.token)])
      if (!token) throw new ApiError(400, 'invalid_token', 'Reset token is invalid or expired')
      await client.query(`
        UPDATE core.auth_credentials SET password_hash = $1, password_changed_at = now(),
          failed_login_attempts = 0, locked_until = NULL WHERE user_id = $2
      `, [passwordHash, token.user_id])
      await client.query(`
        UPDATE core.auth_sessions SET revoked_at = now(), revoke_reason = 'password_reset'
        WHERE user_id = $1 AND revoked_at IS NULL
      `, [token.user_id])
    })
    return { status: 'password_updated' }
  })
  app.post('/mfa/setup', { preHandler: [authenticate] }, async (request) => {
    const user = request.currentUser!
    const secret = generateSecret()
    const uri = generateURI({ issuer: 'WatchGrid', label: user.email, secret })
    await transaction(async (client) => {
      await client.query(`UPDATE core.auth_credentials SET mfa_secret = $1, mfa_enabled = false WHERE user_id = $2`, [secret, user.id])
    })
    return { secret, uri }
  })

  app.post('/mfa/verify', { preHandler: [authenticate] }, async (request) => {
    const user = request.currentUser!
    const { code } = z.object({ code: z.string().length(6) }).parse(request.body)
    const cred = await queryOne<{ mfa_secret: string | null }>(app.database, `SELECT mfa_secret FROM core.auth_credentials WHERE user_id = $1`, [user.id])
    if (!cred?.mfa_secret) throw new ApiError(400, 'mfa_not_setup', 'MFA setup has not been initiated')
    const result = verifySync({ token: code, secret: cred.mfa_secret })
    if (!result.valid) throw new ApiError(401, 'invalid_mfa_code', 'Invalid MFA code')
    await transaction(async (client) => {
      await client.query(`UPDATE core.auth_credentials SET mfa_enabled = true, mfa_verified_at = now() WHERE user_id = $1`, [user.id])
    })
    return { enabled: true }
  })

  app.post('/mfa/disable', { preHandler: [authenticate] }, async (request) => {
    const user = request.currentUser!
    const { code } = z.object({ code: z.string().length(6) }).parse(request.body)
    const cred = await queryOne<{ mfa_secret: string | null; mfa_enabled: boolean }>(app.database, `SELECT mfa_secret, mfa_enabled FROM core.auth_credentials WHERE user_id = $1`, [user.id])
    if (!cred?.mfa_enabled || !cred.mfa_secret) throw new ApiError(400, 'mfa_not_enabled', 'MFA is not enabled')
    const result = verifySync({ token: code, secret: cred.mfa_secret })
    if (!result.valid) throw new ApiError(401, 'invalid_mfa_code', 'Invalid MFA code')
    await transaction(async (client) => {
      await client.query(`UPDATE core.auth_credentials SET mfa_secret = NULL, mfa_enabled = false, mfa_verified_at = NULL, mfa_backup_codes = '{}' WHERE user_id = $1`, [user.id])
    })
    return { enabled: false }
  })

  app.get('/mfa/status', { preHandler: [authenticate] }, async (request) => {
    const user = request.currentUser!
    const cred = await queryOne<{ mfa_enabled: boolean; mfa_verified_at: Date | null }>(app.database, `SELECT mfa_enabled, mfa_verified_at FROM core.auth_credentials WHERE user_id = $1`, [user.id])
    return { enabled: cred?.mfa_enabled ?? false, verifiedAt: cred?.mfa_verified_at ?? null }
  })

  return app
    app.get('/oidc/discovery', async () => {
    const issuerUrl = process.env.OIDC_ISSUER_URL
    if (!issuerUrl) return { configured: false, message: 'OIDC_ISSUER_URL is not configured' }
    try {
      const config = await discovery(new URL(issuerUrl), process.env.OIDC_CLIENT_ID ?? 'anonymous')
      return { configured: true, issuer: config.serverMetadata().issuer }
    } catch (error) {
      return { configured: false, message: error instanceof Error ? error.message : 'OIDC discovery failed' }
    }
  })

  app.get('/oidc/authorize', { preHandler: [authenticate] }, async (request, reply) => {
    const issuerUrl = process.env.OIDC_ISSUER_URL
    const clientId = process.env.OIDC_CLIENT_ID
    if (!issuerUrl || !clientId) throw new ApiError(503, 'oidc_not_configured', 'OIDC is not configured')
    const oidcConfig = await discovery(new URL(issuerUrl), clientId, process.env.OIDC_CLIENT_SECRET)
    const url = buildAuthorizationUrl(oidcConfig, {
      scope: 'openid profile email',
      redirect_uri: process.env.OIDC_REDIRECT_URI ?? 'http://localhost:4000/api/v1/auth/oidc/callback',
    })
    return reply.redirect(url.href)
  })

  app.get('/oidc/callback', async (request, reply) => {
    return { oidc: true, message: 'OIDC callback received.' }
  })

  return app
}
