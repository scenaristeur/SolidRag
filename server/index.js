require('dotenv').config()
const express = require('express')
const cors = require('cors')
const axios = require('axios')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const {
  getCandidateLimit,
  buildRerankDocuments,
  dedupeResultsByDocument,
  buildCandidateSummaries,
  buildFilterPrompt,
  parseFilterIndices,
  reorderResults
} = require('./rerank')

const app = express()
const PORT = process.env.PORT || 8787

const ALBERT_API_URL = process.env.ALBERT_API_URL || 'https://albert.api.etalab.gouv.fr/v1/'
const ALBERT_API_KEY = process.env.ALBERT_API_KEY
const ALBERT_MODEL = process.env.ALBERT_MODEL || 'openweight-medium'
const ALBERT_RERANK_MODEL = process.env.ALBERT_RERANK_MODEL || 'openweight-rerank'
const ALBERT_FILTER_MODEL = process.env.ALBERT_FILTER_MODEL || 'openweight-small'

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
  : (process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000'])

const PROXY_AUTH_TOKEN = process.env.PROXY_AUTH_TOKEN || ''
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX) || 60

// Messages renvoyés au client, localisés via l'en-tête Accept-Language.
const PROXY_MESSAGES = {
  fr: {
    unauthorized: 'Non autorisé.',
    originDenied: 'Origine non autorisée.',
    tooMany: 'Trop de requêtes, réessayez plus tard.',
    messagesRequired: 'Le champ "messages" (non vide) est requis.',
    queryRequired: 'Le champ "query" est requis.',
    documentsRequired: 'Le champ "documents" (tableau non vide) est requis.',
    contentRequired: 'Le champ "content" (non vide) est requis.',
    fileNameRequired: 'Le champ "fileName" est requis.',
    upstreamUnreachable: 'Impossible de joindre l\'API Albert',
    keyMissing: 'ALBERT_API_KEY non configurée.'
  },
  en: {
    unauthorized: 'Unauthorized.',
    originDenied: 'Origin not allowed.',
    tooMany: 'Too many requests, please try again later.',
    messagesRequired: 'The "messages" field (non-empty) is required.',
    queryRequired: 'The "query" field is required.',
    documentsRequired: 'The "documents" field (non-empty array) is required.',
    contentRequired: 'The "content" field (non-empty) is required.',
    fileNameRequired: 'The "fileName" field is required.',
    upstreamUnreachable: 'Unable to reach the Albert API',
    keyMissing: 'ALBERT_API_KEY is not configured.'
  }
}

function getRequestLanguage (req) {
  const header = (req.get('Accept-Language') || '').toLowerCase()
  return header.startsWith('en') ? 'en' : 'fr'
}

function translate (req, key) {
  const language = getRequestLanguage(req)
  return PROXY_MESSAGES[language]?.[key] || PROXY_MESSAGES.fr[key] || key
}

if (process.env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1)
}

// Collection privée gérée automatiquement par le proxy.
const ALBERT_COLLECTION_NAME = process.env.ALBERT_COLLECTION_NAME || 'solid-albert-bridge'
const ALBERT_COLLECTION_DESCRIPTION =
  process.env.ALBERT_COLLECTION_DESCRIPTION ||
  'Collection privée du projet Solid-Albert Bridge'

let ensuredCollectionId = null
let ensureCollectionPromise = null

