import { universalAccess } from '@inrupt/solid-client'
import { isMockMode, session } from './solid'
import i18n from '../i18n'

function t (key, params = {}) {
  return i18n.global.t(`errors.${key}`, params)
}

/**
 * Partage une ressource avec un agent (WebID) via WAC/ACP.
 * @param {string} resourceUrl
 * @param {string} webId
 * @param {object} [access]
 * @returns {Promise<object>}
 */
export async function shareResourceWithAgent (
  resourceUrl,
  webId,
  access = { read: true }
) {
  if (!resourceUrl || !webId) {
    throw new Error(t('sharingInvalid'))
  }

  if (isMockMode()) {
    return { read: true, ...access }
  }

  const result = await universalAccess.setAgentAccess(
    resourceUrl,
    webId,
    access,
    { fetch: session.fetch }
  )

  if (result === null) {
    throw new Error(t('sharingForbidden'))
  }

  return result
}

export default {
  shareResourceWithAgent
}
