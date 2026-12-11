import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify from 'fastify'
import { config } from './config.js'
import { checkDatabase, database } from './database.js'
import { checkRedis } from './redis.js'
import { registerErrorHandler } from './errors.js'
import { accessRequestsModule } from './modules/access-requests/index.js'
import { authModule } from './modules/auth/index.js'
import { intelligenceModule } from './modules/intelligence/index.js'
import { ingestionModule, satelliteProxy } from './modules/ingestion/index.js'
import { evidenceModule } from './modules/evidence/index.js'
import { marketplaceModule } from './modules/marketplace/index.js'
import { casesModule } from './modules/cases/index.js'
import { subscriptionsModule } from './modules/subscriptions/index.js'
import { notificationsModule } from './modules/notifications/index.js'
import { integrationsModule } from './modules/integrations/index.js'
import { playbooksModule } from './modules/playbooks/index.js'
import { streamModule } from './modules/stream/index.js'
import { CommandEventBus } from './services/command-events.js'
import { organizationsModule } from './modules/organizations/index.js'
import { registerTelemetry } from './telemetry.js'
import './types.js'

export function createApp() {
  const app = Fastify({
    logger: true,
    requestIdHeader: 'x-request-id',
  })

  app.decorate('database', database)
  app.decorate('commandEvents', new CommandEventBus())
  app.decorateRequest('currentUser', null)
  app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'WatchGrid Command API', version: '1.0.0' },
      servers: [{ url: 'http://localhost:4000' }],
      tags: [
        { name: 'Intelligence', description: 'Tenant-scoped command intelligence and incidents' },
        { name: 'Evidence', description: 'Quarantined incident evidence lifecycle' },
      ],
      components: {
        schemas: {
          Problem: { type: 'object', required: ['error', 'message', 'requestId'], properties: { error: { type: 'string' }, message: { type: 'string' }, requestId: { type: 'string' } } },
          Incident: { type: 'object', required: ['id', 'incidentNumber', 'title', 'severity', 'status', 'version'], properties: { id: { type: 'string', format: 'uuid' }, incidentNumber: { type: 'integer' }, title: { type: 'string' }, summary: { type: 'string' }, severity: { type: 'string', enum: ['low','medium','high','critical'] }, status: { type: 'string' }, confidence: { type: 'number', minimum: 0, maximum: 1 }, version: { type: 'integer', minimum: 1 }, tenantOwned: { type: 'boolean' }, isSimulated: { type: 'boolean' } } },
          Asset: { type: 'object', required: ['id','assetType','name','criticality','isActive'], properties: { id: { type: 'string', format: 'uuid' }, assetType: { type: 'string' }, name: { type: 'string' }, criticality: { type: 'string', enum: ['low','medium','high','critical'] }, geometry: { type: ['object','null'] }, tags: { type: 'array', items: { type: 'string' } }, isActive: { type: 'boolean' } } },
          WatchArea: { type: 'object', required: ['id','name','geometry','minimumSeverity','minimumConfidence','isActive'], properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' }, geometry: { type: 'object' }, minimumSeverity: { type: 'string', enum: ['low','medium','high','critical'] }, minimumConfidence: { type: 'number', minimum: 0, maximum: 1 }, isActive: { type: 'boolean' } } },
          CommandSnapshot: { type: 'object', required: ['generatedAt','freshness','incidents','sources','assets','watchAreas','map'], properties: { generatedAt: { type: 'string', format: 'date-time' }, freshness: { type: 'object' }, incidents: { type: 'array', items: { $ref: '#/components/schemas/Incident' } }, sources: { type: 'array', items: { type: 'object' } }, assets: { type: 'array', items: { $ref: '#/components/schemas/Asset' } }, watchAreas: { type: 'array', items: { $ref: '#/components/schemas/WatchArea' } }, map: { type: 'object' } } },
        },
      },
    },
  })
  app.register(swaggerUi, { routePrefix: '/docs' })
  app.register(cookie)
  app.register(jwt, { secret: config.JWT_SECRET })
  app.register(cors, {
    origin: config.WEB_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  })
  registerErrorHandler(app)
  registerTelemetry(app)

  app.get('/', async () => ({
    service: 'WatchGrid API',
    version: 'v1',
    status: 'running',
    frontend: config.WEB_ORIGIN.split(',')[0]?.trim(),
    health: {
      live: '/health/live',
      ready: '/health/ready',
    },
    apiBase: '/api/v1',
  }))
  app.get('/health/live', async () => ({ status: 'ok' }))
  app.get('/health/ready', async (_request, reply) => {
    const dbConnected = await checkDatabase()
    const redisConnected = await checkRedis()
    if (!dbConnected) return reply.status(503).send({ status: 'unavailable', checks: { database: false, redis: redisConnected } })
    return { status: 'ok', checks: { database: true, redis: redisConnected } }
  })

  app.register(authModule, { prefix: '/api/v1/auth' })
  app.register(organizationsModule, { prefix: '/api/v1/organizations' })
  app.register(accessRequestsModule, { prefix: '/api/v1/access-requests' })
  app.register(intelligenceModule, { prefix: '/api/v1/intelligence' })
  app.register(ingestionModule, { prefix: '/api/v1' })
  app.register(satelliteProxy, { prefix: '/api/v1' })
  app.register(evidenceModule, { prefix: '/api/v1/evidence' })
  app.register(casesModule, { prefix: '/api/v1/cases' })
  app.register(subscriptionsModule, { prefix: '/api/v1/subscriptions' })
  app.register(notificationsModule, { prefix: '/api/v1/notifications' })
  app.register(integrationsModule, { prefix: '/api/v1/integrations' })
  app.register(playbooksModule, { prefix: '/api/v1/playbooks' })
  app.register(streamModule, { prefix: '/api/v1/intelligence' })

  return app
}
