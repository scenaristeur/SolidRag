import {
  getSolidDataset,
  getThing,
  getStringNoLocale
} from '@inrupt/solid-client'
import { isMockMode, session } from './solid'
import { getWebIdDisplayName } from '../utils/webid'

const FOAF_NAME = 'http://xmlns.com/foaf/0.1/name'
const VCARD_FN = 'http://www.w3.org/2006/vcard/ns#fn'

const nameCache = new Map()

/**
 * Récupère le nom affiché d'un WebID depuis son profil Solid.
 * Essaie `foaf:name`, puis `vcard:fn`, puis un identifiant déduit de l'URL.
 * Le résultat est mis en cache.
 * @param {string} webId
 * @returns {Promise<string>}
 */
export async function fetchWebIdDisplayName (webId) {
  if (!webId) return 'Anonyme'
  if (nameCache.has(webId)) return nameCache.get(webId)

  const fallback = getWebIdDisplayName(webId)

  // En mode mock, le profil n'existe pas : on garde le nom déduit de l'URL.
  if (isMockMode()) {
    nameCache.set(webId, fallback)
    return fallback
  }

  try {
    const profile = await getSolidDataset(webId, { fetch: session.fetch })
    const profileUrl = webId.split('#')[0]
    const thing = getThing(profile, webId) || getThing(profile, profileUrl)

    const name = thing
      ? (
          getStringNoLocale(thing, FOAF_NAME) ||
          getStringNoLocale(thing, VCARD_FN)
        )
      : null

    const resolved = name || fallback
    nameCache.set(webId, resolved)
    return resolved
  } catch {
    nameCache.set(webId, fallback)
    return fallback
  }
}
