import {
  getContainedResourceUrlAll,
  getSolidDataset,
  getThing,
  getUrlAll,
  getFile,
  saveFileInContainer,
  getSourceUrl,
  deleteFile,
  createContainerAt
} from '@inrupt/solid-client'
import { Session } from '@inrupt/solid-client-authn-browser'

/**
 * Service d'accès au Pod Solid via la bibliothèque @inrupt/solid-client.
 * Encapsule :
 *  - l'authentification OIDC (Session Inrupt + découverte de l'issuer depuis le WebID)
 *  - l'énumération des conteneurs et fichiers du Pod
 *  - la lecture et l'écriture de fichiers dans le Pod
 */

const NS_SOLID = 'http://www.w3.org/ns/solid/terms#'
const NS_PIM_SPACE = 'http://www.w3.org/ns/pim/space#'

// ============================================================
// Mode "mock" pour les tests E2E
// Active un comportement simulé déterministe (sans réseau ni
// redirection OIDC) quand VITE_SOLID_MOCK === '1'.
// Par défaut (variable absente) : flux réel vers le vrai Pod.
// ============================================================
const IS_MOCK = import.meta.env.VITE_SOLID_MOCK === '1'

// Données simulées (Pod factice)
const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'
const MOCK_POD_ROOT = 'https://alice.example.com/'
const MOCK_STORAGE = [
  { url: 'https://alice.example.com/documents/', name: 'Documents', isContainer: true },
  { url: 'https://alice.example.com/notes/', name: 'Notes', isContainer: true }
]
const MOCK_FILES = {
  'https://alice.example.com/documents/': [
    { url: 'https://alice.example.com/documents/hello.txt', name: 'hello.txt', isContainer: false }
  ],
  'https://alice.example.com/notes/': [
    { url: 'https://alice.example.com/notes/todo.md', name: 'todo.md', isContainer: false }
  ],
  'https://alice.example.com/': []
}

// Instance de session unique partagée par l'application
export const session = new Session()

const MOCK_SESSION_KEY = 'solid-mock-logged-in'

