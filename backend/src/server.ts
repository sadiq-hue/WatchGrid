import { shutdownTelemetry } from './instrumentation.js'
import { createApp } from './app.js'
import { config } from './config.js'
import { startOutboxPublisher } from './services/command-events.js'
import { ensureEvidenceBucket } from './storage.js'

const app = createApp()

async function start() {
  try {
    const stopPublisher = startOutboxPublisher(app.database, app.commandEvents)
    app.addHook('onClose', async () => {
      stopPublisher()
      await shutdownTelemetry()
    })
    await app.listen({ host: config.API_HOST, port: config.API_PORT })
    await ensureEvidenceBucket().catch((error) => app.log.error({ error }, 'Evidence storage unavailable; uploads remain disabled'))
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
}

void start()
