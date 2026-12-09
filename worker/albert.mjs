/**
 * Appels à l'API Albert et logique du proxy, sans Express ni dépendance à un
 * serveur Node. Ce module est partagé par le Worker Cloudflare et ses tests.
 *
 * La clé Albert reste dans l'environnement du Worker : elle n'est jamais
 * envoyée au navigateur ni écrite dans un fichier du Pod.
 */
import {
  buildCandidateSummaries,
  buildFilterPrompt,
  buildRerankDocuments,
  dedupeResultsByDocument,
  getCandidateLimit,
  parseFilterIndices,
  reorderResults
} from '../server/rerank.js'

/** Erreur transportable jusqu'au routeur HTTP. */
export class ProxyError extends Error {
  constructor (message, { status = 502, data = null, key = 'upstreamUnreachable' } = {}) {
    super(message)
    this.name = 'ProxyError'
    this.status = status
    this.data = data
    this.key = key
  }
}

let ensuredCollectionId = null
let ensureCollectionPromise = null

/** Utilisé par les tests pour repartir d'un cache vide. */
export function resetCollectionCache () {
  ensuredCollectionId = null
  ensureCollectionPromise = null
}

function apiUrl (env) {
  const raw = env.ALBERT_API_URL || 'https://albert.api.etalab.gouv.fr/v1/'
  return raw.endsWith('/') ? raw : `${raw}/`
}

function requireKey (env) {
  if (!env.ALBERT_API_KEY) {
    throw new ProxyError('ALBERT_API_KEY non configurée.', {
      status: 503,
      key: 'keyMissing'
    })
  }
}

function requestSignal (timeout) {
  return typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(timeout)
    : undefined
}

