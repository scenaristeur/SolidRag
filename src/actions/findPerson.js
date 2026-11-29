/**
 * Action « trouver une personne » : combine les compétences déclarées dans le
 * profil et les ressources que la personne a publiées sur un sujet. Le scoring
 * de compétences reste la fonction pure de `matching.js`.
 */
import {
  matchFriendsToNeed,
  normalizeMatchText,
  tokenizeMatchText
} from '../services/matching'
import { ACTION_IDS } from './ids'

function matchesTopic (item, tokens) {
  if (!item || tokens.length === 0) return false
  const text = normalizeMatchText(
    [item.name, item.title, item.text, item.relativePath].join(' ')
  )
  return tokens.some((token) => text.includes(token))
}

/**
 * @param {object} params
 * @param {string} [params.topic] Sujet recherché.
 * @param {string|object} [params.need] Besoin actif, s'il oriente la recherche.
 * @param {Array<object>} [params.friends] Amis issus de la découverte.
 * @param {object} [params.options] Options de `matchFriendsToNeed` (`limit`, `minScore`).
 * @param {object} [params.dependencies] Dépendances injectées pour les tests.
 * @returns {Array<object>} Personnes enrichies du score et des ressources partagées.
 */
export function findPerson ({
  topic = '',
  need = '',
  friends = [],
  options = {},
  dependencies = {}
}) {
  const query = String(need?.text || need || topic || '').trim()
  if (!query) return []

  const matcher = dependencies.matchFriendsToNeed || matchFriendsToNeed
  const bySkills = matcher(friends, query, options)
  const tokens = tokenizeMatchText(query)

  return friends
    .map((friend) => {
      const skillMatch = bySkills.find(
        (entry) => entry.webId && entry.webId === friend.webId
      )
      const shared = [
        ...(friend.resources || []),
        ...(friend.needs || [])
      ].filter((item) => matchesTopic(item, tokens))

      if (!skillMatch && shared.length === 0) return null

      return {
        id: ACTION_IDS.FIND_PERSON,
        webId: friend.webId || '',
        name: friend.name || '',
        profileUrl: friend.profileUrl || '',
        podRoot: friend.podRoot || '',
        matchScore: Math.min(
          1,
          (skillMatch?.matchScore || 0) + Math.min(shared.length, 5) * 0.05
        ),
        matchedSkills: skillMatch?.matchedSkills || [],
        sharedResources: shared.slice(0, 5)
      }
    })
    .filter(Boolean)
    .sort((a, b) =>
      b.matchScore - a.matchScore ||
      String(a.name || '').localeCompare(String(b.name || ''))
    )
    .slice(0, options.limit || 8)
}

export default findPerson
