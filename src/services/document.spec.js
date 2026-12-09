import { describe, it, expect } from 'vitest'
import {
  DOCUMENT_CONTEXT,
  buildAubergeCollectionMarkdown,
  buildCarnetCollectionMarkdown,
  buildDocumentMarkdown,
  buildDocumentMetadata,
  buildExperienceBody,
  buildNeedCollectionMarkdown,
  parseAubergeCollectionMarkdown,
  parseCarnetCollectionMarkdown,
  parseDocumentMarkdown,
  parseNeedCollectionMarkdown
} from './document'

const documentParams = {
  uri: 'https://pod.example/documents/note.md',
  title: 'Titre : "spécial"',
  body: '# Corps\n\nTexte du document.',
  author: 'https://pod.example/profile/card#me',
  date: '2026-01-01T00:00:00.000Z'
}

describe('documents Markdown + YAML-LD', () => {
  it('sérialise les métadonnées dans un frontmatter YAML-LD', () => {
    const markdown = buildDocumentMarkdown(documentParams)
    const { frontmatter, body } = parseDocumentMarkdown(markdown)

    expect(markdown.startsWith('---\n')).toBe(true)
    expect(frontmatter).toMatchObject({
      '@context': DOCUMENT_CONTEXT,
      type: 'Document',
      uri: documentParams.uri,
      name: documentParams.title,
      author: documentParams.author,
      date: documentParams.date,
      parentUri: null,
      forkUris: []
    })
    expect(body.trim()).toBe(documentParams.body)
  })

  it('conserve les liens de fork dans le frontmatter', () => {
    const markdown = buildDocumentMarkdown({
      ...documentParams,
      parentUri: 'https://pod.example/documents/parent.md',
      forkUris: ['https://pod.example/documents/fork-1.md']
    })
    const { frontmatter } = parseDocumentMarkdown(markdown)

    expect(frontmatter.parentUri).toBe('https://pod.example/documents/parent.md')
    expect(frontmatter.forkUris).toEqual(['https://pod.example/documents/fork-1.md'])
  })

  it('retourne le contenu brut quand il n\'y a pas de frontmatter', () => {
    const { frontmatter, body } = parseDocumentMarkdown('# Simple\n\nSans métadonnées')

    expect(frontmatter).toEqual({})
    expect(body).toBe('# Simple\n\nSans métadonnées')
  })

  it('prépare des métadonnées scalaires pour Albert', () => {
    const metadata = buildDocumentMetadata({
      uri: documentParams.uri,
      author: documentParams.author,
      date: documentParams.date,
      parentUri: 'https://pod.example/documents/parent.md',
      forkUris: ['https://pod.example/documents/fork-1.md']
    })

    expect(metadata).toEqual({
      uri: documentParams.uri,
      author: documentParams.author,
      date: documentParams.date,
      parent_uri: 'https://pod.example/documents/parent.md',
      fork_uris: 'https://pod.example/documents/fork-1.md'
    })
  })

  it('omet les métadonnées vides', () => {
    const metadata = buildDocumentMetadata({
      uri: documentParams.uri,
      author: documentParams.author,
      date: documentParams.date
    })

    expect(metadata).toEqual({
      uri: documentParams.uri,
      author: documentParams.author,
      date: documentParams.date
    })
  })

  it('construit le document des besoins partagés', () => {
    const markdown = buildNeedCollectionMarkdown({
      uri: 'https://pod.example/public/needs.json',
      date: '2026-11-06T02:00:00.000Z',
      needs: [
        {
          text: 'apprendre la recette des canelés',
          author: 'https://pod.example/profile/card#me',
          date: '2026-11-06T00:00:00.000Z'
        },
        {
          text: 'trouver un développeur JavaScript',
          author: 'https://other.example/profile/card#me',
          date: '2026-11-06T01:00:00.000Z'
        }
      ]
    })
    const { frontmatter, body } = parseDocumentMarkdown(markdown)

    expect(frontmatter).toMatchObject({
      type: 'NeedCollection',
      uri: 'https://pod.example/public/needs.json',
      name: 'Besoins partagés',
      count: 2,
      date: '2026-11-06T02:00:00.000Z'
    })
    expect(body).toContain('apprendre la recette des canelés')
    expect(body).toContain('trouver un développeur JavaScript')
    expect(body).toContain('Auteur : pod')
    expect(body).toContain('Profil : https://pod.example/profile/card')
  })

  it('utilise le nom de profil fourni quand il existe', () => {
    const markdown = buildNeedCollectionMarkdown({
      uri: 'https://pod.example/public/needs.md',
      needs: [{
        text: 'apprendre la recette des canelés',
        author: 'https://pod.example/profile/card#me',
        authorName: 'Nom réel'
      }]
    })

    expect(markdown).toContain('Auteur : Nom réel')
  })

  it('relit les besoins depuis le Markdown', () => {
    const markdown = buildNeedCollectionMarkdown({
      uri: 'https://pod.example/public/needs.md',
      needs: [
        {
          id: 1,
          text: 'apprendre la recette des canelés',
          author: 'https://connect.solidcommunity.net/profile/card#me',
          authorName: 'connect',
          date: '2026-11-06T00:00:00.000Z'
        },
        {
          id: 2,
          text: 'trouver un développeur JavaScript',
          author: 'https://spoggy.solidcommunity.net/profile/card#me',
          authorName: 'Spoggy',
          date: '2026-11-06T01:00:00.000Z'
        }
      ]
    })

    const needs = parseNeedCollectionMarkdown(markdown)

    expect(needs).toHaveLength(2)
    expect(needs[0]).toMatchObject({
      id: 1,
      text: 'apprendre la recette des canelés',
      author: 'https://connect.solidcommunity.net/profile/card#me',
      authorName: 'connect',
      date: '2026-11-06T00:00:00.000Z',
      shared: true
    })
    expect(needs[1]).toMatchObject({
      id: 2,
      text: 'trouver un développeur JavaScript',
      authorName: 'Spoggy'
    })
  })

  it('accepte un type de document explicite', () => {
    const markdown = buildDocumentMarkdown({
      ...documentParams,
      type: 'Realisation'
    })
    const { frontmatter } = parseDocumentMarkdown(markdown)

    expect(frontmatter.type).toBe('Realisation')
    expect(buildDocumentMetadata({ ...documentParams, type: 'Realisation' }))
      .toMatchObject({ type: 'Realisation' })
  })

  it('construit le corps d’une réalisation sans score de contribution', () => {
    const body = buildExperienceBody({
      question: 'Une médiathèque ouverte ?',
      place: 'Lyon',
      resources: 'Une salle, des bénévoles',
      happened: 'Trois ateliers ont eu lieu.',
      learned: 'Les gens viennent surtout pour échanger.'
    })

    expect(body).toContain('## Question d’entrée')
    expect(body).toContain('Une médiathèque ouverte ?')
    expect(body).toContain('## Ce qui s’est passé')
    expect(body).toContain('Trois ateliers ont eu lieu.')
    expect(body.toLowerCase()).not.toContain('score')
    expect(body.toLowerCase()).not.toContain('contribution')
  })

  it('sérialise et relit le carnet des possibles', () => {
    const markdown = buildCarnetCollectionMarkdown({
      uri: 'https://pod.example/public/carnet.md',
      date: '2026-11-30T00:00:00.000Z',
      entries: [
        {
          id: 1,
          kind: 'envie',
          text: 'ouvrir un atelier de réparation de vélos',
          author: 'https://pod.example/profile/card#me',
          authorName: 'Alice',
          date: '2026-11-30T00:00:00.000Z',
          availability: 'les samedis'
        },
        {
          id: 2,
          kind: 'realisation',
          title: 'Fresque partagée',
          text: 'Une fresque peinte par le quartier',
          author: 'https://pod.example/profile/card#me',
          authorName: 'Alice',
          url: 'https://pod.example/public/experiences/fresque.md'
        }
      ]
    })

    const { frontmatter } = parseDocumentMarkdown(markdown)
    const entries = parseCarnetCollectionMarkdown(markdown)

    expect(frontmatter).toMatchObject({
      type: 'CarnetCollection',
      name: 'Carnet des possibles',
      count: 2
    })
    expect(entries).toHaveLength(2)
    expect(entries[0]).toMatchObject({
      id: 1,
      kind: 'envie',
      text: 'ouvrir un atelier de réparation de vélos',
      author: 'https://pod.example/profile/card#me',
      authorName: 'Alice',
      availability: 'les samedis',
      shared: true
    })
    expect(entries[1]).toMatchObject({
      id: 2,
      kind: 'realisation',
      title: 'Fresque partagée',
      url: 'https://pod.example/public/experiences/fresque.md'
    })
  })

  it('sérialise et relit les auberges sans score ni classement', () => {
    const markdown = buildAubergeCollectionMarkdown({
      uri: 'https://pod.example/public/auberges.md',
      date: '2026-12-09T00:00:00.000Z',
      entries: [{
        id: 'auberge-1',
        kind: 'lieu',
        name: 'La Halte',
        territory: 'Lyon',
        themes: ['numérique', 'jardinage'],
        description: 'Une salle ouverte pour des ateliers.',
        availability: 'les samedis',
        contact: 'https://pod.example/public/inbox/',
        author: 'https://pod.example/profile/card#me',
        authorName: 'Alice',
        date: '2026-12-09T00:00:00.000Z'
      }]
    })

    const { frontmatter } = parseDocumentMarkdown(markdown)
    const entries = parseAubergeCollectionMarkdown(markdown)

    expect(frontmatter).toMatchObject({
      type: 'AubergeCollection',
      name: 'Auberges et relais',
      count: 1
    })
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      id: 'auberge-1',
      kind: 'lieu',
      name: 'La Halte',
      title: 'La Halte',
      territory: 'Lyon',
      themes: ['numérique', 'jardinage'],
      description: 'Une salle ouverte pour des ateliers.',
      availability: 'les samedis',
      contact: 'https://pod.example/public/inbox/',
      author: 'https://pod.example/profile/card#me',
      authorName: 'Alice',
      shared: true
    })
    expect(markdown.toLowerCase()).not.toContain('score')
    expect(markdown.toLowerCase()).not.toContain('classement')
  })
})
