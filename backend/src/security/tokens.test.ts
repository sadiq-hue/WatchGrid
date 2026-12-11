import assert from 'node:assert/strict'
import test from 'node:test'
import { createOpaqueToken, hashToken } from './tokens.js'

test('opaque tokens are random and URL safe', () => {
  const first = createOpaqueToken()
  const second = createOpaqueToken()

  assert.notEqual(first, second)
  assert.match(first, /^[A-Za-z0-9_-]+$/)
  assert.ok(first.length >= 64)
})

test('token hashes are deterministic without storing the token', () => {
  const token = 'example-token'
  assert.equal(hashToken(token), hashToken(token))
  assert.notEqual(hashToken(token), token)
  assert.equal(hashToken(token).length, 64)
})
