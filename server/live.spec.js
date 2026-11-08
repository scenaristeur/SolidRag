/**
 * Tests d'intégration réels : proxy Express + API Albert.
 *
 * Ces tests créent une collection Albert temporaire et des documents de test,
 * puis suppriment tout à la fin. Ils ne touchent jamais la collection de
 * production.
 *
 * Exécution :
 *   RUN_LIVE_TESTS=1 npm run test:live
 *
 * Sans ALBERT_API_KEY ou sans RUN_LIVE_TESTS=1, les tests sont ignorés.
 */
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const solid = require('../test/solid-live-client')

require('dotenv').config()

const RUN_LIVE = process.env.RUN_LIVE_TESTS === '1'
const API_KEY = process.env.ALBERT_API_KEY || ''
const LIVE = RUN_LIVE && Boolean(API_KEY)
const SOLID_LIVE = LIVE && solid.hasCredentials()

const TEST_COLLECTION_NAME = `solid-albert-bridge-e2e-${Date.now()}`
const TEST_FILE_NAME = `e2e-test-${Date.now()}.md`
const TEST_URI = `https://test.example/${TEST_FILE_NAME}`
const UNIQUE_KEYWORD = `canelé-e2e-${Date.now()}`
const UPDATED_KEYWORD = `mise-a-jour-e2e-${Date.now()}`
const SOLID_TEST_FILE_NAME = `solid-e2e-${Date.now()}.md`
const SOLID_UNIQUE_KEYWORD = `solid-e2e-keyword-${Date.now()}`
const FILTER_FOOD_FILE_NAME = `e2e-food-${Date.now()}.md`
const FILTER_MUSIC_FILE_NAME = `e2e-music-${Date.now()}.md`
const FILTER_FOOD_KEYWORD = `food-e2e-${Date.now()}`
const FILTER_MUSIC_KEYWORD = `music-e2e-${Date.now()}`

let app
let server
let baseUrl
let collectionId = null

function request (path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  })
}

