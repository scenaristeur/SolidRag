/**
 * Client Solid Node pour les tests live.
 *
 * Authentification par OAuth client_credentials :
 *   SOLID_RAG_TOKEN_IDENTIFIER / SOLID_RAG_TOKEN_SECRET
 *
 * Ce module est réservé aux tests et scripts Node. Il ne doit jamais être
 * importé par le front-end.
 */
require('dotenv').config()

const {
  createContainerAt,
  deleteFile,
  getContainedResourceUrlAll,
  getFile,
  getSolidDataset,
  getThing,
  getUrlAll,
  overwriteFile
} = require('@inrupt/solid-client')

const TOKEN_ENDPOINT = process.env.SOLID_TOKEN_ENDPOINT ||
  'https://solidcommunity.net/.oidc/token'
const TOKEN_IDENTIFIER = process.env.SOLID_RAG_TOKEN_IDENTIFIER
const TOKEN_SECRET = process.env.SOLID_RAG_TOKEN_SECRET

const NS_SOLID = 'http://www.w3.org/ns/solid/terms#'
const NS_PIM_SPACE = 'http://www.w3.org/ns/pim/space#'

function hasCredentials () {
  return Boolean(TOKEN_IDENTIFIER && TOKEN_SECRET)
}

function decodeJwt (token) {
  try {
    const payload = token.split('.')[1]
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

async function getAccessToken () {
  if (!hasCredentials()) {
    throw new Error('SOLID_RAG_TOKEN_IDENTIFIER / SOLID_RAG_TOKEN_SECRET absents.')
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: TOKEN_IDENTIFIER,
    client_secret: TOKEN_SECRET,
    scope: 'openid webid'
  })

  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })

  if (!response.ok) {
    throw new Error(`Échec du token OAuth (${response.status}).`)
  }

  const data = await response.json()
  if (!data.access_token) {
    throw new Error('Réponse OAuth sans access_token.')
  }

  return data.access_token
}

function createAuthenticatedFetch (accessToken) {
  return (url, options = {}) => fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${accessToken}`
    }
  })
}

async function getPodRoot (webId, fetchFn) {
  const profile = await getSolidDataset(webId, { fetch: fetchFn })
  const thing = getThing(profile, webId)
  if (!thing) throw new Error('WebID introuvable dans le profil.')

  let root = getUrlAll(thing, `${NS_SOLID}storage`)[0]
  if (!root) root = getUrlAll(thing, `${NS_PIM_SPACE}storage`)[0]
  if (!root) throw new Error('Aucun stockage déclaré dans le WebID.')

  return root.endsWith('/') ? root : `${root}/`
}

async function createTestContainer (fetchFn, webId) {
  const configured = process.env.SOLID_RAG_TEST_CONTAINER
  const containerUrl = configured ||
    `${await getPodRoot(webId, fetchFn)}public/solid-albert-bridge-e2e-${Date.now()}/`

  await createContainerAt(containerUrl, { fetch: fetchFn })
  return {
    containerUrl,
    temporary: !configured
  }
}

async function writeTextFile (containerUrl, name, content, fetchFn, contentType = 'text/markdown') {
  const url = `${containerUrl}${encodeURIComponent(name)}`
  const file = new File([content], name, { type: contentType })

  await overwriteFile(url, file, {
    contentType,
    fetch: fetchFn
  })

  return url
}

async function listFiles (containerUrl, fetchFn) {
  const dataset = await getSolidDataset(containerUrl, { fetch: fetchFn })
  return getContainedResourceUrlAll(dataset)
}

async function readTextFile (url, fetchFn) {
  const file = await getFile(url, { fetch: fetchFn })
  return file.text()
}

async function deleteResource (url, fetchFn) {
  await deleteFile(url, { fetch: fetchFn })
}

async function deleteContainer (containerUrl, fetchFn) {
  // Le client Solid normalise l'URL sans slash final ; CSS attend le slash
  // pour supprimer un conteneur. On utilise donc fetch directement.
  const response = await fetchFn(containerUrl, { method: 'DELETE' })
  if (!response.ok && response.status !== 404) {
    throw new Error(`Suppression du conteneur impossible (${response.status}).`)
  }
}

async function cleanupContainer (containerUrl, fetchFn, { deleteContainer: remove = true } = {}) {
  try {
    const urls = await listFiles(containerUrl, fetchFn)
    for (const url of urls) {
      await deleteResource(url, fetchFn)
    }
    if (remove) {
      await deleteContainer(containerUrl, fetchFn)
    }
  } catch (error) {
    console.warn('Nettoyage du conteneur Solid impossible :', error.message)
  }
}

module.exports = {
  hasCredentials,
  getAccessToken,
  createAuthenticatedFetch,
  decodeJwt,
  getPodRoot,
  createTestContainer,
  writeTextFile,
  listFiles,
  readTextFile,
  deleteResource,
  deleteContainer,
  cleanupContainer
}
