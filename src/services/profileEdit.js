import {
  addStringNoLocale,
  addUrl,
  createThing,
  getSolidDataset,
  getThing,
  getUrlAll,
  removeStringNoLocale,
  removeThing,
  removeUrl,
  saveSolidDatasetAt,
  setStringNoLocale,
  setThing
} from '@inrupt/solid-client'
import i18n from '../i18n'
import {
  clearProfileCache,
  FOAF_KNOWS,
  readSkillEntries,
  SCHEMA_NAME,
  SCHEMA_SKILLS,
  SEC_PUBLIC_KEY_JWK,
  SKILL_PREDICATES,
  SOLID_PUBLIC_ID
} from './profile'
import { getMockProfile, updateMockProfile } from './profileMock'
import { isMockMode, session } from './solid'

function t (key, params = {}) {
  return i18n.global.t(`errors.${key}`, params)
}

function profileFetch (url, options = {}) {
  return session.fetch(url, { ...options, cache: 'no-store' })
}

function statusOf (error) {
  return error?.statusCode || error?.status || error?.response?.status
}

function isConflict (error) {
  return [409, 412].includes(statusOf(error))
}

function normalizeFriendWebId (value, ownWebId) {
  const trimmed = String(value || '').trim()
  let parsed

  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error(t('invalidWebId'))
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(t('invalidWebId'))
  }
  if (trimmed === ownWebId) {
    throw new Error(t('cannotAddSelf'))
  }

  return trimmed
}

function newSkillIds (webId) {
  const documentUrl = webId.split('#')[0]
  const id = globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return {
    skillUrl: `${documentUrl}#skill-${id}`,
    publicId: `skill:${id}`
  }
}

/**
 * Met à jour le document de profil en conservant les autres triplets.
 * Réessaie une fois en cas de conflit d'écriture (ETag obsolète).
 *
 * @param {string} webId
 * @param {(dataset: object, thing: object) => object} mutate
 */
async function updateProfile (webId, mutate) {
  const documentUrl = webId.split('#')[0]
  let lastError

  for (let attempt = 0; attempt < 2; attempt++) {
    let dataset
    try {
      dataset = await getSolidDataset(documentUrl, { fetch: profileFetch })
    } catch (error) {
      throw new Error(t('profileReadFailed', {
        error: error?.message || String(error)
      }))
    }

    const thing = getThing(dataset, webId) || getThing(dataset, documentUrl)
    if (!thing) {
      throw new Error(t('profileNotFound'))
    }

    const updatedDataset = mutate(dataset, thing)

    try {
      await saveSolidDatasetAt(documentUrl, updatedDataset, {
        fetch: profileFetch
      })
      clearProfileCache()
      return
    } catch (error) {
      lastError = error
      if (attempt === 0 && isConflict(error)) continue
      throw new Error(t('profileWriteFailed', {
        error: error?.message || String(error)
      }))
    }
  }

  throw new Error(t('profileWriteFailed', {
    error: lastError?.message || String(lastError)
  }))
}

/**
 * Ajoute un ami (`foaf:knows`) au profil WebID.
 * @param {string} webId WebID de l'utilisateur.
 * @param {string} friendWebId WebID de l'ami.
 * @returns {Promise<string>} WebID ajouté.
 */
export async function addFriendToProfile (webId, friendWebId) {
  const friend = normalizeFriendWebId(friendWebId, webId)

  if (isMockMode()) {
    if (getMockProfile().knows.includes(friend)) {
      throw new Error(t('friendExists'))
    }
    updateMockProfile((profile) => ({
      ...profile,
      knows: [...profile.knows, friend]
    }))
    clearProfileCache()
    return friend
  }

  await updateProfile(webId, (dataset, thing) => {
    if (getUrlAll(thing, FOAF_KNOWS).includes(friend)) {
      throw new Error(t('friendExists'))
    }
    return setThing(dataset, addUrl(thing, FOAF_KNOWS, friend))
  })

  return friend
}

