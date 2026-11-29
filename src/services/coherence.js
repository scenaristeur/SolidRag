import {
  getPodRoot,
  listContainer,
  readFileInPod
} from './solid'
import { parseDocumentMarkdown } from './document'

const TEXT_FILE_RE = /\.(md|markdown|txt|html|json|jsonld|ttl|csv)$/i
const MAX_DEPTH = 4
const MAX_FILES = 200
const MAX_CONTENT_LENGTH = 120000
const TITLE_THRESHOLD = 0.85
const CONTENT_THRESHOLD = 0.7

const STOPWORDS = new Set([
  'les', 'des', 'une', 'que', 'qui', 'pour', 'avec', 'dans', 'sur',
  'pas', 'est', 'sont', 'the', 'and', 'for', 'with', 'that', 'this',
  'from', 'are', 'was', 'were', 'you', 'your', 'not', 'have', 'has'
])

function normalize (text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/**
 * Hash FNV-1a simple, portable et déterministe.
 * @param {string} text
 * @returns {string}
 */
export function hashContent (text) {
  let hash = 2166136261
  const value = String(text || '')

  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return (hash >>> 0).toString(16)
}

function tokenSet (text) {
  return new Set(
    normalize(text)
      .match(/[a-z0-9]{3,}/g)
      ?.filter((word) => !STOPWORDS.has(word)) || []
  )
}

/**
 * Similarité de Jaccard sur les mots.
 * @param {string} a
 * @param {string} b
 * @returns {number} 0..1
 */
export function contentSimilarity (a, b) {
  const left = tokenSet(a)
  const right = tokenSet(b)

  if (left.size === 0 && right.size === 0) return 1
  if (left.size === 0 || right.size === 0) return 0

  let intersection = 0
  for (const word of left) {
    if (right.has(word)) intersection++
  }

  return intersection / (left.size + right.size - intersection)
}

/**
 * Distance de Levenshtein (itérative, mémoire linéaire).
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function levenshtein (a, b) {
  const left = normalize(a)
  const right = normalize(b)

  if (left === right) return 0
  if (left.length === 0) return right.length
  if (right.length === 0) return left.length

  let previous = Array.from({ length: right.length + 1 }, (_, i) => i)

  for (let i = 1; i <= left.length; i++) {
    const current = [i]
    for (let j = 1; j <= right.length; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      )
    }
    previous = current
  }

  return previous[right.length]
}

/**
 * Similarité de titres normalisés.
 * @param {string} a
 * @param {string} b
 * @returns {number} 0..1
 */
export function titleSimilarity (a, b) {
  const left = normalize(a).trim()
  const right = normalize(b).trim()

  if (!left && !right) return 1
  if (!left || !right) return 0

  const maxLength = Math.max(left.length, right.length)
  return 1 - (levenshtein(left, right) / maxLength)
}

function snippet (text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 180)
}

/**
 * Compare les fichiers analysés et produit des suggestions.
 * @param {Array} files
 * @returns {Array}
 */
export function analyzeFiles (files = []) {
  const suggestions = []

  for (let i = 0; i < files.length; i++) {
    for (let j = i + 1; j < files.length; j++) {
      const a = files[i]
      const b = files[j]
      let type = null
      let score = 0
      let reason = ''

      if (a.hash && a.hash === b.hash) {
        type = 'duplicate'
        score = 1
        reason = 'same-content'
      } else if (a.name === b.name && a.containerUrl !== b.containerUrl) {
        type = 'same-name'
        score = 1
        reason = 'same-filename'
      } else {
        const titleScore = titleSimilarity(a.title || a.name, b.title || b.name)
        const contentScore = contentSimilarity(a.body || '', b.body || '')

        if (titleScore >= TITLE_THRESHOLD) {
          type = 'similar'
          score = titleScore
          reason = 'similar-title'
        } else if (contentScore >= CONTENT_THRESHOLD) {
          type = 'similar'
          score = contentScore
          reason = 'similar-content'
        }
      }

      if (type) {
        suggestions.push({
          type,
          reason,
          score: Number(score.toFixed(3)),
          files: [a, b].map((file) => ({
            name: file.name,
            title: file.title,
            url: file.url,
            containerUrl: file.containerUrl,
            snippet: snippet(file.body),
            sourceWebId: file.sourceWebId || '',
            sourceName: file.sourceName || '',
            publicRead: Boolean(file.publicRead)
          }))
        })
      }
    }
  }

  return suggestions
    .sort((a, b) => b.score - a.score)
    .slice(0, 50)
}

function normalizeRoot (url) {
  if (!url) return ''
  return url.endsWith('/') ? url : `${url}/`
}

