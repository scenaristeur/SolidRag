import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildSuggestions, getContactSuggestions } from './suggestions'

const mocks = vi.hoisted(() => ({
  searchAlbert: vi.fn(),
  fetchWebIdDisplayName: vi.fn()
}))

vi.mock('./albert', () => ({
  searchAlbert: mocks.searchAlbert
}))

vi.mock('./profile', () => ({
  fetchWebIdDisplayName: mocks.fetchWebIdDisplayName
}))

const documents = [
  { uri: 'https://pod/a1.md', title: 'Cuisine', author: 'https://pod/alice' },
  { uri: 'https://pod/a2.md', title: 'Recettes', author: 'https://pod/alice' },
  { uri: 'https://pod/b1.md', title: 'Cinéma', author: 'https://pod/bob' },
  { uri: 'https://pod/me.md', title: 'Moi', author: 'https://pod/me' }
]

const needs = [
  {
    id: 1,
    text: 'apprendre la recette des canelés',
    author: 'https://pod/carol'
  },
  {
    id: 2,
    text: 'jouer au tennis',
    author: 'https://pod/dave'
  }
]

const friends = [
  {
    webId: 'https://pod/bob',
    name: 'Bob',
    skills: ['JavaScript', 'Solid']
  },
  {
    webId: 'https://pod/me',
    name: 'Moi',
    skills: ['JavaScript']
  }
]

describe('buildSuggestions', () => {
  beforeEach(() => {
    mocks.searchAlbert.mockReset()
    mocks.fetchWebIdDisplayName.mockReset()
  })

  it('regroupe les documents par auteur et exclut l’utilisateur courant', () => {
    const suggestions = buildSuggestions({
      documents,
      needs: [],
      query: 'cuisine',
      excludeWebId: 'https://pod/me'
    })

    expect(suggestions.map((item) => item.webId)).toEqual([
      'https://pod/alice',
      'https://pod/bob'
    ])
    expect(suggestions[0].documents).toHaveLength(2)
  })

  it('ajoute les besoins partagés qui partagent des mots avec la requête', () => {
    const suggestions = buildSuggestions({
      documents: [],
      needs,
      query: 'je veux apprendre une recette de cuisine'
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].webId).toBe('https://pod/carol')
    expect(suggestions[0].needs[0].text).toContain('canelés')
  })

  it('déduplique les documents et les besoins', () => {
    const carolDocument = {
      ...documents[0],
      author: 'https://pod/carol'
    }
    const suggestions = buildSuggestions({
      documents: [carolDocument, carolDocument],
      needs: [needs[0], needs[0]],
      query: 'recette canelés'
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].documents).toHaveLength(1)
    expect(suggestions[0].needs).toHaveLength(1)
  })

  it('recherche des documents et résout les noms des auteurs', async () => {
    mocks.searchAlbert.mockResolvedValue({
      data: [{
        chunk: {
          content: '---\nname: Recettes\nuri: https://pod/recettes.md\nauthor: https://pod/alice\n---\n\nRecettes de canelés.'
        }
      }]
    })
    mocks.fetchWebIdDisplayName.mockResolvedValue('Alice')

    const suggestions = await getContactSuggestions({
      query: 'canelés',
      excludeWebId: 'https://pod/me'
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0]).toMatchObject({
      webId: 'https://pod/alice',
      name: 'Alice'
    })
    expect(suggestions[0].documents[0].title).toBe('Recettes')
  })

  it('retombe sur les besoins partagés si Albert est indisponible', async () => {
    mocks.searchAlbert.mockRejectedValue(new Error('offline'))
    mocks.fetchWebIdDisplayName.mockResolvedValue('Carol')

    const suggestions = await getContactSuggestions({
      query: 'recette canelés',
      sharedNeeds: needs
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].name).toBe('Carol')
  })

  it('ajoute les amis dont les compétences correspondent au besoin', async () => {
    mocks.searchAlbert.mockResolvedValue({ data: [] })

    const suggestions = await getContactSuggestions({
      query: 'Je cherche un développeur JavaScript Solid',
      friends,
      excludeWebId: 'https://pod/me'
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0]).toMatchObject({
      webId: 'https://pod/bob',
      name: 'Bob'
    })
    expect(suggestions[0].matchedSkills).toEqual(['JavaScript', 'Solid'])
    expect(suggestions[0].skillScore).toBeGreaterThan(0)
    expect(mocks.fetchWebIdDisplayName).not.toHaveBeenCalled()
  })

  it('fusionne un ami Albert et un même ami trouvé par compétences', async () => {
    mocks.searchAlbert.mockResolvedValue({
      data: [{
        chunk: {
          content: '---\nname: Guide JS\nuri: https://pod/js.md\nauthor: https://pod/bob\n---\n\nJavaScript.'
        }
      }]
    })

    const suggestions = await getContactSuggestions({
      query: 'JavaScript',
      friends,
      excludeWebId: 'https://pod/me'
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].score).toBeGreaterThan(1)
    expect(suggestions[0].documents).toHaveLength(1)
    expect(suggestions[0].matchedSkills).toContain('JavaScript')
  })
})
