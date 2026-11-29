import {
  getContainedResourceUrlAll,
  getSolidDataset,
  getThing,
  getUrlAll,
  getFile,
  getDatetime,
  getInteger,
  saveFileInContainer,
  getSourceUrl,
  deleteFile,
  createContainerAt
} from '@inrupt/solid-client'
import { Session } from '@inrupt/solid-client-authn-browser'
import {
  getActiveAccountWebId,
  normalizeWebId,
  rememberAccount,
  setActiveAccountWebId
} from './accounts'
import i18n from '../i18n'

/**
 * Service d'accès au Pod Solid via la bibliothèque @inrupt/solid-client.
 * Encapsule :
 *  - l'authentification OIDC (Session Inrupt + découverte de l'issuer depuis le WebID)
 *  - l'énumération des conteneurs et fichiers du Pod
 *  - la lecture et l'écriture de fichiers dans le Pod
 */

const NS_SOLID = 'http://www.w3.org/ns/solid/terms#'
const NS_PIM_SPACE = 'http://www.w3.org/ns/pim/space#'
const NS_DC = 'http://purl.org/dc/terms/'
const NS_POSIX = 'http://www.w3.org/ns/posix/stat#'

function t (key, params = {}) {
  return i18n.global.t(`errors.${key}`, params)
}

// ============================================================
// Mode "mock" pour les tests E2E
// Active un comportement simulé déterministe (sans réseau ni
// redirection OIDC) quand VITE_SOLID_MOCK === '1'.
// Par défaut (variable absente) : flux réel vers le vrai Pod.
// ============================================================
const IS_MOCK = import.meta.env.VITE_SOLID_MOCK === '1'

// Données simulées (Pod factice)
const MOCK_WEB_ID = 'https://alice.example.com/profile/card#me'
const MOCK_BOB_WEB_ID = 'https://bob.example.com/profile/card#me'
const MOCK_POD_ROOT = 'https://alice.example.com/'

