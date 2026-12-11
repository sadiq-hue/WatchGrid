export const jobNames = [
  'source.ingest',
  'observation.normalize',
  'incident.correlate',
  'alert.deliver',
  'webhook.deliver',
] as const

export type JobName = (typeof jobNames)[number]
