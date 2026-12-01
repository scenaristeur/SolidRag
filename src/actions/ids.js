/**
 * Identifiants stables des actions disponibles dans l'interface.
 *
 * Ces verbes ne sont pas des modules étanches : une action peut en composer
 * d'autres. Les identifiants sont centralisés ici pour éviter les imports
 * circulaires entre le registre et les actions.
 */
export const ACTION_IDS = Object.freeze({
  PUBLISH: 'publish',
  REFLECT: 'reflect',
  DISCUSS: 'discuss',
  FIND_PERSON: 'findPerson',
  LEARN_FROM: 'learnFrom',
  EXPLORE_TOPIC: 'exploreTopic',
  BRAINSTORM: 'brainstorm',
  REVEAL: 'reveal'
})

export default ACTION_IDS
