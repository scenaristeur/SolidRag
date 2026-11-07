/**
 * Service client pour l'API Albert (via le proxy Express sécurisé).
 * La clé API ne transite JAMAIS ici : elle est injectée côté serveur.
 */

import i18n from '../i18n'

const PROXY_URL = import.meta.env.VITE_ALBERT_PROXY_URL || 'http://localhost:8787'
const PROXY_AUTH_TOKEN = import.meta.env.VITE_PROXY_AUTH_TOKEN || ''
const COLLECTION_STORAGE_KEY = 'solid-albert-collection-id'

function t (key, params = {}) {
  return i18n.global.t(`errors.${key}`, params)
}

/**
 * Collection Albert active : choix mémorisé, sinon variable d'environnement.
 * @returns {string}
 */
export function getCollectionId () {
  try {
    const stored = localStorage.getItem(COLLECTION_STORAGE_KEY)
    if (stored) return stored
  } catch {
    // localStorage indisponible : on retombe sur la configuration Vite.
  }
  return import.meta.env.VITE_ALBERT_COLLECTION_ID || ''
}

/**
 * Mémorise la collection Albert choisie dans l'interface.
 * @param {string|number} id
 */
export function setCollectionId (id) {
  try {
    if (id === '' || id === null || id === undefined) {
      localStorage.removeItem(COLLECTION_STORAGE_KEY)
    } else {
      localStorage.setItem(COLLECTION_STORAGE_KEY, String(id))
    }
  } catch {
    // localStorage indisponible : le choix reste en mémoire.
  }
}

/**
 * Demande au proxy de résoudre (ou créer) la collection privée du projet.
 * @returns {Promise<{ id: number, name: string, visibility: string }>}
 */
export async function resolveCollectionId () {
  const res = await proxyFetch('/v1/collections/ensure', { method: 'GET' })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || t('searchFailed', { status: res.status }))
  }
  return res.json()
}

function getDefaultCollectionId () {
  return getCollectionId()
}

/**
 * Appelle le proxy avec un message d'erreur explicite si celui-ci est arrêté.
 * Un échec réseau (proxy non démarré) est indistinguable d'un problème CORS
 * côté navigateur : on guide donc l'utilisateur vers la commande à lancer.
 */
async function proxyFetch (path, options = {}) {
  const headers = { ...(options.headers || {}) }
  if (PROXY_AUTH_TOKEN) {
    headers['X-Proxy-Token'] = PROXY_AUTH_TOKEN
  }
  // Permet au proxy de localiser ses messages d'erreur.
  headers['Accept-Language'] = i18n.global.locale

  try {
    return await fetch(`${PROXY_URL}${path}`, { ...options, headers })
  } catch (error) {
    throw new Error(t('proxyUnreachable', {
      url: PROXY_URL,
      error: error.message
    }))
  }
}

/**
 * Normalise les paramètres de filtrage par collection.
 * L'API Albert attend `collection_ids` au niveau racine de la requête.
 * On accepte aussi `collectionIds`, `collection_ids`, `collection_id` et
 * l'ancien format `{ filters: { collection_ids: [...] } }`.
 * @param {object} params
 * @returns {{ rest: object, collectionIds: number[] }}
 */
function resolveCollectionIds (params = {}) {
  const { collectionIds, filters, ...rest } = params
  /* eslint-disable camelcase */
  const legacyCollectionIds = rest.collection_ids ??
    (filters && filters.collection_ids)
  const legacyCollectionId = rest.collection_id
  delete rest.collection_ids
  delete rest.collection_id
  /* eslint-enable camelcase */
  let ids = collectionIds ?? legacyCollectionIds

  if (ids == null && legacyCollectionId != null) {
    ids = [legacyCollectionId]
  }
  const defaultCollectionId = getDefaultCollectionId()
  if (ids == null && defaultCollectionId) {
    ids = [defaultCollectionId]
  }
  if (ids != null && !Array.isArray(ids)) {
    ids = [ids]
  }

  const normalizedIds = (ids || [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)

  return { rest, collectionIds: normalizedIds }
}

/**
 * Recherche les extraits pertinents dans le corpus indexé (RAG).
 * @param {string} query La question posée par l'utilisateur
 * @param {object} [params] Paramètres additionnels
 *   (`collectionIds`, `method`, `limit`, `metadata_filters`, ...)
 */
export async function searchAlbert (query, params = {}) {
  const { rest, collectionIds } = resolveCollectionIds(params)
  const body = { query, ...rest }

  if (collectionIds.length > 0) {
    body.collection_ids = collectionIds
  }

  const res = await proxyFetch('/v1/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || t('searchFailed', { status: res.status }))
  }

  return res.json()
}

/**
 * Appelle le modèle de génération avec un contexte (RAG).
 * @param {Array} messages Messages de la conversation
 * @param {object} [options] Options (model, temperature...)
 */
export async function chatCompletion (messages, options = {}) {
  const res = await proxyFetch('/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, ...options })
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || t('generationFailed', { status: res.status }))
  }

  return res.json()
}