function getAlbertHeaders () {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${ALBERT_API_KEY}`
  }
}

/**
 * Liste les IDs des documents Albert portant exactement ce nom.
 * Utilisé pour remplacer un document lors d'une réindexation.
 * @param {number|string} collectionId
 * @param {string} name
 * @returns {Promise<number[]>}
 */
async function findDocumentIdsByName (collectionId, name) {
  if (!ALBERT_API_KEY) {
    throw new Error('ALBERT_API_KEY non configurée.')
  }

  const response = await axios.get(`${ALBERT_API_URL}documents`, {
    params: {
      collection_id: collectionId,
      name,
      limit: 100
    },
    headers: getAlbertHeaders(),
    timeout: 30000
  })

  const documents = Array.isArray(response.data)
    ? response.data
    : (response.data?.data || [])

  return documents
    .filter((document) => document.name === name)
    .map((document) => document.id)
}

/**
 * Garantit qu'une collection privée portant ALBERT_COLLECTION_NAME existe.
 * La recherche et la création sont idempotentes ; le résultat est mis en cache.
 * @returns {Promise<number>} ID de la collection.
 */
async function ensureCollection () {
  if (ensuredCollectionId) {
    return ensuredCollectionId
  }
  if (ensureCollectionPromise) {
    return ensureCollectionPromise
  }

  ensureCollectionPromise = (async () => {
    if (!ALBERT_API_KEY) {
      throw new Error('ALBERT_API_KEY non configurée.')
    }

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ALBERT_API_KEY}`
    }

    // 1. Chercher une collection privée existante portant ce nom.
    const existingResponse = await axios.get(`${ALBERT_API_URL}collections`, {
      params: {
        name: ALBERT_COLLECTION_NAME,
        visibility: 'private',
        limit: 100
      },
      headers,
      timeout: 30000
    })

    const collections = existingResponse.data?.data || []
    const existing = collections.find(
      (collection) =>
        collection.name === ALBERT_COLLECTION_NAME &&
        collection.visibility === 'private'
    )

    if (existing) {
      ensuredCollectionId = existing.id
      return ensuredCollectionId
    }

    // 2. La créer si elle n'existe pas.
    const createdResponse = await axios.post(
      `${ALBERT_API_URL}collections`,
      {
        name: ALBERT_COLLECTION_NAME,
        description: ALBERT_COLLECTION_DESCRIPTION,
        visibility: 'private'
      },
      { headers, timeout: 30000 }
    )

    const createdId = createdResponse.data?.id
    if (!createdId) {
      throw new Error('Réponse Albert invalide : ID de collection absent.')
    }

    ensuredCollectionId = createdId
    return ensuredCollectionId
  })()

  try {
    return await ensureCollectionPromise
  } finally {
    ensureCollectionPromise = null
  }
}

// En-têtes de sécurité (API uniquement, pas de CSP pour du JSON).
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}))

// CORS strict : une origine non autorisée est refusée explicitement.
app.use((req, res, next) => {
  const origin = req.get('Origin')
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return res.status(403).json({ error: translate(req, 'originDenied') })
  }
  next()
})

app.use(cors({
  origin: ALLOWED_ORIGINS,
  optionsSuccessStatus: 204
}))

// Limitation de débit pour éviter l'abus de la clé Albert.
app.use(rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
  handler: (req, res) => {
    res.status(429).json({ error: translate(req, 'tooMany') })
  }
}))

// Jeton optionnel entre le front-end et le proxy.
// Ce n'est pas un secret fort (il est présent dans le bundle front), mais
// il limite l'usage casual du proxy par un autre site.
if (PROXY_AUTH_TOKEN) {
  app.use((req, res, next) => {
    if (req.get('X-Proxy-Token') !== PROXY_AUTH_TOKEN) {
      return res.status(401).json({ error: translate(req, 'unauthorized') })
    }
    next()
  })
}

// Les documents Markdown peuvent dépasser la limite par défaut de 100 ko.
app.use(express.json({ limit: '5mb' }))

/**
 * Proxy sécurisé vers /v1/chat/completions d'Albert
 * Le client envoie uniquement { model, messages }, la clé API est injectée ici.
 */
