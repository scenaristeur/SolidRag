/**
 * Action « publier » : écrit une ressource Markdown sur le Pod et, par
 * défaut, l'indexe dans Albert.
 *
 * L'action ne contient aucune logique de vue ni de store. Ses dépendances
 * peuvent être injectées, ce qui permet de la tester sans réseau ni session
 * Solid. Une failure d'indexation n'efface pas la publication Pod : elle est
 * signalée dans le résultat pour que l'interface puisse avertir l'utilisateur.
 */
import {
  buildDocumentMarkdown,
  buildDocumentMetadata
} from '../services/document'
import { writeFileToPod } from '../services/solid'
import { reindexDocument } from '../services/albert'
import { ACTION_IDS } from './ids'

/** Construit un nom de fichier sûr et lisible à partir d'un titre. */
export function toFileName (title = '') {
  const base = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

  return `${base || 'document'}.md`
}

/**
 * Publie une ressource.
 * @param {object} params
 * @param {string} params.containerUrl Conteneur Pod de destination.
 * @param {string} params.title Titre de la ressource.
 * @param {string} params.body Corps Markdown.
 * @param {string} params.author WebID de l'auteur.
 * @param {string} [params.uri] URI canonique (déduite du conteneur sinon).
 * @param {string} [params.fileName] Nom de fichier explicite (sinon dérivé du titre).
 * @param {string} [params.date] Date ISO 8601.
 * @param {string|null} [params.parentUri] Parent d'un éventuel fork.
 * @param {string[]} [params.forkUris] Forks descendants.
 * @param {object|null} [params.proof] Preuve ES256 à insérer dans le frontmatter.
 * @param {string} [params.type] Type du document (défaut : « Document »).
 * @param {boolean} [params.reindex] Indexer dans Albert (défaut : true).
 * @param {object} [params.dependencies] Dépendances injectées pour les tests.
 * @returns {Promise<{id: string, url: string, fileName: string, uri: string, markdown: string, indexed: boolean, indexError?: string}>}
 */
export async function publishResource ({
  containerUrl,
  title,
  body,
  author,
  uri,
  fileName: requestedFileName = '',
  date = new Date().toISOString(),
  parentUri = null,
  forkUris = [],
  proof = null,
  type = 'Document',
  reindex = true,
  dependencies = {}
}) {
  if (!containerUrl) throw new Error('containerUrl requis')
  if (!String(body || '').trim()) throw new Error('body requis')
  if (!author) throw new Error('author requis')

  const {
    buildMarkdown = buildDocumentMarkdown,
    writeFile = writeFileToPod,
    indexDocument = reindexDocument,
    buildMetadata = buildDocumentMetadata
  } = dependencies

  const fileName = String(requestedFileName || '').trim() || toFileName(title)
  const normalizedContainer = String(containerUrl).replace(/\/+$/, '')
  const documentUri = uri || `${normalizedContainer}/${fileName}`

  const markdown = buildMarkdown({
    uri: documentUri,
    title: title || fileName,
    body,
    author,
    date,
    parentUri,
    forkUris,
    proof,
    type
  })

  const url = await writeFile(
    containerUrl,
    fileName,
    markdown,
    'text/markdown;charset=utf-8'
  )

  const result = {
    id: ACTION_IDS.PUBLISH,
    url,
    fileName: String(url || '').split('/').pop() || fileName,
    uri: documentUri,
    markdown,
    indexed: false
  }

  if (!reindex) return result

  try {
    await indexDocument({
      fileName: result.fileName,
      content: markdown,
      metadata: buildMetadata({
        uri: documentUri,
        author,
        date,
        parentUri,
        forkUris,
        type: type === 'Document' ? '' : type
      }),
      replace: true
    })
    result.indexed = true
  } catch (error) {
    result.indexError = error?.message || String(error)
  }

  return result
}

export default publishResource
