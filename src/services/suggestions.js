import { searchAlbert } from './albert'
import { parseDocumentMarkdown } from './document'
import { fetchWebIdDisplayName } from './profile'
import { matchFriendsToNeed, mergeSkillMatches } from './matching'
import { getWebIdDisplayName } from '../utils/webid'

function normalize (text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function words (text) {
  return new Set(normalize(text).match(/[a-z0-9]{3,}/g) || [])
}

/**
 * Regroupe des documents et des besoins par auteur pour proposer des contacts.
 * Fonction pure, testable sans réseau.
 * @param {object} params
 * @param {Array} params.documents
 * @param {Array} params.needs
 * @param {string} params.query
 * @param {string} [params.excludeWebId]
 * @returns {Array}
 */
export function buildSuggestions ({
  documents = [],
  needs = [],
  query = '',
  excludeWebId = ''
}) {
  const queryWords = words(query)
  const map = new Map()

  function entryFor (webId) {
    if (!map.has(webId)) {
      map.set(webId, {
        webId,
        documents: [],
        needs: [],
        score: 0
      })
    }
    return map.get(webId)
  }

  for (const document of documents) {
    if (!document.author || document.author === excludeWebId) continue
    const entry = entryFor(document.author)
    if (
      document.uri &&
      !entry.documents.some((item) => item.uri === document.uri)
    ) {
      entry.documents.push({
        uri: document.uri,
        title: document.title || document.uri
      })
    }
    entry.score += 1
  }

  for (const need of needs) {
    if (!need.author || need.author === excludeWebId) continue
    const needWords = words(need.text)
    const score = [...needWords].filter((word) => queryWords.has(word)).length
    if (score === 0) continue

    const entry = entryFor(need.author)
    if (!entry.needs.some((item) => item.id === need.id)) {
      entry.needs.push({
        id: need.id,
        text: need.text
      })
    }
    entry.score += score
  }

  return [...map.values()]
    .sort((a, b) => b.score - a.score)
}

/**
 * Recherche des documents et besoins liés à une requête, puis regroupe
 * les auteurs correspondants.
 * @param {object} params
 * @param {string} params.query
 * @param {Array} [params.sharedNeeds]
 * @param {Array} [params.friends] Amis déclarés dans le profil WebID.
 * @param {string} [params.excludeWebId]
 * @param {number} [params.limit]
 * @returns {Promise<Array>}
 */
export async function getContactSuggestions ({
  query,
  sharedNeeds = [],
  friends = [],
  excludeWebId = '',
  limit = 8
} = {}) {
  let documents = []

  try {
    const result = await searchAlbert(query, {
      limit: Math.max(limit * 2, 10)
    })

    documents = (result?.data || [])
      .map((item) => item.chunk || item)
      .filter((chunk) => chunk && chunk.content)
      .map((chunk) => {
        const { frontmatter, body } = parseDocumentMarkdown(chunk.content)
        return {
          uri: frontmatter.uri || chunk.metadata?.uri || '',
          title: frontmatter.name || '',
          author: frontmatter.author || chunk.metadata?.author || '',
          body: body.trim()
        }
      })
  } catch (error) {
    console.warn('Suggestions Albert indisponibles :', error.message)
  }

  const albertSuggestions = buildSuggestions({
    documents,
    needs: sharedNeeds,
    query,
    excludeWebId
  })

  const skillMatches = matchFriendsToNeed(
    friends.filter((friend) =>
      friend?.webId && friend.webId !== excludeWebId
    ),
    query
  )

  const suggestions = mergeSkillMatches(
    albertSuggestions,
    skillMatches,
    { limit }
  )

  return Promise.all(suggestions.map(async (suggestion) => ({
    ...suggestion,
    name: suggestion.name ||
      await fetchWebIdDisplayName(suggestion.webId) ||
      getWebIdDisplayName(suggestion.webId)
  })))
}

export default {
  buildSuggestions,
  getContactSuggestions
}
