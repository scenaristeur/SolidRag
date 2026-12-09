import { fetchWebIdProfile } from './profile'
import { getMockProfile } from './profileMock'
import { isMockMode, listContainer, readFileInPod } from './solid'
import {
  parseAubergeCollectionMarkdown,
  parseNeedCollectionMarkdown
} from './document'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'

export const MAX_FRIENDS = 50
export const MAX_RESOURCES_PER_FRIEND = 100
export const MAX_PUBLIC_DEPTH = 3

const NEEDS_FILENAME = 'needs.md'
const CARNET_FILENAME = 'carnet.md'
const AUBERGES_FILENAME = 'auberges.md'
const IGNORED_PUBLIC_FILES = new Set([
  NEEDS_FILENAME,
  CARNET_FILENAME,
  AUBERGES_FILENAME,
  'needs.json'
])

/**
 * Profils simulés connus en mode mock.
 * Les fichiers publics de Bob sont définis dans `src/services/solid.js`.
 */
const MOCK_FRIEND_PROFILES = {
  'https://bob.example.com/profile/card#me': {
    name: 'Bob Martin',
    podRoot: 'https://bob.example.com/',
    publicUrl: 'https://bob.example.com/public/',
    skills: ['Solid', 'JavaScript', 'Médiation']
  }
}

function mockFriendFromWebId (webId) {
  const known = MOCK_FRIEND_PROFILES[webId]
  if (known) {
    return withFriendUrls({ webId, ...known })
  }

  let origin = ''
  try {
    origin = new URL(webId).origin
  } catch {
    origin = ''
  }

  return withFriendUrls({
    webId,
    name: getWebIdDisplayName(webId),
    podRoot: origin ? `${origin}/` : '',
    skills: []
  })
}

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
    needsUrl: publicUrl ? `${publicUrl}${NEEDS_FILENAME}` : '',
    aubergesUrl: publicUrl ? `${publicUrl}${AUBERGES_FILENAME}` : ''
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
 * Transforme le Markdown `public/auberges.md` d'un ami en contributions
 * affichables dans l'annuaire territorial.
 *
 * @param {string} markdown
 * @param {object} friend
 * @returns {Array}
 */
export function normalizeFriendAuberges (markdown, friend) {
  const aubergesUrl = friend.aubergesUrl || withFriendUrls(friend).aubergesUrl
  const sourceName = friendLabel(friend)

  return parseAubergeCollectionMarkdown(markdown).map((entry, index) => {
    const id = entry.id || `${friend.webId}-auberge-${index}`
    return {
      ...entry,
      id,
      author: entry.author || friend.webId,
      authorName: entry.authorName || sourceName,
      shared: true,
      sourceWebId: friend.webId,
      sourceName,
      sourceUrl: aubergesUrl,
      uri: aubergesUrl
        ? `${aubergesUrl}#auberge-${encodeURIComponent(String(id))}`
        : ''
    }
  })
}

/**
 * Ne garde que les fichiers publics utiles et attache leur provenance.
 * `needs.md` et `auberges.md` sont exclus : ils sont présentés dans leurs
 * vues dédiées.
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
    .map((item) => {
      const relativePath = friend.publicUrl && item.url.startsWith(friend.publicUrl)
        ? item.url.slice(friend.publicUrl.length)
        : item.name
      return {
        ...item,
        relativePath,
        author: friend.webId,
        authorName: sourceName,
        sourceWebId: friend.webId,
        sourceName,
        sourceUrl: friend.publicUrl || ''
      }
    })
}

/**
 * Parcourt récursivement le conteneur public d'un ami.
 * Les erreurs sur les sous-dossiers sont ignorées pour ne pas bloquer
 * la découverte ; une erreur à la racine remonte à l'appelant.
 *
 * @param {string} containerUrl
 * @param {number} depth
 * @param {Set<string>} visited
 * @param {Array} items
 */
