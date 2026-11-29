/**
 * Comptes Solid connus de l'application.
 *
 * Les besoins personnels restent globaux dans localStorage : un changement de
 * compte ne doit jamais les supprimer. Ce service ne gère que la liste des
 * WebID et le compte actif.
 */

export const ACCOUNTS_STORAGE_KEY = 'solid-accounts'
export const ACTIVE_ACCOUNT_KEY = 'solid-active-account'
export const MAX_SAVED_ACCOUNTS = 20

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

/**
 * Normalise un WebID pour les comparaisons et le stockage.
 * @param {string} webId
 * @returns {string} WebID normalisé, ou chaîne vide s'il est invalide.
 */
export function normalizeWebId (webId) {
  const value = String(webId || '').trim()
  if (!value) return ''

  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return ''
    return url.href
  } catch {
    return ''
  }
}

/**
 * @returns {Array<{webId: string, name: string}>}
 */
export function getSavedAccounts () {
  const values = readJson(ACCOUNTS_STORAGE_KEY, [])
  if (!Array.isArray(values)) return []

  const seen = new Set()
  return values
    .map((entry) => ({
      webId: normalizeWebId(entry?.webId || entry),
      name: String(entry?.name || '').trim()
    }))
    .filter((entry) => {
      if (!entry.webId || seen.has(entry.webId)) return false
      seen.add(entry.webId)
      return true
    })
    .slice(0, MAX_SAVED_ACCOUNTS)
}

/**
 * Remplace la liste des comptes enregistrés.
 * @param {Array<{webId: string, name?: string}>} accounts
 * @returns {Array<{webId: string, name: string}>}
 */
export function saveAccounts (accounts = []) {
  const normalized = []
  const seen = new Set()

  for (const entry of accounts) {
    const webId = normalizeWebId(entry?.webId || entry)
    if (!webId || seen.has(webId)) continue
    seen.add(webId)
    normalized.push({
      webId,
      name: String(entry?.name || '').trim()
    })
    if (normalized.length >= MAX_SAVED_ACCOUNTS) break
  }

  writeJson(ACCOUNTS_STORAGE_KEY, normalized)
  return normalized
}

/**
 * Ajoute ou met à jour un compte. Le nom existant est conservé si aucun nouveau
 * nom n'est fourni.
 * @param {{webId: string, name?: string}} account
 * @returns {Array<{webId: string, name: string}>}
 */
export function rememberAccount (account) {
  const webId = normalizeWebId(account?.webId || account)
  if (!webId) return getSavedAccounts()

  const accounts = getSavedAccounts()
  const index = accounts.findIndex((entry) => entry.webId === webId)
  const name = String(account?.name || '').trim()
  const updated = {
    webId,
    name: name || accounts[index]?.name || ''
  }

  if (index >= 0) {
    accounts[index] = updated
  } else {
    accounts.push(updated)
  }

  return saveAccounts(accounts)
}

/**
 * Retire un compte de la liste enregistrée.
 * @param {string} webId
 * @returns {Array<{webId: string, name: string}>}
 */
export function forgetAccount (webId) {
  const normalized = normalizeWebId(webId)
  return saveAccounts(
    getSavedAccounts().filter((entry) => entry.webId !== normalized)
  )
}

/**
 * @returns {string} WebID du dernier compte utilisé, ou chaîne vide.
 */
export function getActiveAccountWebId () {
  return normalizeWebId(readJson(ACTIVE_ACCOUNT_KEY, ''))
}

/**
 * @param {string} webId
 * @returns {string}
 */
export function setActiveAccountWebId (webId) {
  const normalized = normalizeWebId(webId)
  if (!normalized) return ''
  writeJson(ACTIVE_ACCOUNT_KEY, normalized)
  return normalized
}

/**
 * Efface le compte actif sans toucher à la liste des comptes enregistrés.
 */
export function clearActiveAccountWebId () {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(ACTIVE_ACCOUNT_KEY)
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

export default {
  getSavedAccounts,
  saveAccounts,
  rememberAccount,
  forgetAccount,
  getActiveAccountWebId,
  setActiveAccountWebId,
  clearActiveAccountWebId,
  normalizeWebId
}