/**
 * Retire un ami (`foaf:knows`) du profil WebID.
 * @param {string} webId
 * @param {string} friendWebId
 */
export async function removeFriendFromProfile (webId, friendWebId) {
  const friend = String(friendWebId || '').trim()
  if (!friend) throw new Error(t('invalidWebId'))

  if (isMockMode()) {
    updateMockProfile((profile) => ({
      ...profile,
      knows: profile.knows.filter((item) => item !== friend)
    }))
    clearProfileCache()
    return
  }

  await updateProfile(webId, (dataset, thing) => {
    if (!getUrlAll(thing, FOAF_KNOWS).includes(friend)) return dataset
    return setThing(dataset, removeUrl(thing, FOAF_KNOWS, friend))
  })
}

/**
 * Ajoute une compétence au profil WebID.
 * Crée un nœud `<profil>#skill-<uuid>` avec `schema:name`, puis le relie
 * au WebID via `schema:skills`.
 *
 * @param {string} webId
 * @param {string} name
 * @returns {Promise<string>} nom ajouté.
 */
export async function addSkillToProfile (webId, name) {
  const skillName = String(name || '').trim()
  if (!skillName) throw new Error(t('skillRequired'))

  if (isMockMode()) {
    const profile = getMockProfile()
    if (profile.skills.some(
      (skill) => skill.toLowerCase() === skillName.toLowerCase()
    )) {
      throw new Error(t('skillExists'))
    }
    updateMockProfile((current) => ({
      ...current,
      skills: [...current.skills, skillName]
    }))
    clearProfileCache()
    return skillName
  }

  await updateProfile(webId, (dataset, thing) => {
    const existing = readSkillEntries(dataset, thing)
    if (existing.some(
      (entry) => entry.name.toLowerCase() === skillName.toLowerCase()
    )) {
      throw new Error(t('skillExists'))
    }

    const { skillUrl, publicId } = newSkillIds(webId)
    const skillThing = addUrl(
      createThing({ url: skillUrl }),
      SOLID_PUBLIC_ID,
      publicId
    )
    const publicIdThing = setStringNoLocale(
      createThing({ url: publicId }),
      SCHEMA_NAME,
      skillName
    )
    const updatedThing = addUrl(thing, SCHEMA_SKILLS, skillUrl)

    return setThing(
      setThing(setThing(dataset, skillThing), publicIdThing),
      updatedThing
    )
  })

  return skillName
}

/**
 * Retire une compétence du profil WebID.
 * Gère les valeurs littérales et les nœuds référencés.
 * @param {string} webId
 * @param {string} name
 */
export async function removeSkillFromProfile (webId, name) {
  const skillName = String(name || '').trim()
  if (!skillName) throw new Error(t('skillRequired'))

  if (isMockMode()) {
    updateMockProfile((profile) => ({
      ...profile,
      skills: profile.skills.filter(
        (skill) => skill.toLowerCase() !== skillName.toLowerCase()
      )
    }))
    clearProfileCache()
    return
  }

  await updateProfile(webId, (dataset, thing) => {
    const entries = readSkillEntries(dataset, thing).filter(
      (entry) => entry.name.toLowerCase() === skillName.toLowerCase()
    )

    let updatedDataset = dataset
    let updatedThing = thing

    for (const entry of entries) {
      if (entry.literal) {
        updatedThing = removeStringNoLocale(
          updatedThing,
          entry.predicate,
          entry.name
        )
        continue
      }

      if (!entry.ref) continue

      for (const predicate of SKILL_PREDICATES) {
        updatedThing = removeUrl(updatedThing, predicate, entry.ref)
      }
      updatedDataset = removeThing(updatedDataset, entry.ref)
      if (
        entry.publicIdType === 'NamedNode' &&
        entry.publicId?.startsWith('skill:')
      ) {
        updatedDataset = removeThing(updatedDataset, entry.publicId)
      }
    }

    return setThing(updatedDataset, updatedThing)
  })
}

