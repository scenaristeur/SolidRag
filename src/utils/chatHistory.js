/**
 * Construit l'historique envoyé au modèle de chat.
 *
 * Le message d'accueil de l'interface est purement décoratif : l'envoyer
 * comme message `assistant` pousse le modèle à considérer que la conversation
 * a déjà commencé et à répondre par un refus. On l'exclut donc explicitement.
 *
 * @param {Array<{ role: string, content: string, greeting?: boolean }>} messages
 * @returns {Array<{ role: string, content: string }>}
 */
export function buildChatHistory (messages = []) {
  return messages
    .filter((message) => message && !message.greeting && message.content)
    .map((message) => ({
      role: message.role,
      content: message.content
    }))
}

export default { buildChatHistory }
