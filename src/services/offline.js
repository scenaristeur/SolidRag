/**
 * Mode hors ligne avancé (opt-in) : cache local des lectures Solid et file
 * d'attente des écritures.
 *
 * Ce service est volontairement indépendant de Vue, de l'i18n et de
 * `solid.js` : il peut être réutilisé tel quel par une autre application. Le
 * rejeu reçoit un `executor` fourni par l'appelant, ce qui permet de remplacer
 * les appels réseau par des mocks dans les tests.
 *
 * ⚠️ Les données sensibles (documents du Pod) sont stockées dans le
 * `localStorage` du navigateur. Le mode reste désactivé par défaut et les
 * données sont séparées par WebID.
 */

export const OFFLINE_ENABLED_KEY = 'solid-offline-enabled'
export const OFFLINE_CACHE_KEY = 'solid-offline-cache-v1'
export const OFFLINE_QUEUE_KEY = 'solid-offline-queue-v1'

export const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const MAX_CACHED_CONTAINERS = 40
export const MAX_CACHED_DOCUMENTS = 80
export const MAX_PENDING_WRITES = 100
export const MAX_CACHED_BLOB_BYTES = 512 * 1024

const memory = new Map()

function readRaw (key) {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key)
  } catch {
    // localStorage indisponible : repli mémoire.
  }
  return memory.has(key) ? memory.get(key) : null
}

function writeRaw (key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value)
      return true
    }
  } catch {
    // localStorage plein ou indisponible : repli mémoire.
  }
  memory.set(key, value)
  return true
}

function readJson (key, fallback) {
  const raw = readRaw(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function writeJson (key, value) {
  try {
    return writeRaw(key, JSON.stringify(value))
  } catch {
    return false
  }
}

// ============================================================
// Activation et état réseau
// ============================================================

export function isOfflineEnabled () {
  return readJson(OFFLINE_ENABLED_KEY, false) === true
}

export function setOfflineEnabled (enabled) {
  writeJson(OFFLINE_ENABLED_KEY, Boolean(enabled))
  return isOfflineEnabled()
}

export function isNetworkOffline () {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/** Vrai quand le mode opt-in est actif et que le réseau est coupé. */
export function isOfflineActive () {
  return isOfflineEnabled() && isNetworkOffline()
}

/**
 * Détecte une panne réseau plutôt qu'une erreur applicative (permission,
 * conflit HTTP, etc.). Une erreur applicative ne doit pas être mise en file
 * d'attente : elle doit remonter à l'utilisateur.
 */
export function isNetworkFailure (error) {
  if (isNetworkOffline()) return true
  if (!error) return false
  if (error.name === 'TypeError' || error.name === 'NetworkError') return true
  return /network|fetch|offline|failed to fetch|connexion/i.test(
    String(error.message || error)
  )
}

// ============================================================
// Empreintes utilisées pour détecter les conflits
// ============================================================

export function fingerprintText (text) {
  const value = String(text ?? '')
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `${value.length}:${(hash >>> 0).toString(16)}`
}

async function blobToBytes (blob) {
  if (!blob) return null
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer())
  }
  // jsdom et certains anciens navigateurs n'ont pas Blob.arrayBuffer().
  if (typeof FileReader === 'undefined') return null

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result))
    reader.onerror = () => reject(reader.error || new Error('Blob non lisible'))
    reader.readAsArrayBuffer(blob)
  })
}

export async function fingerprintBlob (blob) {
  const bytes = await blobToBytes(blob)
  if (!bytes) return null
  let hash = 2166136261
  for (const byte of bytes) {
    hash ^= byte
    hash = Math.imul(hash, 16777619)
  }
  return `${bytes.length}:${(hash >>> 0).toString(16)}`
}

/** Empreinte stable d'un listing, indépendante de l'ordre du serveur. */
export function fingerprintEntries (entries) {
  const normalized = (Array.isArray(entries) ? entries : [])
    .map((entry) => ({
      url: entry.url,
      isContainer: Boolean(entry.isContainer),
      modified: entry.modified || '',
      size: entry.size ?? null
    }))
    .sort((left, right) => left.url.localeCompare(right.url))
  return fingerprintText(JSON.stringify(normalized))
}

export async function serializeBlob (blob) {
  if (!blob || typeof blob.size !== 'number') return null
  if (blob.size > MAX_CACHED_BLOB_BYTES) return null

  const bytes = await blobToBytes(blob)
  if (!bytes) return null
  let binary = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  const encode = typeof btoa === 'function'
    ? btoa
    : (value) => Buffer.from(value, 'binary').toString('base64')

  return {
    base64: encode(binary),
    contentType: blob.type || 'application/octet-stream'
  }
}

