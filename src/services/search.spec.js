import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  filterPodFiles,
  searchAll,
  searchIndexedContent,
  searchPodFiles
} from './search'

const mocks = vi.hoisted(() => ({
  getPodRoot: vi.fn(),
  listContainer: vi.fn(),
  searchAlbert: vi.fn()
}))

vi.mock('./solid', () => ({
  getPodRoot: mocks.getPodRoot,
  listContainer: mocks.listContainer
}))

vi.mock('./albert', () => ({
  searchAlbert: mocks.searchAlbert
}))

const files = [
  { name: 'note-a.md', url: 'https://pod/a/note-a.md', containerUrl: 'https://pod/a/' },
  { name: 'photo.png', url: 'https://pod/b/photo.png', containerUrl: 'https://pod/b/' },
  { name: 'Résumé.md', url: 'https://pod/c/resume.md', containerUrl: 'https://pod/c/' }
]

describe('recherche globale', () => {
  beforeEach(() => {
    mocks.getPodRoot.mockReset()
    mocks.listContainer.mockReset()
    mocks.searchAlbert.mockReset()
  })

  it('filtre les noms de fichiers sans tenir compte des accents', () => {
    expect(filterPodFiles(files, 'note')).toEqual([files[0]])
    expect(filterPodFiles(files, 'resume')).toEqual([files[2]])
    expect(filterPodFiles(files, '')).toEqual([])
  })

  it('parcourt récursivement le Pod pour chercher des fichiers', async () => {
    mocks.getPodRoot.mockResolvedValue('https://pod.example/')
    mocks.listContainer.mockImplementation(async (url) => {
      if (url === 'https://pod.example/') {
        return [
          { url: 'https://pod.example/documents/', name: 'documents', isContainer: true }
        ]
      }
      if (url === 'https://pod.example/documents/') {
        return [{
          url: 'https://pod.example/documents/note-a.md',
          name: 'note-a.md',
          isContainer: false
        }]
      }
      return []
    })

    const results = await searchPodFiles('note')
    expect(results).toHaveLength(1)
    expect(results[0].name).toBe('note-a.md')
  })

  it('regroupe les résultats de contenu Albert par URI', async () => {
    mocks.searchAlbert.mockResolvedValue({
      data: [
        {
          chunk: {
            content: '---\nname: Note\nuri: https://pod/note.md\nauthor: https://pod/alice\n---\n\nUn contenu utile.'
          }
        },
        {
          chunk: {
            content: '---\nname: Note\nuri: https://pod/note.md\nauthor: https://pod/alice\n---\n\nSuite du contenu.'
          }
        }
      ]
    })

    const results = await searchIndexedContent('contenu')
    expect(results).toHaveLength(1)
    expect(results[0].title).toBe('Note')
    expect(results[0].snippet).toContain('Un contenu utile')
  })

  it('reste fonctionnelle si une des deux recherches échoue', async () => {
    mocks.getPodRoot.mockResolvedValue('https://pod.example/')
    mocks.listContainer.mockResolvedValue([])
    mocks.searchAlbert.mockRejectedValue(new Error('offline'))

    const results = await searchAll('test')
    expect(results.files).toEqual([])
    expect(results.documents).toEqual([])
  })
})
