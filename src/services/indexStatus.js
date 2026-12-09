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
  parseAubergeCollectionMarkdown,
  parseCarnetCollectionMarkdown,
  parseDocumentMarkdown,
  parseNeedCollectionMarkdown
} from './document'
import {
  syncSharedNeedsToAlbert,
  SHARED_MARKDOWN_FILENAME,
  SHARED_NEEDS_ALBERT_FILENAME
} from './needs'
import {
  syncSharedCarnetToAlbert,
  SHARED_CARNET_FILENAME,
  SHARED_CARNET_ALBERT_FILENAME
} from './carnet'
import {
  syncSharedAubergesToAlbert,
  SHARED_AUBERGES_FILENAME,
  SHARED_AUBERGES_ALBERT_FILENAME
} from './auberges'
import { recordReindexRun } from './reindexHistory'

const INDEXABLE_RE = /\.(md|markdown|txt|html)$/i
const MAX_DEPTH = 4
const MAX_FILES = 300
const DATE_TOLERANCE_MS = 60000
const INDEX_HASH_STORAGE_KEY = 'solid-albert-index-hashes'
const HASH_CONCURRENCY = 4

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
  if (
    file.name === SHARED_MARKDOWN_FILENAME &&
    file.url.endsWith(`/public/${SHARED_MARKDOWN_FILENAME}`)
  ) {
    return SHARED_NEEDS_ALBERT_FILENAME
  }

  if (
    file.name === SHARED_CARNET_FILENAME &&
    file.url.endsWith(`/public/${SHARED_CARNET_FILENAME}`)
  ) {
    return SHARED_CARNET_ALBERT_FILENAME
  }

  if (
    file.name === SHARED_AUBERGES_FILENAME &&
    file.url.endsWith(`/public/${SHARED_AUBERGES_FILENAME}`)
  ) {
    return SHARED_AUBERGES_ALBERT_FILENAME
  }

  return file.name
}

/**
 * Calcule une empreinte FNV-1a 32 bits du contenu.
 * Suffisante pour détecter un changement de contenu sans dépendre du navigateur.
 * @param {string} content
 * @returns {string}
 */
export function hashContent (content) {
  let hash = 0x811c9dc5
  const text = String(content || '')

  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }

  return (hash >>> 0).toString(16).padStart(8, '0')
}

function loadIndexHashes () {
  try {
    const stored = localStorage.getItem(INDEX_HASH_STORAGE_KEY)
    return stored ? JSON.parse(stored) : {}
  } catch {
    return {}
  }
}

function saveIndexHashes (hashes) {
  try {
    localStorage.setItem(INDEX_HASH_STORAGE_KEY, JSON.stringify(hashes))
  } catch {
    // localStorage indisponible : la comparaison par hash est ignorée.
  }
}

function rememberIndexHash (file, content) {
  const hashes = loadIndexHashes()
  hashes[file.url] = hashContent(content)
  saveIndexHashes(hashes)
}

function pruneIndexHashes (files) {
  // Liste potentiellement tronquée : ne pas supprimer les empreintes des
  // fichiers qui n'ont simplement pas été parcourus.
  if (files.length >= MAX_FILES) return

  const expected = new Set(files.map((file) => file.url))
  const hashes = loadIndexHashes()
  let changed = false

  for (const url of Object.keys(hashes)) {
    if (!expected.has(url)) {
      delete hashes[url]
      changed = true
    }
  }

  if (changed) saveIndexHashes(hashes)
}

async function computeContentHashes (files, hashes) {
  const result = {}
  const targets = files.filter((file) => hashes[file.url])
  let cursor = 0

  async function worker () {
    while (cursor < targets.length) {
      const file = targets[cursor++]
      try {
        const content = await readFileInPod(file.url)
        result[file.url] = hashContent(content)
      } catch {
        // Lecture impossible : on retombe sur la comparaison par date.
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(HASH_CONCURRENCY, targets.length) },
      () => worker()
    )
  )

  return result
}

/**
 * Ne garde que les fichiers situés dans un dossier donné.
 * @param {Array} files
 * @param {string} folderUrl
 * @returns {Array}
 */
