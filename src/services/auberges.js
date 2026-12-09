import {
  ensureContainer,
  getPodRoot,
  readFileInPod,
  writeFileAtUrl
} from './solid'
import {
  buildAubergeCollectionMarkdown,
  parseAubergeCollectionMarkdown
} from './document'
import { reindexDocument, unpublishDocument } from './albert'
import { normalizeMatchText } from './matching'

/**
 * Les Auberges et relais sont une surcouche Pod-first : chaque personne ou
 * organisation publie ses contributions dans son propre `public/auberges.md`.
 * L'annuaire agrège ces fichiers sans plateforme centrale et sans classement
 * des personnes ou des lieux.
 */
const SHARED_CONTAINER = 'public/'
export const SHARED_AUBERGES_FILENAME = 'auberges.md'
export const SHARED_AUBERGES_ALBERT_FILENAME = 'shared-auberges.md'

export const AUBERGE_KINDS = Object.freeze([
  'lieu',
  'organisation',
  'competence',
  'idee',
  'participation'
])

function podBase (podRoot) {
  return podRoot.endsWith('/') ? podRoot : `${podRoot}/`
}

function entryId (entry, index) {
  return entry.id || `auberge-${entry.date || ''}-${index}`
}

export function normalizeAubergeKind (kind) {
  const value = String(kind || '').toLowerCase()
  return AUBERGE_KINDS.includes(value) ? value : 'lieu'
}

/**
 * Charge les contributions depuis `public/auberges.md`.
 * L'absence du fichier n'est pas une erreur : l'annuaire est vide.
 * @returns {Promise<{ entries: Array, source: 'markdown'|'none' }>}
 */
export async function loadSharedAubergesFromPod () {
  const podRoot = await getPodRoot()
  const url = `${podBase(podRoot)}${SHARED_CONTAINER}${SHARED_AUBERGES_FILENAME}`

  try {
    const content = await readFileInPod(url)
    return {
      entries: parseAubergeCollectionMarkdown(content),
      source: 'markdown'
    }
  } catch {
    return { entries: [], source: 'none' }
  }
}

/**
 * Retourne l'URL du fichier Markdown des Auberges.
 * @returns {Promise<string>}
 */
export async function getSharedAubergesUrl () {
  const podRoot = await getPodRoot()
  return `${podBase(podRoot)}${SHARED_CONTAINER}${SHARED_AUBERGES_FILENAME}`
}

/**
 * Écrit les contributions dans un unique fichier Markdown public.
 * @param {Array} entries
 * @returns {Promise<{ url: string, markdown: string }>}
 */
export async function saveSharedAubergesToPod (entries = []) {
  const podRoot = await getPodRoot()
  const containerUrl = `${podBase(podRoot)}${SHARED_CONTAINER}`
  await ensureContainer(containerUrl)

  const url = `${containerUrl}${SHARED_AUBERGES_FILENAME}`
  const markdown = buildAubergeCollectionMarkdown({
    uri: url,
    entries
  })

  await writeFileAtUrl(url, markdown, 'text/markdown;charset=utf-8')
  return { url, markdown }
}

/**
 * Indexe exactement le même Markdown dans Albert.
 * @param {Array} entries
 * @param {string} uri
 * @param {string} [markdown]
 * @returns {Promise<object|null>}
 */
export async function syncSharedAubergesToAlbert (entries = [], uri, markdown) {
  if (!Array.isArray(entries) || entries.length === 0) {
    await unpublishDocument({ fileName: SHARED_AUBERGES_ALBERT_FILENAME })
    return null
  }

  const content = markdown || buildAubergeCollectionMarkdown({
    uri,
    entries
  })

  const metadata = {
    type: 'auberges',
    date: new Date().toISOString(),
    count: String(entries.length)
  }
  if (uri) metadata.uri = uri

  return reindexDocument({
    content,
    fileName: SHARED_AUBERGES_ALBERT_FILENAME,
    metadata
  })
}

function normalizeEntry (entry, index, { own = false } = {}) {
  const name = entry.name || entry.title || ''
  return {
    ...entry,
    id: entryId(entry, index),
    kind: normalizeAubergeKind(entry.kind),
    name,
    title: name,
    description: entry.description || entry.text || name,
    themes: Array.isArray(entry.themes)
      ? entry.themes
      : String(entry.themes || '')
        .split(',')
        .map((theme) => theme.trim())
        .filter(Boolean),
    own
  }
}

function directoryKey (entry) {
  return [
    entry.sourceWebId || '',
    entry.author || '',
    entry.id || '',
    normalizeMatchText(entry.name || entry.description || '')
  ].join('|')
}

/**
 * Agrège l'annuaire à partir des contributions du Pod courant et de celles
 * découvertes chez les amis déclarés. Aucun score ni classement n'est ajouté :
 * les entrées restent dans l'ordre où leurs auteurs les ont publiées.
 *
 * @param {object} params
 * @param {Array} [params.ownEntries]
 * @param {Array} [params.friendAuberges]
 * @returns {Array<object>}
 */
export function buildAubergeDirectory ({
  ownEntries = [],
  friendAuberges = []
} = {}) {
  const entries = [
    ...ownEntries.map((entry, index) => normalizeEntry(entry, index, { own: true })),
    ...friendAuberges.map((entry, index) => normalizeEntry(entry, index))
  ]

  const seen = new Set()
  return entries.filter((entry) => {
    const key = directoryKey(entry)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export default {
  AUBERGE_KINDS,
  SHARED_AUBERGES_FILENAME,
  SHARED_AUBERGES_ALBERT_FILENAME,
  normalizeAubergeKind,
  loadSharedAubergesFromPod,
  getSharedAubergesUrl,
  saveSharedAubergesToPod,
  syncSharedAubergesToAlbert,
  buildAubergeDirectory
}
