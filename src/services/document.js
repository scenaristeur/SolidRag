import yaml from 'js-yaml'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'

/**
 * Utilitaires de sérialisation / désérialisation des documents publiés.
 *
 * Un document est un fichier Markdown composé :
 *  - d'un frontmatter YAML-LD (métadonnées du document) ;
 *  - d'un corps Markdown.
 *
 * Le frontmatter reprend les métadonnées demandées par le backlog :
 * URI du document, WebID de l'auteur, date, document parent et forks.
 */

export const DOCUMENT_CONTEXT = 'https://www.w3.org/ns/activitystreams'

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/

/**
 * Construit l'objet de métadonnées YAML-LD d'un document.
 * @param {object} params
 * @param {string} params.uri URI canonique du document sur le Pod.
 * @param {string} params.title Titre du document.
 * @param {string} params.author WebID de l'auteur.
 * @param {string} [params.date] Date ISO 8601 (par défaut : maintenant).
 * @param {string|null} [params.parentUri] URI du document parent (fork).
 * @param {string[]} [params.forkUris] URI des forks descendants.
 * @param {object|null} [params.proof] Preuve ES256 du document.
 * @param {string} [params.type] Type du document (défaut : « Document »).
 * @returns {object}
 */
export function buildDocumentFrontmatter ({
  uri,
  title,
  author,
  date = new Date().toISOString(),
  parentUri = null,
  forkUris = [],
  proof = null,
  type = 'Document'
}) {
  const frontmatter = {
    '@context': DOCUMENT_CONTEXT,
    type,
    uri,
    name: title,
    author,
    date,
    parentUri,
    forkUris
  }
  if (proof) frontmatter.proof = proof
  return frontmatter
}

/**
 * Sérialise un document Markdown avec son frontmatter YAML-LD.
 * @param {object} params
 * @param {string} params.uri URI canonique du document.
 * @param {string} params.title Titre du document.
 * @param {string} params.body Corps Markdown.
 * @param {string} params.author WebID de l'auteur.
 * @param {string} [params.date] Date ISO 8601.
 * @param {string|null} [params.parentUri] URI du parent.
 * @param {string[]} [params.forkUris] URI des forks.
 * @param {object|null} [params.proof] Preuve ES256 du document.
 * @param {string} [params.type] Type du document (défaut : « Document »).
 * @returns {string} Document Markdown complet.
 */
export function buildDocumentMarkdown ({
  uri,
  title,
  body,
  author,
  date = new Date().toISOString(),
  parentUri = null,
  forkUris = [],
  proof = null,
  type = 'Document'
}) {
  const frontmatter = buildDocumentFrontmatter({
    uri,
    title,
    author,
    date,
    parentUri,
    forkUris,
    proof,
    type
  })
  const yamlText = yaml.dump(frontmatter, {
    lineWidth: -1,
    noRefs: true,
    sortKeys: false
  })
  return `---\n${yamlText}---\n\n${body}\n`
}

/**
 * Construit le document Markdown qui regroupe les besoins partagés.
 * Ce document est indexé dans Albert pour être retrouvé par le chat
 * de n'importe quel utilisateur.
 * @param {object} params
 * @param {string} params.uri URI du fichier public des besoins.
 * @param {Array} params.needs Besoins partagés.
 * @param {string} [params.date] Date ISO de mise à jour.
 * @returns {string}
 */
export function buildNeedCollectionMarkdown ({
  uri,
  needs,
  date = new Date().toISOString()
}) {
  const frontmatter = {
    '@context': DOCUMENT_CONTEXT,
    type: 'NeedCollection',
    uri,
    name: 'Besoins partagés',
    date,
    count: needs.length
  }

  const yamlText = yaml.dump(frontmatter, {
    lineWidth: -1,
    noRefs: true,
    sortKeys: false
  })

  const body = needs
    .map((need, index) => {
      const author = need.author || ''
      const authorName = need.authorName || getWebIdDisplayName(author)
      const authorProfile = getWebIdProfileUrl(author)

      return [
        `## Besoin ${index + 1}`,
        need.id ? `ID : ${need.id}` : '',
        `Auteur : ${authorName}`,
        authorProfile ? `Profil : ${authorProfile}` : '',
        author ? `WebID : ${author}` : '',
        `Date : ${need.date || ''}`,
        `Besoin : ${need.text}`
      ].filter(Boolean).join('\n')
    })
    .join('\n\n')

  return `---\n${yamlText}---\n\n${body}\n`
}

