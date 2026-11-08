/**
 * Utilitaires de re-ranking et de filtrage des résultats Albert.
 * Fonctions pures, testables sans réseau.
 */

const yaml = require('js-yaml')

/**
 * Calcule le nombre de candidats à récupérer avant re-ranking.
 * Recommandation Albert : 20 à 50 candidats pour 3 à 10 résultats finaux.
 * @param {number} limit
 * @returns {number}
 */
function getCandidateLimit (limit) {
  const finalLimit = Number(limit) || 10
  return Math.min(Math.max(finalLimit * 4, 20), 50)
}

/**
 * Extrait le texte des résultats de recherche.
 * On conserve un texte vide pour préserver l'index de chaque résultat.
 * @param {Array} results
 * @returns {string[]}
 */
function extractDocuments (results = []) {
  return results.map((result) => {
    const chunk = result.chunk || result
    return String(chunk?.content || '')
  })
}

/**
 * Parse le frontmatter YAML d'un document.
 * @param {string} content
 * @returns {{ frontmatter: object, body: string }}
 */
function parseFrontmatter (content) {
  const match = String(content || '').match(
    /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/
  )
  if (!match) return { frontmatter: {}, body: content || '' }

  let frontmatter = {}
  try {
    frontmatter = yaml.load(match[1]) || {}
  } catch {
    frontmatter = {}
  }

  return {
    frontmatter,
    body: match[2].replace(/^\r?\n/, '')
  }
}

/**
 * Construit les textes envoyés au reranker, en incluant le titre.
 * @param {Array} results
 * @returns {string[]}
 */
function buildRerankDocuments (results = []) {
  return results.map((result) => {
    const chunk = result.chunk || result
    const { frontmatter, body } = parseFrontmatter(chunk?.content || '')
    return `Titre : ${frontmatter.name || ''}\n\n${body.trim()}`
  })
}

/**
 * Déduplique les résultats par document, en gardant au plus N chunks par doc.
 * Cela évite qu'un document long monopolise tous les candidats.
 * @param {Array} results
 * @param {number} [maxPerDocument]
 * @returns {Array}
 */
function dedupeResultsByDocument (results = [], maxPerDocument = 1) {
  const groups = new Map()

  for (const result of results) {
    const chunk = result.chunk || result
    const key = chunk?.metadata?.uri ||
      chunk?.metadata?.document_id ||
      chunk?.document_id ||
      chunk?.metadata?.id ||
      `doc-${groups.size}`

    if (!groups.has(key)) groups.set(key, [])
    const group = groups.get(key)
    if (group.length < maxPerDocument) group.push(result)
  }

  return [...groups.values()].flat()
}

/**
 * Prépare les résumés de documents pour le filtre LLM.
 * @param {Array} results
 * @returns {Array<{ title: string, snippet: string, uri: string }>}
 */
function buildCandidateSummaries (results = []) {
  return results.map((result) => {
    const chunk = result.chunk || result
    const { frontmatter, body } = parseFrontmatter(chunk?.content || '')
    return {
      title: frontmatter.name || '',
      snippet: body.replace(/\s+/g, ' ').trim().slice(0, 400),
      uri: chunk?.metadata?.uri || ''
    }
  })
}

/**
 * Construit le prompt de filtrage de pertinence.
 * @param {string} query
 * @param {Array<{ title: string, snippet: string }>} summaries
 * @returns {string}
 */
function buildFilterPrompt (query, summaries = []) {
  const documents = summaries
    .map((summary, index) => [
      `[${index}] Titre : ${summary.title || '(sans titre)'}`,
      `Extrait : ${summary.snippet}`
    ].join('\n'))
    .join('\n\n')

  return [
    'Tu es un filtre de pertinence pour une recherche documentaire.',
    `Question : ${query}`,
    'Voici des documents candidats :',
    documents,
    '',
    'Sélectionne uniquement les documents qui ont un rapport réel avec la question.',
    'Ignore les documents hors sujet, même s\'ils partagent des mots.',
    'Réponds uniquement par un tableau JSON d\'indices, par exemple [0,2].',
    'Si aucun document n\'est pertinent, réponds [].'
  ].join('\n')
}

/**
 * Extrait les indices sélectionnés par le filtre LLM.
 * @param {string} text
 * @param {number} max
 * @returns {number[]|null} null si la réponse n'est pas exploitable
 */
function parseFilterIndices (text, max) {
  const match = String(text || '').match(/\[[\s\S]*?\]/)
  if (!match) return null

  try {
    const parsed = JSON.parse(match[0])
    if (!Array.isArray(parsed)) return null
    return parsed
      .filter((value) => Number.isInteger(value) && value >= 0 && value < max)
      .filter((value, index, array) => array.indexOf(value) === index)
  } catch {
    return null
  }
}

/**
 * Réordonne les résultats selon la réponse du reranker.
 * @param {Array} results Résultats de recherche d'origine.
 * @param {{ results?: Array<{ index: number, relevance_score: number }> }} rerankResponse
 * @returns {Array}
 */
function reorderResults (results = [], rerankResponse = {}) {
  const ranking = Array.isArray(rerankResponse?.results)
    ? rerankResponse.results
    : []

  const reordered = ranking
    .filter((item) =>
      Number.isInteger(item.index) &&
      item.index >= 0 &&
      item.index < results.length
    )
    .map((item) => ({
      ...results[item.index],
      rerank_score: item.relevance_score
    }))

  return reordered.length > 0 ? reordered : results
}

module.exports = {
  getCandidateLimit,
  extractDocuments,
  parseFrontmatter,
  buildRerankDocuments,
  dedupeResultsByDocument,
  buildCandidateSummaries,
  buildFilterPrompt,
  parseFilterIndices,
  reorderResults
}