app.post('/v1/chat/completions', async (req, res) => {
  const { model = ALBERT_MODEL, messages, temperature, max_tokens, top_p } = req.body

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: translate(req, 'messagesRequired') })
  }

  const payload = { model, messages }
  if (temperature !== undefined) payload.temperature = temperature
  if (max_tokens !== undefined) payload.max_tokens = max_tokens
  if (top_p !== undefined) payload.top_p = top_p

  try {
    const upstream = await axios.post(`${ALBERT_API_URL}chat/completions`, payload, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ALBERT_API_KEY}`
      },
      timeout: 30000
    })

    res.status(upstream.status).json(upstream.data)
  } catch (err) {
    console.error('Erreur proxy chat/completions :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(502).json({ error: translate(req, 'upstreamUnreachable') })
    }
  }
})

/**
 * Proxy sécurisé vers /v1/search d'Albert (recherche RAG)
 * Le client envoie { query, collection_id, ... }, la clé API est injectée ici.
 */
app.post('/v1/search', async (req, res) => {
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
  } = req.body

  if (!query) {
    return res.status(400).json({ error: translate(req, 'queryRequired') })
  }

  // L'API Albert attend `collection_ids` au niveau racine de la requête.
  // On accepte aussi l'ancien format `filters.collection_ids`.
  let rawIds = Array.isArray(collection_ids) ? collection_ids : []
  if (rawIds.length === 0 && collection_id != null) {
    rawIds = [collection_id]
  }
  if (rawIds.length === 0 && filters && Array.isArray(filters.collection_ids)) {
    rawIds = filters.collection_ids
  }

  let collectionIds = rawIds
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)

  if (collectionIds.length === 0) {
    // Aucune collection fournie : utiliser la collection privée du projet.
    try {
      const collectionId = await ensureCollection()
      collectionIds = [collectionId]
    } catch (err) {
      console.error('Erreur de résolution de la collection Albert :', err.message)
      if (err.response) {
        return res.status(err.response.status).json(err.response.data)
      }
      return res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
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

  try {
    const upstream = await axios.post(`${ALBERT_API_URL}search`, payload, {
      headers: getAlbertHeaders(),
      timeout: 30000
    })

    let responseData = upstream.data

    if (needsCandidates) {
      let results = Array.isArray(responseData?.data)
        ? responseData.data
        : []

      // Un document long produit beaucoup de chunks et peut monopoliser
      // tous les candidats. On ne garde qu'un chunk par document avant
      // le re-ranking et le filtrage de pertinence.
      results = dedupeResultsByDocument(results)

      let reranked = false
      let llmFiltered = false

      if (useRerank && results.length > 1) {
        const documents = buildRerankDocuments(results)

        if (documents.some((document) => document.trim())) {
          try {
            const rerankResponse = await axios.post(
              `${ALBERT_API_URL}rerank`,
              {
                model: rerank_model || ALBERT_RERANK_MODEL,
                query,
                documents,
                top_n: results.length
              },
              {
                headers: getAlbertHeaders(),
                timeout: 30000
              }
            )

            results = reorderResults(results, rerankResponse.data)
            reranked = true
          } catch (rerankError) {
            console.error('Erreur rerank Albert :', rerankError.message)
          }
        }
      }

      if (useLlmFilter && results.length > 0) {
        try {
          const summaries = buildCandidateSummaries(results)
          const completion = await axios.post(
            `${ALBERT_API_URL}chat/completions`,
            {
              model: filter_model || ALBERT_FILTER_MODEL,
              temperature: 0,
              max_tokens: 200,
              messages: [
                { role: 'user', content: buildFilterPrompt(query, summaries) }
              ]
            },
            {
              headers: getAlbertHeaders(),
              timeout: 30000
            }
          )

          const text = completion.data?.choices?.[0]?.message?.content
          const indices = parseFilterIndices(text, results.length)

          // null = réponse inexploitable : on conserve les résultats classés.
          // [] = le LLM juge qu'aucun document n'est pertinent.
          if (indices !== null) {
            results = indices.map((index) => results[index])
            llmFiltered = true
          }
        } catch (filterError) {
          console.error('Erreur filtre de pertinence Albert :', filterError.message)
        }
      }

      responseData = {
        ...responseData,
        data: results.slice(0, finalLimit),
        reranked,
        ...(useLlmFilter ? { llm_filtered: llmFiltered } : {})
      }
    }

    res.status(upstream.status).json(responseData)
  } catch (err) {
    console.error('Erreur proxy search :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(502).json({ error: translate(req, 'upstreamUnreachable') })
    }
  }
})

/**
 * Proxy sécurisé vers /v1/rerank d'Albert.
 * Corps attendu : { query, documents, model?, top_n? }.
 */
app.post('/v1/rerank', async (req, res) => {
  const {
    query,
    documents,
    model = ALBERT_RERANK_MODEL,
    top_n
  } = req.body || {}

  if (!query) {
    return res.status(400).json({ error: translate(req, 'queryRequired') })
  }
  if (!Array.isArray(documents) || documents.length === 0) {
    return res.status(400).json({ error: translate(req, 'documentsRequired') })
  }

  try {
    const upstream = await axios.post(
      `${ALBERT_API_URL}rerank`,
      {
        model,
        query,
        documents,
        ...(top_n !== undefined ? { top_n: Number(top_n) } : {})
      },
      {
        headers: getAlbertHeaders(),
        timeout: 30000
      }
    )

    res.status(upstream.status).json(upstream.data)
  } catch (err) {
    console.error('Erreur proxy rerank :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(502).json({ error: translate(req, 'upstreamUnreachable') })
    }
  }
})

/**
 * Garantit l'existence de la collection privée du projet et renvoie son ID.
 * Endpoint idempotent : la collection n'est créée qu'une seule fois.
 */
app.get('/v1/collections/ensure', async (_req, res) => {
  try {
    const collectionId = await ensureCollection()
    res.json({
      id: collectionId,
      name: ALBERT_COLLECTION_NAME,
      visibility: 'private'
    })
  } catch (err) {
    console.error('Erreur ensure collection :', err.message)
    if (err.response) {
      return res.status(err.response.status).json(err.response.data)
    }
    res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
  }
})

/**
 * Proxy sécurisé vers /v1/documents d'Albert (indexation RAG).
 * Le client envoie du JSON { content, fileName, collectionId, metadata } ;
 * le proxy construit le multipart attendu par Albert et injecte la clé API.
 */
app.post('/v1/documents', async (req, res) => {
  const {
    content,
    fileName = 'document.md',
    collectionId,
    collection_id,
    metadata,
    contentType = 'text/markdown',
    replace = false,
    ...options
  } = req.body || {}

  if (typeof content !== 'string' || content.trim() === '') {
    return res.status(400).json({ error: translate(req, 'contentRequired') })
  }

  let targetCollection = collectionId ?? collection_id
  if (!targetCollection) {
    try {
      targetCollection = await ensureCollection()
    } catch (err) {
      console.error('Erreur de résolution de la collection Albert :', err.message)
      if (err.response) {
        return res.status(err.response.status).json(err.response.data)
      }
      return res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
  }

  // Réindexation : on note les anciennes versions portant le même nom.
  // Elles ne seront supprimées qu'après le succès du nouvel upload.
  const shouldReplace = replace === true || replace === 'true'
  let previousDocumentIds = []

  if (shouldReplace) {
    try {
      previousDocumentIds = await findDocumentIdsByName(targetCollection, fileName)
    } catch (err) {
      console.error('Erreur de recherche des documents à remplacer :', err.message)
      if (err.response) {
        return res.status(err.response.status).json(err.response.data)
      }
      return res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
  }

  try {
    const form = new FormData()
    form.append('file', new Blob([content], { type: contentType }), fileName)
    form.append('collection_id', String(targetCollection))

    if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
      form.append('metadata', JSON.stringify(metadata))
    }

    // Transmet les options de chunking éventuelles (chunk_size, etc.)
    Object.entries(options).forEach(([key, value]) => {
      if (value !== undefined && value !== null && typeof value !== 'object') {
        form.append(key, String(value))
      }
    })

    const upstream = await axios.post(`${ALBERT_API_URL}documents`, form, {
      headers: {
        'Authorization': `Bearer ${ALBERT_API_KEY}`
      },
      timeout: 60000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    })

    // Le nouvel upload a réussi : on peut supprimer les anciennes versions.
    const replacedDocumentIds = []
    const failedDeletions = []

    for (const documentId of previousDocumentIds) {
      try {
        await axios.delete(`${ALBERT_API_URL}documents/${documentId}`, {
          headers: getAlbertHeaders(),
          timeout: 30000
        })
        replacedDocumentIds.push(documentId)
      } catch (deleteError) {
        console.error(
          `Erreur suppression document Albert ${documentId} :`,
          deleteError.message
        )
        failedDeletions.push(documentId)
      }
    }

    const responseBody = {
      ...upstream.data,
      replaced_document_ids: replacedDocumentIds
    }
    if (failedDeletions.length > 0) {
      responseBody.failed_deletions = failedDeletions
    }

    res.status(upstream.status).json(responseBody)
  } catch (err) {
    console.error('Erreur proxy documents :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(502).json({ error: translate(req, 'upstreamUnreachable') })
    }
  }
})

/**
 * Liste les documents actuellement présents dans la collection.
 * Utilisé par le chat pour ignorer les résultats d'index obsolètes.
 */
app.get('/v1/documents', async (req, res) => {
  const { collectionId, collection_id, limit = 100, offset = 0 } = req.query

  let targetCollection = collectionId ?? collection_id
  if (!targetCollection) {
    try {
      targetCollection = await ensureCollection()
    } catch (err) {
      console.error('Erreur de résolution de la collection Albert :', err.message)
      if (err.response) {
        return res.status(err.response.status).json(err.response.data)
      }
      return res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
  }

  try {
    const upstream = await axios.get(`${ALBERT_API_URL}documents`, {
      params: {
        collection_id: targetCollection,
        limit: Math.min(Number(limit) || 100, 100),
        offset: Number(offset) || 0
      },
      headers: getAlbertHeaders(),
      timeout: 30000
    })

    res.json(upstream.data)
  } catch (err) {
    console.error('Erreur proxy liste documents :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
  }
})

/**
 * Retire de la collection Albert toutes les versions d'un document
 * portant un nom de fichier donné, sans toucher au Pod.
 */
app.post('/v1/documents/unpublish', async (req, res) => {
  const { fileName, collectionId, collection_id } = req.body || {}

  if (!fileName) {
    return res.status(400).json({ error: translate(req, 'fileNameRequired') })
  }

  let targetCollection = collectionId ?? collection_id
  if (!targetCollection) {
    try {
      targetCollection = await ensureCollection()
    } catch (err) {
      console.error('Erreur de résolution de la collection Albert :', err.message)
      if (err.response) {
        return res.status(err.response.status).json(err.response.data)
      }
      return res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
  }

  try {
    const documentIds = await findDocumentIdsByName(targetCollection, fileName)
    const deletedDocumentIds = []
    const failedDeletions = []

    for (const documentId of documentIds) {
      try {
        await axios.delete(`${ALBERT_API_URL}documents/${documentId}`, {
          headers: getAlbertHeaders(),
          timeout: 30000
        })
        deletedDocumentIds.push(documentId)
      } catch (deleteError) {
        console.error(
          `Erreur suppression document Albert ${documentId} :`,
          deleteError.message
        )
        failedDeletions.push(documentId)
      }
    }

    res.json({
      deleted_document_ids: deletedDocumentIds,
      failed_deletions: failedDeletions
    })
  } catch (err) {
    console.error('Erreur proxy unpublish :', err.message)
    if (err.response) {
      res.status(err.response.status).json(err.response.data)
    } else {
      res.status(err.message.includes('ALBERT_API_KEY') ? 503 : 502).json({ error: err.message.includes('ALBERT_API_KEY') ? translate(req, 'keyMissing') : err.message })
    }
  }
})

// Endpoint de contrôle de santé
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

if (require.main === module) {
  if (!ALBERT_API_KEY) {
    if (process.env.NODE_ENV === 'production') {
      console.error('ALBERT_API_KEY manquante : arrêt du proxy.')
      process.exit(1)
    }
    console.warn('⚠️  ALBERT_API_KEY non définie : les appels à Albert échoueront.')
  }

  if (ALLOWED_ORIGINS.length === 0) {
    console.warn('⚠️  ALLOWED_ORIGINS vide : toutes les requêtes navigateur seront refusées.')
  }

  app.listen(PORT, () => {
    console.log(`⚡ Proxy Albert démarré sur http://localhost:${PORT}`)
    console.log(`   Origines autorisées : ${ALLOWED_ORIGINS.join(', ') || '(aucune)'}`)
  })
}

module.exports = app
