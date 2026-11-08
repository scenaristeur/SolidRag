import { fetchWebIdProfile } from './profile'
import { isMockMode, listContainer, readFileInPod } from './solid'
import { parseNeedCollectionMarkdown } from './document'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'

export const MAX_FRIENDS = 50
export const MAX_RESOURCES_PER_FRIEND = 100

const NEEDS_FILENAME = 'needs.md'
const IGNORED_PUBLIC_FILES = new Set([
  NEEDS_FILENAME,
  'needs.json'
])

/**
 * Ami simulé pour les tests E2E et le mode mock.
 * Ses fichiers publics sont définis dans `src/services/solid.js`.
 */
const MOCK_FRIENDS = [
  {
    webId: 'https://bob.example.com/profile/card#me',
    name: 'Bob Martin',
    podRoot: 'https://bob.example.com/',
    publicUrl: 'https://bob.example.com/public/'
  }
]

function podBase (url) {
  if (!url) return ''
  return url.endsWith('/') ? url : `${url}/`
}

function withFriendUrls (friend) {
  const publicUrl = friend.publicUrl
    ? podBase(friend.publicUrl)
    : friend.podRoot
      ? `${podBase(friend.podRoot)}public/`
      : ''
  return {
    ...friend,
    profileUrl: friend.profileUrl || getWebIdProfileUrl(friend.webId),
    podRoot: friend.podRoot ? podBase(friend.podRoot) : '',
    publicUrl,
    needsUrl: publicUrl ? `${publicUrl}${NEEDS_FILENAME}` : ''
  }
}

function resourceStatus (error) {
  return error?.statusCode || error?.status || error?.response?.status
}

function isMissingResource (error) {
  return [401, 403, 404, 410].includes(resourceStatus(error))
}

function friendLabel (friend) {
  return friend.name || getWebIdDisplayName(friend.webId)
}

function isPublicResourceFile (item) {
  if (!item || item.isContainer) return false
  const name = String(item.name || '').toLowerCase()
  if (!name || name.startsWith('.')) return false
  if (name.endsWith('.acl') || name.endsWith('.meta')) return false
  return !IGNORED_PUBLIC_FILES.has(name)
}

/**
 * Transforme le Markdown `public/needs.md` d'un ami en besoins affichables.
 * Chaque besoin porte l'URL de sa source pour le visualiseur et le chat.
 *
 * @param {string} markdown
 * @param {object} friend
 * @returns {Array}
 */
export function normalizeFriendNeeds (markdown, friend) {
  const needsUrl = friend.needsUrl || withFriendUrls(friend).needsUrl
  const sourceName = friendLabel(friend)

  return parseNeedCollectionMarkdown(markdown).map((need, index) => {
    const id = need.id || `${friend.webId}-${index}`
    return {
      ...need,
      id,
      author: need.author || friend.webId,
      authorName: need.authorName || sourceName,
      shared: true,
      sourceWebId: friend.webId,
      sourceName,
      sourceUrl: needsUrl,
      uri: needsUrl
        ? `${needsUrl}#need-${encodeURIComponent(String(id))}`
        : ''
    }
  })
}

/**
 * Ne garde que les fichiers publics utiles et attache leur provenance.
 * `needs.md` est exclu : il est déjà présenté dans la section des besoins.
 *
 * @param {Array} items
 * @param {object} friend
 * @returns {Array}
 */
export function normalizeFriendResources (items = [], friend) {
  const sourceName = friendLabel(friend)

  return items
    .filter(isPublicResourceFile)
    .slice(0, MAX_RESOURCES_PER_FRIEND)
    .map((item) => ({
      ...item,
      author: friend.webId,
      authorName: sourceName,
      sourceWebId: friend.webId,
      sourceName,
      sourceUrl: friend.publicUrl || ''
    }))
}

/**
 * Déduplique les besoins découverts chez plusieurs amis.
 * @param {Array} needs
 * @returns {Array}
 */