async function waitForSearch (query, predicate, timeoutMs = 20000) {
  const started = Date.now()
  let lastResults = []

  while (Date.now() - started < timeoutMs) {
    const response = await request('/v1/search', {
      method: 'POST',
      body: JSON.stringify({
        query,
        collection_ids: [collectionId],
        method: 'hybrid',
        limit: 10
      })
    })
    const data = await response.json()
    lastResults = data.data || []
    if (predicate(lastResults)) return lastResults
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  return lastResults
}

before(async () => {
  if (!LIVE) return

  // Configuration AVANT le require : le proxy lit process.env au chargement.
  process.env.ALBERT_COLLECTION_NAME = TEST_COLLECTION_NAME
  process.env.ALBERT_COLLECTION_DESCRIPTION = 'Collection temporaire de tests E2E'
  process.env.ALLOWED_ORIGINS = 'http://localhost:3000'
  process.env.RATE_LIMIT_MAX = '1000'
  process.env.PROXY_AUTH_TOKEN = ''

  app = require('./index')

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`
      resolve()
    })
  })
})

after(async () => {
  if (!LIVE) return

  // Nettoyage des documents puis de la collection temporaire.
  try {
    await request('/v1/documents/unpublish', {
      method: 'POST',
      body: JSON.stringify({
        fileName: TEST_FILE_NAME,
        collectionId
      })
    })
  } catch {
    // Nettoyage best-effort.
  }

  for (const fileName of [FILTER_FOOD_FILE_NAME, FILTER_MUSIC_FILE_NAME]) {
    try {
      await request('/v1/documents/unpublish', {
        method: 'POST',
        body: JSON.stringify({ fileName, collectionId })
      })
    } catch {
      // Nettoyage best-effort.
    }
  }

  if (collectionId) {
    try {
      await fetch(
        `${process.env.ALBERT_API_URL.replace(/\/$/, '')}/collections/${collectionId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${API_KEY}` }
        }
      )
    } catch {
      // Nettoyage best-effort.
    }
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('crée une collection Albert temporaire', { skip: !LIVE }, async () => {
  const response = await request('/v1/collections/ensure')
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.ok(data.id)
  assert.equal(data.name, TEST_COLLECTION_NAME)
  collectionId = data.id
})

test('indexe un document de test et le retrouve par recherche', { skip: !LIVE }, async () => {
  assert.ok(collectionId, 'collection temporaire requise')

  const content = [
    '---',
    'type: Document',
    `uri: ${TEST_URI}`,
    'name: Document E2E',
    'author: https://test.example/profile/card#me',
    `date: ${new Date().toISOString()}`,
    '---',
    '',
    `Ce document contient le mot-clé unique ${UNIQUE_KEYWORD}.`
  ].join('\n')

  const upload = await request('/v1/documents', {
    method: 'POST',
    body: JSON.stringify({
      content,
      fileName: TEST_FILE_NAME,
      collectionId,
      metadata: {
        uri: TEST_URI,
        author: 'https://test.example/profile/card#me',
        date: new Date().toISOString()
      }
    })
  })
  const uploaded = await upload.json()
  assert.equal(upload.status, 201)
  assert.ok(uploaded.id)

  const results = await waitForSearch(
    UNIQUE_KEYWORD,
    (items) => items.some((item) => {
      const chunk = item.chunk || item
      return String(chunk.content || '').includes(UNIQUE_KEYWORD)
    })
  )

  assert.ok(
    results.some((item) => {
      const chunk = item.chunk || item
      return String(chunk.content || '').includes(UNIQUE_KEYWORD)
    }),
    'le document de test doit être retrouvé'
  )
})

test('réindexe le document et remplace l’ancienne version', { skip: !LIVE }, async () => {
  assert.ok(collectionId, 'collection temporaire requise')

  const content = [
    '---',
    'type: Document',
    `uri: ${TEST_URI}`,
    'name: Document E2E',
    'author: https://test.example/profile/card#me',
    `date: ${new Date().toISOString()}`,
    '---',
    '',
    `Version mise à jour avec le mot-clé ${UPDATED_KEYWORD}.`
  ].join('\n')

  const reindex = await request('/v1/documents', {
    method: 'POST',
    body: JSON.stringify({
      content,
      fileName: TEST_FILE_NAME,
      collectionId,
      replace: true,
      metadata: {
        uri: TEST_URI,
        author: 'https://test.example/profile/card#me',
        date: new Date().toISOString()
      }
    })
  })
  const result = await reindex.json()

  assert.equal(reindex.status, 201)
  assert.ok(Array.isArray(result.replaced_document_ids))

  const results = await waitForSearch(
    UPDATED_KEYWORD,
    (items) => items.some((item) => {
      const chunk = item.chunk || item
      return String(chunk.content || '').includes(UPDATED_KEYWORD)
    })
  )

  assert.ok(
    results.some((item) => {
      const chunk = item.chunk || item
      return String(chunk.content || '').includes(UPDATED_KEYWORD)
    }),
    'la nouvelle version doit être retrouvée'
  )
})

test('écrit un document sur le Pod réel et l’indexe dans Albert', { skip: !SOLID_LIVE }, async () => {
  assert.ok(collectionId, 'collection temporaire requise')

  const accessToken = await solid.getAccessToken()
  const webId = process.env.SOLID_RAG_WEB_ID ||
    solid.decodeJwt(accessToken)?.webid
  assert.ok(webId, 'WebID requis')

  const fetchFn = solid.createAuthenticatedFetch(accessToken)
  const container = await solid.createTestContainer(fetchFn, webId)
  const fileUrl = `${container.containerUrl}${encodeURIComponent(SOLID_TEST_FILE_NAME)}`

  try {
    const content = [
      '---',
      'type: Document',
      `uri: ${fileUrl}`,
      'name: Document Solid réel E2E',
      `author: ${webId}`,
      `date: ${new Date().toISOString()}`,
      '---',
      '',
      `Ce document réel contient le mot-clé ${SOLID_UNIQUE_KEYWORD}.`
    ].join('\n')

    await solid.writeTextFile(
      container.containerUrl,
      SOLID_TEST_FILE_NAME,
      content,
      fetchFn
    )

    const readBack = await solid.readTextFile(fileUrl, fetchFn)
    assert.match(readBack, new RegExp(SOLID_UNIQUE_KEYWORD))

    const upload = await request('/v1/documents', {
      method: 'POST',
      body: JSON.stringify({
        content,
        fileName: SOLID_TEST_FILE_NAME,
        collectionId,
        metadata: {
          uri: fileUrl,
          author: webId,
          date: new Date().toISOString()
        }
      })
    })
    assert.equal(upload.status, 201)

    const results = await waitForSearch(
      SOLID_UNIQUE_KEYWORD,
      (items) => items.some((item) => {
        const chunk = item.chunk || item
        return String(chunk.content || '').includes(SOLID_UNIQUE_KEYWORD)
      })
    )

    assert.ok(
      results.some((item) => {
        const chunk = item.chunk || item
        return String(chunk.content || '').includes(SOLID_UNIQUE_KEYWORD)
      }),
      'le document Solid réel doit être retrouvé dans Albert'
    )
  } finally {
    try {
      await request('/v1/documents/unpublish', {
        method: 'POST',
        body: JSON.stringify({
          fileName: SOLID_TEST_FILE_NAME,
          collectionId
        })
      })
    } catch {
      // Nettoyage best-effort.
    }

    await solid.cleanupContainer(container.containerUrl, fetchFn, {
      deleteContainer: container.temporary
    })
  }
})

test('filtre LLM : la question « nouriture » écarte le document musical', { skip: !LIVE }, async () => {
  assert.ok(collectionId, 'collection temporaire requise')

  const foodUri = `https://test.example/${FILTER_FOOD_FILE_NAME}`
  const musicUri = `https://test.example/${FILTER_MUSIC_FILE_NAME}`

  const documents = [
    {
      fileName: FILTER_FOOD_FILE_NAME,
      uri: foodUri,
      name: 'Recettes de cuisine',
      keyword: FILTER_FOOD_KEYWORD,
      body: `J’aime cuisiner des plats, faire les courses et manger des légumes frais. ${FILTER_FOOD_KEYWORD}`
    },
    {
      fileName: FILTER_MUSIC_FILE_NAME,
      uri: musicUri,
      name: 'Musique et guitare',
      keyword: FILTER_MUSIC_KEYWORD,
      body: `J’écoute du rock, je joue de la guitare et je compose des accords. ${FILTER_MUSIC_KEYWORD}`
    }
  ]

  for (const document of documents) {
    const content = [
      '---',
      'type: Document',
      `uri: ${document.uri}`,
      `name: ${document.name}`,
      'author: https://test.example/profile/card#me',
      `date: ${new Date().toISOString()}`,
      '---',
      '',
      document.body
    ].join('\n')

    const upload = await request('/v1/documents', {
      method: 'POST',
      body: JSON.stringify({
        content,
        fileName: document.fileName,
        collectionId,
        metadata: {
          uri: document.uri,
          author: 'https://test.example/profile/card#me',
          date: new Date().toISOString()
        }
      })
    })

    assert.equal(upload.status, 201)
  }

  for (const document of documents) {
    await waitForSearch(
      document.keyword,
      (items) => items.some((item) => {
        const chunk = item.chunk || item
        return String(chunk.content || '').includes(document.keyword)
      })
    )
  }

  const response = await request('/v1/search', {
    method: 'POST',
    body: JSON.stringify({
      query: 'nouriture',
      collection_ids: [collectionId],
      method: 'hybrid',
      limit: 5,
      candidate_limit: 20,
      rerank: true,
      llm_filter: true
    })
  })
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.equal(data.llm_filtered, true)

  const contents = (data.data || []).map((item) => {
    const chunk = item.chunk || item
    return String(chunk.content || '')
  })

  assert.ok(
    contents.some((content) => content.includes(FILTER_FOOD_KEYWORD)),
    'le document culinaire doit être retenu'
  )
  assert.ok(
    !contents.some((content) => content.includes(FILTER_MUSIC_KEYWORD)),
    'le document musical doit être écarté'
  )
})

test('applique le reranking à la recherche', { skip: !LIVE }, async () => {
  assert.ok(collectionId, 'collection temporaire requise')

  const response = await request('/v1/search', {
    method: 'POST',
    body: JSON.stringify({
      query: 'nouriture',
      collection_ids: [collectionId],
      method: 'hybrid',
      limit: 5,
      candidate_limit: 20,
      rerank: true
    })
  })
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.equal(data.reranked, true)
  assert.ok(Array.isArray(data.data))
  assert.ok(data.data.length > 0)
})

test('rerank réel : le document pertinent remonte en premier', { skip: !LIVE }, async () => {
  const response = await request('/v1/rerank', {
    method: 'POST',
    body: JSON.stringify({
      query: 'recette de canelés',
      documents: [
        'Les canelés sont une pâtisserie bordelaise à base de rhum et de vanille.',
        'La voiture électrique recharge sa batterie en quelques heures.'
      ],
      top_n: 1
    })
  })
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.ok(Array.isArray(data.results))
  assert.equal(data.results[0].index, 0)
})

test('dépublie le document de test', { skip: !LIVE }, async () => {
  assert.ok(collectionId, 'collection temporaire requise')

  const response = await request('/v1/documents/unpublish', {
    method: 'POST',
    body: JSON.stringify({
      fileName: TEST_FILE_NAME,
      collectionId
    })
  })
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.ok(Array.isArray(data.deleted_document_ids))
  assert.ok(data.deleted_document_ids.length > 0)
})