export function deserializeBlob (serialized) {
  if (!serialized || typeof serialized.base64 !== 'string') return null
  const decode = typeof atob === 'function'
    ? atob
    : (value) => Buffer.from(value, 'base64').toString('binary')
  const binary = decode(serialized.base64)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return new Blob([bytes], {
    type: serialized.contentType || 'application/octet-stream'
  })
}

// ============================================================
// Cache par compte
// ============================================================

function readCache () {
  const data = readJson(OFFLINE_CACHE_KEY, {})
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  return data
}

function getBucket (root, webId) {
  const key = String(webId || '')
  if (!root[key] || typeof root[key] !== 'object') {
    root[key] = { containers: {}, texts: {}, blobs: {} }
  }
  const bucket = root[key]
  for (const section of ['containers', 'texts', 'blobs']) {
    if (!bucket[section] || typeof bucket[section] !== 'object') {
      bucket[section] = {}
    }
  }
  return bucket
}

function isFresh (item, now = Date.now()) {
  return Boolean(item) && Number.isFinite(item.cachedAt) &&
    now - item.cachedAt <= CACHE_TTL_MS
}

function pruneBucket (bucket) {
  const now = Date.now()
  for (const section of ['containers', 'texts', 'blobs']) {
    for (const [url, item] of Object.entries(bucket[section])) {
      if (!isFresh(item, now)) delete bucket[section][url]
    }
  }

  const caps = {
    containers: MAX_CACHED_CONTAINERS,
    texts: MAX_CACHED_DOCUMENTS,
    blobs: MAX_CACHED_DOCUMENTS
  }
  for (const [section, cap] of Object.entries(caps)) {
    const items = Object.entries(bucket[section])
      .sort((left, right) => left[1].cachedAt - right[1].cachedAt)
    for (const [url] of items.slice(0, Math.max(0, items.length - cap))) {
      delete bucket[section][url]
    }
  }
}

function saveBucket (webId, mutate) {
  const root = readCache()
  const bucket = getBucket(root, webId)
  mutate(bucket)
  pruneBucket(bucket)
  writeJson(OFFLINE_CACHE_KEY, root)
}

export function cacheContainer (webId, url, entries) {
  if (!webId || !url) return
  const list = Array.isArray(entries) ? entries : []
  saveBucket(webId, (bucket) => {
    bucket.containers[url] = {
      entries: list.map((entry) => ({ ...entry })),
      fingerprint: fingerprintEntries(list),
      cachedAt: Date.now()
    }
  })
}

export function getCachedContainer (webId, url) {
  const bucket = getBucket(readCache(), webId)
  const item = bucket.containers[url]
  if (!isFresh(item)) return null
  return item.entries.map((entry) => ({ ...entry }))
}

export function cacheText (webId, url, content, contentType = 'text/plain') {
  if (!webId || !url) return
  const text = String(content ?? '')
  saveBucket(webId, (bucket) => {
    bucket.texts[url] = {
      content: text,
      contentType,
      fingerprint: fingerprintText(text),
      cachedAt: Date.now()
    }
  })
}

export function getCachedText (webId, url) {
  const bucket = getBucket(readCache(), webId)
  const item = bucket.texts[url]
  if (!isFresh(item)) return null
  return { content: item.content, contentType: item.contentType || 'text/plain' }
}

export async function cacheBlob (webId, url, blob) {
  if (!webId || !url || !blob) return false
  const serialized = await serializeBlob(blob)
  if (!serialized) return false

  const fingerprint = await fingerprintBlob(deserializeBlob(serialized))
  saveBucket(webId, (bucket) => {
    bucket.blobs[url] = {
      ...serialized,
      fingerprint,
      cachedAt: Date.now()
    }
  })
  return true
}

export async function getCachedBlob (webId, url) {
  const bucket = getBucket(readCache(), webId)
  const item = bucket.blobs[url]
  if (!isFresh(item)) return null
  return deserializeBlob(item)
}

/**
 * Empreinte de la version mise en cache, utilisée comme base de comparaison
 * lors du rejeu d'une écriture.
 */
export async function getCachedFingerprint (webId, url, kind = 'text') {
  const bucket = getBucket(readCache(), webId)

  if (kind === 'container') {
    const item = bucket.containers[url]
    return isFresh(item) ? (item.fingerprint || fingerprintEntries(item.entries)) : null
  }
  if (kind === 'blob') {
    const item = bucket.blobs[url]
    if (!isFresh(item)) return null
    return item.fingerprint || fingerprintBlob(deserializeBlob(item))
  }

  const item = bucket.texts[url]
  if (!isFresh(item)) return null
  return item.fingerprint || fingerprintText(item.content)
}

export function invalidateCachedContainer (webId, url) {
  if (!webId || !url) return
  saveBucket(webId, (bucket) => {
    delete bucket.containers[url]
  })
}

export function clearCachedAccount (webId) {
  if (!webId) return
  const root = readCache()
  delete root[webId]
  writeJson(OFFLINE_CACHE_KEY, root)
}