export function dedupeNeeds (needs = []) {
  const seen = new Set()
  return needs.filter((need) => {
    const key = [
      need.sourceWebId || '',
      need.author || '',
      need.id || '',
      need.text || ''
    ].join('|')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Déduplique les ressources par URL publique.
 * @param {Array} resources
 * @returns {Array}
 */
export function dedupeResources (resources = []) {
  const seen = new Set()
  return resources.filter((resource) => {
    if (!resource?.url || seen.has(resource.url)) return false
    seen.add(resource.url)
    return true
  })
}

/**
 * Charge les amis déclarés avec `foaf:knows` dans le profil de l'utilisateur,
 * puis résout le stockage de leur Pod.
 *
 * @param {string} webId WebID de l'utilisateur courant.
 * @returns {Promise<Array>}
 */
export async function loadFriends (webId) {
  if (isMockMode()) {
    return MOCK_FRIENDS.map(withFriendUrls)
  }

  if (!webId) {
    throw new Error('WebID manquant pour charger les amis.')
  }

  const profile = await fetchWebIdProfile(webId, { force: true })
  const knows = [...new Set(profile?.knows || [])]
    .filter((friendWebId) =>
      /^https?:\/\//i.test(friendWebId) && friendWebId !== webId
    )
    .slice(0, MAX_FRIENDS)

  return Promise.all(knows.map(async (friendWebId) => {
    const fallbackName = getWebIdDisplayName(friendWebId)
    const profileUrl = getWebIdProfileUrl(friendWebId)

    try {
      const friendProfile = await fetchWebIdProfile(friendWebId, { public: true })
      const name = friendProfile?.name || fallbackName

      if (!friendProfile?.storage) {
        return {
          webId: friendWebId,
          name,
          profileUrl,
          podRoot: '',
          publicUrl: '',
          needsUrl: '',
          error: '',
          errorCode: 'no-storage'
        }
      }

      return withFriendUrls({
        webId: friendWebId,
        name,
        profileUrl,
        podRoot: friendProfile.storage,
        error: '',
        errorCode: ''
      })
    } catch (error) {
      return {
        webId: friendWebId,
        name: fallbackName,
        profileUrl,
        podRoot: '',
        publicUrl: '',
        needsUrl: '',
        error: error?.message || String(error),
        errorCode: 'unreachable'
      }
    }
  }))
}

/**
 * Charge les besoins et ressources publiques de chaque ami.
 *
 * Seul le conteneur `public/` est lu. Un fichier absent ou protégé est ignoré
 * silencieusement ; une erreur réseau est conservée pour l'affichage.
 *
 * @param {string} webId WebID de l'utilisateur courant.
 * @returns {Promise<{ friends: Array, needs: Array, resources: Array, loadedAt: string }>}
 */
export async function loadFriendDiscovery (webId) {
  const friends = await loadFriends(webId)

  const detailedFriends = await Promise.all(friends.map(async (friend) => {
    if (friend.error || !friend.publicUrl) {
      return {
        ...friend,
        needs: [],
        resources: [],
        needsError: '',
        resourcesError: ''
      }
    }

    const [needsResult, resourcesResult] = await Promise.allSettled([
      readFileInPod(friend.needsUrl, { public: true })
        .then((content) => normalizeFriendNeeds(content, friend)),
      listContainer(friend.publicUrl, { public: true })
        .then((items) => normalizeFriendResources(items, friend))
    ])

    return {
      ...friend,
      needs: needsResult.status === 'fulfilled' ? needsResult.value : [],
      resources: resourcesResult.status === 'fulfilled'
        ? resourcesResult.value
        : [],
      needsError:
        needsResult.status === 'rejected' && !isMissingResource(needsResult.reason)
          ? needsResult.reason?.message || String(needsResult.reason)
          : '',
      resourcesError:
        resourcesResult.status === 'rejected' &&
        !isMissingResource(resourcesResult.reason)
          ? resourcesResult.reason?.message || String(resourcesResult.reason)
          : ''
    }
  }))

  return {
    friends: detailedFriends,
    needs: dedupeNeeds(detailedFriends.flatMap((friend) => friend.needs)),
    resources: dedupeResources(
      detailedFriends.flatMap((friend) => friend.resources)
    ),
    loadedAt: new Date().toISOString()
  }
}