/** Comptes simulés proposés dans le sélecteur du Pod. */
export const MOCK_ACCOUNTS = [
  { webId: MOCK_WEB_ID, name: 'Alice' },
  { webId: MOCK_BOB_WEB_ID, name: 'Bob Martin' }
]
const MOCK_STORAGE = [
  { url: 'https://alice.example.com/documents/', name: 'Documents', isContainer: true },
  { url: 'https://alice.example.com/notes/', name: 'Notes', isContainer: true },
  { url: 'https://alice.example.com/public/', name: 'Public', isContainer: true }
]
const MOCK_FILES = {
  'https://alice.example.com/documents/': [
    {
      url: 'https://alice.example.com/documents/hello.txt',
      name: 'hello.txt',
      isContainer: false,
      modified: '2026-01-02T10:00:00.000Z',
      size: 42
    },
    { url: 'https://alice.example.com/documents/archives/', name: 'archives', isContainer: true },
    {
      url: 'https://alice.example.com/documents/note-a.md',
      name: 'note-a.md',
      isContainer: false,
      modified: '2026-01-02T11:00:00.000Z',
      size: 90,
      content: '---\nname: Projet film\n---\n\nUne idée de film sur les canelés et le cinéma.'
    },
    {
      url: 'https://alice.example.com/documents/note-b.md',
      name: 'note-b.md',
      isContainer: false,
      modified: '2026-01-02T11:05:00.000Z',
      size: 90,
      content: '---\nname: Projet film\n---\n\nUne idée de film sur les canelés et le cinéma.'
    },
    {
      url: 'https://alice.example.com/documents/note-c.md',
      name: 'note-c.md',
      isContainer: false,
      modified: '2026-01-02T11:10:00.000Z',
      size: 100,
      content: '---\nname: Projet cinéma\n---\n\nUne idée de film sur les canelés, le cinéma et la cuisine.'
    }
  ],
  'https://alice.example.com/documents/archives/': [
    {
      url: 'https://alice.example.com/documents/archives/ancien.md',
      name: 'ancien.md',
      isContainer: false,
      content: '# Archive\n\nDocument archivé simulé.'
    }
  ],
  'https://alice.example.com/notes/': [
    { url: 'https://alice.example.com/notes/todo.md', name: 'todo.md', isContainer: false }
  ],
  'https://alice.example.com/public/': [
    {
      url: 'https://alice.example.com/public/up-to-date.md',
      name: 'up-to-date.md',
      isContainer: false,
      modified: '2026-01-02T10:00:00.000Z',
      size: 100,
      content: '---\nname: À jour\nuri: https://alice.example.com/public/up-to-date.md\n---\n\nContenu à jour.'
    },
    {
      url: 'https://alice.example.com/public/outdated.md',
      name: 'outdated.md',
      isContainer: false,
      modified: '2026-01-03T10:00:00.000Z',
      size: 100,
      content: '---\nname: Obsolète\nuri: https://alice.example.com/public/outdated.md\n---\n\nContenu modifié.'
    },
    {
      url: 'https://alice.example.com/public/missing.md',
      name: 'missing.md',
      isContainer: false,
      modified: '2026-01-01T10:00:00.000Z',
      size: 50,
      content: '---\nname: Manquant\nuri: https://alice.example.com/public/missing.md\n---\n\nJamais indexé.'
    },
    {
      url: 'https://alice.example.com/public/needs.md',
      name: 'needs.md',
      isContainer: false,
      modified: '2026-01-01T09:00:00.000Z',
      size: 80,
      content: '---\ntype: NeedCollection\nname: Besoins partagés\n---\n\n'
    },
    {
      url: 'https://alice.example.com/public/projets/',
      name: 'projets',
      isContainer: true
    }
  ],
  'https://alice.example.com/public/projets/': [
    {
      url: 'https://alice.example.com/public/projets/projet.md',
      name: 'projet.md',
      isContainer: false,
      modified: '2026-01-02T10:00:00.000Z',
      size: 70,
      content: '---\nname: Projet\nuri: https://alice.example.com/public/projets/projet.md\n---\n\nContenu du projet.'
    }
  ],
  'https://alice.example.com/': [],
  'https://bob.example.com/': [
    {
      url: 'https://bob.example.com/public/',
      name: 'Public',
      isContainer: true
    }
  ],
  'https://bob.example.com/public/': [
    {
      url: 'https://bob.example.com/public/needs.md',
      name: 'needs.md',
      isContainer: false,
      modified: '2026-01-05T10:00:00.000Z',
      size: 260,
      content: [
        '---',
        'type: NeedCollection',
        'name: Besoins partagés',
        'uri: https://bob.example.com/public/needs.md',
        'date: 2026-01-05T10:00:00.000Z',
        'count: 1',
        '---',
        '',
        '## Besoin 1',
        'ID : bob-need-1',
        'Auteur : Bob Martin',
        'Profil : https://bob.example.com/profile/card',
        'WebID : https://bob.example.com/profile/card#me',
        'Date : 2026-01-05T10:00:00.000Z',
        'Besoin : Cherche un développeur Solid pour une médiathèque.',
        ''
      ].join('\n')
    },
    {
      url: 'https://bob.example.com/public/projet-mediatheque.md',
      name: 'projet-mediatheque.md',
      isContainer: false,
      modified: '2026-01-04T09:00:00.000Z',
      size: 180,
      content: [
        '---',
        'name: Projet médiathèque',
        'uri: https://bob.example.com/public/projet-mediatheque.md',
        'author: https://bob.example.com/profile/card#me',
        'date: 2026-01-04T09:00:00.000Z',
        '---',
        '',
        'La médiathèque de Bob veut publier ses collections sur un Pod Solid',
        'et cherche un développeur pour l’accompagner.'
      ].join('\n')
    },
    {
      url: 'https://bob.example.com/public/projets/',
      name: 'projets',
      isContainer: true
    }
  ],
  'https://bob.example.com/public/projets/': [
    {
      url: 'https://bob.example.com/public/projets/notes-projet.md',
      name: 'notes-projet.md',
      isContainer: false,
      modified: '2026-01-03T09:00:00.000Z',
      size: 120,
      content: [
        '---',
        'name: Notes de projet',
        'uri: https://bob.example.com/public/projets/notes-projet.md',
        'author: https://bob.example.com/profile/card#me',
        'date: 2026-01-03T09:00:00.000Z',
        '---',
        '',
        'Notes de préparation du projet de médiathèque.'
      ].join('\n')
    }
  ]
}

// Instance de session unique partagée par l'application
export const session = new Session()

/**
 * Fetch sans cache HTTP.
 *
 * Les listes de conteneurs Solid peuvent être mises en cache par le
 * navigateur (cache heuristique basé sur `Last-Modified`). Un fichier ajouté
 * depuis un autre client peut alors rester invisible jusqu'à expiration du
 * cache, ou jusqu'à une reconnexion qui change la clé de cache.
 * `cache: 'no-store'` force une requête réseau à chaque lecture.
 *
 * @param {string} url
 * @param {RequestInit} [options]
 * @returns {Promise<Response>}
 */
function freshFetch (url, options = {}) {
  return session.fetch(url, { ...options, cache: 'no-store' })
}

