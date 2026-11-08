import { getPodRoot, listContainer } from './solid'
import { searchAlbert } from './albert'
import { parseDocumentMarkdown } from './document'

const MAX_DEPTH = 4
const MAX_FILES = 300
const MAX_FILE_RESULTS = 50
const MAX_CONTENT_RESULTS = 20

function normalize (text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/**
 * Collecte récursivement les fichiers du Pod.
 * @param {object} [options]
 * @returns {Promise<Array>}
 */
export async function collectPodFiles ({
  maxDepth = MAX_DEPTH,
  maxFiles = MAX_FILES
} = {}) {
  const root = await getPodRoot()
  const base = root.endsWith('/') ? root : `${root}/`
  const files = []

  async function walk (url, depth) {
    if (depth > maxDepth || files.length >= maxFiles) return

    let items = []
    try {
      items = await listContainer(url)
    } catch {
      return
    }

    for (const item of items) {
      if (files.length >= maxFiles) break
      if (item.isContainer) {
        await walk(item.url, depth + 1)
      } else {
        files.push({
          ...item,
          containerUrl: url
        })
      }
    }
  }

  await walk(base, 0)
  return files
}

/**
 * Filtre les fichiers par nom.
 * @param {Array} files
 * @param {string} query
 * @returns {Array}
 */
export function filterPodFiles (files = [], query = '') {
  const normalized = normalize(query).trim()
  if (!normalized) return []

  return files
    .filter((file) => normalize(file.name).includes(normalized))
    .slice(0, MAX_FILE_RESULTS)
}

/**
 * Recherche dans les noms de fichiers du Pod.
 * @param {string} query
 * @returns {Promise<Array>}
 */
export async function searchPodFiles (query) {
  const files = await collectPodFiles()
  return filterPodFiles(files, query)
}

/**
 * Recherche dans le contenu indexé Albert.
 * @param {string} query
 * @param {object} [options]
 * @returns {Promise<Array>}
 */
export async function searchIndexedContent (query, { limit = 10 } = {}) {
  const result = await searchAlbert(query, { limit, rerank: true, llm_filter: true })
  const byUri = new Map()

  for (const item of result?.data || []) {
    const chunk = item.chunk || item
    if (!chunk?.content) continue

    const { frontmatter, body } = parseDocumentMarkdown(chunk.content)
    const uri = frontmatter.uri || chunk.metadata?.uri || ''
    const cleanBody = body.trim()
    if (!uri || !cleanBody) continue

    if (byUri.has(uri)) {
      byUri.get(uri).body += `\n\n${cleanBody}`
    } else {
      byUri.set(uri, {
        uri,
        title: frontmatter.name || uri,
        author: frontmatter.author || chunk.metadata?.author || '',
        body: cleanBody
      })
    }
  }

  return [...byUri.values()]
    .slice(0, MAX_CONTENT_RESULTS)
    .map((document) => ({
      ...document,
      snippet: document.body.replace(/\s+/g, ' ').slice(0, 200)
    }))
}

/**
 * Recherche globale : fichiers du Pod + contenu Albert.
 * @param {string} query
 * @returns {Promise<{ files: Array, documents: Array }>}
 */
export async function searchAll (query) {
  const [files, documents] = await Promise.all([
    searchPodFiles(query).catch(() => []),
    searchIndexedContent(query).catch(() => [])
  ])

  return { files, documents }
}

export default {
  collectPodFiles,
  filterPodFiles,
  searchPodFiles,
  searchIndexedContent,
  searchAll
}
