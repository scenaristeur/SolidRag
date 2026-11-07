import { describe, expect, it } from 'vitest'
import { buildSuggestions } from './suggestions'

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

describe('buildSuggestions', () => {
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
})
