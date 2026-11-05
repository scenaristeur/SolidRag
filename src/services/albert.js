/**
 * Service client pour l'API Albert (via le proxy Express sécurisé).
 * La clé API ne transite JAMAIS ici : elle est injectée côté serveur.
 */

const PROXY_URL = import.meta.env.VITE_ALBERT_PROXY_URL || 'http://localhost:8787'

/**
 * Recherche les extraits pertinents dans le corpus indexé (RAG).
 * @param {string} query La question posée par l'utilisateur
 * @param {object} [params] Paramètres additionnels (collection_id, top_k, ...)
 */
export async function searchAlbert(query, params = {}) {
  const res = await fetch(`${PROXY_URL}/v1/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, ...params })
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Erreur recherche (${res.status})`)
  }

  return res.json()
}

/**
 * Appelle le modèle de génération avec un contexte (RAG).
 * @param {Array} messages Messages de la conversation
 * @param {object} [options] Options (model, temperature...)
 */
export async function chatCompletion(messages, options = {}) {
  const res = await fetch(`${PROXY_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, ...options })
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Erreur génération (${res.status})`)
  }

  return res.json()
}