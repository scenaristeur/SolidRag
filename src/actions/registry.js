/**
 * Registre des verbes disponibles dans l'interface.
 *
 * Une action peut composer d'autres actions : le registre ne cherche pas à
 * isoler les unes des autres, il garantit seulement une direction de
 * dépendance claire (UI → actions → services). Le registre expose aussi les
 * verbes adaptés au contexte (ressource, personne, sujet).
 */
import { ACTION_IDS } from './ids'
import { publishResource } from './publish'
import { reflectOn } from './reflect'
import { discussResource } from './discuss'
import { findPerson } from './findPerson'
import { learnFrom } from './learnFrom'
import { exploreTopic } from './exploreTopic'
import { brainstorm } from './brainstorm'
import { revealPossibilities } from './reveal'

export const ACTIONS = Object.freeze({
  [ACTION_IDS.PUBLISH]: {
    id: ACTION_IDS.PUBLISH,
    labelKey: 'actions.labels.publish',
    descriptionKey: 'actions.descriptions.publish',
    contexts: ['resource', 'topic'],
    run: publishResource
  },
  [ACTION_IDS.REFLECT]: {
    id: ACTION_IDS.REFLECT,
    labelKey: 'actions.labels.reflect',
    descriptionKey: 'actions.descriptions.reflect',
    contexts: ['resource', 'topic'],
    run: reflectOn
  },
  [ACTION_IDS.DISCUSS]: {
    id: ACTION_IDS.DISCUSS,
    labelKey: 'actions.labels.discuss',
    descriptionKey: 'actions.descriptions.discuss',
    contexts: ['resource', 'person', 'topic'],
    run: discussResource
  },
  [ACTION_IDS.FIND_PERSON]: {
    id: ACTION_IDS.FIND_PERSON,
    labelKey: 'actions.labels.findPerson',
    descriptionKey: 'actions.descriptions.findPerson',
    contexts: ['topic', 'person'],
    run: findPerson
  },
  [ACTION_IDS.LEARN_FROM]: {
    id: ACTION_IDS.LEARN_FROM,
    labelKey: 'actions.labels.learnFrom',
    descriptionKey: 'actions.descriptions.learnFrom',
    contexts: ['person', 'topic', 'resource'],
    run: learnFrom
  },
  [ACTION_IDS.EXPLORE_TOPIC]: {
    id: ACTION_IDS.EXPLORE_TOPIC,
    labelKey: 'actions.labels.exploreTopic',
    descriptionKey: 'actions.descriptions.exploreTopic',
    contexts: ['topic', 'resource'],
    run: exploreTopic
  },
  [ACTION_IDS.BRAINSTORM]: {
    id: ACTION_IDS.BRAINSTORM,
    labelKey: 'actions.labels.brainstorm',
    descriptionKey: 'actions.descriptions.brainstorm',
    contexts: ['topic', 'resource'],
    run: brainstorm
  },
  [ACTION_IDS.REVEAL]: {
    id: ACTION_IDS.REVEAL,
    labelKey: 'actions.labels.reveal',
    descriptionKey: 'actions.descriptions.reveal',
    contexts: ['topic'],
    run: revealPossibilities
  }
})

export const IMPLEMENTED_ACTION_IDS = Object.values(ACTION_IDS).filter(
  (id) => !ACTIONS[id]?.planned
)

/**
 * Détermine les verbes utilisables pour un contexte donné.
 * @param {object} context `{ type, resource, person, topic, people, resources }`.
 * @returns {string[]} Identifiants d'actions implantées.
 */
export function availableActionIds (context = {}) {
  const type = context.type ||
    (context.resource ? 'resource' : context.person ? 'person' : 'topic')
  const resources = context.resources || []
  const people = context.people || []
  const ids = new Set()

  if (type === 'resource' || type === 'topic') {
    ids.add(ACTION_IDS.PUBLISH)
    ids.add(ACTION_IDS.REFLECT)
    ids.add(ACTION_IDS.EXPLORE_TOPIC)
  }

  if (
    type === 'person' || context.person?.webId ||
    context.resource?.author ||
    resources.some((resource) => resource.author)
  ) {
    ids.add(ACTION_IDS.DISCUSS)
    ids.add(ACTION_IDS.LEARN_FROM)
  }

  if (type === 'topic' || type === 'person' || people.length > 0) {
    ids.add(ACTION_IDS.FIND_PERSON)
    ids.add(ACTION_IDS.LEARN_FROM)
  }

  if (type === 'topic') {
    ids.add(ACTION_IDS.REVEAL)
  }

  if (type === 'topic' && resources.length > 0) {
    ids.add(ACTION_IDS.BRAINSTORM)
  }

  return [...ids].filter((id) => IMPLEMENTED_ACTION_IDS.includes(id))
}

/** Retourne la fiche d'une action, ou `null` si l'identifiant est inconnu. */
export function getAction (id) {
  return ACTIONS[id] || null
}

/**
 * Exécute une action par son identifiant.
 * @param {string} id
 * @param {object} payload Paramètres de l'action.
 * @returns {Promise<*>}
 */
export async function runAction (id, payload = {}) {
  const action = getAction(id)
  if (!action) throw new Error(`Action inconnue : ${id}`)
  if (!action.run) throw new Error(`Action non implémentée : ${id}`)
  return action.run(payload)
}

export default ACTIONS
