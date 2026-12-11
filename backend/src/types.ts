import type { Pool } from 'pg'
import type { CommandEventBus } from './services/command-events.js'

declare module 'fastify' {
  interface FastifyInstance {
    database: Pool
    commandEvents: CommandEventBus
  }
}

export {}