// ============================================================
// File d'attente des écritures
// ============================================================

function readQueue () {
  const data = readJson(OFFLINE_QUEUE_KEY, {})
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  return data
}

export function getPendingWrites (webId) {
  const list = readQueue()[webId]
  return Array.isArray(list) ? list.map((entry) => ({ ...entry })) : []
}

export function enqueueOfflineWrite (webId, operation) {
  if (!webId || !operation || !operation.type) return ''
  const queue = readQueue()
  const list = Array.isArray(queue[webId]) ? queue[webId] : []
  const entry = {
    ...operation,
    id: operation.id || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: operation.createdAt || new Date().toISOString(),
    conflict: operation.conflict || null,
    failure: null
  }
  list.push(entry)
  queue[webId] = list.slice(-MAX_PENDING_WRITES)
  writeJson(OFFLINE_QUEUE_KEY, queue)
  return entry.id
}

export function removePendingWrite (webId, id) {
  const queue = readQueue()
  const list = Array.isArray(queue[webId]) ? queue[webId] : []
  queue[webId] = list.filter((entry) => entry.id !== id)
  writeJson(OFFLINE_QUEUE_KEY, queue)
}

export function clearPendingWrites (webId) {
  const queue = readQueue()
  delete queue[webId]
  writeJson(OFFLINE_QUEUE_KEY, queue)
}

export function clearOfflineAccount (webId) {
  clearCachedAccount(webId)
  clearPendingWrites(webId)
}

function updatePendingWrite (webId, id, patch) {
  const queue = readQueue()
  const list = Array.isArray(queue[webId]) ? queue[webId] : []
  const index = list.findIndex((entry) => entry.id === id)
  if (index === -1) return null
  list[index] = { ...list[index], ...patch }
  queue[webId] = list
  writeJson(OFFLINE_QUEUE_KEY, queue)
  return { ...list[index] }
}

export function getOfflineStatus (webId) {
  const bucket = getBucket(readCache(), webId)
  const pending = getPendingWrites(webId)

  return {
    enabled: isOfflineEnabled(),
    networkOffline: isNetworkOffline(),
    active: isOfflineActive(),
    cachedContainers: Object.keys(bucket.containers).length,
    cachedDocuments: Object.keys(bucket.texts).length + Object.keys(bucket.blobs).length,
    pending: pending.length,
    conflicts: pending.filter((entry) => Boolean(entry.conflict)).length
  }
}

/**
 * Rejoue les écritures en attente dans l'ordre. Une écriture dont la version
 * distante a changé depuis la mise en file est marquée en conflit et laissée
 * dans la file : l'utilisateur doit choisir de l'appliquer quand même ou de la
 * supprimer.
 *
 * @param {string} webId
 * @param {{ readFingerprint: Function, apply: Function }} executor
 * @param {{ forceIds?: string[] }} [options]
 */
export async function replayOfflineWrites (webId, executor, { forceIds = [] } = {}) {
  const summary = { applied: 0, conflicts: [], failed: [], skipped: 0 }

  for (const operation of getPendingWrites(webId)) {
    const forced = forceIds.includes(operation.id)

    if (operation.conflict && !forced) {
      summary.conflicts.push(operation)
      summary.skipped++
      continue
    }

    try {
      if (operation.base != null && !forced && executor.readFingerprint) {
        const current = await executor.readFingerprint(operation)
        if (current !== operation.base) {
          const updated = updatePendingWrite(webId, operation.id, {
            conflict: {
              reason: current == null ? 'remoteMissing' : 'remoteChanged',
              at: new Date().toISOString()
            }
          })
          summary.conflicts.push(updated || operation)
          summary.skipped++
          continue
        }
      }

      await executor.apply(operation)
      removePendingWrite(webId, operation.id)
      summary.applied++
    } catch (error) {
      if (isNetworkFailure(error)) {
        summary.failed.push({ operation, error })
        break
      }
      updatePendingWrite(webId, operation.id, {
        failure: String(error.message || error)
      })
      summary.failed.push({ operation, error })
    }
  }

  return summary
}

export default {
  isOfflineEnabled,
  setOfflineEnabled,
  isNetworkOffline,
  isOfflineActive,
  isNetworkFailure,
  fingerprintText,
  fingerprintBlob,
  fingerprintEntries,
  serializeBlob,
  deserializeBlob,
  cacheContainer,
  getCachedContainer,
  cacheText,
  getCachedText,
  cacheBlob,
  getCachedBlob,
  getCachedFingerprint,
  invalidateCachedContainer,
  clearCachedAccount,
  getPendingWrites,
  enqueueOfflineWrite,
  removePendingWrite,
  clearPendingWrites,
  clearOfflineAccount,
  getOfflineStatus,
  replayOfflineWrites
}
