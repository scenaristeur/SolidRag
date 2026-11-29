/**
 * Modération locale de l'inbox : filtrage des expéditeurs, signalements et
 * limites d'envoi. Tout reste dans le navigateur : aucun message n'est modifié
 * dans le Pod et aucune liste n'est partagée avec les autres appareils.
 */

export const MAX_MESSAGE_LENGTH = 4000
export const MAX_MESSAGES_PER_WINDOW = 10
export const MESSAGE_WINDOW_MINUTES = 10
export const MESSAGE_WINDOW_MS = MESSAGE_WINDOW_MINUTES * 60000
export const MAX_INBOX_MESSAGES = 50
export const MAX_REPORTS = 50

const BLOCKED_STORAGE_KEY = 'solid-inbox-blocked-webids'
const REPORTS_STORAGE_KEY = 'solid-inbox-reports'
const SEND_WINDOW_STORAGE_KEY = 'solid-inbox-send-window'

function getStorage () {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function readJson (key, fallback) {
  const storage = getStorage()
  if (!storage) return fallback

  try {
    const stored = storage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function writeJson (key, value) {
  const storage = getStorage()
  if (!storage) return false

  try {
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function asArray (value) {
  return Array.isArray(value) ? value : []
}

/**
 * Normalise un WebID pour les comparaisons (espaces superflus uniquement).
 * @param {string} webId
 * @returns {string}
 */
export function normalizeWebId (webId) {
  return String(webId || '').trim()
}

/**
 * Clé stable d'un message, utilisée pour dédupliquer les signalements.
 * @param {object} message
 * @returns {string}
 */
export function getMessageKey (message) {
  if (!message) return ''
  if (message.url) return String(message.url)

  return [
    normalizeWebId(message.from),
    message.date || '',
    message.subject || ''
  ].join('|')
}

/**
 * Vrai si le corps dépasse la taille maximale autorisée, en caractères.
 * @param {string} body
 * @param {number} [max]
 * @returns {boolean}
 */
export function isMessageTooLong (body, max = MAX_MESSAGE_LENGTH) {
  return String(body || '').length > max
}

/**
 * Garde uniquement les horodatages tombant dans la fenêtre glissante.
 * Fonction pure, testable sans navigateur.
 * @param {Array<number>} timestamps
 * @param {object} [options]
 * @param {number} [options.now]
 * @param {number} [options.windowMs]
 * @returns {Array<number>}
 */
export function recentTimestamps (timestamps = [], {
  now = Date.now(),
  windowMs = MESSAGE_WINDOW_MS
} = {}) {
  const current = Number.isFinite(now) ? now : Date.now()
  const threshold = current - windowMs

  return asArray(timestamps)
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > threshold && value <= current)
    .sort((a, b) => a - b)
}

/**
 * Décision pure de limitation d'envoi.
 * @param {Array<number>} timestamps
 * @param {object} [options]
 * @returns {boolean}
 */
export function canSendWithTimestamps (timestamps, {
  now,
  windowMs,
  limit = MAX_MESSAGES_PER_WINDOW
} = {}) {
  return recentTimestamps(timestamps, { now, windowMs }).length < limit
}

/**
 * Lit les expéditeurs bloqués localement.
 * @returns {Array<string>}
 */
export function getBlockedWebIds () {
  const values = asArray(readJson(BLOCKED_STORAGE_KEY, []))
    .map(normalizeWebId)
    .filter(Boolean)
  return [...new Set(values)]
}

/**
 * Bloque un expéditeur dans l'inbox locale.
 * @param {string} webId
 * @returns {Array<string>}
 */
export function blockWebId (webId) {
  const normalized = normalizeWebId(webId)
  if (!normalized) return getBlockedWebIds()

  const blocked = getBlockedWebIds()
  if (!blocked.includes(normalized)) {
    writeJson(BLOCKED_STORAGE_KEY, [...blocked, normalized])
  }
  return getBlockedWebIds()
}

/**
 * Débloque un expéditeur.
 * @param {string} webId
 * @returns {Array<string>}
 */
export function unblockWebId (webId) {
  const normalized = normalizeWebId(webId)
  const blocked = getBlockedWebIds().filter((value) => value !== normalized)
  writeJson(BLOCKED_STORAGE_KEY, blocked)
  return blocked
}

/**
 * @param {string} webId
 * @returns {boolean}
 */
export function isWebIdBlocked (webId) {
  const normalized = normalizeWebId(webId)
  if (!normalized) return false
  return getBlockedWebIds().includes(normalized)
}

/**
 * Lit les signalements locaux, du plus récent au plus ancien.
 * @returns {Array<object>}
 */
export function getReports () {
  return asArray(readJson(REPORTS_STORAGE_KEY, [])).filter((entry) => entry?.messageKey)
}

/**
 * @param {object} message
 * @returns {boolean}
 */
export function isMessageReported (message) {
  const key = getMessageKey(message)
  if (!key) return false
  return getReports().some((entry) => entry.messageKey === key)
}

/**
 * Signalement local d'un message. Un même message n'est enregistré qu'une fois.
 * @param {object} message
 * @param {string} [reason]
 * @returns {object|null}
 */
export function reportMessage (message, reason = '') {
  const messageKey = getMessageKey(message)
  if (!messageKey) return null

  const reports = getReports()
  const existing = reports.find((entry) => entry.messageKey === messageKey)
  if (existing) return existing

  const entry = {
    messageKey,
    messageUrl: message.url || '',
    from: normalizeWebId(message.from),
    fromName: message.fromName || '',
    reason: String(reason || '').trim(),
    reportedAt: new Date().toISOString()
  }

  writeJson(REPORTS_STORAGE_KEY, [entry, ...reports].slice(0, MAX_REPORTS))
  return entry
}

/**
 * Horodatages des envois encore dans la fenêtre courante.
 * @param {number} [now]
 * @returns {Array<number>}
 */
export function getSendTimestamps (now) {
  return recentTimestamps(readJson(SEND_WINDOW_STORAGE_KEY, []), { now })
}

/**
 * @param {number} [now]
 * @returns {boolean}
 */
export function canSendMessage (now) {
  return getSendTimestamps(now).length < MAX_MESSAGES_PER_WINDOW
}

/**
 * @param {number} [now]
 * @returns {number}
 */
export function getRemainingMessages (now) {
  return Math.max(0, MAX_MESSAGES_PER_WINDOW - getSendTimestamps(now).length)
}

/**
 * Enregistre un envoi réussi dans la fenêtre locale.
 * @param {number} [now]
 * @returns {Array<number>}
 */
export function recordMessageSent (now) {
  const current = Number.isFinite(now) ? now : Date.now()
  const timestamps = [...getSendTimestamps(current), current]
  writeJson(SEND_WINDOW_STORAGE_KEY, timestamps)
  return timestamps
}

/**
 * Efface toutes les données de modération locale (utile aux tests).
 */
export function clearModerationData () {
  const storage = getStorage()
  if (!storage) return

  try {
    storage.removeItem(BLOCKED_STORAGE_KEY)
    storage.removeItem(REPORTS_STORAGE_KEY)
    storage.removeItem(SEND_WINDOW_STORAGE_KEY)
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

export default {
  getBlockedWebIds,
  blockWebId,
  unblockWebId,
  isWebIdBlocked,
  getReports,
  reportMessage,
  isMessageReported,
  isMessageTooLong,
  canSendMessage,
  getRemainingMessages,
  recordMessageSent,
  clearModerationData
}
