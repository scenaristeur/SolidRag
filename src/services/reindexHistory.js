/**
 * Historique local et réglages de la réindexation planifiée.
 *
 * Le stockage est local au navigateur : il ne modifie ni le Pod ni Albert.
 * Les fonctions de décision restent pures pour être testables sans navigateur.
 */

const HISTORY_STORAGE_KEY = 'solid-albert-reindex-history'
const SETTINGS_STORAGE_KEY = 'solid-albert-reindex-schedule'
const MAX_HISTORY_ENTRIES = 20

export const DEFAULT_SCHEDULE_SETTINGS = Object.freeze({
  enabled: false,
  intervalMinutes: 1440
})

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

function sanitizeInterval (value, fallback = DEFAULT_SCHEDULE_SETTINGS.intervalMinutes) {
  const minutes = Number(value)
  if (!Number.isFinite(minutes) || minutes <= 0) return fallback
  return Math.min(10080, Math.max(15, Math.round(minutes)))
}

function count (value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0
}

/**
 * Lit l'historique des réindexations, du plus récent au plus ancien.
 * @returns {Array}
 */
export function readReindexHistory () {
  const stored = readJson(HISTORY_STORAGE_KEY, [])
  if (!Array.isArray(stored)) return []
  return stored.filter((entry) => entry && typeof entry.at === 'string')
}

/**
 * Remplace l'historique local.
 * @param {Array} entries
 * @returns {Array}
 */
export function saveReindexHistory (entries = []) {
  const normalized = (Array.isArray(entries) ? entries : [])
    .filter((entry) => entry && typeof entry.at === 'string')
    .slice(0, MAX_HISTORY_ENTRIES)
  writeJson(HISTORY_STORAGE_KEY, normalized)
  return normalized
}

/**
 * Supprime l'historique local.
 * @returns {Array}
 */
export function clearReindexHistory () {
  return saveReindexHistory([])
}

/**
 * Ajoute une exécution à l'historique local.
 * @param {object} run
 * @param {string} [run.at] Horodatage ISO (par défaut : maintenant).
 * @param {'manual'|'scheduled'} [run.trigger]
 * @param {string} [run.folderUrl] Dossier réindexé, vide pour la racine publique.
 * @param {number} [run.total]
 * @param {number} [run.reindexed]
 * @param {number} [run.failed]
 * @param {number} [run.staleCount]
 * @returns {object} L'entrée enregistrée.
 */
export function recordReindexRun ({
  at,
  trigger = 'manual',
  folderUrl = '',
  total = 0,
  reindexed = 0,
  failed = 0,
  staleCount = 0
} = {}) {
  const parsed = Date.parse(at)
  const entry = {
    at: Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString(),
    trigger: trigger === 'scheduled' ? 'scheduled' : 'manual',
    folderUrl: String(folderUrl || ''),
    total: count(total),
    reindexed: count(reindexed),
    failed: count(failed),
    staleCount: count(staleCount)
  }

  saveReindexHistory([entry, ...readReindexHistory()])
  return entry
}

/**
 * Lit les réglages de la réindexation planifiée.
 * L'option est désactivée tant que l'utilisateur ne l'a pas activée.
 * @returns {{ enabled: boolean, intervalMinutes: number }}
 */
export function getReindexSettings () {
  const stored = readJson(SETTINGS_STORAGE_KEY, {})
  return {
    enabled: stored?.enabled === true,
    intervalMinutes: sanitizeInterval(stored?.intervalMinutes)
  }
}

/**
 * Enregistre les réglages de la réindexation planifiée.
 * @param {object} settings
 * @returns {{ enabled: boolean, intervalMinutes: number }}
 */
export function saveReindexSettings (settings = {}) {
  writeJson(SETTINGS_STORAGE_KEY, {
    enabled: settings.enabled === true,
    intervalMinutes: sanitizeInterval(settings.intervalMinutes)
  })
  return getReindexSettings()
}

/**
 * Vrai si l'index contient des fichiers obsolètes ou non indexés.
 * @param {object} status État renvoyé par `getPublicIndexStatus`.
 * @returns {boolean}
 */
export function hasStaleIndex (status) {
  const counts = status?.counts || {}
  return count(counts.outdated) + count(counts.missing) > 0
}

/**
 * Décide si une réindexation planifiée doit être lancée au chargement.
 *
 * La décision est pure lorsque `settings` et `history` sont fournis. Sans
 * historique, toute exécution déjà enregistrée (y compris manuelle) bloque
 * une nouvelle réindexation pendant l'intervalle configuré.
 *
 * @param {object} params
 * @param {object} params.status État courant de l'index.
 * @param {object} [params.settings] Réglages (`getReindexSettings` par défaut).
 * @param {Array} [params.history] Historique (`readReindexHistory` par défaut).
 * @param {number} [params.now] Timestamp courant, pour les tests.
 * @returns {boolean}
 */
export function shouldRunScheduledReindex ({
  status,
  settings,
  history,
  now
} = {}) {
  const config = settings || getReindexSettings()
  if (config.enabled !== true) return false
  if (!hasStaleIndex(status)) return false

  const runs = history || readReindexHistory()
  const current = Number.isFinite(now) ? now : Date.now()
  let lastMs = null

  for (const entry of runs) {
    const parsed = Date.parse(entry?.at)
    if (Number.isFinite(parsed) && parsed <= current && (lastMs === null || parsed > lastMs)) {
      lastMs = parsed
    }
  }

  if (lastMs === null) return true
  return current - lastMs >= sanitizeInterval(config.intervalMinutes) * 60000
}

export default {
  readReindexHistory,
  saveReindexHistory,
  clearReindexHistory,
  recordReindexRun,
  getReindexSettings,
  saveReindexSettings,
  hasStaleIndex,
  shouldRunScheduledReindex
}
