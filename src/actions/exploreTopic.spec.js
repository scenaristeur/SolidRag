import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildDocumentMarkdown } from '../services/document'
import {
  exploreTopic,
  normalizeSearchResults,
  suggestedActionIds
} from './exploreTopic'

const mocks = vi.hoisted(() => ({ searchAlbert: vi.fn() }))
vi.mock('../services/albert', () => ({ searchAlbert: mocks.searchAlbert }))

const AUTHOR = 'https://alice.example.com/profile/card#me'
const URI = 'https://alice.example.com/public/note.md'

function chunk (body, uri = URI, title = 'Note') {
  return {
    document_id: 1,
    content: buildDocumentMarkdown({ uri, title, body, author: AUTHOR })
  }
}

describe('normalizeSearchResults', () => {
  it('regroupe les chunks d’un même document', () => {
    const results = normalizeSearchResults({
      data: [
        { chunk: chunk('Premier extrait') },
        { chunk: chunk('Second extrait') }
      ]
    })

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      uri: URI,
      title: 'Note',
      author: AUTHOR
    })
    expect(results[0].body).toContain('Premier extrait')
    expect(results[0].body).toContain('Second extrait')
  })

  it('gère les tableaux simples et ignore les contenus vides', () => {
    const results = normalizeSearchResults([
      chunk('Contenu utile'),
      { content: '' }
    ])

    expect(results).toHaveLength(1)
    expect(results[0].body).toBe('Contenu utile')
  })
})

describe('suggestedActionIds', () => {
  it('propose de discuter quand une ressource a un auteur', () => {
    expect(suggestedActionIds({
      resources: [{ uri: URI, author: AUTHOR }],
      people: []
    })).toEqual(expect.arrayContaining([
      'exploreTopic',
      'publish',
      'discuss',
      'learnFrom'
    ]))
  })

  it('propose de trouver une personne quand la découverte est chargée', () => {
    expect(suggestedActionIds({
      resources: [],
      people: [{ webId: AUTHOR }]
    })).toEqual(expect.arrayContaining(['findPerson', 'learnFrom']))
  })
})

describe('exploreTopic', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.searchAlbert.mockResolvedValue({ data: [{ chunk: chunk('Sur les protocoles') }] })
  })

  it('agrège recherche Albert et découverte des amis', async () => {
    const loadDiscovery = vi.fn().mockResolvedValue({
      needs: [{ id: 1, text: 'Comprendre Solid' }],
      friends: [{
        webId: AUTHOR,
        name: 'Alice',
        skills: ['Solid'],
        resources: [{ url: URI, name: 'Note' }]
      }]
    })

    const result = await exploreTopic({
      topic: 'protocoles décentralisés',
      search: mocks.searchAlbert,
      loadDiscovery
    })

    expect(mocks.searchAlbert).toHaveBeenCalledWith(
      'protocoles décentralisés',
      { limit: 20 }
    )
    expect(result.resources).toHaveLength(1)
    expect(result.people[0]).toMatchObject({ webId: AUTHOR, name: 'Alice' })
    expect(result.needs).toHaveLength(1)
    expect(result.suggestedActions).toEqual(expect.arrayContaining([
      'discuss',
      'findPerson',
      'learnFrom'
    ]))
  })

  it('refuse un sujet vide', async () => {
    await expect(exploreTopic({ topic: '   ', search: mocks.searchAlbert }))
      .rejects.toThrow('topic requis')
    expect(mocks.searchAlbert).not.toHaveBeenCalled()
  })
})