async function collectPublicResourceItems (
  containerUrl,
  depth,
  visited,
  items
) {
  if (depth > MAX_PUBLIC_DEPTH || items.length >= MAX_RESOURCES_PER_FRIEND) {
    return
  }

  const normalized = containerUrl.endsWith('/')
    ? containerUrl
    : `${containerUrl}/`

  if (visited.has(normalized)) return
  visited.add(normalized)

  let children
  try {
    children = await listContainer(normalized, { public: true })
  } catch (error) {
    if (depth === 0) throw error
    return
  }

  for (const child of children) {
    if (items.length >= MAX_RESOURCES_PER_FRIEND) break

    if (child.isContainer) {
      if (String(child.name || '').startsWith('.')) continue
      await collectPublicResourceItems(child.url, depth + 1, visited, items)
    } else if (isPublicResourceFile(child)) {
      items.push(child)
    }
  }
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
 * Déduplique les contributions territoriales découvertes chez plusieurs amis.
 * @param {Array} auberges
 * @returns {Array}
 */
export function dedupeAuberges (auberges = []) {
  const seen = new Set()
  return auberges.filter((entry) => {
    const key = [
      entry.sourceWebId || '',
      entry.author || '',
      entry.id || '',
      entry.name || entry.description || ''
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
    const profile = getMockProfile()
    return (profile.knows || []).map(mockFriendFromWebId)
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
          skills: friendProfile?.skills || [],
          error: '',
          errorCode: 'no-storage'
        }
      }

      return withFriendUrls({
        webId: friendWebId,
        name,
        profileUrl,
        podRoot: friendProfile.storage,
        skills: friendProfile.skills || [],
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
        skills: [],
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
 * @returns {Promise<{ friends: Array, needs: Array, resources: Array, ownSkills: string[], loadedAt: string }>}
 */
export async function loadFriendDiscovery (webId) {
  const friends = await loadFriends(webId)

  let ownSkills = []
  if (isMockMode()) {
    ownSkills = getMockProfile().skills || []
  } else {
    try {
      const ownProfile = await fetchWebIdProfile(webId)
      ownSkills = ownProfile?.skills || []
    } catch {
      // Le profil de l'utilisateur reste facultatif pour la découverte.
    }
  }

  const detailedFriends = await Promise.all(friends.map(async (friend) => {
    if (friend.error || !friend.publicUrl) {
      return {
        ...friend,
        needs: [],
        auberges: [],
        resources: [],
        needsError: '',
        aubergesError: '',
        resourcesError: ''
      }
    }

    const [needsResult, aubergesResult, resourcesResult] = await Promise.allSettled([
      readFileInPod(friend.needsUrl, { public: true })
        .then((content) => normalizeFriendNeeds(content, friend)),
      readFileInPod(friend.aubergesUrl, { public: true })
        .then((content) => normalizeFriendAuberges(content, friend)),
      (async () => {
        const items = []
        await collectPublicResourceItems(
          friend.publicUrl,
          0,
          new Set(),
          items
        )
        return normalizeFriendResources(items, friend)
      })()
    ])

    return {
      ...friend,
      needs: needsResult.status === 'fulfilled' ? needsResult.value : [],
      auberges: aubergesResult.status === 'fulfilled'
        ? aubergesResult.value
        : [],
      resources: resourcesResult.status === 'fulfilled'
        ? resourcesResult.value
        : [],
      needsError:
        needsResult.status === 'rejected' && !isMissingResource(needsResult.reason)
          ? needsResult.reason?.message || String(needsResult.reason)
          : '',
      aubergesError:
        aubergesResult.status === 'rejected' &&
        !isMissingResource(aubergesResult.reason)
          ? aubergesResult.reason?.message || String(aubergesResult.reason)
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
    auberges: dedupeAuberges(
      detailedFriends.flatMap((friend) => friend.auberges)
    ),
    resources: dedupeResources(
      detailedFriends.flatMap((friend) => friend.resources)
    ),
    ownSkills,
    loadedAt: new Date().toISOString()
  }
}