/**
 * Fetch public sans authentification ni cookies.
 *
 * Les ressources d'un ami sont publiques : envoyer le token Solid de
 * l'utilisateur courant vers un autre Pod peut provoquer un préflight CORS
 * refusé. On utilise donc un fetch simple, sans credentials.
 *
 * @param {string} url
 * @param {RequestInit} [options]
 * @returns {Promise<Response>}
 */
function publicFetch (url, options = {}) {
  return fetch(url, {
    ...options,
    cache: 'no-store',
    credentials: 'omit'
  })
}

export { publicFetch }

const MOCK_SESSION_KEY = 'solid-mock-logged-in'

function hasMockSession () {
  try {
    return typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem(MOCK_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Reprend le dernier compte simulé utilisé. Le WebID par défaut reste Alice
 * pour ne pas casser les tests et les nouveaux utilisateurs.
 */
function initialMockWebId () {
  const stored = getActiveAccountWebId()
  return MOCK_ACCOUNTS.some((account) => account.webId === stored)
    ? stored
    : MOCK_WEB_ID
}

/** État simulé de connexion (mode mock uniquement). */
const mockState = {
  loggedIn: hasMockSession(),
  webId: initialMockWebId()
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
    const profile = await getSolidDataset(webId, { fetch: freshFetch })
    const profileThing = getThing(profile, webId)

    if (!profileThing) {
      throw new Error(t('profileNotFound'))
    }

    const issuerUrl = getUrlAll(profileThing, NS_SOLID + 'oidcIssuer')[0]

    if (!issuerUrl) {
      throw new Error(t('noOidcIssuer'))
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
    // Le login « normal » continue à forcer Alice : les tests E2E existants
    // saisissent un WebID qui doit rester ignoré. Le changement de compte passe
    // exclusivement par switchSolidAccount().
    mockState.loggedIn = true
    mockState.webId = MOCK_WEB_ID
    rememberAccount(MOCK_ACCOUNTS[0])
    setActiveAccountWebId(MOCK_WEB_ID)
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
 * Change de compte Solid sans toucher aux besoins personnels locaux.
 *
 * En mode réel, un WebID différent implique une nouvelle authentification OIDC
 * (et donc une redirection). En mode mock, seuls les comptes simulés connus
 * peuvent être sélectionnés ; cette fonction n'est jamais appelée par le
 * formulaire de connexion normal.
 *
 * @param {string} webId WebID du compte cible.
 * @param {{ name?: string, redirectUrl?: string, clientName?: string }} [options]
 * @returns {Promise<object>} Informations de session après changement.
 */
export async function switchSolidAccount (webId, options = {}) {
  const normalized = normalizeWebId(webId)
  if (!normalized) {
    throw new Error(t('accountInvalid'))
  }

  const {
    name = '',
    redirectUrl = window.location.origin,
    clientName = 'Solid-Albert Bridge'
  } = options

  if (IS_MOCK) {
    const account = MOCK_ACCOUNTS.find((entry) => entry.webId === normalized)
    if (!account) {
      throw new Error(t('accountUnavailable'))
    }

    mockState.loggedIn = true
    mockState.webId = account.webId
    rememberAccount(account)
    setActiveAccountWebId(account.webId)
    try {
      sessionStorage.setItem(MOCK_SESSION_KEY, '1')
    } catch {
      // sessionStorage indisponible : la session reste en mémoire.
    }
    return getSessionInfo()
  }

  const currentWebId = getSessionInfo().webId
  if (currentWebId && normalizeWebId(currentWebId) !== normalized) {
    await session.logout()
  }

  rememberAccount({ webId: normalized, name })
  setActiveAccountWebId(normalized)
  return loginToPod(normalized, redirectUrl, clientName)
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
  if (session.info.webId) {
    rememberAccount({ webId: session.info.webId })
    setActiveAccountWebId(session.info.webId)
  }
  return session.info
}

/**
 * Restaure silencieusement une session déjà active (au chargement de l'app).
 * En mode mock, ne fait aucun appel réseau.
 */
export async function restorePreviousSession () {
  if (IS_MOCK) {
    if (hasMockSession()) {
      mockState.webId = initialMockWebId()
    }
    return getSessionInfo()
  }
  await session.handleIncomingRedirect({ restorePreviousSession: true })
  if (session.info.webId) {
    rememberAccount({ webId: session.info.webId })
    setActiveAccountWebId(session.info.webId)
  }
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
      throw new Error(t('noWebId'))
    }
    try {
      return `${new URL(mockState.webId).origin}/`
    } catch {
      return MOCK_POD_ROOT
    }
  }
  const webId = session.info.webId
  if (!webId) {
    throw new Error(t('noWebId'))
  }
  const profile = await getSolidDataset(webId, { fetch: freshFetch })
  const profileThing = getThing(profile, webId)

  if (!profileThing) {
    throw new Error(t('profileNotFound'))
  }

  // Le stockage du Pod peut être déclaré avec solid:storage ou pim:storage
  // selon le serveur Solid utilisé.
  let podRoot = getUrlAll(profileThing, NS_SOLID + 'storage')[0]

  if (!podRoot) {
    podRoot = getUrlAll(profileThing, NS_PIM_SPACE + 'storage')[0]
  }

  if (!podRoot) {
    throw new Error(t('noStorage'))
  }
  return podRoot.endsWith('/') ? podRoot : `${podRoot}/`
}

/**
 * Liste le contenu d'un conteneur.
 * @param {string} containerUrl - URL du conteneur à lister.
 * @param {{ public?: boolean }} [options] Lecture publique sans authentification.
 * @returns {Promise<{name:string, url:string, isContainer:boolean, modified:string, size:number|null}[]>}
 */
export async function listContainer (containerUrl, { public: usePublic = false } = {}) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error(t('notConnected'))
    }
    if (containerUrl === MOCK_POD_ROOT) {
      return MOCK_STORAGE.map((s) => ({ ...s, modified: '', size: null }))
    }
    return (MOCK_FILES[containerUrl] || []).map((f) => ({
      ...f,
      modified: f.modified || '',
      size: f.size ?? null
    }))
  }
  const dataset = await getSolidDataset(containerUrl, {
    fetch: usePublic ? publicFetch : freshFetch
  })
  const urls = getContainedResourceUrlAll(dataset)

  // Dans Solid, une ressource conteneur se termine toujours par « / ».
  // On évite ainsi de re-fetcher chaque enfant en RDF : les fichiers
  // Markdown/texte ne sont pas convertibles en Turtle et renverraient 501.
  return urls.map((url) => {
    const thing = getThing(dataset, url)
    const modified = thing ? getDatetime(thing, `${NS_DC}modified`) : null
    const size = thing ? getInteger(thing, `${NS_POSIX}size`) : null

    return {
      name: decodeURIComponent(url.split('/').filter(Boolean).pop() || url),
      url,
      isContainer: url.endsWith('/'),
      modified: modified ? modified.toISOString() : '',
      size: Number.isInteger(size) ? size : null
    }
  })
}

