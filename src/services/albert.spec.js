import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  searchAlbert,
  chatCompletion,
  uploadDocument,
  reindexDocument,
  unpublishDocument,
  listDocuments,
  getCollectionId,
  setCollectionId,
  resolveCollectionId
} from './albert'

function jsonResponse (body, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(body)
  }
}

describe('service Albert', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.stubEnv('VITE_ALBERT_COLLECTION_ID', '')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('filtre la recherche sur la collection demandée', async () => {
    fetch.mockResolvedValue(jsonResponse({ data: [] }))

    await searchAlbert('question', { collectionIds: [42], method: 'hybrid', limit: 5 })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body)).toEqual({
      query: 'question',
      method: 'hybrid',
      limit: 5,
      collection_ids: [42]
    })
  })

  it('accepte un identifiant de collection unique', async () => {
    fetch.mockResolvedValue(jsonResponse({ data: [] }))

    await searchAlbert('question', { collection_id: '7' })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body).collection_ids).toEqual([7])
  })

  it('accepte l\'ancien format filters.collection_ids', async () => {
    fetch.mockResolvedValue(jsonResponse({ data: [] }))

    await searchAlbert('question', { filters: { collection_ids: [9] } })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body).collection_ids).toEqual([9])
  })

  it('utilise la collection par défaut quand aucun ID n\'est fourni', async () => {
    vi.stubEnv('VITE_ALBERT_COLLECTION_ID', '123')
    fetch.mockResolvedValue(jsonResponse({ data: [] }))

    await searchAlbert('question')

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body).collection_ids).toEqual([123])
  })

  it('transmet les filtres de métadonnées à l\'API', async () => {
    fetch.mockResolvedValue(jsonResponse({ data: [] }))
    const metadataFilters = { key: 'author', type: 'eq', value: 'https://pod.example/#me' }

    await searchAlbert('question', {
      collectionIds: [42],
      metadata_filters: metadataFilters
    })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body)).toMatchObject({
      collection_ids: [42],
      metadata_filters: metadataFilters
    })
  })

  it('remonte l\'erreur renvoyée par le proxy de recherche', async () => {
    fetch.mockResolvedValue(jsonResponse({ error: 'boom' }, { ok: false, status: 500 }))

    await expect(searchAlbert('question', { collectionIds: [1] })).rejects.toThrow('boom')
  })

  it('signale clairement un proxy injoignable', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(searchAlbert('question')).rejects.toThrow(/Proxy Albert injoignable/)
  })

  it('transmet les messages et options au proxy de chat', async () => {
    fetch.mockResolvedValue(jsonResponse({ choices: [] }))
    const messages = [{ role: 'user', content: 'Bonjour' }]

    await chatCompletion(messages, { model: 'openweight-medium' })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body)).toEqual({
      messages,
      model: 'openweight-medium'
    })
  })

  it('envoie un document à indexer avec sa collection et ses métadonnées', async () => {
    fetch.mockResolvedValue(jsonResponse({ id: 123 }))

    await uploadDocument({
      content: '# Document',
      fileName: 'document.md',
      collectionId: 42,
      metadata: { uri: 'https://pod.example/document.md' }
    })

    const [url, init] = fetch.mock.calls[0]
    expect(url).toContain('/v1/documents')
    expect(JSON.parse(init.body)).toMatchObject({
      content: '# Document',
      fileName: 'document.md',
      collectionId: 42,
      metadata: { uri: 'https://pod.example/document.md' }
    })
  })

  it('laisse le proxy résoudre la collection quand aucun ID n\'est fourni', async () => {
    fetch.mockResolvedValue(jsonResponse({ id: 123 }))

    await uploadDocument({ content: '# Document' })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body)).not.toHaveProperty('collectionId')
  })

  it('demande le remplacement de l\'ancienne version lors d\'une réindexation', async () => {
    fetch.mockResolvedValue(jsonResponse({ id: 456, replaced_document_ids: [123] }))

    await reindexDocument({
      content: '# Document',
      fileName: 'document.md',
      collectionId: 42
    })

    const [, init] = fetch.mock.calls[0]
    expect(JSON.parse(init.body)).toMatchObject({
      content: '# Document',
      fileName: 'document.md',
      collectionId: 42,
      replace: true
    })
  })

  it('refuse un document sans contenu', async () => {
    await expect(uploadDocument({ content: '   ', collectionId: 42 })).rejects.toThrow(/contenu/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('refuse une collection invalide', async () => {
    await expect(uploadDocument({ content: '# Document', collectionId: 'abc' })).rejects.toThrow(/collection Albert/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('retire un document d\'Albert par son nom de fichier', async () => {
    fetch.mockResolvedValue(jsonResponse({
      deleted_document_ids: [123],
      failed_deletions: []
    }))

    await unpublishDocument({ fileName: 'document.md', collectionId: 42 })

    const [url, init] = fetch.mock.calls[0]
    expect(url).toContain('/v1/documents/unpublish')
    expect(JSON.parse(init.body)).toEqual({
      fileName: 'document.md',
      collectionId: 42
    })
  })

  it('exige un nom de fichier pour dépublier', async () => {
    await expect(unpublishDocument({})).rejects.toThrow(/nom du fichier/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('liste les documents de la collection', async () => {
    fetch.mockResolvedValue(jsonResponse({ data: [{ id: 1 }, { id: 2 }] }))

    await listDocuments({ collectionId: 42, limit: 10 })

    const [url] = fetch.mock.calls[0]
    expect(url).toContain('/v1/documents?')
    expect(url).toContain('collectionId=42')
    expect(url).toContain('limit=10')
  })

  it('mémorise la collection Albert choisie', () => {
    localStorage.clear()
    setCollectionId(123)
    expect(getCollectionId()).toBe('123')

    setCollectionId('')
    expect(getCollectionId()).toBe('')
  })

  it('résout la collection privée via le proxy', async () => {
    fetch.mockResolvedValue(jsonResponse({
      id: 42,
      name: 'solid-albert-bridge',
      visibility: 'private'
    }))

    const result = await resolveCollectionId()

    expect(result).toMatchObject({ id: 42, name: 'solid-albert-bridge' })
    expect(fetch.mock.calls[0][0]).toContain('/v1/collections/ensure')
  })
})