/**
 * Relit une liste de besoins partagés depuis son document Markdown.
 * @param {string} markdown
 * @returns {Array<{id: string|number, text: string, author: string, authorName: string, date: string, shared: boolean}>}
 */
export function parseNeedCollectionMarkdown (markdown) {
  const { frontmatter, body } = parseDocumentMarkdown(markdown)
  if (frontmatter.type !== 'NeedCollection') return []

  return body
    .split(/^## Besoin \d+\s*$/m)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const fields = {}
      let currentKey = null

      for (const line of block.split(/\r?\n/)) {
        const match = line.match(/^([A-Za-zÀ-ÿ]+)\s*:\s?(.*)$/)
        if (match) {
          currentKey = match[1].toLowerCase()
          fields[currentKey] = match[2]
        } else if (currentKey) {
          fields[currentKey] = `${fields[currentKey]}\n${line}`.trim()
        }
      }

      const rawId = (fields.id || '').trim()
      return {
        id: /^\d+$/.test(rawId) ? Number(rawId) : rawId,
        text: (fields.besoin || '').trim(),
        author: (fields.webid || fields.profil || '').trim(),
        authorName: (fields.auteur || '').trim(),
        date: (fields.date || '').trim(),
        shared: true
      }
    })
    .filter((need) => need.text)
}

/**
 * Construit le corps Markdown d'une réalisation / expérience.
 * Aucun champ de contribution, de score ou de mérite : seulement ce qui a été
 * rendu possible et ce qui en a été appris.
 *
 * @param {object} params
 * @param {string} [params.question] Question d'entrée.
 * @param {string} [params.place] Lieu de l'expérience.
 * @param {string} [params.resources] Ressources mobilisées.
 * @param {string} [params.happened] Ce qui s'est passé.
 * @param {string} [params.learned] Ce qu'on a appris.
 * @returns {string}
 */
export function buildExperienceBody ({
  question = '',
  place = '',
  resources = '',
  happened = '',
  learned = ''
} = {}) {
  const sections = [
    ['Question d’entrée', question],
    ['Lieu', place],
    ['Ressources mobilisées', resources],
    ['Ce qui s’est passé', happened],
    ['Ce qu’on a appris', learned]
  ]
    .map(([heading, value]) => [heading, String(value || '').trim()])
    .filter(([, value]) => value)

  return sections
    .map(([heading, value]) => `## ${heading}\n\n${value}`)
    .join('\n\n')
}

/**
 * Construit le document Markdown du carnet des possibles.
 * Ce fichier est volontairement lisible tel quel : il ne contient que des
 * entrées Markdown, sans compteur ni classement.
 *
 * @param {object} params
 * @param {string} params.uri URI publique du carnet.
 * @param {Array} params.entries Entrées du carnet.
 * @param {string} [params.date] Date ISO de mise à jour.
 * @returns {string}
 */
export function buildCarnetCollectionMarkdown ({
  uri,
  entries = [],
  date = new Date().toISOString()
}) {
  const frontmatter = {
    '@context': DOCUMENT_CONTEXT,
    type: 'CarnetCollection',
    uri,
    name: 'Carnet des possibles',
    date,
    count: entries.length
  }

  const yamlText = yaml.dump(frontmatter, {
    lineWidth: -1,
    noRefs: true,
    sortKeys: false
  })

  const body = entries
    .map((entry, index) => {
      const author = entry.author || ''
      const authorName = entry.authorName || getWebIdDisplayName(author)
      const authorProfile = getWebIdProfileUrl(author)

      return [
        `## Possible ${index + 1}`,
        entry.id ? `ID : ${entry.id}` : '',
        `Genre : ${entry.kind || 'envie'}`,
        entry.title ? `Titre : ${entry.title}` : '',
        `Auteur : ${authorName}`,
        authorProfile ? `Profil : ${authorProfile}` : '',
        author ? `WebID : ${author}` : '',
        `Date : ${entry.date || ''}`,
        entry.availability ? `Disponibilité : ${entry.availability}` : '',
        entry.url ? `Lien : ${entry.url}` : '',
        `Possible : ${entry.text || entry.title || ''}`
      ].filter(Boolean).join('\n')
    })
    .join('\n\n')

  return `---\n${yamlText}---\n\n${body}\n`
}

