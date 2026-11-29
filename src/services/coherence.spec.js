import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  analyzeAccounts,
  analyzeFiles,
  analyzePod,
  contentSimilarity,
  hashContent,
  levenshtein,
  titleSimilarity
} from './coherence'

const mocks = vi.hoisted(() => ({
  getPodRoot: vi.fn(),
  listContainer: vi.fn(),
  readFileInPod: vi.fn()
}))

vi.mock('./solid', () => ({
  getPodRoot: mocks.getPodRoot,
  listContainer: mocks.listContainer,
  readFileInPod: mocks.readFileInPod
}))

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
  beforeEach(() => {
    mocks.getPodRoot.mockReset()
    mocks.listContainer.mockReset()
    mocks.readFileInPod.mockReset()
  })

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

  it('analyse un Pod et signale la progression', async () => {
    mocks.getPodRoot.mockResolvedValue('https://pod.example/')
    mocks.listContainer.mockImplementation(async (url) => {
      if (url === 'https://pod.example/') {
        return [
          {
            url: 'https://pod.example/a.md',
            name: 'a.md',
            isContainer: false
          },
          {
            url: 'https://pod.example/b.md',
            name: 'b.md',
            isContainer: false
          }
        ]
      }
      return []
    })
    mocks.readFileInPod.mockImplementation(async (url) => {
      if (url.endsWith('a.md')) return '---\nname: Projet\n---\n\nUn film sur les canelés.'
      return '---\nname: Projet\n---\n\nUn film sur les canelés.'
    })

    const progress = []
    const result = await analyzePod({
      onProgress: (value) => progress.push(value)
    })

    expect(result.counts.files).toBe(2)
    expect(result.suggestions[0].type).toBe('duplicate')
    expect(progress).toHaveLength(2)
    expect(progress[1]).toMatchObject({ current: 2, total: 2 })
  })

  it('conserve la provenance dans les suggestions', () => {
    const suggestions = analyzeFiles([
      {
        ...file('note.md', 'https://alice.example.com/public/', 'Note', 'Même contenu.'),
        sourceWebId: 'https://alice.example.com/profile/card#me',
        sourceName: 'Alice',
        publicRead: true
      },
      {
        ...file('note.md', 'https://bob.example.com/public/', 'Note', 'Même contenu.'),
        sourceWebId: 'https://bob.example.com/profile/card#me',
        sourceName: 'Bob Martin',
        publicRead: true
      }
    ])

    expect(suggestions[0].files.map((entry) => entry.sourceName)).toEqual([
      'Alice',
      'Bob Martin'
    ])
    expect(suggestions[0].files.every((entry) => entry.publicRead)).toBe(true)
  })

  it('compare plusieurs Pods en lecture publique', async () => {
    mocks.listContainer.mockImplementation(async (url) => {
      if (url === 'https://alice.example.com/public/') {
        return [{
          url: 'https://alice.example.com/public/note.md',
          name: 'note.md',
          isContainer: false
        }]
      }
      if (url === 'https://bob.example.com/public/') {
        return [{
          url: 'https://bob.example.com/public/note.md',
          name: 'note.md',
          isContainer: false
        }]
      }
      return []
    })
    mocks.readFileInPod.mockResolvedValue(
      '---\nname: Note partagée\n---\n\nContenu identique sur deux Pods.'
    )

    const result = await analyzeAccounts({
      accounts: [
        {
          webId: 'https://alice.example.com/profile/card#me',
          name: 'Alice',
          podRoot: 'https://alice.example.com/'
        },
        {
          webId: 'https://bob.example.com/profile/card#me',
          name: 'Bob Martin',
          podRoot: 'https://bob.example.com/'
        }
      ]
    })

    expect(result.counts.files).toBe(2)
    expect(result.suggestions[0].type).toBe('duplicate')
    expect(result.suggestions[0].files.map((entry) => entry.sourceName)).toEqual([
      'Alice',
      'Bob Martin'
    ])
    expect(mocks.listContainer.mock.calls.every((call) => call[1]?.public === true)).toBe(true)
    expect(mocks.readFileInPod.mock.calls.every((call) => call[1]?.public === true)).toBe(true)
  })
})