function hasMockSession () {
  try {
    return typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem(MOCK_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

/** État simulé de connexion (mode mock uniquement). */
const mockState = {
  loggedIn: hasMockSession(),
  webId: MOCK_WEB_ID
}

/**
 * Indique si le service Solid tourne en mode simulé.
 * Utile aux vues pour adapter les pré-requis (ex. WebID facultatif).
 * @returns {boolean}
 */
export function isMockMode () {
  return IS_MOCK
}

/**
 * Retourne l'état courant de la session Solid.
 *
 * ⚠️ La propriété `session.info` d'Inrupt est EN LECTURE SEULE : on ne peut
 * pas l'affecter (`session.info = {...}` ne fait rien). En mode mock on
 * s'appuie donc sur `mockState`, notre source de vérité simulée.
 *
 * @returns {{ isLoggedIn: boolean, webId: string|undefined }}
 */
export function getSessionInfo () {
  if (IS_MOCK) {
    return {
      isLoggedIn: mockState.loggedIn,
      webId: mockState.loggedIn ? mockState.webId : undefined
    }
  }
  return session.info
}

/**
 * Résout l'issuer OIDC à partir d'un WebID en lisant son profil RDF.
 * @param {string} webId - URI du WebID.
 * @returns {Promise<string>} URL de l'issuer OIDC.
 */
export async function discoverOidcIssuer (webId) {
  if (IS_MOCK) {
    return 'https://localhost:3000'
  }
  try {
    const profile = await getSolidDataset(webId, { fetch: session.fetch })
    const profileThing = getThing(profile, webId)

    if (!profileThing) {
      throw new Error('WebID introuvable dans le document de profil.')
    }

    const issuerUrl = getUrlAll(profileThing, NS_SOLID + 'oidcIssuer')[0]

    if (!issuerUrl) {
      throw new Error('Aucun oidcIssuer déclaré dans le WebID fourni.')
    }
    return issuerUrl
  } catch (error) {
    // En dernier recours, tentative de détection depuis l'hôte du WebID
    console.warn('Découverte de l\'issuer par profil impossible, fallback sur l\'hôte :', error.message)
    try {
      return new URL(webId).origin
    } catch {
      throw error
    }
  }
}

/**
 * Lance le flux de connexion OIDC vers le Pod de l'utilisateur.
 * Demande un login interactif sur l'issuer découvert depuis le WebID fourni.
 * @param {string} webId - WebID de l'utilisateur (depuis .env par exemple).
 * @param {string} redirectUrl - URL de retour après authentification.
 * @param {string} clientName - Nom affiché lors du consentement.
 */
export async function loginToPod (webId, redirectUrl, clientName = 'Solid-Albert Bridge') {
  // En mode mock : simule une session connectée sans réseau ni redirection.
  // NB : on ne tente PAS d'affecter session.info (lecture seule), on met à jour
  // uniquement notre mockState, source de vérité lue via getSessionInfo().
  // Le webId passé (VITE_SOLID_WEB_ID du .env réel) est IGNORÉ : on utilise
  // toujours MOCK_WEB_ID pour rester cohérent avec les données simulées et
  // les tests E2E.
  if (IS_MOCK) {
    mockState.loggedIn = true
    mockState.webId = MOCK_WEB_ID
    try {
      sessionStorage.setItem(MOCK_SESSION_KEY, '1')
    } catch {
      // sessionStorage indisponible : la session reste en mémoire.
    }
    return getSessionInfo()
  }
  if (!getSessionInfo().isLoggedIn) {
    const oidcIssuer = await discoverOidcIssuer(webId)
    await session.login({
      oidcIssuer,
      redirectUrl,
      clientName
    })
  }
  return getSessionInfo()
}

/**
 * Appelle handleIncomingRedirect (à faire sur la page de retour OIDC).
 * @param {string} url - URL courante (window.location.href par défaut).
 */
export async function handleRedirect (url = window.location.href) {
  if (IS_MOCK) {
    return getSessionInfo()
  }
  await session.handleIncomingRedirect(url)
  return session.info
}

/**
 * Restaure silencieusement une session déjà active (au chargement de l'app).
 * En mode mock, ne fait aucun appel réseau.
 */
export async function restorePreviousSession () {
  if (IS_MOCK) {
    return getSessionInfo()
  }
  await session.handleIncomingRedirect({ restorePreviousSession: true })
  return session.info
}

/**
 * Déconnecte l'utilisateur de sa session Solid.
 */
export async function logoutFromPod () {
  if (IS_MOCK) {
    mockState.loggedIn = false
    try {
      sessionStorage.removeItem(MOCK_SESSION_KEY)
    } catch {
      // sessionStorage indisponible : rien à nettoyer.
    }
    return getSessionInfo()
  }
  await session.logout()
}

/**
 * Récupère l'URL racine du Pod de l'utilisateur connecté.
 * @returns {Promise<string>} URL du conteneur racine du Pod.
 */
export async function getPodRoot () {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Aucun WebID : êtes-vous connecté ?')
    }
    return MOCK_POD_ROOT
  }
  const webId = session.info.webId
  if (!webId) {
    throw new Error('Aucun WebID : êtes-vous connecté ?')
  }
  const profile = await getSolidDataset(webId, { fetch: session.fetch })
  const profileThing = getThing(profile, webId)

  if (!profileThing) {
    throw new Error('WebID introuvable dans le document de profil.')
  }

  // Le stockage du Pod peut être déclaré avec solid:storage ou pim:storage
  // selon le serveur Solid utilisé.
  let podRoot = getUrlAll(profileThing, NS_SOLID + 'storage')[0]

  if (!podRoot) {
    podRoot = getUrlAll(profileThing, NS_PIM_SPACE + 'storage')[0]
  }

  if (!podRoot) {
    throw new Error('Aucun stockage (storage) déclaré dans le WebID.')
  }
  return podRoot.endsWith('/') ? podRoot : `${podRoot}/`
}

/**
 * Liste le contenu d'un conteneur.
 * @param {string} containerUrl - URL du conteneur à lister.
 * @returns {Promise<{name:string, url:string, isContainer:boolean}[]>}
 */
export async function listContainer (containerUrl) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Non connecté')
    }
    if (containerUrl === MOCK_POD_ROOT) {
      return MOCK_STORAGE.map((s) => ({ ...s }))
    }
    return (MOCK_FILES[containerUrl] || []).map((f) => ({ ...f }))
  }
  const dataset = await getSolidDataset(containerUrl, { fetch: session.fetch })
  const urls = getContainedResourceUrlAll(dataset)

  // Dans Solid, une ressource conteneur se termine toujours par « / ».
  // On évite ainsi de re-fetcher chaque enfant en RDF : les fichiers
  // Markdown/texte ne sont pas convertibles en Turtle et renverraient 501.
  return urls.map((url) => ({
    name: decodeURIComponent(url.split('/').filter(Boolean).pop() || url),
    url,
    isContainer: url.endsWith('/')
  }))
}

/**
 * Lit le contenu texte d'un fichier du Pod.
 * @param {string} fileUrl - URL du fichier.
 * @returns {Promise<string>} contenu texte.
 */
