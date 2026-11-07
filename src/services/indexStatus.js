import {
  getPodRoot,
  listContainer,
  readFileInPod
} from './solid'
import {
  listDocuments,
  reindexDocument
} from './albert'
import {
  buildDocumentMetadata,
  parseDocumentMarkdown,
  parseNeedCollectionMarkdown
} from './document'
import {
  syncSharedNeedsToAlbert,
  SHARED_MARKDOWN_FILENAME,
  SHARED_NEEDS_ALBERT_FILENAME
} from './needs'

const INDEXABLE_RE = /\.(md|markdown|txt|html)$/i
const MAX_DEPTH = 4
const MAX_FILES = 300
const DATE_TOLERANCE_MS = 60000

async function getPublicUrl () {
  const root = await getPodRoot()
  const base = root.endsWith('/') ? root : `${root}/`
  return `${base}public/`
}

/**
 * Liste récursivement les fichiers indexables du dossier public.
 * @returns {Promise<{ publicUrl: string, files: Array }>}
 */
export async function collectPublicFiles () {
  const publicUrl = await getPublicUrl()
  const files = []

  async function walk (url, depth) {
    if (depth > MAX_DEPTH || files.length >= MAX_FILES) return

    let items = []
    try {
      items = await listContainer(url)
    } catch {
      // Dossier public absent ou inaccessible : on renvoie une liste vide.
      return
    }

    for (const item of items) {
      if (files.length >= MAX_FILES) break
      if (item.isContainer) {
        await walk(item.url, depth + 1)
      } else if (INDEXABLE_RE.test(item.name)) {
        files.push({
          ...item,
          containerUrl: url
        })
      }
    }
  }

  await walk(publicUrl, 0)
  return { publicUrl, files }
}

/**
 * Récupère tous les documents indexés (pagination incluse).
 * @returns {Promise<Array>}
 */
export async function getIndexedDocuments () {
  const documents = []
  let offset = 0
  const limit = 100

  while (documents.length < 500) {
    const response = await listDocuments({ limit, offset })
    const page = Array.isArray(response?.data) ? response.data : []
    documents.push(...page)
    if (page.length < limit) break
    offset += limit
  }

  return documents
}

function expectedAlbertName (file) {
  return file.name === SHARED_MARKDOWN_FILENAME &&
    file.url.endsWith(`/public/${SHARED_MARKDOWN_FILENAME}`)
    ? SHARED_NEEDS_ALBERT_FILENAME
    : file.name
}

function compareFile (file, document) {
  const expectedName = expectedAlbertName(file)
  const base = {
    ...file,
    expectedName,
    albertId: document?.id ?? null,
    albertCreated: document?.created ?? null,
    albertSize: document?.size ?? null
  }

  if (!document) {
    return {
      ...base,
      status: 'missing',
      reason: 'not-indexed'
    }
  }

  const podModifiedMs = file.modified
    ? new Date(file.modified).getTime()
    : null
  const albertCreatedMs = document.created
    ? Number(document.created) * 1000
    : null

  // La taille renvoyée par Albert n'est pas la taille du fichier Pod
  // (elle dépend du texte extrait/indexé). On ne compare donc que les dates.
  if (podModifiedMs && albertCreatedMs &&
      albertCreatedMs + DATE_TOLERANCE_MS < podModifiedMs) {
    return {
      ...base,
      status: 'outdated',
      reason: 'pod-newer'
    }
  }

  if (!podModifiedMs || !albertCreatedMs) {
    return {
      ...base,
      status: 'unknown',
      reason: 'no-metadata'
    }
  }

  return {
    ...base,
    status: 'up-to-date',
    reason: 'in-sync'
  }
}

/**
 * Calcule l'état de l'index à partir des fichiers du Pod et des documents
 * renvoyés par Albert.
 * @param {object} params
 * @param {Array} params.podFiles
 * @param {Array} params.albertDocuments
 * @param {boolean} [params.needsEmpty]
 * @returns {object}
 */
