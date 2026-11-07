import { describe, expect, it } from 'vitest'
import {
  analyzeFiles,
  contentSimilarity,
  hashContent,
  levenshtein,
  titleSimilarity
} from './coherence'

function file (name, containerUrl, title, body) {
  return {
    name,
    containerUrl,
    title,
    body,
    url: `${containerUrl}${name}`,
    hash: hashContent(body)
  }
}

describe('cohérence du Pod', () => {
  it('calcule un hash déterministe', () => {
    expect(hashContent('bonjour')).toBe(hashContent('bonjour'))
    expect(hashContent('bonjour')).not.toBe(hashContent('bonsoir'))
  })

  it('mesure la similarité de contenu', () => {
    expect(contentSimilarity('film sur les canelés', 'film sur les canelés')).toBe(1)
    expect(contentSimilarity('film sur les canelés', 'voiture et mécanique')).toBe(0)
  })

  it('mesure la similarité de titres', () => {
    expect(titleSimilarity('Projet film', 'Projet film')).toBe(1)
    expect(titleSimilarity('Projet film', 'Projet cinema')).toBeGreaterThan(0.5)
    expect(titleSimilarity('Projet film', 'Recette canelés')).toBeLessThan(0.5)
  })

  it('calcule la distance de Levenshtein', () => {
    expect(levenshtein('chat', 'chats')).toBe(1)
    expect(levenshtein('chat', 'chien')).toBe(3)
  })

  it('détecte les doublons exacts', () => {
    const suggestions = analyzeFiles([
      file('a.md', 'https://pod/documents/', 'Projet', 'Un film sur les canelés.'),
      file('b.md', 'https://pod/notes/', 'Projet', 'Un film sur les canelés.')
    ])

    expect(suggestions[0].type).toBe('duplicate')
  })

  it('détecte les contenus proches', () => {
    const suggestions = analyzeFiles([
      file('a.md', 'https://pod/documents/', 'Projet film', 'Un film sur les canelés et le cinéma.'),
      file('b.md', 'https://pod/documents/', 'Projet cinéma', 'Un film sur les canelés, le cinéma et la cuisine.')
    ])

    expect(suggestions[0].type).toBe('similar')
  })

  it('détecte les mêmes noms dans des dossiers différents', () => {
    const suggestions = analyzeFiles([
      file('note.md', 'https://pod/documents/', 'Note A', 'Contenu A.'),
      file('note.md', 'https://pod/notes/', 'Note B', 'Contenu B.')
    ])

    expect(suggestions[0].type).toBe('same-name')
  })
})
