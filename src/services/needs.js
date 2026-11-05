import { ensureContainer, getPodRoot, readFileInPod, writeFileAtUrl } from './solid'
import { buildNeedCollectionMarkdown } from './document'
import { reindexDocument, unpublishDocument } from './albert'

const NEEDS_FILENAME = 'needs.json'
const SHARED_CONTAINER = 'public/'
const SHARED_FILENAME = 'needs.json'
const SHARED_NEEDS_ALBERT_FILENAME = 'shared-needs.md'

function podBase (podRoot) {
  return podRoot.endsWith('/') ? podRoot : `${podRoot}/`
}

function buildPayload (needs) {
  return {
    '@context': 'https://www.w3.org/ns/activitystreams',
    type: 'NeedCollection',
    updated: new Date().toISOString(),
    needs
  }
}

/**
 * Charge les besoins personnels depuis le fichier `needs.json` du Pod.
 * Retourne une liste vide si le fichier n'existe pas encore.
 * @returns {Promise<Array>}
 */
export async function loadNeedsFromPod () {
  const podRoot = await getPodRoot()
  const url = `${podBase(podRoot)}${NEEDS_FILENAME}`

  try {
    const content = await readFileInPod(url)
    const data = JSON.parse(content)
    return Array.isArray(data?.needs) ? data.needs : []
  } catch (error) {
    // Fichier absent, illisible ou JSON invalide : on repart d'une liste vide.
    return []
  }
}

/**
 * Enregistre les besoins personnels sur le Pod.
 * @param {Array} needs
 * @returns {Promise<string>} URL du fichier écrit.
 */
export async function saveNeedsToPod (needs) {
  const podRoot = await getPodRoot()
  const url = `${podBase(podRoot)}${NEEDS_FILENAME}`
  const payload = buildPayload(needs)

  await writeFileAtUrl(
    url,
    JSON.stringify(payload, null, 2),
    'application/ld+json;charset=utf-8'
  )

  return url
}

/**
 * Retourne l'URL du fichier public des besoins partagés.
 * @returns {Promise<string>}
 */
export async function getSharedNeedsUrl () {
  const podRoot = await getPodRoot()
  return `${podBase(podRoot)}${SHARED_CONTAINER}${SHARED_FILENAME}`
}

/**
 * Publie les besoins partagés dans un fichier public du Pod.
 * Le conteneur `public/` est créé si nécessaire.
 * @param {Array} sharedNeeds
 * @returns {Promise<string>} URL du fichier public écrit.
 */
export async function saveSharedNeedsToPod (sharedNeeds) {
  const podRoot = await getPodRoot()
  const containerUrl = `${podBase(podRoot)}${SHARED_CONTAINER}`
  await ensureContainer(containerUrl)

  const url = `${containerUrl}${SHARED_FILENAME}`
  const payload = buildPayload(sharedNeeds)

  await writeFileAtUrl(
    url,
    JSON.stringify(payload, null, 2),
    'application/ld+json;charset=utf-8'
  )

  return url
}

/**
 * Indexe (ou met à jour) le document regroupant les besoins partagés
 * dans la collection Albert. S'il n'y a plus de besoins partagés,
 * le document est retiré de la collection.
 * @param {Array} sharedNeeds
 * @param {string} uri URI publique du fichier des besoins.
 * @returns {Promise<object|null>}
 */
export async function syncSharedNeedsToAlbert (sharedNeeds, uri) {
  if (!Array.isArray(sharedNeeds) || sharedNeeds.length === 0) {
    await unpublishDocument({ fileName: SHARED_NEEDS_ALBERT_FILENAME })
    return null
  }

  const markdown = buildNeedCollectionMarkdown({
    uri,
    needs: sharedNeeds
  })

  const metadata = {
    type: 'needs',
    date: new Date().toISOString(),
    count: String(sharedNeeds.length)
  }
  if (uri) {
    metadata.uri = uri
  }

  return reindexDocument({
    content: markdown,
    fileName: SHARED_NEEDS_ALBERT_FILENAME,
    metadata
  })
}
