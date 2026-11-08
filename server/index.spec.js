/**
 * Tests d'intégration du proxy Express.
 * Exécution : npm run test:proxy (node --test, sans dépendance externe).
 */
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')

// Configuration fixée AVANT le chargement du module : le proxy lit
// process.env au moment du require.
process.env.ALBERT_API_KEY = 'test-key'
process.env.ALLOWED_ORIGINS = 'http://allowed.example'
process.env.PROXY_AUTH_TOKEN = 'test-token'
process.env.RATE_LIMIT_MAX = '1000'
process.env.RATE_LIMIT_WINDOW_MS = '60000'

const app = require('./index')

let server
let baseUrl

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`
      resolve()
    })
  })
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
})

function request (path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'X-Proxy-Token': 'test-token',
      ...(options.headers || {})
    }
  })
}

test('GET /health renvoie un état OK et les en-têtes de sécurité', async () => {
  const response = await request('/health')

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
})

test('le jeton X-Proxy-Token est obligatoire quand il est configuré', async () => {
  const response = await fetch(`${baseUrl}/health`)

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'Non autorisé.' })
})

test('une origine autorisée reçoit l\'en-tête CORS', async () => {
  const response = await request('/health', {
    headers: { Origin: 'http://allowed.example' }
  })

  assert.equal(response.status, 200)
  assert.equal(
    response.headers.get('access-control-allow-origin'),
    'http://allowed.example'
  )
})

test('une origine inconnue est refusée (403)', async () => {
  const response = await request('/health', {
    headers: { Origin: 'http://evil.example' }
  })

  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: 'Origine non autorisée.' })
})

test('les messages du proxy sont localisés en anglais', async () => {
  const unauthorized = await fetch(`${baseUrl}/health`, {
    headers: { 'Accept-Language': 'en-US' }
  })
  assert.equal(unauthorized.status, 401)
  assert.deepEqual(await unauthorized.json(), { error: 'Unauthorized.' })

  const invalidSearch = await request('/v1/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': 'en-US'
    },
    body: JSON.stringify({})
  })
  assert.equal(invalidSearch.status, 400)
  assert.match((await invalidSearch.json()).error, /query/)
})

test('POST /v1/search exige une requête', async () => {
  const response = await request('/v1/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  })

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /query/)
})

test('POST /v1/chat/completions exige des messages', async () => {
  const response = await request('/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [] })
  })

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /messages/)
})

test('POST /v1/documents exige un contenu', async () => {
  const response = await request('/v1/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: '   ' })
  })

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /content/)
})

test('POST /v1/documents/unpublish exige un fileName', async () => {
  const response = await request('/v1/documents/unpublish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  })

  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /fileName/)
})

test('POST /v1/rerank exige une requête et des documents', async () => {
  const noQuery = await request('/v1/rerank', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  })

  assert.equal(noQuery.status, 400)
  assert.match((await noQuery.json()).error, /query/)

  const noDocuments = await request('/v1/rerank', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'test' })
  })

  assert.equal(noDocuments.status, 400)
  assert.match((await noDocuments.json()).error, /documents/)
})
