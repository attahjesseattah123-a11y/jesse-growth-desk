import test from 'node:test'
import assert from 'node:assert/strict'
import { isConfigured } from '../server/gmailBackend.mjs'

test('OAuth placeholders are treated as unconfigured', () => {
  assert.equal(isConfigured({}), false)
  assert.equal(isConfigured({ GOOGLE_CLIENT_ID: 'your-personal-mode-web-client-id.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'place-new-client-secret-here' }), false)
})

test('OAuth config requires the exact proxied callback URI', () => {
  const base = { GOOGLE_CLIENT_ID: 'client.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'secret-value', APP_ORIGIN: 'http://127.0.0.1:5173' }
  assert.equal(isConfigured({ ...base, GOOGLE_REDIRECT_URI: 'http://127.0.0.1:5173/api/oauth/callback' }), true)
  assert.equal(isConfigured({ ...base, GOOGLE_REDIRECT_URI: 'http://127.0.0.1:5173/callback' }), false)
})
