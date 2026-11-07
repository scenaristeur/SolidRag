/**
 * Transforme une erreur technique en message utilisateur compréhensible.
 *
 * Les services renvoient parfois des messages bruts (`Failed to fetch`,
 * `401 Unauthorized`, erreurs HTTP d'Albert…). On les mappe vers des messages
 * localisés, sans masquer les erreurs métier déjà explicites.
 *
 * @param {unknown} error
 * @param {(key: string, params?: object) => string} t
 * @returns {string}
 */
export function getUserFacingError (error, t) {
  const message = String(error?.message || error || '').trim()
  const lower = message.toLowerCase()

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network error') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed')
  ) {
    return t('errors.network')
  }

  if (
    lower.includes('401') ||
    lower.includes('unauthorized') ||
    lower.includes('non autorisé')
  ) {
    return t('errors.unauthorized')
  }

  if (
    lower.includes('403') ||
    lower.includes('forbidden') ||
    lower.includes('accès refusé')
  ) {
    return t('errors.forbidden')
  }

  if (
    lower.includes('404') ||
    lower.includes('not found') ||
    lower.includes('introuvable')
  ) {
    return t('errors.notFound')
  }

  if (lower.includes('409') || lower.includes('conflict')) {
    return t('errors.conflict')
  }

  if (lower.includes('albert_api_key')) {
    return t('errors.albertUnavailable')
  }

  return message || t('errors.unknown')
}

export default { getUserFacingError }
