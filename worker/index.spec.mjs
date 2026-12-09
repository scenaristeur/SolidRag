import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { resetCollectionCache } from './albert.mjs'
import { handleRequest } from './index.mjs'

const ORIGINAL_FETCH = globalThis.fetch

function upstream (data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

function request (path, {
  method = 'GET',
  body,
  headers = {}
} = {}) {
  return new Request(`https://worker.example${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    body: body ? JSON.stringify(body) : undefined
  })
}

const ENV = {
  ALBERT_API_KEY: 'secret-key',
  ALBERT_API_URL: 'https://albert.example/v1/',
  ALLOWED_ORIGINS: 'https://app.example',
  RATE_LIMIT_MAX: '1000'
}

describe('proxy Worker', () => {
  let calls

  beforeEach(() => {
    calls = []
    resetCollectionCache()
    globalThis.fetch = async (url, options) => {
      calls.push({ url: String(url), options })
      return upstream({ data: [], id: 1 })
    }
  })

  afterEach(() => {
    globalThis.fetch = ORIGINAL_FETCH
  })

  it(' répond au health avec des en-têtes de sécurité et le CORS autorisé', async () => {
    const response = await handleRequest(request('/health', {
      headers: { Origin: 'https://app.example' }
    }), ENV)

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { status: 'ok' })
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://app.example')
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer')
  })

  it(' refuse une origine non autorisée', async () => {
    const response = await handleRequest(request('/health', {
      headers: { Origin: 'https://evil.example' }
    }), ENV)

    assert.equal(response.status, 403)
    assert.match((await response.json()).error, /Origine non autorisée/)
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), null)
  })

  it(' exige le jeton applicatif quand il est configuré', async () => {
    const env = { ...ENV, PROXY_AUTH_TOKEN: 'app-token' }

    const missing = await handleRequest(request('/health'), env)
    assert.equal(missing.status, 401)

    const allowed = await handleRequest(request('/health', {
      headers: { 'X-Proxy-Token': 'app-token' }
    }), env)
    assert.equal(allowed.status, 200)
  })

  it(' limite le débit par visiteur', async () => {
    const env = { ...ENV, RATE_LIMIT_MAX: '1' }
    const headers = { 'CF-Connecting-IP': 'rate-limit-test' }

    assert.equal((await handleRequest(request('/health', { headers }), env)).status, 200)
    assert.equal((await handleRequest(request('/health', { headers }), env)).status, 429)
  })

  it(' relaie le chat sans jamais exposer la clé dans la réponse', async () => {
    const response = await handleRequest(request('/v1/chat/completions', {
      method: 'POST',
      headers: { Origin: 'https://app.example' },
      body: { messages: [{ role: 'user', content: 'bonjour' }] }
    }), ENV)

    assert.equal(response.status, 200)
    assert.equal(calls[0].url, 'https://albert.example/v1/chat/completions')
    assert.equal(calls[0].options.headers.Authorization, 'Bearer secret-key')
    assert.deepEqual(JSON.parse(calls[0].options.body).messages, [
      { role: 'user', content: 'bonjour' }
    ])
    assert.doesNotMatch(JSON.stringify(await response.json()), /secret-key/)
  })

  it(' valide les entrées et localise les erreurs en anglais', async () => {
    const response = await handleRequest(request('/v1/chat/completions', {
      method: 'POST',
      headers: { 'Accept-Language': 'en-US' },
      body: { messages: [] }
    }), ENV)

    assert.equal(response.status, 400)
    assert.match((await response.json()).error, /"messages" field/)
    assert.equal(calls.length, 0)
  })

  it(' transmet les collections explicites à la recherche', async () => {
    globalThis.fetch = async (url, options) => {
      calls.push({ url: String(url), options })
      return upstream({
        data: [{ chunk: { content: 'un contenu' }, metadata: { title: 'Doc' } }]
      })
    }

    const response = await handleRequest(request('/v1/search', {
      method: 'POST',
      body: { query: 'vélo', collection_ids: [42], limit: 3 }
    }), ENV)

    assert.equal(response.status, 200)
    const payload = JSON.parse(calls[0].options.body)
    assert.deepEqual(payload.collection_ids, [42])
    assert.equal(payload.limit, 3)
    assert.equal(calls[0].url, 'https://albert.example/v1/search')
  })

  it(' signale une clé absente sans tenter de créer la collection', async () => {
    const response = await handleRequest(request('/v1/collections/ensure'), {
      ...ENV,
      ALBERT_API_KEY: ''
    })

    assert.equal(response.status, 503)
    assert.match((await response.json()).error, /ALBERT_API_KEY non configurée/)
    assert.equal(calls.length, 0)
  })

  it(' construit le multipart d’indexation avec la collection cible', async () => {
    const response = await handleRequest(request('/v1/documents', {
      method: 'POST',
      body: {
        content: '# Une réalisation',
        fileName: 'realisation.md',
        collectionId: 7,
        metadata: { type: 'Realisation' }
      }
    }), ENV)

    assert.equal(response.status, 200)
    assert.equal(calls[0].url, 'https://albert.example/v1/documents')
    const form = calls[0].options.body
    assert.equal(form.get('collection_id'), '7')
    assert.equal(form.get('metadata'), JSON.stringify({ type: 'Realisation' }))
    assert.equal(form.get('file').name, 'realisation.md')
    assert.deepEqual((await response.json()).replaced_document_ids, [])
  })

  it(' renvoie un 404 pour une route inconnue', async () => {
    const response = await handleRequest(request('/inconnu'), ENV)
    assert.equal(response.status, 404)
  })
})