/**
 * Relit les entrées du carnet depuis son document Markdown.
 * @param {string} markdown
 * @returns {Array<object>}
 */
export function parseCarnetCollectionMarkdown (markdown) {
  const { frontmatter, body } = parseDocumentMarkdown(markdown)
  if (frontmatter.type !== 'CarnetCollection') return []

  return body
    .split(/^## Possible \d+\s*$/m)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const fields = {}
      let currentKey = null

      for (const line of block.split(/\r?\n/)) {
        const match = line.match(/^([A-Za-zÀ-ÿ]+)\s*:\s?(.*)$/)
        if (match) {
          currentKey = match[1].toLowerCase()
          fields[currentKey] = match[2]
        } else if (currentKey) {
          fields[currentKey] = `${fields[currentKey]}\n${line}`.trim()
        }
      }

      const rawId = (fields.id || '').trim()
      return {
        id: /^\d+$/.test(rawId) ? Number(rawId) : rawId,
        kind: (fields.genre || 'envie').trim(),
        title: (fields.titre || '').trim(),
        text: (fields.possible || '').trim(),
        author: (fields.webid || fields.profil || '').trim(),
        authorName: (fields.auteur || '').trim(),
        date: (fields.date || '').trim(),
        availability: (fields['disponibilité'] || fields.disponibilite || '').trim(),
        url: (fields.lien || '').trim(),
        shared: true
      }
    })
    .filter((entry) =>
      entry.text || entry.title || entry.url || entry.availability
    )
}

/**
 * Construit le document Markdown des Auberges et relais.
 *
 * Ce fichier est un annuaire public minimal : il ne contient ni score, ni
 * classement, ni compteur de contribution. Chaque entrée décrit un lieu, une
 * organisation, une compétence, une idée ou une envie de participer.
 *
 * @param {object} params
 * @param {string} params.uri URI publique de l'annuaire.
 * @param {Array} params.entries Contributions publiées.
 * @param {string} [params.date] Date ISO de mise à jour.
 * @returns {string}
 */
export function buildAubergeCollectionMarkdown ({
  uri,
  entries = [],
  date = new Date().toISOString()
}) {
  const frontmatter = {
    '@context': DOCUMENT_CONTEXT,
    type: 'AubergeCollection',
    uri,
    name: 'Auberges et relais',
    date,
    count: entries.length
  }

  const yamlText = yaml.dump(frontmatter, {
    lineWidth: -1,
    noRefs: true,
    sortKeys: false
  })

  const body = entries
    .map((entry, index) => {
      const author = entry.author || ''
      const authorName = entry.authorName || getWebIdDisplayName(author)
      const authorProfile = getWebIdProfileUrl(author)
      const themes = Array.isArray(entry.themes)
        ? entry.themes.join(', ')
        : String(entry.themes || '')
      const name = entry.name || entry.title || ''

      return [
        `## Auberge ${index + 1}`,
        entry.id ? `ID : ${entry.id}` : '',
        `Type : ${entry.kind || 'lieu'}`,
        name ? `Titre : ${name}` : '',
        entry.territory ? `Territoire : ${entry.territory}` : '',
        themes ? `Thématiques : ${themes}` : '',
        `Auteur : ${authorName}`,
        authorProfile ? `Profil : ${authorProfile}` : '',
        author ? `WebID : ${author}` : '',
        `Date : ${entry.date || ''}`,
        entry.availability ? `Disponibilité : ${entry.availability}` : '',
        entry.contact ? `Contact : ${entry.contact}` : '',
        entry.url ? `Lien : ${entry.url}` : '',
        `Description : ${entry.description || entry.text || name}`
      ].filter(Boolean).join('\n')
    })
    .join('\n\n')

  return `---\n${yamlText}---\n\n${body}\n`
}

