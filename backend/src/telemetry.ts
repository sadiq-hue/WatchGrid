import { metrics, SpanStatusCode, trace, type Span } from '@opentelemetry/api'
import type { FastifyInstance } from 'fastify'

const tracer = trace.getTracer('watchgrid-api')
const meter = metrics.getMeter('watchgrid-api')
const requestCounter = meter.createCounter('watchgrid.api.requests')
const requestDuration = meter.createHistogram('watchgrid.api.request.duration', { unit: 'ms' })
const localMetrics = new Map<string, { requests: number; errors: number; durationMs: number }>()

export function registerTelemetry(app: FastifyInstance) {
  app.addHook('onRequest', async (request) => {
    request.telemetryStartedAt = performance.now()
    request.telemetrySpan = tracer.startSpan(`${request.method} ${request.routeOptions.url ?? request.url}`)
    request.telemetrySpan.setAttribute('http.request.method', request.method)
    request.telemetrySpan.setAttribute('url.path', request.url)
    request.telemetrySpan.setAttribute('watchgrid.request_id', request.id)
  })
  app.addHook('onResponse', async (request, reply) => {
    const duration = request.telemetryStartedAt === undefined ? 0 : performance.now() - request.telemetryStartedAt
    const route = request.routeOptions.url ?? request.url.split('?')[0]!
    const attributes = { 'http.request.method': request.method, 'http.route': route, 'http.response.status_code': reply.statusCode }
    requestCounter.add(1, attributes)
    requestDuration.record(duration, attributes)
    const key = `${request.method} ${route}`
    const current = localMetrics.get(key) ?? { requests: 0, errors: 0, durationMs: 0 }
    current.requests += 1
    current.durationMs += duration
    if (reply.statusCode >= 500) current.errors += 1
    localMetrics.set(key, current)
    request.telemetrySpan?.setAttribute('http.response.status_code', reply.statusCode)
    if (reply.statusCode >= 500) request.telemetrySpan?.setStatus({ code: SpanStatusCode.ERROR })
    request.telemetrySpan?.end()
  })
  app.get('/metrics', async (_request, reply) => {
    reply.type('text/plain; version=0.0.4')
    const lines: string[] = []
    for (const [route, value] of localMetrics) {
      const label = route.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      lines.push(`watchgrid_api_requests_total{route="${label}"} ${value.requests}`)
      lines.push(`watchgrid_api_errors_total{route="${label}"} ${value.errors}`)
      lines.push(`watchgrid_api_request_duration_ms_sum{route="${label}"} ${value.durationMs}`)
    }
    return `${lines.join('\n')}\n`
  })
}

declare module 'fastify' {
  interface FastifyRequest {
    telemetryStartedAt?: number
    telemetrySpan?: Span
  }
}
