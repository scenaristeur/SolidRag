import {
  getSolidDataset,
  getThing,
  getStringNoLocale,
  getUrlAll
} from '@inrupt/solid-client'
import { isMockMode, publicFetch, session } from './solid'
import { getWebIdDisplayName } from '../utils/webid'

const FOAF_NAME = 'http://xmlns.com/foaf/0.1/name'
const VCARD_FN = 'http://www.w3.org/2006/vcard/ns#fn'
const NS_SOLID = 'http://www.w3.org/ns/solid/terms#'
const NS_PIM_SPACE = 'http://www.w3.org/ns/pim/space#'

export const FOAF_KNOWS = 'http://xmlns.com/foaf/0.1/knows'

const PROFILE_CACHE_TTL_MS = 5 * 60 * 1000
const profileCache = new Map()

/**
 * Vide le cache des profils (utile aux tests et après une déconnexion).
 */
export function clearProfileCache () {
  profileCache.clear()
}

function freshFetch (url, options = {}) {
  return session.fetch(url, { ...options, cache: 'no-store' })
}

function normalizeStorageUrl (url) {
  if (!url) return ''
  return url.endsWith('/') ? url : `${url}/`
}

/**
 * Lit le profil public d'un WebID : nom, stockage du Pod et amis déclarés
 * avec `foaf:knows`.
 *
 * Le résultat est mis en cache quelques minutes pour éviter de refetcher
 * plusieurs fois le même profil lors d'une découverte. `force` contourne
 * le cache (utile pour le profil de l'utilisateur courant).
 *
 * @param {string} webId
 * @param {{ force?: boolean, public?: boolean }} [options]
 * @returns {Promise<{ webId: string, name: string, storage: string, knows: string[] } | null>}
 */
export async function fetchWebIdProfile (webId, { force = false, public: usePublic = false } = {}) {
  if (!webId) return null

  if (!force) {
    const cached = profileCache.get(webId)
    if (cached && Date.now() - cached.timestamp < PROFILE_CACHE_TTL_MS) {
      return cached.profile
    }
  }

  const profileUrl = webId.split('#')[0]
  const dataset = await getSolidDataset(webId, {
    fetch: usePublic ? publicFetch : freshFetch
  })
  const thing = getThing(dataset, webId) || getThing(dataset, profileUrl)

  const profile = thing
    ? {
        webId,
        name:
          getStringNoLocale(thing, FOAF_NAME) ||
          getStringNoLocale(thing, VCARD_FN) ||
          '',
        storage: normalizeStorageUrl(
          getUrlAll(thing, `${NS_SOLID}storage`)[0] ||
          getUrlAll(thing, `${NS_PIM_SPACE}storage`)[0] ||
          getUrlAll(thing, `${NS_PIM_SPACE}space`)[0] ||
          ''
        ),
        knows: getUrlAll(thing, FOAF_KNOWS)
      }
    : { webId, name: '', storage: '', knows: [] }

  profileCache.set(webId, { profile, timestamp: Date.now() })
  return profile
}

/**
 * Récupère le nom affiché d'un WebID depuis son profil Solid.
 * Essaie `foaf:name`, puis `vcard:fn`, puis un identifiant déduit de l'URL.
 * @param {string} webId
 * @returns {Promise<string>}
 */
export async function fetchWebIdDisplayName (webId) {
  if (!webId) return 'Anonyme'

  const fallback = getWebIdDisplayName(webId)

  // En mode mock, le profil n'existe pas : on garde le nom déduit de l'URL.
  if (isMockMode()) {
    return fallback
  }

  try {
    const profile = await fetchWebIdProfile(webId, { public: true })
    return profile?.name || fallback
  } catch {
    return fallback
  }
}
