/**
 * Action « apprendre auprès de quelqu'un » : composition explicite de
 * `findPerson` et `exploreTopic`. C'est le cas d'usage typique qui justifiait
 * d'autoriser la composition entre actions plutôt que de les isoler.
 */
import { findPerson } from './findPerson'
import { exploreTopic } from './exploreTopic'
import { ACTION_IDS } from './ids'

/**
 * @param {object} params
 * @param {string} params.notion Notion à apprendre.
 * @param {Array<object>} [params.friends] Amis issus de la découverte.
 * @param {string|object} [params.need] Besoin actif éventuel.
 * @param {object} [params.dependencies] Dépendances injectées pour les tests.
 * @returns {Promise<object>} `{ id, notion, people, resources, suggestedActions, exploreError? }`.
 */
export async function learnFrom ({
  notion,
  friends = [],
  need = '',
  dependencies = {}
}) {
  if (!String(notion || '').trim()) throw new Error('notion requis')

  const find = dependencies.findPerson || findPerson
  const explore = dependencies.exploreTopic || exploreTopic

  const people = find({ topic: notion, need, friends })
  const knownWebIds = people.map((person) => person.webId)

  let exploration
  let exploreError
  try {
    exploration = await explore({ topic: notion })
  } catch (error) {
    exploreError = error?.message || String(error)
    exploration = { resources: [] }
  }

  const fromPeople = (exploration.resources || []).filter(
    (resource) => resource.author && knownWebIds.includes(resource.author)
  )
  const resources = fromPeople.length > 0
    ? fromPeople
    : exploration.resources || []

  const suggestedActions = new Set([ACTION_IDS.EXPLORE_TOPIC])
  if (people.length > 0) suggestedActions.add(ACTION_IDS.FIND_PERSON)
  if (resources.some((resource) => resource.author)) {
    suggestedActions.add(ACTION_IDS.DISCUSS)
  }

  return {
    id: ACTION_IDS.LEARN_FROM,
    notion,
    people,
    resources,
    suggestedActions: [...suggestedActions],
    ...(exploreError ? { exploreError } : {})
  }
}

export default learnFrom
