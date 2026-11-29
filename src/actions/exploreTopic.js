/**
 * Action « explorer un sujet » : agrège les extraits indexés dans Albert et,
 * optionnellement, les ressources publiques des amis. Elle renvoie des
 * ressources normalisées et les verbes qui deviennent possibles à partir de
 * ce contexte.
 *
 * La normalisation est pure et testable : le réseau est fourni par une
 * dépendance injectée (`search`) et le chargement de la découverte est
 * optionnel (`loadDiscovery`).
 */
import { parseDocumentMarkdown } from '../services/document'
import { searchAlbert } from '../services/albert'
import { ACTION_IDS } from './ids'

function safeParse (content) {
  try {
    return parseDocumentMarkdown(content)
  } catch {
    return { frontmatter: {}, body: content }
  }
}

/**
 * Regroupe les chunks Albert par URI de document.
 * @param {object|Array} searchResult Réponse brute de `searchAlbert`.
 * @param {object} [options]
 * @returns {Array<object>} Ressources `{ uri, title, type, author, date, body }`.
 */
export function normalizeSearchResults (searchResult, options = {}) {
  const untitled = options.untitled || 'Sans titre'
  const raw = Array.isArray(searchResult)
    ? searchResult
    : searchResult?.data || []

  const chunks = raw
    .map((result) => result?.chunk || result)
    .filter((chunk) => chunk && chunk.content)

  const documents = new Map()

  for (const chunk of chunks) {
    const { frontmatter, body } = safeParse(chunk.content)
    const uri = frontmatter.uri || chunk.metadata?.uri ||
      (chunk.document_id ? `document-${chunk.document_id}` : '')
    const cleanBody = String(body || '').trim()

    if (!uri || !cleanBody) continue

    const existing = documents.get(uri)
    if (existing) {
      existing.body += `\n\n${cleanBody}`
      continue
    }

    documents.set(uri, {
      uri,
      title: frontmatter.name || chunk.metadata?.title || untitled,
      type: frontmatter.type || 'Document',
      author: frontmatter.author || chunk.metadata?.author || '',
      date: frontmatter.date || chunk.metadata?.date || '',
      body: cleanBody
    })
  }

  return [...documents.values()]
}

/**
 * Déduit les verbes pertinents depuis les ressources et les personnes trouvées.
 * @param {object} context
 * @returns {string[]} Identifiants d'actions.
 */
export function suggestedActionIds (context = {}) {
  const resources = context.resources || []
  const people = context.people || []
  const ids = new Set([ACTION_IDS.EXPLORE_TOPIC, ACTION_IDS.BRAINSTORM])

  if (resources.length > 0) ids.add(ACTION_IDS.PUBLISH)
  if (resources.some((resource) => resource.author)) {
    ids.add(ACTION_IDS.DISCUSS)
    ids.add(ACTION_IDS.LEARN_FROM)
  }
  if (people.length > 0) {
    ids.add(ACTION_IDS.FIND_PERSON)
    ids.add(ACTION_IDS.LEARN_FROM)
  }

  return [...ids]
}

/**
 * Explore un sujet.
 * @param {object} params
 * @param {string} params.topic Sujet à explorer.
 * @param {number} [params.limit] Nombre maximum de résultats Albert.
 * @param {string} [params.untitled] Titre par défaut d'un document sans nom.
 * @param {Function} [params.search] Fonction de recherche injectée.
 * @param {Function} [params.loadDiscovery] Chargement optionnel des amis.
 * @returns {Promise<object>} `{ id, topic, resources, needs, people, suggestedActions }`.
 */
export async function exploreTopic ({
  topic,
  limit = 20,
  untitled = 'Sans titre',
  search = searchAlbert,
  loadDiscovery = null
}) {
  if (!String(topic || '').trim()) throw new Error('topic requis')

  const searchResult = await search(topic, { limit })
  const resources = normalizeSearchResults(searchResult, { untitled })

  let needs = []
  let people = []

  if (typeof loadDiscovery === 'function') {
    const discovery = await loadDiscovery()
    needs = discovery?.needs || []
    people = (discovery?.friends || []).map((friend) => ({
      webId: friend.webId || '',
      name: friend.name || '',
      profileUrl: friend.profileUrl || '',
      podRoot: friend.podRoot || '',
      skills: friend.skills || [],
      resources: friend.resources || []
    }))
  }

  return {
    id: ACTION_IDS.EXPLORE_TOPIC,
    topic,
    resources,
    needs,
    people,
    suggestedActions: suggestedActionIds({ resources, people })
  }
}

export default exploreTopic
