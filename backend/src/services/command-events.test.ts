import assert from 'node:assert/strict'
import test from 'node:test'
import { CommandEventBus, type CommandEvent } from './command-events.js'

test('command events are isolated by organization and unsubscribe cleanly', () => {
  const bus = new CommandEventBus()
  const received: CommandEvent[] = []
  const unsubscribe = bus.subscribe('org-a', (event) => received.push(event))
  const base = {
    id: 'event-1', eventType: 'incident.updated', eventVersion: 1,
    aggregateType: 'incident', aggregateId: 'incident-1', occurredAt: new Date().toISOString(), payload: {},
  }
  bus.publish({ ...base, organizationId: 'org-b' })
  bus.publish({ ...base, organizationId: 'org-a' })
  unsubscribe()
  bus.publish({ ...base, id: 'event-2', organizationId: 'org-a' })
  assert.equal(received.length, 1)
  assert.equal(received[0]?.organizationId, 'org-a')
})