/**
 * Lit le contenu binaire d'un fichier du Pod.
 * @param {string} fileUrl - URL du fichier.
 * @param {{ public?: boolean }} [options] Lecture publique sans authentification.
 * @returns {Promise<Blob>}
 */
export async function readFileBlobInPod (fileUrl, { public: usePublic = false } = {}) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error(t('notConnected'))
    }
    const containerUrl = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1)
    const stored = (MOCK_FILES[containerUrl] || []).find((file) => file.url === fileUrl)
    if (stored?.blob) return stored.blob
    if (stored && typeof stored.content === 'string') {
      return new Blob([stored.content], {
        type: stored.contentType || 'text/plain'
      })
    }
    return new Blob(['Contenu binaire simulé'], { type: 'application/octet-stream' })
  }

  return getFile(fileUrl, { fetch: usePublic ? publicFetch : freshFetch })
}

/**
 * Écrit un blob à une URL précise du Pod.
 * @param {string} fileUrl - URL complète de la ressource.
 * @param {Blob} blob - Contenu binaire.
 * @param {string} [contentType] - Type MIME.
 * @returns {Promise<string>}
 */
export async function writeBlobAtUrl (fileUrl, blob, contentType = 'application/octet-stream') {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error(t('notConnected'))
    }
    const containerUrl = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1)
    const name = decodeURIComponent(fileUrl.slice(fileUrl.lastIndexOf('/') + 1))
    if (!MOCK_FILES[containerUrl]) MOCK_FILES[containerUrl] = []
    const existing = MOCK_FILES[containerUrl].find((file) => file.url === fileUrl)
    if (existing) {
      existing.name = name
      existing.blob = blob
      existing.contentType = contentType
      delete existing.content
    } else {
      MOCK_FILES[containerUrl].push({
        url: fileUrl,
        name,
        isContainer: false,
        blob,
        contentType
      })
    }
    return fileUrl
  }

  const response = await freshFetch(fileUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: blob
  })

  if (!response.ok) {
    throw new Error(t('writeFailed', {
      status: response.status,
      statusText: response.statusText
    }))
  }

  return fileUrl
}

