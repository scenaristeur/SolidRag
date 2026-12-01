/**
 * Action « révéler » : compose `exploreTopic`, `findPerson` et le carnet des
 * possibles pour faire apparaître ce qui est déjà là.
 *
 * Le verbe ne classe pas les personnes : il rapproche des ressources, des
 * capacités, des envies et des réalisations autour d'un même sujet. Aucun
 * score de mérite ni de contribution n'est exposé.
 */
import { exploreTopic, suggestedActionIds } from './exploreTopic'
import { findPerson } from './findPerson'
import { searchAlbert } from '../services/albert'
import { matchCarnetEntries } from '../services/carnet'
import { ACTION_IDS } from './ids'

/**
 * Recherche tolérante : sans Albert disponible, le carnet et les personnes
 * restent révélables. L'application doit rester utilisable sans index.
 * @param {string} query
 * @param {object} options
 * @returns {Promise<object>}
 */
async function searchWithoutIndex (query, options) {
  try {
    return await searchAlbert(query, options)
  } catch {
    return { data: [] }
  }
}

/**
 * @param {object} params
 * @param {string} params.topic Sujet à révéler.
 * @param {number} [params.limit] Nombre maximum de ressources Albert.
 * @param {Function} [params.search] Recherche injectée (tests / réseau).
 * @param {Function} [params.loadDiscovery] Chargement optionnel de la découverte.
 * @param {Array<object>} [params.friends] Amis déjà chargés.
 * @param {Array<object>} [params.carnetEntries] Entrées du carnet.
 * @param {object} [params.options] Options de `findPerson` (`limit`, `minScore`).
 * @param {object} [params.dependencies] Dépendances injectées pour les tests.
 * @returns {Promise<object>}
 */
export async function revealPossibilities ({
  topic,
  limit = 20,
  search,
  loadDiscovery = null,
  friends = [],
  carnetEntries = [],
  options = {},
  dependencies = {}
}) {
  if (!String(topic || '').trim()) throw new Error('topic requis')

  const explore = dependencies.exploreTopic || exploreTopic
  const find = dependencies.findPerson || findPerson
  const matcher = dependencies.matchCarnetEntries || matchCarnetEntries
  const searchFn = search ||
    (dependencies.exploreTopic ? undefined : searchWithoutIndex)

  const exploration = await explore({
    topic,
    limit,
    search: searchFn,
    loadDiscovery
  })
  const resources = exploration?.resources || []
  const people = find({
    topic,
    friends,
    options,
    dependencies: dependencies.findPersonDependencies || {}
  })
  const possibilities = matcher(carnetEntries, topic)

  const suggestedActions = new Set(
    suggestedActionIds({ resources, people })
  )
  suggestedActions.add(ACTION_IDS.REVEAL)

  return {
    id: ACTION_IDS.REVEAL,
    topic,
    resources,
    people,
    possibilities,
    suggestedActions: [...suggestedActions]
  }
}

export default revealPossibilities
