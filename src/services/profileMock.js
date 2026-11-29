/**
 * Profil simulé utilisé par le mode mock (VITE_SOLID_MOCK=1).
 *
 * Il permet de tester le CRUD des amis et des compétences sans écrire
 * dans un vrai profil Solid. L'état est conservé dans localStorage pour
 * survivre aux rechargements pendant un test E2E.
 */

const STORAGE_KEY = 'solid-mock-profile'

const DEFAULT_PROFILE = {
  webId: 'https://alice.example.com/profile/card#me',
  name: 'Alice',
  storage: 'https://alice.example.com/',
  knows: ['https://bob.example.com/profile/card#me'],
  skills: ['Solid', 'Accessibilité'],
  publicKeyJwk: null
}

function cloneProfile (profile) {
  return {
    ...profile,
    knows: [...(profile.knows || [])],
    skills: [...(profile.skills || [])]
  }
}

function readProfile () {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      return cloneProfile({ ...DEFAULT_PROFILE, ...parsed })
    }
  } catch {
    // localStorage indisponible : on retombe sur le profil par défaut.
  }
  return cloneProfile(DEFAULT_PROFILE)
}

function writeProfile (profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
  } catch {
    // localStorage indisponible : l'état reste en mémoire via le retour.
  }
  return profile
}

/**
 * Retourne le profil mock courant.
 * @returns {{ webId: string, name: string, storage: string, knows: string[], skills: string[] }}
 */
export function getMockProfile () {
  return readProfile()
}

/**
 * Met à jour le profil mock.
 * @param {(profile: object) => object} updater
 * @returns {object} nouveau profil.
 */
export function updateMockProfile (updater) {
  const current = readProfile()
  const next = cloneProfile(updater(cloneProfile(current)) || current)
  return writeProfile(next)
}

/**
 * Réinitialise le profil mock (utile aux tests).
 */
export function resetMockProfile () {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Rien à nettoyer.
  }
}

export default {
  getMockProfile,
  updateMockProfile,
  resetMockProfile
}
