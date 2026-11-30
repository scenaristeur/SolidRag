import { beforeEach, describe, expect, it, vi } from 'vitest'
import { publishResource, toFileName } from './publish'

const mocks = vi.hoisted(() => ({
  buildMarkdown: vi.fn(),
  buildMetadata: vi.fn(),
  writeFile: vi.fn(),
  indexDocument: vi.fn()
}))

vi.mock('../services/document', () => ({
  buildDocumentMarkdown: mocks.buildMarkdown,
  buildDocumentMetadata: mocks.buildMetadata
}))
vi.mock('../services/solid', () => ({ writeFileToPod: mocks.writeFile }))
vi.mock('../services/albert', () => ({ reindexDocument: mocks.indexDocument }))

describe('toFileName', () => {
  it('produit un nom de fichier sûr', () => {
    expect(toFileName('Mes idées décentralisées !')).toBe('mes-idees-decentralisees.md')
    expect(toFileName('')).toBe('document.md')
  })
})

describe('publishResource', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.buildMarkdown.mockReturnValue('markdown publié')
    mocks.buildMetadata.mockReturnValue({ uri: 'uri canonique' })
    mocks.writeFile.mockResolvedValue('https://alice.example.com/public/idee.md')
    mocks.indexDocument.mockResolvedValue({ id: 1 })
  })

  it('écrit le Markdown sur le Pod et indexe par défaut', async () => {
    const result = await publishResource({
      containerUrl: 'https://alice.example.com/public/',
      title: 'Mon idée',
      body: 'Contenu',
      author: 'https://alice.example.com/profile/card#me'
    })

    expect(mocks.buildMarkdown).toHaveBeenCalledWith(expect.objectContaining({
      uri: 'https://alice.example.com/public/mon-idee.md',
      title: 'Mon idée',
      body: 'Contenu',
      author: 'https://alice.example.com/profile/card#me'
    }))
    expect(mocks.writeFile).toHaveBeenCalledWith(
      'https://alice.example.com/public/',
      'mon-idee.md',
      'markdown publié',
      'text/markdown;charset=utf-8'
    )
    expect(mocks.indexDocument).toHaveBeenCalledWith(expect.objectContaining({
      fileName: 'idee.md',
      content: 'markdown publié',
      metadata: { uri: 'uri canonique' },
      replace: true
    }))
    expect(result).toMatchObject({
      id: 'publish',
      url: 'https://alice.example.com/public/idee.md',
      fileName: 'idee.md',
      indexed: true
    })
  })

  it('accepte un nom de fichier explicite et renvoie le Markdown écrit', async () => {
    const result = await publishResource({
      containerUrl: 'https://alice.example.com/public/',
      title: 'Mon idée',
      body: 'Contenu',
      author: 'https://alice.example.com/profile/card#me',
      uri: 'https://alice.example.com/public/idee-1727.md',
      fileName: 'idee-1727.md',
      reindex: false
    })

    expect(mocks.writeFile).toHaveBeenCalledWith(
      'https://alice.example.com/public/',
      'idee-1727.md',
      'markdown publié',
      'text/markdown;charset=utf-8'
    )
    expect(result).toMatchObject({
      uri: 'https://alice.example.com/public/idee-1727.md',
      markdown: 'markdown publié'
    })
  })

  it('peut publier sans indexer (réflexion privée)', async () => {
    const result = await publishResource({
      containerUrl: 'https://alice.example.com/private/',
      title: 'Réflexion',
      body: 'Contenu',
      author: 'https://alice.example.com/profile/card#me',
      reindex: false
    })

    expect(mocks.indexDocument).not.toHaveBeenCalled()
    expect(result.indexed).toBe(false)
  })

  it('signale une erreur d’indexation sans annuler la publication Pod', async () => {
    mocks.indexDocument.mockRejectedValue(new Error('Albert indisponible'))

    const result = await publishResource({
      containerUrl: 'https://alice.example.com/public/',
      title: 'Mon idée',
      body: 'Contenu',
      author: 'https://alice.example.com/profile/card#me'
    })

    expect(result.url).toBe('https://alice.example.com/public/idee.md')
    expect(result.indexed).toBe(false)
    expect(result.indexError).toBe('Albert indisponible')
  })

  it('refuse une publication incomplète', async () => {
    await expect(publishResource({
      title: 'Mon idée',
      body: 'Contenu',
      author: 'https://alice.example.com/profile/card#me'
    })).rejects.toThrow('containerUrl requis')
    expect(mocks.writeFile).not.toHaveBeenCalled()
  })
})