/**
 * Lit le contenu texte d'un fichier du Pod.
 * @param {string} fileUrl - URL du fichier.
 * @param {{ public?: boolean }} [options] Lecture publique sans authentification.
 * @returns {Promise<string>} contenu texte.
 */
export async function readFileInPod (fileUrl, { public: usePublic = false } = {}) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error(t('notConnected'))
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
  const file = await getFile(fileUrl, { fetch: usePublic ? publicFetch : freshFetch })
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
      throw new Error(t('notConnected'))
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
    fetch: freshFetch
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
      throw new Error(t('notConnected'))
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

  const response = await freshFetch(fileUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: content
  })

  if (!response.ok) {
    throw new Error(t('writeFailed', {
      status: response.status,
      statusText: response.statusText
    }))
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
      throw new Error(t('notConnected'))
    }
    if (!MOCK_FILES[containerUrl]) {
      MOCK_FILES[containerUrl] = []
    }

    const name = decodeURIComponent(
      containerUrl.split('/').filter(Boolean).pop() || containerUrl
    )
    const trimmedUrl = containerUrl.replace(/\/+$/, '')
    const parentUrl = trimmedUrl.slice(0, trimmedUrl.lastIndexOf('/') + 1)

    if (parentUrl === MOCK_POD_ROOT) {
      if (!MOCK_STORAGE.some((container) => container.url === containerUrl)) {
        MOCK_STORAGE.push({ url: containerUrl, name, isContainer: true })
      }
    } else {
      if (!MOCK_FILES[parentUrl]) MOCK_FILES[parentUrl] = []
      if (!MOCK_FILES[parentUrl].some((item) => item.url === containerUrl)) {
        MOCK_FILES[parentUrl].push({
          url: containerUrl,
          name,
          isContainer: true
        })
      }
    }

    return containerUrl
  }

  try {
    await createContainerAt(containerUrl, { fetch: freshFetch })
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
 * Supprime un conteneur et tout son contenu du Pod.
 *
 * Inrupt `deleteFile` retire le slash final de l'URL, ce qui transforme la
 * suppression d'un conteneur en 404. On passe donc par un `fetch` authentifié
 * direct avec l'URL terminée par « / ».
 *
 * @param {string} containerUrl - URL du conteneur à supprimer.
 */
export async function deleteContainerInPod (containerUrl) {
  const normalized = containerUrl.endsWith('/') ? containerUrl : `${containerUrl}/`

  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error(t('notConnected'))
    }

    const trimmedUrl = normalized.replace(/\/+$/, '')
    const parentUrl = trimmedUrl.slice(0, trimmedUrl.lastIndexOf('/') + 1)

    if (parentUrl === MOCK_POD_ROOT) {
      const index = MOCK_STORAGE.findIndex((container) => container.url === normalized)
      if (index !== -1) MOCK_STORAGE.splice(index, 1)
    } else if (MOCK_FILES[parentUrl]) {
      MOCK_FILES[parentUrl] = MOCK_FILES[parentUrl]
        .filter((item) => item.url !== normalized)
    }

    // Supprime aussi toutes les entrées du conteneur et de ses descendants.
    for (const key of Object.keys(MOCK_FILES)) {
      if (key === normalized || key.startsWith(normalized)) {
        delete MOCK_FILES[key]
      }
    }
    return
  }

  const response = await freshFetch(normalized, { method: 'DELETE' })

  // 404/410 : le conteneur a déjà disparu, le résultat attendu est atteint.
  if (!response.ok && ![404, 410].includes(response.status)) {
    throw new Error(t('deleteFailed', {
      status: response.status,
      statusText: response.statusText
    }))
  }
}

/**
 * Supprime un fichier du Pod.
 * @param {string} fileUrl - URL complète de la ressource à supprimer.
 */
export async function deleteFileInPod (fileUrl) {
  if (IS_MOCK) {
    if (!mockState.loggedIn) {
      throw new Error(t('notConnected'))
    }
    const containerUrl = fileUrl.slice(0, fileUrl.lastIndexOf('/') + 1)
    if (MOCK_FILES[containerUrl]) {
      MOCK_FILES[containerUrl] = MOCK_FILES[containerUrl]
        .filter((file) => file.url !== fileUrl)
    }
    return
  }

  await deleteFile(fileUrl, { fetch: freshFetch })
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
  readFileBlobInPod,
  writeFileToPod,
  writeFileAtUrl,
  writeBlobAtUrl,
  deleteFileInPod,
  deleteContainerInPod,
  ensureContainer
}
