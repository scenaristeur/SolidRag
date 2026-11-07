import {
  deleteFileInPod,
  ensureContainer,
  getPodRoot,
  readFileInPod,
  writeFileAtUrl
} from './solid'
import {
  buildNeedCollectionMarkdown,
  parseNeedCollectionMarkdown
} from './document'
import { reindexDocument, unpublishDocument } from './albert'

const SHARED_CONTAINER = 'public/'
export const SHARED_MARKDOWN_FILENAME = 'needs.md'
export const LEGACY_SHARED_JSON_FILENAME = 'needs.json'
export const SHARED_NEEDS_ALBERT_FILENAME = 'shared-needs.md'

function podBase (podRoot) {
  return podRoot.endsWith('/') ? podRoot : `${podRoot}/`
}

/**
 * Charge les besoins partagés depuis l'unique fichier Markdown public.
 * Migre automatiquement l'ancien fichier public/needs.json s'il existe.
 * @returns {Promise<{ needs: Array, source: 'markdown'|'legacy'|'none' }>}
 */
export async function loadSharedNeedsFromPod () {
  const podRoot = await getPodRoot()
  const base = podBase(podRoot)
  const markdownUrl = `${base}${SHARED_CONTAINER}${SHARED_MARKDOWN_FILENAME}`

  try {
    const content = await readFileInPod(markdownUrl)
    return {
      needs: parseNeedCollectionMarkdown(content),
      source: 'markdown'
    }
  } catch {
    // Migration depuis l'ancien fichier public/needs.json.
    try {
      const legacyUrl = `${base}${SHARED_CONTAINER}${LEGACY_SHARED_JSON_FILENAME}`
      const legacyContent = await readFileInPod(legacyUrl)
      const legacy = JSON.parse(legacyContent)
      return {
        needs: Array.isArray(legacy?.needs) ? legacy.needs : [],
        source: 'legacy'
      }
    } catch {
      return { needs: [], source: 'none' }
    }
  }
}

/**
 * Retourne l'URL du fichier Markdown des besoins partagés.
 * @returns {Promise<string>}
 */
export async function getSharedNeedsUrl () {
  const podRoot = await getPodRoot()
  return `${podBase(podRoot)}${SHARED_CONTAINER}${SHARED_MARKDOWN_FILENAME}`
}

/**
 * Écrit la liste des besoins partagés dans un unique fichier Markdown.
 * Le contenu retourné est exactement celui qui doit être indexé dans Albert.
 * @param {Array} sharedNeeds
 * @returns {Promise<{ url: string, markdown: string }>}
 */
export async function saveSharedNeedsToPod (sharedNeeds) {
  const podRoot = await getPodRoot()
  const containerUrl = `${podBase(podRoot)}${SHARED_CONTAINER}`
  await ensureContainer(containerUrl)

  const url = `${containerUrl}${SHARED_MARKDOWN_FILENAME}`
  const markdown = buildNeedCollectionMarkdown({
    uri: url,
    needs: sharedNeeds
  })

  await writeFileAtUrl(url, markdown, 'text/markdown;charset=utf-8')

  // Supprime l'ancien fichier JSON public après migration.
  try {
    await deleteFileInPod(`${containerUrl}${LEGACY_SHARED_JSON_FILENAME}`)
  } catch {
    // Fichier absent : rien à faire.
  }

  return { url, markdown }
}

/**
 * Indexe exactement le même contenu Markdown dans Albert.
 * S'il n'y a plus de besoins partagés, le document est retiré.
 * @param {Array} sharedNeeds
 * @param {string} uri URI publique du fichier Markdown.
 * @param {string} [markdown] Contenu Markdown déjà écrit sur le Pod.
 * @returns {Promise<object|null>}
 */
export async function syncSharedNeedsToAlbert (sharedNeeds, uri, markdown) {
  if (!Array.isArray(sharedNeeds) || sharedNeeds.length === 0) {
    await unpublishDocument({ fileName: SHARED_NEEDS_ALBERT_FILENAME })
    return null
  }

  const content = markdown || buildNeedCollectionMarkdown({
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
    content,
    fileName: SHARED_NEEDS_ALBERT_FILENAME,
    metadata
  })
}