async function readBody (response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/**
 * Appel authentifié vers Albert. Les erreurs réseau et les statuts upstream
 * sont transformés en ProxyError pour garder le même contrat que l'Express.
 */
export async function callAlbert (env, path, options = {}) {
  const { headers = {}, timeout = 30000, ...rest } = options
  const isForm = typeof FormData !== 'undefined' && rest.body instanceof FormData

  let response
  try {
    response = await fetch(`${apiUrl(env)}${String(path).replace(/^\//, '')}`, {
      ...rest,
      headers: {
        ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        Authorization: `Bearer ${env.ALBERT_API_KEY || ''}`,
        ...headers
      },
      signal: requestSignal(timeout)
    })
  } catch (error) {
    throw new ProxyError(error.message || 'upstream unreachable')
  }

  const data = await readBody(response)
  if (!response.ok) {
    throw new ProxyError(`Albert ${response.status}`, {
      status: response.status,
      data
    })
  }
  return { status: response.status, data }
}

/**
 * Liste les IDs des documents portant exactement ce nom (réindexation).
 * @returns {Promise<number[]>}
 */
export async function findDocumentIdsByName (env, collectionId, name) {
  requireKey(env)
  const query = new URLSearchParams({
    collection_id: String(collectionId),
    name,
    limit: '100'
  })
  const { data } = await callAlbert(env, `documents?${query}`, { method: 'GET' })
  const documents = Array.isArray(data) ? data : (data?.data || [])
  return documents
    .filter((document) => document.name === name)
    .map((document) => document.id)
}

/**
 * Garantit l'existence de la collection privée du projet. Idempotent.
 * @returns {Promise<number>}
 */
export async function ensureCollection (env) {
  if (ensuredCollectionId) return ensuredCollectionId
  if (ensureCollectionPromise) return ensureCollectionPromise

  ensureCollectionPromise = (async () => {
    requireKey(env)
    const name = env.ALBERT_COLLECTION_NAME || 'solid-albert-bridge'

    const query = new URLSearchParams({
      name,
      visibility: 'private',
      limit: '100'
    })
    const { data } = await callAlbert(env, `collections?${query}`, {
      method: 'GET'
    })
    const collections = data?.data || []
    const existing = collections.find(
      (collection) =>
        collection.name === name && collection.visibility === 'private'
    )
    if (existing) {
      ensuredCollectionId = existing.id
      return ensuredCollectionId
    }

    const created = await callAlbert(env, 'collections', {
      method: 'POST',
      body: JSON.stringify({
        name,
        description: env.ALBERT_COLLECTION_DESCRIPTION ||
          'Collection privée du projet Solid-Albert Bridge',
        visibility: 'private'
      })
    })
    if (!created.data?.id) {
      throw new ProxyError('Réponse Albert invalide : ID de collection absent.')
    }
    ensuredCollectionId = created.data.id
    return ensuredCollectionId
  })()

  try {
    return await ensureCollectionPromise
  } finally {
    ensureCollectionPromise = null
  }
}

async function resolveCollection (env, body = {}) {
  const explicit = body.collectionId ?? body.collection_id
  return explicit || await ensureCollection(env)
}

/** POST /v1/chat/completions */
export async function handleChat (env, body) {
  const {
    model = env.ALBERT_MODEL || 'openweight-medium',
    messages,
    temperature,
    max_tokens,
    top_p
  } = body || {}

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ProxyError('messages requis', { status: 400, key: 'messagesRequired' })
  }

  const payload = { model, messages }
  if (temperature !== undefined) payload.temperature = temperature
  if (max_tokens !== undefined) payload.max_tokens = max_tokens
  if (top_p !== undefined) payload.top_p = top_p

  return callAlbert(env, 'chat/completions', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

/** POST /v1/search, avec re-ranking et filtrage de pertinence optionnels. */
export async function handleSearch (env, body) {
  const {
    query,
    collection_id,
    collection_ids,
    filters,
    rerank = false,
    rerank_model,
    llm_filter = false,
    filter_model,
    candidate_limit,
    limit,
    ...rest
  } = body || {}

  if (!query) {
    throw new ProxyError('query requise', { status: 400, key: 'queryRequired' })
  }

  let rawIds = Array.isArray(collection_ids) ? collection_ids : []
  if (rawIds.length === 0 && collection_id != null) rawIds = [collection_id]
  if (rawIds.length === 0 && filters && Array.isArray(filters.collection_ids)) {
    rawIds = filters.collection_ids
  }

  let collectionIds = rawIds
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
  if (collectionIds.length === 0) {
    collectionIds = [await ensureCollection(env)]
  }

  const useRerank = rerank === true || rerank === 'true'
  const useLlmFilter = llm_filter === true || llm_filter === 'true'
  const needsCandidates = useRerank || useLlmFilter
  const finalLimit = Number(limit) || 10
  const searchLimit = needsCandidates
    ? (Number(candidate_limit) || getCandidateLimit(finalLimit))
    : (limit !== undefined ? finalLimit : undefined)

  const payload = {
    query,
    ...rest,
    collection_ids: collectionIds,
    ...(searchLimit !== undefined ? { limit: searchLimit } : {})
  }

  const upstream = await callAlbert(env, 'search', {
    method: 'POST',
    body: JSON.stringify(payload)
  })

  let responseData = upstream.data
  if (!needsCandidates) return { status: upstream.status, data: responseData }

  let results = Array.isArray(responseData?.data) ? responseData.data : []
  results = dedupeResultsByDocument(results)

  let reranked = false
  let llmFiltered = false

  if (useRerank && results.length > 1) {
    const documents = buildRerankDocuments(results)
    if (documents.some((document) => document.trim())) {
      try {
        const response = await callAlbert(env, 'rerank', {
          method: 'POST',
          body: JSON.stringify({
            model: rerank_model || env.ALBERT_RERANK_MODEL || 'openweight-rerank',
            query,
            documents,
            top_n: results.length
          })
        })
        results = reorderResults(results, response.data)
        reranked = true
      } catch (error) {
        console.error('Erreur rerank Albert :', error.message)
      }
    }
  }

  if (useLlmFilter && results.length > 0) {
    try {
      const summaries = buildCandidateSummaries(results)
      const completion = await callAlbert(env, 'chat/completions', {
        method: 'POST',
        body: JSON.stringify({
          model: filter_model || env.ALBERT_FILTER_MODEL || 'openweight-small',
          temperature: 0,
          max_tokens: 200,
          messages: [{ role: 'user', content: buildFilterPrompt(query, summaries) }]
        })
      })
      const text = completion.data?.choices?.[0]?.message?.content
      const indices = parseFilterIndices(text, results.length)
      if (indices !== null) {
        results = indices.map((index) => results[index])
        llmFiltered = true
      }
    } catch (error) {
      console.error('Erreur filtre de pertinence Albert :', error.message)
    }
  }

  return {
    status: upstream.status,
    data: {
      ...responseData,
      data: results.slice(0, finalLimit),
      reranked,
      ...(useLlmFilter ? { llm_filtered: llmFiltered } : {})
    }
  }
}

/** POST /v1/rerank */
export async function handleRerank (env, body) {
  const { query, documents, model = env.ALBERT_RERANK_MODEL || 'openweight-rerank', top_n } = body || {}
  if (!query) {
    throw new ProxyError('query requise', { status: 400, key: 'queryRequired' })
  }
  if (!Array.isArray(documents) || documents.length === 0) {
    throw new ProxyError('documents requis', { status: 400, key: 'documentsRequired' })
  }

  return callAlbert(env, 'rerank', {
    method: 'POST',
    body: JSON.stringify({
      model,
      query,
      documents,
      ...(top_n !== undefined ? { top_n: Number(top_n) } : {})
    })
  })
}

/** GET /v1/collections/ensure */
export async function handleEnsureCollection (env) {
  const id = await ensureCollection(env)
  return {
    status: 200,
    data: {
      id,
      name: env.ALBERT_COLLECTION_NAME || 'solid-albert-bridge',
      visibility: 'private'
    }
  }
}

/** POST /v1/documents (multipart reconstruit côté Worker). */
export async function handleDocumentsPost (env, body) {
  const {
    content,
    fileName = 'document.md',
    collectionId,
    collection_id,
    metadata,
    contentType = 'text/markdown',
    replace = false,
    ...options
  } = body || {}

  if (typeof content !== 'string' || content.trim() === '') {
    throw new ProxyError('content requis', { status: 400, key: 'contentRequired' })
  }

  const targetCollection = await resolveCollection(env, { collectionId, collection_id })
  const shouldReplace = replace === true || replace === 'true'
  const previousDocumentIds = shouldReplace
    ? await findDocumentIdsByName(env, targetCollection, fileName)
    : []

  const form = new FormData()
  form.append('file', new Blob([content], { type: contentType }), fileName)
  form.append('collection_id', String(targetCollection))
  if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
    form.append('metadata', JSON.stringify(metadata))
  }
  Object.entries(options).forEach(([key, value]) => {
    if (value !== undefined && value !== null && typeof value !== 'object') {
      form.append(key, String(value))
    }
  })

  const upstream = await callAlbert(env, 'documents', {
    method: 'POST',
    body: form,
    timeout: 60000
  })

  const replacedDocumentIds = []
  const failedDeletions = []
  for (const documentId of previousDocumentIds) {
    try {
      await callAlbert(env, `documents/${documentId}`, { method: 'DELETE' })
      replacedDocumentIds.push(documentId)
    } catch (error) {
      console.error(`Erreur suppression document Albert ${documentId} :`, error.message)
      failedDeletions.push(documentId)
    }
  }

  return {
    status: upstream.status,
    data: {
      ...(upstream.data || {}),
      replaced_document_ids: replacedDocumentIds,
      ...(failedDeletions.length > 0 ? { failed_deletions: failedDeletions } : {})
    }
  }
}

/** GET /v1/documents */
export async function handleDocumentsGet (env, query = {}) {
  const targetCollection = await resolveCollection(env, {
    collectionId: query.get('collectionId'),
    collection_id: query.get('collection_id')
  })
  const params = new URLSearchParams({
    collection_id: String(targetCollection),
    limit: String(Math.min(Number(query.get('limit')) || 100, 100)),
    offset: String(Number(query.get('offset')) || 0)
  })
  return callAlbert(env, `documents?${params}`, { method: 'GET' })
}

/** POST /v1/documents/unpublish */
export async function handleUnpublish (env, body) {
  const { fileName, collectionId, collection_id } = body || {}
  if (!fileName) {
    throw new ProxyError('fileName requis', { status: 400, key: 'fileNameRequired' })
  }

  const targetCollection = await resolveCollection(env, { collectionId, collection_id })
  const documentIds = await findDocumentIdsByName(env, targetCollection, fileName)
  const deletedDocumentIds = []
  const failedDeletions = []

  for (const documentId of documentIds) {
    try {
      await callAlbert(env, `documents/${documentId}`, { method: 'DELETE' })
      deletedDocumentIds.push(documentId)
    } catch (error) {
      console.error(`Erreur suppression document Albert ${documentId} :`, error.message)
      failedDeletions.push(documentId)
    }
  }

  return {
    status: 200,
    data: {
      deleted_document_ids: deletedDocumentIds,
      failed_deletions: failedDeletions
    }
  }
}