/**
 * Envoie un document Markdown à indexer dans une collection Albert.
 * Le proxy se charge de construire le multipart et d'injecter la clé API.
 * @param {object} params
 * @param {string} params.content Contenu Markdown (frontmatter inclus).
 * @param {string} [params.fileName] Nom du fichier transmis à Albert.
 * @param {number|string} [params.collectionId] ID de la collection cible.
 *   Par défaut `VITE_ALBERT_COLLECTION_ID` ; si absent, le proxy utilise
 *   (et crée au besoin) la collection privée `ALBERT_COLLECTION_NAME`.
 * @param {object} [params.metadata] Métadonnées scalaires attachées aux chunks.
 * @param {string} [params.contentType] Type MIME du contenu.
 * @param {object} [params.options] Options de chunking transmises telles quelles.
 */
export async function uploadDocument ({
  content,
  fileName = 'document.md',
  collectionId,
  metadata,
  contentType = 'text/markdown',
  replace = false,
  ...options
} = {}) {
  if (typeof content !== 'string' || content.trim() === '') {
    throw new Error(t('contentRequired'))
  }

  const targetCollection = collectionId ?? getDefaultCollectionId()
  let numericCollectionId = null

  if (targetCollection !== undefined && targetCollection !== null && targetCollection !== '') {
    numericCollectionId = Number(targetCollection)
    if (!Number.isInteger(numericCollectionId) || numericCollectionId <= 0) {
      throw new Error(t('invalidCollection'))
    }
  }

  const payload = {
    content,
    fileName,
    metadata,
    contentType,
    ...options
  }
  if (numericCollectionId !== null) {
    payload.collectionId = numericCollectionId
  }
  if (replace) {
    payload.replace = true
  }

  const res = await proxyFetch('/v1/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || t('indexingFailed', { status: res.status }))
  }

  return res.json()
}

/**
 * Réindexe un document déjà présent dans Albert.
 * L'ancienne version portant le même nom est supprimée après le succès
 * du nouvel upload, afin d'éviter les doublons.
 * @param {object} params Mêmes paramètres que `uploadDocument`.
 */
export async function reindexDocument (params = {}) {
  return uploadDocument({ ...params, replace: true })
}

/**
 * Liste les documents actuellement présents dans la collection.
 * Permet notamment d'écarter les résultats d'index encore marqués
 * comme supprimés (cohérence différée côté Albert).
 * @param {object} params
 * @param {number|string} [params.collectionId] Collection cible.
 * @param {number} [params.limit] Nombre maximum de documents (100 max).
 * @param {number} [params.offset] Décalage de pagination.
 */
export async function listDocuments ({ collectionId, limit = 100, offset = 0 } = {}) {
  const params = new URLSearchParams()
  const targetCollection = collectionId ?? getDefaultCollectionId()

  if (targetCollection !== undefined && targetCollection !== null && targetCollection !== '') {
    const numericCollectionId = Number(targetCollection)
    if (!Number.isInteger(numericCollectionId) || numericCollectionId <= 0) {
      throw new Error(t('invalidCollection'))
    }
    params.set('collectionId', String(numericCollectionId))
  }
  params.set('limit', String(Math.min(Number(limit) || 100, 100)))
  params.set('offset', String(Number(offset) || 0))

  const res = await proxyFetch(`/v1/documents?${params.toString()}`, {
    method: 'GET'
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || t('listDocumentsFailed', { status: res.status }))
  }

  return res.json()
}

/**
 * Retire un document d'Albert sans toucher au fichier du Pod.
 * Toutes les versions portant le même nom de fichier sont supprimées.
 * @param {object} params
 * @param {string} params.fileName Nom du fichier tel qu'indexé.
 * @param {number|string} [params.collectionId] Collection cible.
 */
export async function unpublishDocument ({ fileName, collectionId } = {}) {
  if (!fileName) {
    throw new Error(t('fileNameRequired'))
  }

  const payload = { fileName }
  const targetCollection = collectionId ?? getDefaultCollectionId()

  if (targetCollection !== undefined && targetCollection !== null && targetCollection !== '') {
    const numericCollectionId = Number(targetCollection)
    if (!Number.isInteger(numericCollectionId) || numericCollectionId <= 0) {
      throw new Error(t('invalidCollection'))
    }
    payload.collectionId = numericCollectionId
  }

  const res = await proxyFetch('/v1/documents/unpublish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || t('unpublishFailed', { status: res.status }))
  }

  return res.json()
}
