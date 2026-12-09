/**
 * Messages d'erreur du proxy Worker, localisés via `Accept-Language`.
 * Même contrat que le proxy Express (`server/index.js`).
 */
export const PROXY_MESSAGES = {
  fr: {
    unauthorized: 'Non autorisé.',
    originDenied: 'Origine non autorisée.',
    tooMany: 'Trop de requêtes, réessayez plus tard.',
    messagesRequired: 'Le champ "messages" (non vide) est requis.',
    queryRequired: 'Le champ "query" est requis.',
    documentsRequired: 'Le champ "documents" (tableau non vide) est requis.',
    contentRequired: 'Le champ "content" (non vide) est requis.',
    fileNameRequired: 'Le champ "fileName" est requis.',
    invalidJson: 'Corps JSON invalide.',
    upstreamUnreachable: 'Impossible de joindre l’API Albert',
    keyMissing: 'ALBERT_API_KEY non configurée.',
    notFound: 'Route inconnue.'
  },
  en: {
    unauthorized: 'Unauthorized.',
    originDenied: 'Origin not allowed.',
    tooMany: 'Too many requests, please try again later.',
    messagesRequired: 'The "messages" field (non-empty) is required.',
    queryRequired: 'The "query" field is required.',
    documentsRequired: 'The "documents" field (non-empty array) is required.',
    contentRequired: 'The "content" field (non-empty) is required.',
    fileNameRequired: 'The "fileName" field is required.',
    invalidJson: 'Invalid JSON body.',
    upstreamUnreachable: 'Unable to reach the Albert API',
    keyMissing: 'ALBERT_API_KEY is not configured.',
    notFound: 'Unknown route.'
  }
}

export function getRequestLanguage (request) {
  const header = (request.headers.get('Accept-Language') || '').toLowerCase()
  return header.startsWith('en') ? 'en' : 'fr'
}

export function translate (request, key) {
  const language = getRequestLanguage(request)
  return PROXY_MESSAGES[language]?.[key] || PROXY_MESSAGES.fr[key] || key
}