/**
 * Relit les contributions depuis le document Markdown des Auberges.
 * @param {string} markdown
 * @returns {Array<object>}
 */
export function parseAubergeCollectionMarkdown (markdown) {
  const { frontmatter, body } = parseDocumentMarkdown(markdown)
  if (frontmatter.type !== 'AubergeCollection') return []

  return body
    .split(/^## Auberge \d+\s*$/m)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const fields = {}
      let currentKey = null

      for (const line of block.split(/\r?\n/)) {
        const match = line.match(/^([A-Za-zÀ-ÿ]+)\s*:\s?(.*)$/)
        if (match) {
          currentKey = match[1].toLowerCase()
          fields[currentKey] = match[2]
        } else if (currentKey) {
          fields[currentKey] = `${fields[currentKey]}\n${line}`.trim()
        }
      }

      const rawId = (fields.id || '').trim()
      const name = (fields.titre || '').trim()
      const themes = (fields['thématiques'] || fields.thematiques || '')
        .split(',')
        .map((theme) => theme.trim())
        .filter(Boolean)

      return {
        id: /^\d+$/.test(rawId) ? Number(rawId) : rawId,
        kind: (fields.type || 'lieu').trim(),
        name,
        title: name,
        territory: (fields.territoire || '').trim(),
        themes,
        description: (fields.description || '').trim(),
        text: (fields.description || '').trim(),
        availability:
          (fields['disponibilité'] || fields.disponibilite || '').trim(),
        contact: (fields.contact || '').trim(),
        author: (fields.webid || fields.profil || '').trim(),
        authorName: (fields.auteur || '').trim(),
        date: (fields.date || '').trim(),
        url: (fields.lien || '').trim(),
        shared: true
      }
    })
    .filter((entry) => entry.name || entry.description)
}

/**
 * Sépare le frontmatter YAML-LD du corps Markdown.
 * @param {string} markdown Document Markdown complet.
 * @returns {{ frontmatter: object, body: string }}
 */
export function parseDocumentMarkdown (markdown) {
  const source = typeof markdown === 'string' ? markdown : ''
  const match = source.match(FRONTMATTER_RE)

  if (!match) {
    return { frontmatter: {}, body: source }
  }

  let frontmatter = {}
  try {
    frontmatter = yaml.load(match[1]) || {}
  } catch (error) {
    throw new Error(`Frontmatter YAML-LD invalide : ${error.message}`)
  }

  return {
    frontmatter,
    body: match[2].replace(/^\r?\n/, '')
  }
}

/**
 * Prépare les métadonnées scalaires transmises à Albert lors de l'indexation.
 * L'API Albert n'accepte que des valeurs primitives (chaînes, nombres,
 * booléens) et limite chaque valeur à 255 caractères.
 * @param {object} params
 * @param {string} params.uri URI du document.
 * @param {string} params.author WebID de l'auteur.
 * @param {string} [params.date] Date ISO 8601.
 * @param {string|null} [params.parentUri] URI du parent.
 * @param {string[]} [params.forkUris] URI des forks.
 * @param {string} [params.type] Type du document.
 * @returns {object}
 */
export function buildDocumentMetadata ({
  uri,
  author,
  date = new Date().toISOString(),
  parentUri = null,
  forkUris = [],
  type = ''
}) {
  const metadata = { uri, author, date }

  if (type) {
    metadata.type = type
  }
  if (parentUri) {
    metadata.parent_uri = parentUri
  }
  if (Array.isArray(forkUris) && forkUris.length > 0) {
    metadata.fork_uris = forkUris.join(',')
  }

  return Object.fromEntries(
    Object.entries(metadata)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => [key, String(value).slice(0, 255)])
  )
}
