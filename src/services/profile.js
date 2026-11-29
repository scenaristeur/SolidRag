import {
  getSolidDataset,
  getThing,
  getStringNoLocale,
  getStringNoLocaleAll,
  getUrlAll,
  toRdfJsDataset
} from '@inrupt/solid-client'
import { isMockMode, publicFetch, session } from './solid'
import { getMockProfile } from './profileMock'
import { getWebIdDisplayName } from '../utils/webid'

const FOAF_NAME = 'http://xmlns.com/foaf/0.1/name'
const VCARD_FN = 'http://www.w3.org/2006/vcard/ns#fn'
const NS_SOLID = 'http://www.w3.org/ns/solid/terms#'
const NS_PIM_SPACE = 'http://www.w3.org/ns/pim/space#'

export const FOAF_KNOWS = 'http://xmlns.com/foaf/0.1/knows'
export const SCHEMA_NAME = 'http://schema.org/name'
export const SCHEMA_SKILLS = 'http://schema.org/skills'
export const SCHEMA_KNOWS_ABOUT = 'http://schema.org/knowsAbout'
export const SOLID_PUBLIC_ID = `${NS_SOLID}publicId`
export const SEC_PUBLIC_KEY_JWK = 'https://w3id.org/security#publicKeyJwk'

export const SKILL_PREDICATES = [SCHEMA_SKILLS, SCHEMA_KNOWS_ABOUT]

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
 * Lit la clé publique de signature des messages, publiée dans le profil sous
 * forme de JWK sérialisé. Les profils qui n'en ont pas restent null.
 */
export function readPublicKeyJwk (thing) {
  if (!thing) return null
  const raw = getStringNoLocale(thing, SEC_PUBLIC_KEY_JWK)
  if (!raw) return null
  try {
    const jwk = JSON.parse(raw)
    if (!jwk || typeof jwk !== 'object' || !jwk.x || !jwk.y) return null
    return jwk
  } catch {
    return null
  }
}

function literalNameFromSubject (rdfDataset, subjectValue) {
  for (const quad of rdfDataset) {
    if (
      quad.subject.value === subjectValue &&
      quad.predicate.value === SCHEMA_NAME
    ) {
      return quad.object.value
    }
  }
  return ''
}

function resolveSkillEntry (dataset, rdfDataset, ref) {
  const skillThing = getThing(dataset, ref)
  const directName = skillThing
    ? getStringNoLocale(skillThing, SCHEMA_NAME)
    : ''
  if (directName) {
    return { name: directName, publicId: '', publicIdType: '' }
  }

  for (const quad of rdfDataset) {
    if (
      quad.subject.value !== ref ||
      quad.predicate.value !== SOLID_PUBLIC_ID
    ) {
      continue
    }

    if (quad.object.termType === 'NamedNode') {
      const target = getThing(dataset, quad.object.value)
      const name = target ? getStringNoLocale(target, SCHEMA_NAME) : ''
      if (name) {
        return {
          name,
          publicId: quad.object.value,
          publicIdType: 'NamedNode'
        }
      }
    } else {
      const name = literalNameFromSubject(rdfDataset, quad.object.value)
      if (name) {
        return {
          name,
          publicId: quad.object.value,
          publicIdType: 'BlankNode'
        }
      }
    }
  }

  return null
}

/**
 * Extrait les compétences détaillées d'un profil.
 * Chaque entrée conserve le prédicat et la référence du nœud, nécessaires
 * pour retirer proprement une compétence.
 *
 * @param {object} dataset SolidDataset du profil.
 * @param {object} thing Sujet WebID.
 * @returns {Array<{ name: string, ref: string, predicate: string, literal: boolean, publicId: string, publicIdType: string }>}
 */
export function readSkillEntries (dataset, thing) {
  const entries = []

  for (const predicate of SKILL_PREDICATES) {
    for (const name of getStringNoLocaleAll(thing, predicate)) {
      const trimmed = String(name).trim()
      if (trimmed) {
        entries.push({
          name: trimmed,
          ref: '',
          predicate,
          literal: true,
          publicId: '',
          publicIdType: ''
        })
      }
    }

    const refs = [...new Set(getUrlAll(thing, predicate))]
    if (refs.length === 0) continue

    const rdfDataset = toRdfJsDataset(dataset)
    for (const ref of refs) {
      const resolved = resolveSkillEntry(dataset, rdfDataset, ref)
      if (resolved?.name) {
        entries.push({
          name: String(resolved.name).trim(),
          ref,
          predicate,
          literal: false,
          publicId: resolved.publicId,
          publicIdType: resolved.publicIdType
        })
      }
    }
  }

  return entries
}

/**
 * Extrait les noms de compétences uniques d'un profil.
 * @param {object} dataset
 * @param {object} thing
 * @returns {string[]}
 */
export function readSkills (dataset, thing) {
  return [...new Set(readSkillEntries(dataset, thing).map((entry) => entry.name))]
}

/**
 * Lit le profil public d'un WebID : nom, stockage du Pod, amis déclarés
 * avec `foaf:knows` et compétences.
 *
 * Le résultat est mis en cache quelques minutes pour éviter de refetcher
 * plusieurs fois le même profil lors d'une découverte. `force` contourne
 * le cache (utile pour le profil de l'utilisateur courant).
 *
 * @param {string} webId
 * @param {{ force?: boolean, public?: boolean, cache?: boolean }} [options]
 * @returns {Promise<{ webId: string, name: string, storage: string, knows: string[], skills: string[], skillEntries: Array } | null>}
 */
export async function fetchWebIdProfile (webId, {
  force = false,
  public: usePublic = false,
  cache = true
} = {}) {
  if (!webId) return null

  if (isMockMode()) {
    const mock = getMockProfile()
    return {
      ...mock,
      publicKeyJwk: mock.publicKeyJwk || null,
      skillEntries: (mock.skills || []).map((name) => ({
        name,
        ref: '',
        predicate: SCHEMA_SKILLS,
        literal: true,
        publicId: '',
        publicIdType: ''
      }))
    }
  }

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

  const skillEntries = thing ? readSkillEntries(dataset, thing) : []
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
        knows: getUrlAll(thing, FOAF_KNOWS),
        skills: [...new Set(skillEntries.map((entry) => entry.name))],
        publicKeyJwk: readPublicKeyJwk(thing),
        skillEntries
      }
    : {
        webId,
        name: '',
        storage: '',
        knows: [],
        skills: [],
        publicKeyJwk: null,
        skillEntries: []
      }

  // Une lecture publique faite uniquement pour vérifier une signature ne doit
  // pas remplacer un profil authentifié plus complet dans le cache.
  if (cache) {
    profileCache.set(webId, { profile, timestamp: Date.now() })
  }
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
