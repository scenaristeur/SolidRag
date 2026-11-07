/**
 * Utilitaires de post-traitement des réponses RAG.
 */

/**
 * Remplace les références numériques « Document N » par le titre réel.
 * @param {string} content
 * @param {Array<{ title?: string }>} sources
 * @returns {string}
 */
export function replaceDocumentReferences (content, sources = []) {
  return String(content || '').replace(
    /\bDocument\s+(\d+)\b/gi,
    (match, number) => {
      const source = sources[Number(number) - 1]
      return source?.title ? `« ${source.title} »` : match
    }
  )
}

/**
 * Ne conserve que les sources réellement citées par la réponse.
 * Si aucune source n'est citée, renvoie toutes les sources (repli).
 * @param {string} content
 * @param {Array<{ uri?: string, title?: string }>} sources
 * @param {string} [sharedNeedsUrl]
 * @returns {Array}
 */
export function filterCitedSources (content, sources = [], sharedNeedsUrl = '') {
  const text = String(content || '')

  const cited = sources.filter((source) => {
    if (source.uri && text.includes(source.uri)) return true
    if (source.title && text.includes(source.title)) return true
    if (
      sharedNeedsUrl &&
      source.uri === sharedNeedsUrl &&
      /\bBesoin\b/i.test(text)
    ) {
      return true
    }
    return false
  })

  return cited.length > 0 ? cited : sources
}

export default {
  replaceDocumentReferences,
  filterCitedSources
}
