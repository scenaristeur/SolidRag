/**
 * Utilitaires d'affichage des WebID.
 */

/**
 * Retourne l'URL du profil Solid associé à un WebID (sans le fragment).
 * @param {string} webId
 * @returns {string}
 */
export function getWebIdProfileUrl (webId) {
  if (!webId) return ''
  try {
    const url = new URL(webId)
    url.hash = ''
    return url.href
  } catch {
    return webId
  }
}

/**
 * Retourne un nom court lisible pour un WebID.
 * Exemple : https://connect.solidcommunity.net/profile/card#me → « connect »
 * @param {string} webId
 * @returns {string}
 */
export function getWebIdDisplayName (webId) {
  if (!webId) return 'Anonyme'
  try {
    const url = new URL(webId)
    const host = url.hostname.replace(/^www\./, '')
    return host.split('.')[0] || host || webId
  } catch {
    return webId
  }
}

/**
 * Retourne un lien Markdown vers le profil d'un WebID.
 * @param {string} webId
 * @returns {string}
 */
export function getWebIdMarkdownLink (webId) {
  const name = getWebIdDisplayName(webId)
  const profile = getWebIdProfileUrl(webId)
  return profile ? `[${name}](${profile})` : name
}