export function computeIndexStatus ({
  publicUrl = '',
  podFiles = [],
  albertDocuments = [],
  needsEmpty = false
}) {
  const byName = new Map(
    albertDocuments.map((document) => [document.name, document])
  )

  const files = podFiles.map((file) => {
    const document = byName.get(expectedAlbertName(file))
    const compared = compareFile(file, document)

    if (
      !document &&
      needsEmpty &&
      file.name === SHARED_MARKDOWN_FILENAME
    ) {
      return {
        ...compared,
        status: 'empty',
        reason: 'no-shared-needs'
      }
    }

    return compared
  })

  const expectedNames = new Set(files.map((file) => file.expectedName))
  const orphans = albertDocuments
    .filter((document) => !expectedNames.has(document.name))
    .map((document) => ({
      name: document.name,
      albertId: document.id,
      albertCreated: document.created,
      albertSize: document.size
    }))

  const counts = {
    total: files.length,
    upToDate: files.filter((file) => file.status === 'up-to-date').length,
    outdated: files.filter((file) => file.status === 'outdated').length,
    missing: files.filter((file) => file.status === 'missing').length,
    empty: files.filter((file) => file.status === 'empty').length,
    unknown: files.filter((file) => file.status === 'unknown').length,
    orphans: orphans.length
  }

  return { publicUrl, files, orphans, counts }
}

/**
 * Lit le dossier public et l'index Albert, puis calcule l'état.
 * @returns {Promise<object>}
 */
export async function getPublicIndexStatus () {
  const { publicUrl, files } = await collectPublicFiles()

  let needsEmpty = false
  const needsFile = files.find(
    (file) => file.name === SHARED_MARKDOWN_FILENAME &&
      file.url.endsWith(`/public/${SHARED_MARKDOWN_FILENAME}`)
  )
  if (needsFile) {
    try {
      const content = await readFileInPod(needsFile.url)
      needsEmpty = parseNeedCollectionMarkdown(content).length === 0
    } catch {
      needsEmpty = false
    }
  }

  let albertDocuments = []
  try {
    albertDocuments = await getIndexedDocuments()
  } catch (error) {
    console.warn('Liste des documents Albert indisponible :', error.message)
    throw error
  }

  return computeIndexStatus({
    publicUrl,
    podFiles: files,
    albertDocuments,
    needsEmpty
  })
}

/**
 * Réindexe un fichier du dossier public.
 * @param {object} file
 * @returns {Promise<object|null>}
 */
export async function reindexPublicFile (file) {
  if (!file || !INDEXABLE_RE.test(file.name)) return null

  const content = await readFileInPod(file.url)

  if (file.url.endsWith(`/public/${SHARED_MARKDOWN_FILENAME}`)) {
    const needs = parseNeedCollectionMarkdown(content)
    return syncSharedNeedsToAlbert(needs, file.url, content)
  }

  if (/\.(md|markdown)$/i.test(file.name)) {
    const { frontmatter } = parseDocumentMarkdown(content)
    return reindexDocument({
      content,
      fileName: file.name,
      metadata: buildDocumentMetadata({
        uri: frontmatter.uri || file.url,
        author: frontmatter.author || '',
        date: frontmatter.date || new Date().toISOString(),
        parentUri: frontmatter.parentUri || null,
        forkUris: Array.isArray(frontmatter.forkUris)
          ? frontmatter.forkUris
          : []
      })
    })
  }

  return reindexDocument({
    content,
    fileName: file.name,
    metadata: buildDocumentMetadata({
      uri: file.url,
      author: '',
      date: new Date().toISOString()
    })
  })
}

/**
 * Réindexe tout le dossier public.
 * @param {object} [options]
 * @param {(progress: object) => void} [options.onProgress]
 * @returns {Promise<{ total: number, reindexed: number, failed: number, status: object }>}
 */
export async function reindexPublicFolder ({ onProgress } = {}) {
  const initial = await getPublicIndexStatus()
  const files = initial.files.filter((file) => file.status !== 'empty')

  let reindexed = 0
  let failed = 0

  for (let index = 0; index < files.length; index++) {
    const file = files[index]
    try {
      await reindexPublicFile(file)
      reindexed++
      onProgress?.({
        current: index + 1,
        total: files.length,
        file,
        status: 'reindexed'
      })
    } catch (error) {
      failed++
      console.warn(`Réindexation de ${file.name} impossible :`, error.message)
      onProgress?.({
        current: index + 1,
        total: files.length,
        file,
        status: 'failed',
        error
      })
    }
  }

  const status = await getPublicIndexStatus()
  return {
    total: files.length,
    reindexed,
    failed,
    status
  }
}

export default {
  collectPublicFiles,
  getIndexedDocuments,
  computeIndexStatus,
  getPublicIndexStatus,
  reindexPublicFile,
  reindexPublicFolder
}
