import {
  ensureContainer,
  getPodRoot,
  readFileInPod,
  writeFileAtUrl
} from './solid'
import {
  buildCarnetCollectionMarkdown,
  parseCarnetCollectionMarkdown
} from './document'
import { reindexDocument, unpublishDocument } from './albert'
import {
  normalizeMatchText,
  tokenizeMatchText
} from './matching'

/**
 * Le carnet des possibles n'est pas un magasin parallèle : c'est une vue qui
 * agrège des sources déjà contrôlées par leurs détenteurs (besoins, compétences,
 * réalisations) et un petit fichier Markdown public pour les entrées qui n'ont
 * pas encore d'autre foyer sur le Pod.
 */
const SHARED_CONTAINER = 'public/'
export const SHARED_CARNET_FILENAME = 'carnet.md'
export const SHARED_CARNET_ALBERT_FILENAME = 'shared-carnet.md'

export const CARNET_KINDS = Object.freeze([
  'envie',
  'capacite',
  'realisation',
  'disponibilite'
])

function podBase (podRoot) {
  return podRoot.endsWith('/') ? podRoot : `${podRoot}/`
}

function entryId (entry, index) {
  return entry.id || `carnet-${entry.date || ''}-${index}`
}

/**
 * Charge les entrées du carnet depuis `public/carnet.md`.
 * L'absence du fichier n'est pas une erreur : le carnet est vide.
 * @returns {Promise<{ entries: Array, source: 'markdown'|'none' }>}
 */
export async function loadSharedCarnetFromPod () {
  const podRoot = await getPodRoot()
  const url = `${podBase(podRoot)}${SHARED_CONTAINER}${SHARED_CARNET_FILENAME}`

  try {
    const content = await readFileInPod(url)
    return {
      entries: parseCarnetCollectionMarkdown(content),
      source: 'markdown'
    }
  } catch {
    return { entries: [], source: 'none' }
  }
}

/**
 * Retourne l'URL du fichier Markdown du carnet.
 * @returns {Promise<string>}
 */
export async function getSharedCarnetUrl () {
  const podRoot = await getPodRoot()
  return `${podBase(podRoot)}${SHARED_CONTAINER}${SHARED_CARNET_FILENAME}`
}

/**
 * Écrit les entrées du carnet dans un unique fichier Markdown public.
 * @param {Array} entries
 * @returns {Promise<{ url: string, markdown: string }>}
 */
export async function saveSharedCarnetToPod (entries = []) {
  const podRoot = await getPodRoot()
  const containerUrl = `${podBase(podRoot)}${SHARED_CONTAINER}`
  await ensureContainer(containerUrl)

  const url = `${containerUrl}${SHARED_CARNET_FILENAME}`
  const markdown = buildCarnetCollectionMarkdown({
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
export async function syncSharedCarnetToAlbert (entries = [], uri, markdown) {
  if (!Array.isArray(entries) || entries.length === 0) {
    await unpublishDocument({ fileName: SHARED_CARNET_ALBERT_FILENAME })
    return null
  }

  const content = markdown || buildCarnetCollectionMarkdown({
    uri,
    entries
  })

  const metadata = {
    type: 'carnet',
    date: new Date().toISOString(),
    count: String(entries.length)
  }
  if (uri) metadata.uri = uri

  return reindexDocument({
    content,
    fileName: SHARED_CARNET_ALBERT_FILENAME,
    metadata
  })
}

function normalizeKind (kind) {
  const value = String(kind || '').toLowerCase()
  if (value === 'capacité') return 'capacite'
  if (value === 'réalisation') return 'realisation'
  if (value === 'disponibilité') return 'disponibilite'
  return CARNET_KINDS.includes(value) ? value : 'envie'
}

function skillCapacity (skill, source = {}) {
  const label = String(skill || '').trim()
  if (!label) return null
  return {
    id: `${source.webId || 'moi'}-capacity-${normalizeMatchText(label)}`,
    kind: 'capacite',
    text: label,
    title: label,
    author: source.webId || '',
    authorName: source.name || source.authorName || '',
    sourceUrl: source.profileUrl || ''
  }
}

/**
 * Agrège les sources existantes en une vue unique du carnet.
 * Aucun score de personne n'est ajouté : la correspondance sert à se
 * rencontrer, jamais à classer les individus.
 *
 * @param {object} params
 * @param {Array} [params.needs]
 * @param {string[]} [params.ownSkills]
 * @param {Array} [params.friends]
 * @param {Array} [params.entries]
 * @returns {{desires: Array, capacities: Array, realisations: Array, availabilities: Array}}
 */
export function buildCarnetView ({
  needs = [],
  ownSkills = [],
  friends = [],
  entries = []
} = {}) {
  const desires = needs.map((need, index) => ({
    id: entryId(need, index),
    kind: 'envie',
    text: need.text || '',
    author: need.author || '',
    authorName: need.authorName || '',
    date: need.date || '',
    availability: need.availability || '',
    sourceUrl: need.sourceUrl || need.uri || ''
  }))

  const capacities = []
  for (const skill of ownSkills) {
    const capacity = skillCapacity(skill)
    if (capacity) capacities.push(capacity)
  }
  for (const friend of friends) {
    for (const skill of friend.skills || []) {
      const capacity = skillCapacity(skill, friend)
      if (capacity) capacities.push(capacity)
    }
  }

  const realisations = []
  const availabilities = []

  for (const [index, rawEntry] of entries.entries()) {
    const entry = {
      ...rawEntry,
      id: entryId(rawEntry, index),
      kind: normalizeKind(rawEntry.kind)
    }

    if (entry.kind === 'envie') desires.push(entry)
    else if (entry.kind === 'capacite') capacities.push(entry)
    else if (entry.kind === 'realisation') realisations.push(entry)
    else if (entry.kind === 'disponibilite') availabilities.push(entry)
  }

  return {
    desires,
    capacities: dedupeCapacities(capacities),
    realisations,
    availabilities
  }
}

function dedupeCapacities (capacities) {
  const seen = new Set()
  return capacities.filter((capacity) => {
    const key = [
      capacity.author || '',
      normalizeMatchText(capacity.text || capacity.title || '')
    ].join('|')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Retrouve les entrées du carnet liées à un sujet.
 * @param {Array} entries
 * @param {string} topic
 * @param {number} [limit]
 * @returns {Array}
 */
export function matchCarnetEntries (entries = [], topic = '', limit = 8) {
  const tokens = tokenizeMatchText(topic)
  if (tokens.length === 0) return []

  return entries
    .map((entry) => {
      const text = normalizeMatchText([
        entry.kind,
        entry.text,
        entry.title,
        entry.availability,
        entry.authorName
      ].join(' '))
      const matches = tokens.filter((token) => text.includes(token))
      if (matches.length === 0) return null
      return { ...entry, matchedTokens: matches }
    })
    .filter(Boolean)
    .sort((a, b) => b.matchedTokens.length - a.matchedTokens.length)
    .slice(0, limit)
}

export default {
  CARNET_KINDS,
  SHARED_CARNET_FILENAME,
  SHARED_CARNET_ALBERT_FILENAME,
  loadSharedCarnetFromPod,
  getSharedCarnetUrl,
  saveSharedCarnetToPod,
  syncSharedCarnetToAlbert,
  buildCarnetView,
  matchCarnetEntries
}
