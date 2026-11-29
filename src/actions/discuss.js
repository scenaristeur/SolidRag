/**
 * Action « discuter » : envoie un message dans l'inbox du destinataire, lié à
 * la ressource qui a déclenché l'action. Le message est signé : l'action refuse
 * un envoi sans expéditeur connu plutôt que de produire un message non signé.
 */
import { sendInboxMessage } from '../services/inbox'
import { ACTION_IDS } from './ids'

/**
 * @param {object} params
 * @param {string} params.recipientWebId WebID du destinataire.
 * @param {string} params.senderWebId WebID de l'expéditeur connecté.
 * @param {string} [params.senderName] Nom affiché de l'expéditeur.
 * @param {string} params.body Texte du message.
 * @param {string} [params.subject] Objet (fourni par l'interface traduite).
 * @param {string} [params.resourceUrl] URI de la ressource concernée.
 * @param {string} [params.resourceTitle] Titre de la ressource concernée.
 * @param {string} [params.threadId] Fil de discussion existant.
 * @param {string} [params.inReplyTo] URI du message auquel on répond.
 * @param {object} [params.dependencies] Dépendances injectées pour les tests.
 * @returns {Promise<{id: string, url: string, recipientWebId: string, resourceUrl: string, threadId: string}>}
 */
export async function discussResource ({
  recipientWebId,
  senderWebId,
  senderName = '',
  subject = '',
  body,
  resourceUrl = '',
  resourceTitle = '',
  threadId = '',
  inReplyTo = '',
  dependencies = {}
}) {
  if (!recipientWebId) throw new Error('recipientWebId requis')
  if (!senderWebId) throw new Error('senderWebId requis')
  if (!String(body || '').trim()) throw new Error('body requis')

  const send = dependencies.sendInboxMessage || sendInboxMessage
  const url = await send({
    recipientWebId,
    subject,
    body,
    senderWebId,
    senderName,
    resourceUrl,
    resourceTitle,
    threadId,
    inReplyTo
  })

  return {
    id: ACTION_IDS.DISCUSS,
    url,
    recipientWebId,
    resourceUrl,
    threadId
  }
}

export default discussResource