export function filterFilesForFolder (files = [], folderUrl = '') {
  if (!folderUrl) return files
  const base = folderUrl.endsWith('/') ? folderUrl : `${folderUrl}/`
  return files.filter((file) => file.url.startsWith(base))
}

/**
 * Vrai pour un fichier qui doit être réindexé par une exécution ciblée.
 * @param {string} status
 * @returns {boolean}
 */
export function isStaleStatus (status) {
  return status === 'outdated' || status === 'missing'
}

function compareFile (file, document, cachedHash, contentHash) {
  const expectedName = expectedAlbertName(file)
  const base = {
    ...file,
    expectedName,
    albertId: document?.id ?? null,
    albertCreated: document?.created ?? null,
    albertSize: document?.size ?? null,
    contentHash: contentHash || ''
  }

  if (!document) {
    return {
      ...base,
      status: 'missing',
      reason: 'not-indexed'
    }
  }

  // Comparaison fine : si une empreinte est connue, elle prime sur les dates.
  if (cachedHash && contentHash) {
    if (contentHash === cachedHash) {
      return {
        ...base,
        status: 'up-to-date',
        reason: 'in-sync'
      }
    }

    return {
      ...base,
      status: 'outdated',
      reason: 'content-changed'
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
 * @param {boolean} [params.carnetEmpty]
 * @param {boolean} [params.aubergesEmpty]
 * @param {object} [params.hashes] Empreintes connues, par nom Albert attendu.
 * @param {object} [params.contentHashes] Empreintes recalculées, par nom Albert attendu.
 * @returns {object}
 */
export function computeIndexStatus ({
  publicUrl = '',
  podFiles = [],
  albertDocuments = [],
  needsEmpty = false,
  carnetEmpty = false,
  aubergesEmpty = false,
  hashes = {},
  contentHashes = {}
}) {
  const byName = new Map(
    albertDocuments.map((document) => [document.name, document])
  )

  const files = podFiles.map((file) => {
    const expectedName = expectedAlbertName(file)
    const document = byName.get(expectedName)
    const compared = compareFile(
      file,
      document,
      hashes[file.url],
      contentHashes[file.url]
    )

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

    if (
      !document &&
      carnetEmpty &&
      file.name === SHARED_CARNET_FILENAME
    ) {
      return {
        ...compared,
        status: 'empty',
        reason: 'no-carnet-entries'
      }
    }

    if (
      !document &&
      aubergesEmpty &&
      file.name === SHARED_AUBERGES_FILENAME
    ) {
      return {
        ...compared,
        status: 'empty',
        reason: 'no-auberge-entries'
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
 * @param {{ deepCheck?: boolean }} [options]
 * @returns {Promise<object>}
 */
export async function getPublicIndexStatus ({ deepCheck = true } = {}) {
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

  let carnetEmpty = false
  const carnetFile = files.find(
    (file) => file.name === SHARED_CARNET_FILENAME &&
      file.url.endsWith(`/public/${SHARED_CARNET_FILENAME}`)
  )
  if (carnetFile) {
    try {
      const content = await readFileInPod(carnetFile.url)
      carnetEmpty = parseCarnetCollectionMarkdown(content).length === 0
    } catch {
      carnetEmpty = false
    }
  }

  let aubergesEmpty = false
  const aubergesFile = files.find(
    (file) => file.name === SHARED_AUBERGES_FILENAME &&
      file.url.endsWith(`/public/${SHARED_AUBERGES_FILENAME}`)
  )
  if (aubergesFile) {
    try {
      const content = await readFileInPod(aubergesFile.url)
      aubergesEmpty = parseAubergeCollectionMarkdown(content).length === 0
    } catch {
      aubergesEmpty = false
    }
  }

  let albertDocuments = []
  try {
    albertDocuments = await getIndexedDocuments()
  } catch (error) {
    console.warn('Liste des documents Albert indisponible :', error.message)
    throw error
  }

  const hashes = loadIndexHashes()
  const indexedNames = new Set(
    albertDocuments.map((document) => document.name)
  )
  const contentHashes = deepCheck
    ? await computeContentHashes(
      files.filter((file) => indexedNames.has(expectedAlbertName(file))),
      hashes
    )
    : {}

  const status = computeIndexStatus({
    publicUrl,
    podFiles: files,
    albertDocuments,
    needsEmpty,
    carnetEmpty,
    aubergesEmpty,
    hashes,
    contentHashes
  })

  pruneIndexHashes(files)
  return status
}

async function doReindexPublicFile (file) {
  const content = await readFileInPod(file.url)

  if (file.url.endsWith(`/public/${SHARED_MARKDOWN_FILENAME}`)) {
    const needs = parseNeedCollectionMarkdown(content)
    const result = await syncSharedNeedsToAlbert(needs, file.url, content)
    rememberIndexHash(file, content)
    return result
  }

  if (file.url.endsWith(`/public/${SHARED_CARNET_FILENAME}`)) {
    const entries = parseCarnetCollectionMarkdown(content)
    const result = await syncSharedCarnetToAlbert(entries, file.url, content)
    rememberIndexHash(file, content)
    return result
  }

  if (file.url.endsWith(`/public/${SHARED_AUBERGES_FILENAME}`)) {
    const entries = parseAubergeCollectionMarkdown(content)
    const result = await syncSharedAubergesToAlbert(entries, file.url, content)
    rememberIndexHash(file, content)
    return result
  }

  if (/\.(md|markdown)$/i.test(file.name)) {
    const { frontmatter } = parseDocumentMarkdown(content)
    const result = await reindexDocument({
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
    rememberIndexHash(file, content)
    return result
  }

  const result = await reindexDocument({
    content,
    fileName: file.name,
    metadata: buildDocumentMetadata({
      uri: file.url,
      author: '',
      date: new Date().toISOString()
    })
  })
  rememberIndexHash(file, content)
  return result
}

/**
 * Réindexe un fichier du dossier public et consigne l'exécution.
 * @param {object} file
 * @param {object} [options]
 * @param {boolean} [options.recordHistory]
 * @param {'manual'|'scheduled'} [options.trigger]
 * @returns {Promise<object|null>}
 */
export async function reindexPublicFile (
  file,
  { recordHistory = true, trigger = 'manual' } = {}
) {
  if (!file || !INDEXABLE_RE.test(file.name)) return null

  let failed = 0
  try {
    return await doReindexPublicFile(file)
  } catch (error) {
    failed = 1
    throw error
  } finally {
    if (recordHistory) {
      recordReindexRun({
        trigger,
        folderUrl: file.containerUrl || '',
        total: 1,
        reindexed: failed ? 0 : 1,
        failed,
        staleCount: failed ? 0 : 1
      })
    }
  }
}

/**
 * Réindexe tout le dossier public ou un sous-dossier.
 * @param {object} [options]
 * @param {string} [options.folderUrl] Sous-dossier à réindexer.
 * @param {boolean} [options.onlyStale] Ne réindexer que les fichiers obsolètes ou non indexés.
 * @param {'manual'|'scheduled'} [options.trigger] Origine de l'exécution.
 * @param {(progress: object) => void} [options.onProgress]
 * @returns {Promise<{ total: number, reindexed: number, failed: number, staleCount: number, status: object, folderUrl: string }>}
 */
export async function reindexPublicFolder ({
  folderUrl = '',
  onlyStale = false,
  trigger = 'manual',
  onProgress
} = {}) {
  const initial = await getPublicIndexStatus({ deepCheck: false })
  const scopedFiles = filterFilesForFolder(initial.files, folderUrl)
  const files = scopedFiles.filter((file) =>
    file.status !== 'empty' && (!onlyStale || isStaleStatus(file.status))
  )
  const staleCount = files.filter((file) => isStaleStatus(file.status)).length

  let reindexed = 0
  let failed = 0

  for (let index = 0; index < files.length; index++) {
    const file = files[index]
    try {
      await reindexPublicFile(file, { recordHistory: false, trigger })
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

  recordReindexRun({
    trigger,
    folderUrl,
    total: files.length,
    reindexed,
    failed,
    staleCount
  })

  const status = await getPublicIndexStatus()
  return {
    total: files.length,
    reindexed,
    failed,
    staleCount,
    status,
    folderUrl
  }
}

export default {
  collectPublicFiles,
  getIndexedDocuments,
  hashContent,
  filterFilesForFolder,
  isStaleStatus,
  computeIndexStatus,
  getPublicIndexStatus,
  reindexPublicFile,
  reindexPublicFolder
}
