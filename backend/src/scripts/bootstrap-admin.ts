import { hash } from 'bcryptjs'
import { z } from 'zod'
import { writeAudit } from '../audit.js'
import { database, queryOne, transaction } from '../database.js'

const input = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  fullName: z.string().min(2).max(120),
  organizationName: z.string().min(2).max(160),
}).parse({
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
  fullName: process.env.ADMIN_NAME ?? 'WatchGrid Administrator',
  organizationName: process.env.ADMIN_ORGANIZATION ?? 'WatchGrid Operations',
})

try {
  const passwordHash = await hash(input.password, 12)
  const result = await transaction(async (client) => {
    const user = await queryOne<{ id: string }>(client, `
      INSERT INTO core.users (email, full_name, status, email_verified_at)
      VALUES ($1, $2, 'active', now())
      ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
      RETURNING id
    `, [input.email, input.fullName])
    if (!user) throw new Error('Unable to create admin user')

    await client.query(`
      INSERT INTO core.auth_credentials (user_id, password_hash)
      VALUES ($1, $2)
      ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, password_changed_at = now()
    `, [user.id, passwordHash])

    let organization = await queryOne<{ id: string }>(client, `
      SELECT id FROM core.organizations WHERE organization_type = 'internal' ORDER BY created_at LIMIT 1
    `)
    if (!organization) {
      organization = await queryOne<{ id: string }>(client, `
        INSERT INTO core.organizations (organization_type, legal_name, status)
        VALUES ('internal', $1, 'active') RETURNING id
      `, [input.organizationName])
    }
    if (!organization) throw new Error('Unable to create internal organization')

    await client.query(`
      INSERT INTO core.organization_memberships (organization_id, user_id, role, status)
      VALUES ($1, $2, 'owner', 'active')
      ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner', status = 'active'
    `, [organization.id, user.id])
    await writeAudit(client, {
      actorUserId: user.id,
      organizationId: organization.id,
      action: 'identity.admin_bootstrapped',
      entitySchema: 'core',
      entityTable: 'users',
      entityId: user.id,
    })
    return { userId: user.id, organizationId: organization.id }
  })
  console.log(JSON.stringify({ status: 'created', ...result }))
} finally {
  await database.end()
}