export async function readFileInPod (fileUrl) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Non connecté')
    }
    const containerUrl = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1)
    const stored = (MOCK_FILES[containerUrl] || []).find((file) => file.url === fileUrl)
    if (stored && typeof stored.content === 'string') {
      return stored.content
    }
    if (fileUrl.includes('hello.txt')) return 'Bonjour depuis le Pod (contenu simulé).'
    if (fileUrl.includes('todo.md')) return '- [ ] Tâche simulée depuis le Pod.'
    return 'Contenu générique simulé.'
  }
  const file = await getFile(fileUrl, { fetch: session.fetch })
  return await file.text()
}

/**
 * Écrit un fichier texte dans un conteneur du Pod.
 * @param {string} containerUrl - URL du conteneur cible.
 * @param {string} filename - Nom du fichier à créer.
 * @param {string} content - Contenu texte du fichier.
 * @param {string} contentType - Type MIME (défaut text/plain).
 * @returns {Promise<string>} URL du fichier créé.
 */
export async function writeFileToPod (containerUrl, filename, content, contentType = 'text/plain;charset=utf-8') {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Non connecté')
    }
    const url = `${containerUrl}${encodeURIComponent(filename)}`
    // Ajoute le fichier aux données simulées pour un listing cohérent
    if (!MOCK_FILES[containerUrl]) MOCK_FILES[containerUrl] = []
    MOCK_FILES[containerUrl].push({
      url,
      name: filename,
      isContainer: false,
      content
    })
    return url
  }
  const file = new File([content], filename, { type: contentType })
  const saved = await saveFileInContainer(containerUrl, file, {
    slug: filename,
    contentType,
    fetch: session.fetch
  })
  return getSourceUrl(saved)
}

/**
 * Écrit (crée ou remplace) un fichier à une URL précise du Pod.
 * Contrairement à `writeFileToPod`, l'URL finale est connue à l'avance :
 * c'est indispensable pour inscrire l'URI du document dans son frontmatter.
 * @param {string} fileUrl - URL complète de la ressource à écrire.
 * @param {string} content - Contenu texte du fichier.
 * @param {string} contentType - Type MIME (défaut text/plain).
 * @returns {Promise<string>} URL du fichier écrit.
 */
export async function writeFileAtUrl (fileUrl, content, contentType = 'text/plain;charset=utf-8') {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Non connecté')
    }
    const containerUrl = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1)
    const name = decodeURIComponent(fileUrl.slice(fileUrl.lastIndexOf('/') + 1))
    if (!MOCK_FILES[containerUrl]) MOCK_FILES[containerUrl] = []
    const existing = MOCK_FILES[containerUrl].find((file) => file.url === fileUrl)
    if (existing) {
      existing.name = name
      existing.content = content
    } else {
      MOCK_FILES[containerUrl].push({
        url: fileUrl,
        name,
        isContainer: false,
        content
      })
    }
    return fileUrl
  }

  const response = await session.fetch(fileUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: content
  })

  if (!response.ok) {
    throw new Error(`Écriture impossible (${response.status} ${response.statusText})`)
  }

  return fileUrl
}

/**
 * Garantit l'existence d'un conteneur sur le Pod.
 * @param {string} containerUrl - URL du conteneur (terminée par « / »).
 * @returns {Promise<string>} URL du conteneur.
 */
export async function ensureContainer (containerUrl) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Non connecté')
    }
    if (!MOCK_FILES[containerUrl]) {
      MOCK_FILES[containerUrl] = []
    }
    if (!MOCK_STORAGE.some((container) => container.url === containerUrl)) {
      const name = decodeURIComponent(
        containerUrl.split('/').filter(Boolean).pop() || containerUrl
      )
      MOCK_STORAGE.push({ url: containerUrl, name, isContainer: true })
    }
    return containerUrl
  }

  try {
    await createContainerAt(containerUrl, { fetch: session.fetch })
  } catch (error) {
    // 409/412 : le conteneur existe déjà.
    const status = error.statusCode || error.response?.status
    if (![409, 412].includes(status)) {
      throw error
    }
  }

  return containerUrl
}

/**
 * Supprime un fichier du Pod.
 * @param {string} fileUrl - URL complète de la ressource à supprimer.
 */
export async function deleteFileInPod (fileUrl) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error('Non connecté')
    }
    const containerUrl = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1)
    if (MOCK_FILES[containerUrl]) {
      MOCK_FILES[containerUrl] = MOCK_FILES[containerUrl]
        .filter((file) => file.url !== fileUrl)
    }
    return
  }

  await deleteFile(fileUrl, { fetch: session.fetch })
}

export default {
  session,
  discoverOidcIssuer,
  loginToPod,
  handleRedirect,
  restorePreviousSession,
  logoutFromPod,
  getSessionInfo,
  isMockMode,
  getPodRoot,
  listContainer,
  readFileInPod,
  writeFileToPod,
  writeFileAtUrl,
  deleteFileInPod,
  ensureContainer
}
