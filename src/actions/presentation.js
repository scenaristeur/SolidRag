/**
 * Présentation commune des verbes.
 *
 * La palette de commandes et la page d'accueil doivent afficher exactement la
 * même liste : c'est le cœur du système, il ne doit pas y avoir deux sources
 * de vérité pour les libellés, descriptions ou destinations.
 */
import { ACTIONS, IMPLEMENTED_ACTION_IDS } from './registry'
import { actionLabelKey, actionRoute } from './routes'

/** Icônes purement décoratives, indépendantes de la langue. */
export const ACTION_ICONS = Object.freeze({
  publish: '✍️',
  reflect: '💭',
  discuss: '💬',
  findPerson: '🧭',
  learnFrom: '🎓',
  exploreTopic: '🔎',
  brainstorm: '✨',
  reveal: '🌱'
})

/**
 * Construit les éléments affichables avec une fonction de traduction injectée.
 * @param {Function} translate Fonction `$t` (déjà liée au composant).
 * @returns {Array<{id: string, label: string, description: string, icon: string, route: string}>}
 */
export function actionItems (translate) {
  if (typeof translate !== 'function') throw new Error('translate requis')

  return IMPLEMENTED_ACTION_IDS.map((id) => ({
    id,
    label: translate(actionLabelKey(id)),
    description: translate(ACTIONS[id].descriptionKey),
    icon: ACTION_ICONS[id] || '✨',
    route: actionRoute(id)
  }))
}

/** Filtre les verbes sur leur libellé et leur description. */
export function filterActionItems (items = [], query = '') {
  const needle = String(query || '').trim().toLocaleLowerCase()
  if (!needle) return items

  return items.filter((item) =>
    `${item.label} ${item.description}`.toLocaleLowerCase().includes(needle)
  )
}
