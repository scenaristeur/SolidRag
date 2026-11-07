import { describe, expect, it } from 'vitest'
import { computeIndexStatus } from './indexStatus'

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
})
