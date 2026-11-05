import { buildDocumentMarkdown, parseDocumentMarkdown } from './document'

function toIsoDate (value, fallback = new Date().toISOString()) {
  if (value instanceof Date) return value.toISOString()
  return value || fallback
}

/**
 * Construit le Markdown d'un fork à partir du document parent.
 * Le fork reçoit l'URI du parent dans `parentUri` et démarre avec
 * une liste `forkUris` vide.
 * @param {object} params
 * @param {string} params.parentMarkdown Contenu Markdown du parent.
 * @param {string} params.parentUri URI canonique du parent.
 * @param {string} params.forkUri URI du nouveau fork.
 * @param {string} params.forkTitle Titre du fork.
 * @param {string} params.author WebID de l'auteur du fork.
 * @param {string} [params.date] Date ISO du fork.
 * @returns {string}
 */
export function buildForkMarkdown ({
  parentMarkdown,
  parentUri,
  forkUri,
  forkTitle,
  author,
  date = new Date().toISOString()
}) {
  const { frontmatter, body } = parseDocumentMarkdown(parentMarkdown)

  return buildDocumentMarkdown({
    uri: forkUri,
    title: forkTitle || `${frontmatter.name || 'Document'} (fork)`,
    body,
    author: author || frontmatter.author,
    date,
    parentUri: parentUri || frontmatter.uri || null,
    forkUris: []
  })
}

/**
 * Ajoute l'URI d'un fork dans les métadonnées du parent.
 * L'URI n'est ajoutée qu'une seule fois.
 * @param {object} params
 * @param {string} params.parentMarkdown Contenu Markdown du parent.
 * @param {string} params.forkUri URI du fork à référencer.
 * @param {string} [params.parentUriFallback] URI du parent si absente du frontmatter.
 * @param {string} [params.authorFallback] WebID si absent du frontmatter.
 * @returns {string}
 */
export function addForkUriToParentMarkdown ({
  parentMarkdown,
  forkUri,
  parentUriFallback,
  authorFallback
}) {
  const { frontmatter, body } = parseDocumentMarkdown(parentMarkdown)
  const existingForkUris = Array.isArray(frontmatter.forkUris)
    ? frontmatter.forkUris
    : []
  const forkUris = existingForkUris.includes(forkUri)
    ? existingForkUris
    : [...existingForkUris, forkUri]

  return buildDocumentMarkdown({
    uri: frontmatter.uri || parentUriFallback,
    title: frontmatter.name || 'Document',
    body,
    author: frontmatter.author || authorFallback,
    date: toIsoDate(frontmatter.date),
    parentUri: frontmatter.parentUri || null,
    forkUris
  })
}
