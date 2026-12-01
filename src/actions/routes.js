/**
 * Association entre un verbe et la vue où il peut être accompli.
 *
 * La palette de commandes ne prétend pas exécuter l'action sans contexte : elle
 * amène l'utilisateur dans la vue adaptée, où les données du Pod sont déjà
 * disponibles. Les actions peuvent ensuite être appelées avec leur contexte.
 */
import { ACTION_IDS } from './ids'

export const ACTION_ROUTES = Object.freeze({
  [ACTION_IDS.PUBLISH]: '/pod',
  [ACTION_IDS.REFLECT]: '/pod',
  [ACTION_IDS.DISCUSS]: '/inbox',
  [ACTION_IDS.FIND_PERSON]: '/discover',
  [ACTION_IDS.LEARN_FROM]: '/discover',
  [ACTION_IDS.EXPLORE_TOPIC]: '/search',
  [ACTION_IDS.BRAINSTORM]: '/chat',
  [ACTION_IDS.REVEAL]: '/carnet'
})

/** @returns {string} Route d'un verbe, ou la route de repli. */
export function actionRoute (id, fallback = '/') {
  return ACTION_ROUTES[id] || fallback
}

/** Clé i18n du libellé-generic d'un verbe (sans interpolation de nom). */
export function actionLabelKey (id) {
  return id === ACTION_IDS.LEARN_FROM
    ? 'actions.labels.learnFromGeneric'
    : `actions.labels.${id}`
}

export default ACTION_ROUTES
