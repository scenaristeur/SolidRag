import { describe, expect, it } from 'vitest'
import { filterCitedSources, replaceDocumentReferences } from './chatSources'

const sources = [
  { uri: 'https://pod/doc-1.md', title: 'Cuisine' },
  { uri: 'https://pod/doc-2.md', title: 'Analyse transactionnelle' },
  { uri: 'https://pod/needs.md', title: 'Besoins partagés' }
]

describe('replaceDocumentReferences', () => {
  it('remplace « Document 1 » par le titre réel', () => {
    expect(
      replaceDocumentReferences('Document 1 parle de cuisine.', sources)
    ).toBe('« Cuisine » parle de cuisine.')
  })

  it('conserve la référence si le document n’existe pas', () => {
    expect(
      replaceDocumentReferences('Document 9 est inconnu.', sources)
    ).toBe('Document 9 est inconnu.')
  })
})

describe('filterCitedSources', () => {
  it('ne garde que les sources citées par leur titre', () => {
    const content = 'Le document « Cuisine » parle de recettes.'
    expect(filterCitedSources(content, sources)).toEqual([sources[0]])
  })

  it('ne garde que les sources citées par leur URI', () => {
    const content = 'Voir https://pod/doc-1.md pour plus de détails.'
    expect(filterCitedSources(content, sources)).toEqual([sources[0]])
  })

  it('ajoute les besoins partagés quand un besoin est mentionné', () => {
    const content = 'Besoin : apprendre la recette des canelés.'
    expect(
      filterCitedSources(content, sources, 'https://pod/needs.md')
    ).toEqual([sources[2]])
  })

  it('retombe sur toutes les sources si aucune n’est citée', () => {
    expect(filterCitedSources('Réponse sans citation.', sources)).toEqual(sources)
  })

  it('exclut les documents hors sujet non cités', () => {
    const content = 'Le document « Cuisine » parle de recettes.'
    const cited = filterCitedSources(content, sources)
    expect(cited).not.toContain(sources[1])
  })
})
