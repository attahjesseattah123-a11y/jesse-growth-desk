import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import { URL } from 'node:url'
import { AsyncEntry } from '@napi-rs/keyring'

const HOST = '127.0.0.1'
const SERVICE = 'Jesse Growth Desk Gmail'
const COOKIE = 'jgd_session'
const SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
const READ_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly'
const MAX_BODY = 128 * 1024
const sessions = new Map()

function loadLocalEnv() {
  for (const file of ['.env', '.env.local']) {
    try {
      const text = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
      for (const line of text.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
        if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
      }
    } catch { /* Optional local environment file. */ }
  }
}
loadLocalEnv()

const PORT = Number(process.env.GMAIL_BACKEND_PORT || 5174)
const appOrigin = (process.env.APP_ORIGIN || 'http://127.0.0.1:5173').replace(/\/$/, '')
const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${appOrigin}/api/oauth/callback`
const clientId = process.env.GOOGLE_CLIENT_ID || ''
let clientSecret = ''
let keychainProblem = ''
const isRealCredential = value => Boolean(value && !/^(your-|place-|replace-|change-me|todo)/i.test(value.trim()))

function credential(name) { return new AsyncEntry(SERVICE, name) }
const keychain = {
  get: async name => await credential(name).getPassword(),
  set: async (name, value) => credential(name).setPassword(value),
  delete: async name => credential(name).deletePassword(),
}

export function isConfigured(env = process.env, storedClientSecret = env.GOOGLE_CLIENT_SECRET) {
  const origin = env.APP_ORIGIN || 'http://127.0.0.1:5173'
  const redirect = env.GOOGLE_REDIRECT_URI || `${origin.replace(/\/$/, '')}/api/oauth/callback`
  return Boolean(isRealCredential(env.GOOGLE_CLIENT_ID) && isRealCredential(storedClientSecret) && redirect === `${origin.replace(/\/$/, '')}/api/oauth/callback`)
}
async function loadClientSecret() {
  try { clientSecret = await keychain.get('oauth-client-secret') || ''; keychainProblem = '' }
  catch { clientSecret = ''; keychainProblem = 'macOS Keychain access failed. Check Keychain access permissions and try again.' }
  return clientSecret
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(x => x.trim()).filter(Boolean).map(x => {
    const i = x.indexOf('='); return [x.slice(0, i), decodeURIComponent(x.slice(i + 1))]
  }))
}
function getSession(req, res, create = true) {
  const now = Date.now()
  for (const [key, value] of sessions) if (now - value.touched > 7 * 24 * 60 * 60 * 1000) sessions.delete(key)
  const id = cookies(req)[COOKIE]
  let session = id && sessions.get(id)
  if (session) { session.touched = now; return session }
  if (!create) return undefined
  const nextId = crypto.randomBytes(32).toString('base64url')
  session = { id: nextId, csrf: crypto.randomBytes(32).toString('base64url'), touched: Date.now(), accessToken: '', accessExpiresAt: 0, grantedScopes: new Set(), allowedThreads: new Set(), allowedMessages: new Set(), pending: new Map() }
  sessions.set(nextId, session)
  // Lax permits Google's top-level GET callback; CSRF tokens and Origin checks guard mutations.
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(nextId)}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=604800`)
  return session
}
function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(JSON.stringify(body))
}
function htmlFinish(res, message, ok) {
  const safeMessage = JSON.stringify(message)
  const safeOrigin = JSON.stringify(appOrigin)
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff' })
  res.end(`<!doctype html><meta charset="utf-8"><title>Gmail authorization</title><p>${ok ? 'Gmail authorization finished.' : 'Gmail authorization did not finish.'} You may close this window.</p><script>if(window.opener){window.opener.postMessage({type:'jgd-gmail-oauth',message:${safeMessage}},${safeOrigin})}window.close()</script>`)
}
function validOrigin(req) {
  return req.headers.origin === appOrigin && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin')
}
async function readJson(req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw Object.assign(new Error('Request is too large.'), { status: 413 })
    chunks.push(chunk)
  }
  try { return size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {} } catch { throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 }) }
}
function requireCsrf(req, session) {
  if (!validOrigin(req)) throw Object.assign(new Error('Request origin was not allowed.'), { status: 403 })
  if (!session || req.headers['x-jgd-csrf'] !== session.csrf) throw Object.assign(new Error('The local security check expired. Reload the app and try again.'), { status: 403 })
}
function normalizeScopes(value) { return new Set(String(value || '').split(/\s+/).filter(x => x === SEND_SCOPE || x === READ_SCOPE)) }
function safeError(error) {
  const status = error?.status || 500
  return { status, message: status < 500 ? error.message : 'The local Gmail service could not complete that request. Check configuration, Keychain access, and the local service, then try again.' }
}
function configStatus() {
  let redirectMatches = false
  try { redirectMatches = new URL(redirectUri).toString() === `${appOrigin}/api/oauth/callback` } catch { /* invalid redirect */ }
  return { configured: Boolean(isRealCredential(clientId) && isRealCredential(clientSecret) && redirectMatches), missing: [!isRealCredential(clientId) && 'GOOGLE_CLIENT_ID', !isRealCredential(clientSecret) && 'client secret in macOS Keychain', !redirectMatches && 'GOOGLE_REDIRECT_URI'].filter(Boolean), keychainProblem }
}
async function refreshToken(session) {
  if (!clientSecret) await loadClientSecret()
  if (!clientSecret) throw Object.assign(new Error(keychainProblem || 'Gmail OAuth is not configured. Add the client ID and store the client secret in macOS Keychain.'), { status: 503 })
  if (session.accessToken && Date.now() < session.accessExpiresAt - 30000) return session.accessToken
  const refresh = await keychain.get('refresh-token')
  if (!refresh) throw Object.assign(new Error('Gmail needs authorization. Connect Gmail to continue.'), { status: 401 })
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refresh, grant_type: 'refresh_token' }) })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    session.accessToken = ''; session.accessExpiresAt = 0
    if (result.error === 'invalid_grant') throw Object.assign(new Error('Google no longer accepts the saved authorization. Disconnect and connect Gmail again.'), { status: 401, revoked: true })
    throw Object.assign(new Error('Google could not refresh the Gmail session.'), { status: response.status === 401 ? 401 : 502 })
  }
  session.accessToken = result.access_token
  session.accessExpiresAt = Date.now() + (Number(result.expires_in) || 3600) * 1000
  if (result.scope) session.grantedScopes = normalizeScopes(result.scope)
  else if (!session.grantedScopes.size) session.grantedScopes = normalizeScopes(await keychain.get('granted-scopes'))
  return session.accessToken
}
async function gmailFetch(session, path, options = {}) {
  const token = await refreshToken(session)
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401) { session.accessToken = ''; session.accessExpiresAt = 0 }
    const err = Object.assign(new Error(response.status === 404 ? 'This saved Gmail thread or message is no longer available.' : response.status === 429 ? 'Gmail API rate limit reached. Wait before syncing again.' : `Gmail request failed (HTTP ${response.status}).`), { status: response.status, httpStatus: response.status })
    throw err
  }
  return result
}
function requireScope(session, scope) {
  if (!session.grantedScopes.has(scope)) throw Object.assign(new Error(scope === READ_SCOPE ? 'Enable Gmail reply synchronization before reading saved threads.' : 'Connect Gmail sending before sending a message.'), { status: 403 })
}
function validRecipient(value) { return typeof value === 'string' && value.length <= 254 && !/[\r\n,;<>]/.test(value) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) }
function rawMessage(to, subject, body) {
  if (!validRecipient(to) || typeof subject !== 'string' || typeof body !== 'string' || subject.length > 998 || body.length > 100000) throw Object.assign(new Error('Enter one valid recipient, a subject, and a message under 100,000 characters.'), { status: 400 })
  const encode = value => Buffer.from(value).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject.replace(/[\r\n]/g, ' ')).toString('base64')}?=`
  const encodedBody = Buffer.from(body.replace(/\r?\n/g, '\r\n')).toString('base64').replace(/.{1,76}/g, '$&\r\n').trimEnd()
  return encode(`To: ${to.trim()}\r\nSubject: ${encodedSubject}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${encodedBody}`)
}

async function handle(req, res) {
  const url = new URL(req.url, appOrigin)
  const session = getSession(req, res, req.method !== 'GET' || url.pathname === '/api/session')
  if (req.method === 'GET' && url.pathname === '/api/session') {
    let connected = false, send = false, read = false, authorizationError = ''
    try {
      if (!isRealCredential(clientId)) return sendJson(res, 200, { csrf: session.csrf, ...configStatus(), connected, send, read })
      await loadClientSecret()
      if (!configStatus().configured) return sendJson(res, 200, { csrf: session.csrf, ...configStatus(), connected, send, read, authorizationError: keychainProblem || (!clientSecret ? 'Store the OAuth client secret in macOS Keychain before connecting Gmail.' : '') })
      const storedScopes = normalizeScopes(await keychain.get('granted-scopes'))
      session.grantedScopes = storedScopes
      if (await keychain.get('refresh-token')) {
        await refreshToken(session)
        connected = true; send = session.grantedScopes.has(SEND_SCOPE); read = session.grantedScopes.has(READ_SCOPE)
      }
    } catch (error) { authorizationError = error.status === 401 ? error.message : 'Keychain is not available to the local Gmail service. Check macOS Keychain access.' }
    return sendJson(res, 200, { csrf: session.csrf, ...configStatus(), connected, send, read, authorizationError })
  }
  if (url.pathname === '/api/oauth/callback' && req.method === 'GET') {
    const state = url.searchParams.get('state') || ''
    const pending = session && session.pending.get(state)
    if (!pending || pending.expiresAt < Date.now()) return htmlFinish(res, 'Authorization could not be matched to this local session. Start again from Jesse Growth Desk.', false)
    session.pending.delete(state)
    if (url.searchParams.get('error')) return htmlFinish(res, 'Google authorization was declined or canceled. Existing permissions remain unchanged.', false)
    const code = url.searchParams.get('code')
    if (!code || !configStatus().configured) return htmlFinish(res, 'OAuth is not configured. Add the new project credentials to .env.local and restart the local app.', false)
    try {
      const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: pending.verifier }) })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.access_token) throw new Error('Google could not exchange the authorization code.')
      const grants = normalizeScopes(result.scope)
      if (result.refresh_token) await keychain.set('refresh-token', result.refresh_token)
      else if (!await keychain.get('refresh-token')) throw new Error('Google did not return offline authorization. Reconnect once Google Cloud credentials are configured.')
      const prior = normalizeScopes(await keychain.get('granted-scopes'))
      for (const grant of grants) prior.add(grant)
      if (!prior.has(pending.requiredScope)) throw new Error('Google did not grant the permission required for this feature.')
      await keychain.set('granted-scopes', [...prior].join(' '))
      session.grantedScopes = prior; session.accessToken = result.access_token; session.accessExpiresAt = Date.now() + (Number(result.expires_in) || 3600) * 1000
      return htmlFinish(res, 'Gmail connected for the permission you selected.', true)
    } catch (error) {
      return htmlFinish(res, error.message?.includes('Keychain') ? 'macOS Keychain could not save the Gmail authorization. Check Keychain access, then try again.' : 'Gmail authorization did not finish. Check the client configuration, allowed redirect URI, requested permission, and Google response.', false)
    }
  }
  if (!url.pathname.startsWith('/api/')) return sendJson(res, 404, { message: 'Not found.' })
  if (req.method !== 'GET') {
    try { requireCsrf(req, session) } catch (error) { const safe = safeError(error); return sendJson(res, safe.status, { message: safe.message }) }
  }
  try {
    if (req.method === 'POST' && url.pathname === '/api/gmail/auth/start') {
      const body = await readJson(req), kind = body.feature
      const requiredScope = kind === 'read' ? READ_SCOPE : kind === 'send' ? SEND_SCOPE : ''
      if (!requiredScope) return sendJson(res, 400, { message: 'Choose the send or reply-sync permission.' })
      await loadClientSecret()
      if (!configStatus().configured) return sendJson(res, 503, { message: keychainProblem || `Gmail setup is incomplete. Add ${configStatus().missing.join(', ')}. Place the new client ID and redirect URI in .env.local, then run npm run gmail:setup-secret. The existing external OAuth project is unchanged.` })
      const state = crypto.randomBytes(32).toString('base64url'), verifier = crypto.randomBytes(48).toString('base64url')
      for (const [key, pending] of session.pending) if (pending.expiresAt < Date.now()) session.pending.delete(key)
      session.pending.set(state, { verifier, requiredScope, expiresAt: Date.now() + 10 * 60 * 1000 })
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
      const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      auth.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: requiredScope, access_type: 'offline', include_granted_scopes: 'true', state, code_challenge: challenge, code_challenge_method: 'S256' }).toString()
      return sendJson(res, 200, { authorizationUrl: auth.toString() })
    }
    if (req.method === 'POST' && url.pathname === '/api/gmail/disconnect') {
      const token = await keychain.get('refresh-token')
      if (token) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }) }).catch(() => {})
      await keychain.delete('refresh-token'); await keychain.delete('granted-scopes')
      session.accessToken = ''; session.accessExpiresAt = 0; session.grantedScopes.clear(); session.allowedThreads.clear(); session.allowedMessages.clear()
      return sendJson(res, 200, { disconnected: true })
    }
    if (req.method === 'POST' && url.pathname === '/api/gmail/known-threads') {
      const body = await readJson(req)
      const ids = (items, limit = 2000) => Array.isArray(items) ? items.filter(x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(x)).slice(0, limit) : []
      session.allowedThreads = new Set(ids(body.threadIds)); session.allowedMessages = new Set(ids(body.messageIds))
      return sendJson(res, 200, { registeredThreads: session.allowedThreads.size, registeredMessages: session.allowedMessages.size })
    }
    if (req.method === 'POST' && url.pathname === '/api/gmail/send') {
      requireScope(session, SEND_SCOPE)
      const body = await readJson(req), raw = rawMessage(body.recipient, body.subject, body.message)
      try { return sendJson(res, 200, await gmailFetch(session, 'messages/send', { method: 'POST', body: JSON.stringify({ raw }) })) }
      catch (error) { if (!error.status || error.status >= 500) error.uncertain = true; throw error }
    }
    const threadMatch = url.pathname.match(/^\/api\/gmail\/threads\/([^/]+)$/)
    if (req.method === 'GET' && threadMatch) {
      requireScope(session, READ_SCOPE)
      const id = decodeURIComponent(threadMatch[1])
      if (!session.allowedThreads.has(id)) return sendJson(res, 403, { message: 'Only a thread ID registered from saved Jesse Growth Desk records can be retrieved.' })
      return sendJson(res, 200, await gmailFetch(session, `threads/${encodeURIComponent(id)}?format=full`))
    }
    const messageMatch = url.pathname.match(/^\/api\/gmail\/messages\/([^/]+)$/)
    if (req.method === 'GET' && messageMatch) {
      requireScope(session, READ_SCOPE)
      const id = decodeURIComponent(messageMatch[1])
      if (!session.allowedMessages.has(id)) return sendJson(res, 403, { message: 'Only a message ID registered from saved Jesse Growth Desk records can be retrieved.' })
      return sendJson(res, 200, await gmailFetch(session, `messages/${encodeURIComponent(id)}?format=minimal`))
    }
    return sendJson(res, 404, { message: 'Not found.' })
  } catch (error) {
    const safe = safeError(error)
    if (error?.httpStatus) return sendJson(res, safe.status, { message: safe.message, httpStatus: error.httpStatus })
    return sendJson(res, safe.status, { message: safe.message, ...(error?.uncertain ? { uncertain: true } : {}) })
  }
}

export function createServer() {
  const server = http.createServer(async (req, res) => {
    try { await handle(req, res) } catch { if (!res.headersSent) sendJson(res, 500, { message: 'The local Gmail service could not complete this request.' }) }
  })
  server.headersTimeout = 10000
  server.requestTimeout = 15000
  return server
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const server = createServer()
  server.on('error', error => { console.error(`Gmail backend could not start: ${error.code || 'server error'}`); process.exitCode = 1 })
  server.listen(PORT, HOST, () => console.log(`Jesse Growth Desk Gmail service listening on http://${HOST}:${PORT}`))
}
