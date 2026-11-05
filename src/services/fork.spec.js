import { describe, it, expect } from 'vitest'
import { buildDocumentMarkdown, parseDocumentMarkdown } from './document'
import { buildForkMarkdown, addForkUriToParentMarkdown } from './fork'

const parentUri = 'https://pod.example/documents/parent.md'
const parentMarkdown = buildDocumentMarkdown({
  uri: parentUri,
  title: 'Document parent',
  body: '# Parent\n\nContenu initial.',
  author: 'https://pod.example/profile/card#me',
  date: '2026-01-01T00:00:00.000Z'
})

describe('fork de documents', () => {
  it('crée un fork avec parentUri et forkUris vide', () => {
    const forkUri = 'https://pod.example/documents/fork.md'
    const forkMarkdown = buildForkMarkdown({
      parentMarkdown,
      parentUri,
      forkUri,
      forkTitle: 'Mon fork',
      author: 'https://pod.example/profile/card#me',
      date: '2026-02-01T00:00:00.000Z'
    })
    const { frontmatter, body } = parseDocumentMarkdown(forkMarkdown)

    expect(frontmatter).toMatchObject({
      uri: forkUri,
      name: 'Mon fork',
      author: 'https://pod.example/profile/card#me',
      date: '2026-02-01T00:00:00.000Z',
      parentUri,
      forkUris: []
    })
    expect(body.trim()).toBe('# Parent\n\nContenu initial.')
  })

  it('ajoute le fork dans les métadonnées du parent', () => {
    const forkUri = 'https://pod.example/documents/fork.md'
    const updated = addForkUriToParentMarkdown({
      parentMarkdown,
      forkUri
    })
    const { frontmatter } = parseDocumentMarkdown(updated)

    expect(frontmatter.uri).toBe(parentUri)
    expect(frontmatter.name).toBe('Document parent')
    expect(frontmatter.forkUris).toEqual([forkUri])
  })

  it('préserve les forks existants et évite les doublons', () => {
    const existingFork = 'https://pod.example/documents/fork-1.md'
    const newFork = 'https://pod.example/documents/fork-2.md'
    const parentWithFork = buildDocumentMarkdown({
      uri: parentUri,
      title: 'Document parent',
      body: 'Contenu',
      author: 'https://pod.example/profile/card#me',
      date: '2026-01-01T00:00:00.000Z',
      forkUris: [existingFork]
    })

    const updated = addForkUriToParentMarkdown({
      parentMarkdown: parentWithFork,
      forkUri: newFork
    })
    const updatedAgain = addForkUriToParentMarkdown({
      parentMarkdown: updated,
      forkUri: newFork
    })

    expect(parseDocumentMarkdown(updated).frontmatter.forkUris)
      .toEqual([existingFork, newFork])
    expect(parseDocumentMarkdown(updatedAgain).frontmatter.forkUris)
      .toEqual([existingFork, newFork])
  })

  it('utilise des valeurs de repli pour un document sans frontmatter', () => {
    const forkUri = 'https://pod.example/documents/fork.md'
    const forkMarkdown = buildForkMarkdown({
      parentMarkdown: '# Texte brut',
      parentUri,
      forkUri,
      forkTitle: 'Fork brut',
      author: 'https://pod.example/profile/card#me',
      date: '2026-02-01T00:00:00.000Z'
    })
    const { frontmatter } = parseDocumentMarkdown(forkMarkdown)

    expect(frontmatter.parentUri).toBe(parentUri)
    expect(frontmatter.name).toBe('Fork brut')
    expect(frontmatter.forkUris).toEqual([])
  })
})
