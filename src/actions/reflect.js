/**
 * Action « réfléchir » : conserve une pensée sur le Pod sans la publier dans
 * l'index de recherche. C'est une publication privée (ou du moins non
 * indexée), pas une simple note locale : l'information reste au même endroit
 * que les autres ressources de l'utilisateur.
 */
import { publishResource } from './publish'

/**
 * @param {object} params
 * @param {string} [params.topic] Sujet de la réflexion.
 * @param {string} [params.title] Titre explicite (sinon dérivé du sujet).
 * @param {string} params.body Corps de la pensée.
 * @param {string} params.containerUrl Conteneur Pod de destination.
 * @param {string} params.author WebID de l'auteur.
 * @param {object} [params.dependencies] Dépendances injectées.
 * @returns {Promise<object>} Résultat de l'écriture, avec `indexed: false`.
 */
export async function reflectOn ({
  topic = '',
  title,
  body,
  containerUrl,
  author,
  dependencies = {}
}) {
  const publish = dependencies.publish || publishResource

  return publish({
    containerUrl,
    title: title || topic || 'Réflexion',
    body,
    author,
    reindex: false,
    dependencies
  })
}

export default reflectOn
