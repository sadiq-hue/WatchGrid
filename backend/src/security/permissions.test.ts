import assert from 'node:assert/strict'
import test from 'node:test'
import { hasPermission } from './permissions.js'

test('owners have every organization permission', () => {
  assert.equal(hasPermission('owner', [], 'members:manage'), true)
  assert.equal(hasPermission('owner', [], 'intelligence:review'), true)
})

test('roles are denied permissions they do not hold', () => {
  assert.equal(hasPermission('viewer', [], 'members:manage'), false)
  assert.equal(hasPermission('operator', [], 'access_requests:review'), false)
})

test('operational roles can manage incidents without integration administration', () => {
  assert.equal(hasPermission('operator', [], 'incidents:operate'), true)
  assert.equal(hasPermission('analyst', [], 'incidents:operate'), true)
  assert.equal(hasPermission('operator', [], 'integrations:manage'), false)
})

test('explicit permissions augment role permissions', () => {
  assert.equal(hasPermission('viewer', ['access_requests:review'], 'access_requests:review'), true)
})