/**
 * Renomme une compétence du profil WebID.
 * Met à jour le nom directement sur le nœud de compétence ; les valeurs
 * littérales sont remplacées par la nouvelle valeur.
 *
 * @param {string} webId
 * @param {string} oldName
 * @param {string} newName
 * @returns {Promise<string>} nouveau nom.
 */
export async function renameSkillInProfile (webId, oldName, newName) {
  const from = String(oldName || '').trim()
  const to = String(newName || '').trim()
  if (!from || !to) throw new Error(t('skillRequired'))
  if (from.toLowerCase() === to.toLowerCase()) return to

  if (isMockMode()) {
    const profile = getMockProfile()
    if (!profile.skills.some(
      (skill) => skill.toLowerCase() === from.toLowerCase()
    )) {
      throw new Error(t('skillNotFound'))
    }
    if (profile.skills.some(
      (skill) => skill.toLowerCase() === to.toLowerCase()
    )) {
      throw new Error(t('skillExists'))
    }
    updateMockProfile((current) => ({
      ...current,
      skills: current.skills.map((skill) =>
        skill.toLowerCase() === from.toLowerCase() ? to : skill
      )
    }))
    clearProfileCache()
    return to
  }

  await updateProfile(webId, (dataset, thing) => {
    const entries = readSkillEntries(dataset, thing)
    const matching = entries.filter(
      (entry) => entry.name.toLowerCase() === from.toLowerCase()
    )
    if (matching.length === 0) {
      throw new Error(t('skillNotFound'))
    }
    if (entries.some(
      (entry) => entry.name.toLowerCase() === to.toLowerCase()
    )) {
      throw new Error(t('skillExists'))
    }

    let updatedDataset = dataset
    let updatedThing = thing

    for (const entry of matching) {
      if (entry.literal) {
        updatedThing = removeStringNoLocale(
          updatedThing,
          entry.predicate,
          entry.name
        )
        updatedThing = addStringNoLocale(
          updatedThing,
          entry.predicate,
          to
        )
        continue
      }

      if (!entry.ref) continue

      if (entry.publicId && entry.publicIdType === 'NamedNode') {
        const publicIdThing = getThing(updatedDataset, entry.publicId) ||
          createThing({ url: entry.publicId })
        updatedDataset = setThing(
          updatedDataset,
          setStringNoLocale(publicIdThing, SCHEMA_NAME, to)
        )
      } else {
        const skillThing = getThing(updatedDataset, entry.ref) ||
          createThing({ url: entry.ref })
        updatedDataset = setThing(
          updatedDataset,
          setStringNoLocale(skillThing, SCHEMA_NAME, to)
        )
      }
    }

    return setThing(updatedDataset, updatedThing)
  })

  return to
}

/**
 * Publie la clé publique de signature des messages dans le profil WebID.
 * La clé est stockée sous forme de JWK sérialisé ; les autres triplets du
 * profil sont conservés.
 *
 * @param {string} webId
 * @param {object} jwk JWK public (kty, crv, x, y).
 * @returns {Promise<object>} clé publique publiée.
 */
export async function setPublicKeyInProfile (webId, jwk) {
  if (!webId || !jwk?.x || !jwk?.y) {
    throw new Error(t('signatureInvalidKey'))
  }

  const published = {
    kty: jwk.kty || 'EC',
    crv: jwk.crv || 'P-256',
    x: jwk.x,
    y: jwk.y
  }
  const serialized = JSON.stringify(published)

  if (isMockMode()) {
    updateMockProfile((profile) => ({ ...profile, publicKeyJwk: published }))
    clearProfileCache()
    return published
  }

  await updateProfile(webId, (dataset, thing) => {
    return setThing(
      dataset,
      setStringNoLocale(thing, SEC_PUBLIC_KEY_JWK, serialized)
    )
  })
  return published
}

export default {
  addFriendToProfile,
  removeFriendFromProfile,
  addSkillToProfile,
  renameSkillInProfile,
  removeSkillFromProfile,
  setPublicKeyInProfile
}
