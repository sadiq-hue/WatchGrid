import type { FastifyReply, FastifyRequest } from 'fastify'
import { queryOne } from '../database.js'
import { ApiError } from '../errors.js'

export interface CurrentUser {
  id: string
  email: string
  fullName: string
  status: 'invited' | 'active' | 'suspended' | 'disabled'
}

interface AccessClaims {
  sub: string
  email: string
  type: 'access'
}

declare module 'fastify' {
  interface FastifyRequest {
    currentUser: CurrentUser | null
  }
}

export async function authenticate(request: FastifyRequest, _reply: FastifyReply) {
  let claims: AccessClaims
  try {
    claims = await request.jwtVerify<AccessClaims>()
  } catch {
    throw new ApiError(401, 'unauthorized', 'A valid access token is required')
  }

  if (claims.type !== 'access') {
    throw new ApiError(401, 'unauthorized', 'Invalid access token')
  }

  const user = await queryOne<{
    id: string
    email: string
    full_name: string
    status: CurrentUser['status']
  }>(request.server.database, `
    SELECT id, email::text, full_name, status
    FROM core.users
    WHERE id = $1
  `, [claims.sub])

  if (!user || user.status !== 'active') {
    throw new ApiError(403, 'account_unavailable', 'This account is not active')
  }

  request.currentUser = {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    status: user.status,
  }
}
