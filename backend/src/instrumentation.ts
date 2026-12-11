import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics'
import { NodeSDK } from '@opentelemetry/sdk-node'
import { config } from './config.js'

const endpoint = config.OTEL_EXPORTER_OTLP_ENDPOINT.replace(/\/$/, '')
const sdk = new NodeSDK({
  serviceName: 'watchgrid-api',
  traceExporter: new OTLPTraceExporter({ url: `${endpoint}/v1/traces` }),
  metricReaders: [new PeriodicExportingMetricReader({
    exporter: new OTLPMetricExporter({ url: `${endpoint}/v1/metrics` }),
    exportIntervalMillis: 10_000,
  })],
})

sdk.start()

export function shutdownTelemetry() {
  return sdk.shutdown()
}
