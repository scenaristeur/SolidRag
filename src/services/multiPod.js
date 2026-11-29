/**
 * Utilitaires de comparaison multi-Pod.
 *
 * La liste des comptes vient du stockage local, du profil courant et des amis
 * `foaf:knows`. Les racines des autres Pods sont résolues en lecture publique,
 * ou déduites de l'origine du WebID en mode mock.
 */

import { normalizeWebId } from './accounts'
import { fetchWebIdProfile } from './profile'
import { isMockMode } from './solid'
import { getWebIdDisplayName } from '../utils/webid'

export const MAX_COMPARISON_ACCOUNTS = 20

function normalizeRoot (url) {
  if (!url) return ''
  return url.endsWith('/') ? url : `${url}/`
}

/**
 * Fusionne les comptes courant, enregistrés et amis sans doublon.
 * @param {object} options
 * @param {string} [options.currentWebId]
 * @param {Array} [options.fixedAccounts] Comptes fournis par l'hôte (mode mock par exemple).
 * @param {Array} [options.savedAccounts]
 * @param {Array} [options.friends]
 * @returns {Array<{webId: string, name: string, podRoot: string, publicUrl: string, source: string}>}
 */
export function buildAccountCandidates ({
  currentWebId = '',
  fixedAccounts = [],
  savedAccounts = [],
  friends = []
} = {}) {
  const byWebId = new Map()

  function add (entry = {}, source = '') {
    const webId = normalizeWebId(entry.webId)
    if (!webId) return

    const previous = byWebId.get(webId) || {}
    byWebId.set(webId, {
      webId,
      name: entry.name || previous.name || '',
      podRoot: entry.podRoot || previous.podRoot || '',
      publicUrl: entry.publicUrl || previous.publicUrl || '',
      source: previous.source || source
    })
  }

  add({ webId: currentWebId }, 'current')
  for (const account of fixedAccounts) add(account, 'fixed')
  for (const account of savedAccounts) add(account, 'saved')
  for (const friend of friends) add(friend, 'friend')

  return [...byWebId.values()].slice(0, MAX_COMPARISON_ACCOUNTS)
}

/**
 * Résout la racine du Pod de chaque candidat. Ceux dont la racine est
 * introuvable sont ignorés plutôt que de bloquer toute la comparaison.
 *
 * @param {Array} candidates
 * @returns {Promise<Array>}
 */
export async function resolveComparisonAccounts (candidates = []) {
  const resolved = []

  for (const candidate of candidates) {
    let root = candidate.podRoot ||
      String(candidate.publicUrl || '').replace(/public\/?$/, '')
    let profileName = ''

    if (!root && isMockMode()) {
      try {
        root = `${new URL(candidate.webId).origin}/`
      } catch {
        root = ''
      }
    }

    if (!root) {
      try {
        const profile = await fetchWebIdProfile(candidate.webId, { public: true })
        root = profile?.storage || ''
        profileName = profile?.name || ''
      } catch (error) {
        console.warn(`Profil public de ${candidate.webId} illisible :`, error.message)
      }
    }

    const podRoot = normalizeRoot(root)
    if (!podRoot) continue

    resolved.push({
      ...candidate,
      podRoot,
      publicUrl: `${podRoot}public/`,
      name: candidate.name || profileName || getWebIdDisplayName(candidate.webId)
    })
  }

  return resolved
}