/**
 * Collecte les fichiers texte d'un Pod.
 *
 * Sans options, analyse le Pod connecté avec la session Solid. Avec `root`,
 * analyse un autre Pod en lecture publique (utile pour la comparaison
 * multi-comptes). La provenance est conservée sur chaque fichier.
 *
 * @param {object} [options]
 * @param {string} [options.root] Racine du Pod à parcourir.
 * @param {boolean} [options.public] Lecture sans authentification.
 * @param {string} [options.sourceWebId] WebID propriétaire du Pod.
 * @param {string} [options.sourceName] Nom affiché du propriétaire.
 * @returns {Promise<Array>}
 */
export async function collectPodTextFiles ({
  root,
  public: usePublic = false,
  sourceWebId = '',
  sourceName = ''
} = {}) {
  const base = normalizeRoot(root || await getPodRoot())
  const files = []

  async function walk (url, depth) {
    if (depth > MAX_DEPTH || files.length >= MAX_FILES) return

    let items = []
    try {
      items = await listContainer(url, { public: usePublic })
    } catch {
      return
    }

    for (const item of items) {
      if (files.length >= MAX_FILES) break
      if (item.isContainer) {
        await walk(item.url, depth + 1)
      } else if (TEXT_FILE_RE.test(item.name)) {
        files.push({
          ...item,
          containerUrl: url,
          sourceWebId,
          sourceName,
          publicRead: usePublic
        })
      }
    }
  }

  await walk(base, 0)
  return files
}

/**
 * Analyse de fichiers déjà collectés. Factorisée entre l'analyse du Pod courant
 * et la comparaison de plusieurs Pods.
 *
 * @param {Array} files
 * @param {{ onProgress?: Function }} [options]
 * @returns {Promise<object>}
 */
async function analyzeCollectedFiles (files, { onProgress } = {}) {
  const analyzed = []
  let failed = 0

  for (let index = 0; index < files.length; index++) {
    const file = files[index]
    try {
      const content = file.publicRead
        ? await readFileInPod(file.url, { public: true })
        : await readFileInPod(file.url)
      const limited = content.slice(0, MAX_CONTENT_LENGTH)
      const { frontmatter, body } = parseDocumentMarkdown(limited)
      analyzed.push({
        ...file,
        title: frontmatter.name || file.name.replace(/\.[^.]+$/, ''),
        body,
        hash: hashContent(body)
      })
    } catch (error) {
      failed++
      console.warn(`Analyse de ${file.name} impossible :`, error.message)
    }

    onProgress?.({
      current: index + 1,
      total: files.length,
      file
    })
  }

  const suggestions = analyzeFiles(analyzed)
  const counts = {
    files: analyzed.length,
    failed,
    duplicates: suggestions.filter((item) => item.type === 'duplicate').length,
    similar: suggestions.filter((item) => item.type === 'similar').length,
    sameName: suggestions.filter((item) => item.type === 'same-name').length
  }

  return {
    files: analyzed.map((file) => ({
      name: file.name,
      title: file.title,
      url: file.url,
      containerUrl: file.containerUrl,
      sourceWebId: file.sourceWebId,
      sourceName: file.sourceName,
      publicRead: file.publicRead
    })),
    suggestions,
    counts
  }
}

/**
 * Analyse complète du Pod connecté.
 * @param {object} [options]
 * @param {(progress: object) => void} [options.onProgress]
 * @returns {Promise<object>}
 */
export async function analyzePod ({ onProgress } = {}) {
  const files = await collectPodTextFiles()
  return analyzeCollectedFiles(files, { onProgress })
}

/**
 * Compare les dossiers publics de plusieurs Pods. Les comptes inaccessibles
 * sont ignorés : la comparaison reste utile même si l'un d'eux refuse la
 * lecture publique.
 *
 * @param {object} options
 * @param {Array<{webId: string, name?: string, podRoot?: string, publicUrl?: string}>} [options.accounts]
 * @param {(progress: object) => void} [options.onProgress]
 * @returns {Promise<object>}
 */
export async function analyzeAccounts ({ accounts = [], onProgress } = {}) {
  const files = []
  const seenUrls = new Set()

  for (const account of accounts) {
    // La comparaison ne porte que sur le dossier public : on évite de parcourir
    // (et de lire) des ressources privées appartenant à un autre Pod.
    const root = account.publicUrl
      ? normalizeRoot(account.publicUrl)
      : account.podRoot
        ? `${normalizeRoot(account.podRoot)}public/`
        : ''
    if (!root || !account.webId) continue

    try {
      const collected = await collectPodTextFiles({
        root,
        public: true,
        sourceWebId: account.webId,
        sourceName: account.name || ''
      })

      for (const file of collected) {
        if (seenUrls.has(file.url)) continue
        seenUrls.add(file.url)
        files.push(file)
      }
    } catch (error) {
      console.warn(`Comparaison du Pod ${account.webId} impossible :`, error.message)
    }
  }

  return analyzeCollectedFiles(files, { onProgress })
}

export default {
  hashContent,
  contentSimilarity,
  levenshtein,
  titleSimilarity,
  analyzeFiles,
  collectPodTextFiles,
  analyzePod,
  analyzeAccounts
}
