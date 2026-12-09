import { describe, expect, it } from 'vitest'
import {
  computeIndexStatus,
  filterFilesForFolder,
  hashContent,
  isStaleStatus
} from './indexStatus'

function seconds (iso) {
  return Math.floor(new Date(iso).getTime() / 1000)
}

const publicUrl = 'https://pod.example/public/'

function file (name, modified, size) {
  return {
    name,
    url: `${publicUrl}${name}`,
    containerUrl: publicUrl,
    modified,
    size
  }
}

describe('computeIndexStatus', () => {
  it('classe les fichiers à jour, obsolètes et manquants', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [
        file('up.md', '2026-01-02T10:00:00.000Z', 100),
        file('old.md', '2026-01-03T10:00:00.000Z', 100),
        file('missing.md', '2026-01-01T10:00:00.000Z', 50)
      ],
      albertDocuments: [
        {
          id: 1,
          name: 'up.md',
          created: seconds('2026-01-02T10:05:00.000Z'),
          size: 100
        },
        {
          id: 2,
          name: 'old.md',
          created: seconds('2026-01-01T10:00:00.000Z'),
          size: 100
        }
      ]
    })

    expect(status.files.map((item) => [item.name, item.status])).toEqual([
      ['up.md', 'up-to-date'],
      ['old.md', 'outdated'],
      ['missing.md', 'missing']
    ])
    expect(status.counts).toMatchObject({
      total: 3,
      upToDate: 1,
      outdated: 1,
      missing: 1
    })
  })

  it('ignore la taille Albert, qui n’est pas comparable à la taille du fichier Pod', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('doc.md', '2026-01-02T10:00:00.000Z', 100)],
      albertDocuments: [{
        id: 1,
        name: 'doc.md',
        created: seconds('2026-01-02T10:05:00.000Z'),
        size: 80
      }]
    })

    expect(status.files[0].status).toBe('up-to-date')
  })

  it('mappe needs.md vers shared-needs.md', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('needs.md', '2026-01-02T10:00:00.000Z', 80)],
      albertDocuments: [{
        id: 1,
        name: 'shared-needs.md',
        created: seconds('2026-01-02T10:05:00.000Z'),
        size: 80
      }]
    })

    expect(status.files[0].expectedName).toBe('shared-needs.md')
    expect(status.files[0].status).toBe('up-to-date')
  })

  it('marque needs.md comme vide quand aucun besoin n’est partagé', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('needs.md', '2026-01-02T10:00:00.000Z', 80)],
      albertDocuments: [],
      needsEmpty: true
    })

    expect(status.files[0].status).toBe('empty')
    expect(status.counts.empty).toBe(1)
    expect(status.counts.missing).toBe(0)
  })

  it('mappe auberges.md vers shared-auberges.md', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('auberges.md', '2026-01-06T10:00:00.000Z', 90)],
      albertDocuments: [{
        id: 1,
        name: 'shared-auberges.md',
        created: seconds('2026-01-06T10:05:00.000Z'),
        size: 90
      }]
    })

    expect(status.files[0].expectedName).toBe('shared-auberges.md')
    expect(status.files[0].status).toBe('up-to-date')
  })

  it('marque auberges.md comme vide quand aucune contribution n’est publiée', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('auberges.md', '2026-01-06T10:00:00.000Z', 90)],
      albertDocuments: [],
      aubergesEmpty: true
    })

    expect(status.files[0].status).toBe('empty')
    expect(status.files[0].reason).toBe('no-auberge-entries')
  })

  it('liste les documents orphelins', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('up.md', '2026-01-02T10:00:00.000Z', 100)],
      albertDocuments: [
        {
          id: 1,
          name: 'up.md',
          created: seconds('2026-01-02T10:05:00.000Z'),
          size: 100
        },
        { id: 2, name: 'orphan.md', created: seconds('2026-01-02T10:05:00.000Z'), size: 10 }
      ]
    })

    expect(status.orphans).toEqual([
      {
        name: 'orphan.md',
        albertId: 2,
        albertCreated: seconds('2026-01-02T10:05:00.000Z'),
        albertSize: 10
      }
    ])
    expect(status.counts.orphans).toBe(1)
  })

  it('marque un statut inconnu sans métadonnées comparables', () => {
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('doc.md', '', null)],
      albertDocuments: [{ id: 1, name: 'doc.md' }]
    })

    expect(status.files[0].status).toBe('unknown')
  })

  it('calcule une empreinte de contenu déterministe', () => {
    expect(hashContent('même contenu')).toBe(hashContent('même contenu'))
    expect(hashContent('contenu A')).not.toBe(hashContent('contenu B'))
  })

  it('utilise le hash quand il est disponible, même si les dates divergent', () => {
    const docUrl = `${publicUrl}doc.md`
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('doc.md', '2026-01-03T10:00:00.000Z', 100)],
      albertDocuments: [{
        id: 1,
        name: 'doc.md',
        created: seconds('2026-01-01T10:00:00.000Z'),
        size: 100
      }],
      hashes: { [docUrl]: 'abcd1234' },
      contentHashes: { [docUrl]: 'abcd1234' }
    })

    expect(status.files[0].status).toBe('up-to-date')
    expect(status.files[0].reason).toBe('in-sync')
  })

  it('détecte un contenu modifié malgré des dates cohérentes', () => {
    const docUrl = `${publicUrl}doc.md`
    const status = computeIndexStatus({
      publicUrl,
      podFiles: [file('doc.md', '2026-01-02T10:00:00.000Z', 100)],
      albertDocuments: [{
        id: 1,
        name: 'doc.md',
        created: seconds('2026-01-02T10:05:00.000Z'),
        size: 100
      }],
      hashes: { [docUrl]: 'abcd1234' },
      contentHashes: { [docUrl]: 'ffff0000' }
    })

    expect(status.files[0].status).toBe('outdated')
    expect(status.files[0].reason).toBe('content-changed')
  })

  it('identifie les fichiers à réindexer quand le mode ciblé est actif', () => {
    expect(isStaleStatus('outdated')).toBe(true)
    expect(isStaleStatus('missing')).toBe(true)
    expect(isStaleStatus('up-to-date')).toBe(false)
    expect(isStaleStatus('unknown')).toBe(false)
  })

  it('filtre les fichiers d’un sous-dossier', () => {
    const nested = {
      ...file('projet.md', '2026-01-02T10:00:00.000Z', 70),
      url: `${publicUrl}projets/projet.md`,
      containerUrl: `${publicUrl}projets/`
    }
    const files = [file('racine.md', '2026-01-02T10:00:00.000Z', 100), nested]

    expect(
      filterFilesForFolder(files, `${publicUrl}projets/`)
        .map((item) => item.name)
    ).toEqual(['projet.md'])
    expect(filterFilesForFolder(files, publicUrl)).toHaveLength(2)
    expect(filterFilesForFolder(files, '')).toHaveLength(2)
  })
})
