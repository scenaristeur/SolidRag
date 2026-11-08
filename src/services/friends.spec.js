import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  dedupeNeeds,
  dedupeResources,
  loadFriendDiscovery,
  loadFriends,
  normalizeFriendNeeds,
  normalizeFriendResources
} from './friends'

const mocks = vi.hoisted(() => ({
  fetchWebIdProfile: vi.fn(),
  isMockMode: vi.fn(),
  listContainer: vi.fn(),
  readFileInPod: vi.fn()
}))

vi.mock('./profile', () => ({
  fetchWebIdProfile: mocks.fetchWebIdProfile
}))

vi.mock('./solid', () => ({
  isMockMode: mocks.isMockMode,
  listContainer: mocks.listContainer,
  readFileInPod: mocks.readFileInPod
}))

const ALICE = 'https://alice.example.com/profile/card#me'
const BOB = 'https://bob.example.com/profile/card#me'
const BOB_PUBLIC = 'https://bob.example.com/public/'

const NEEDS_MARKDOWN = [
  '---',
  'type: NeedCollection',
  'name: Besoins partagés',
  `uri: ${BOB_PUBLIC}needs.md`,
  '---',
  '',
  '## Besoin 1',
  'ID : bob-need-1',
  'Auteur : Bob Martin',
  `Profil : ${BOB.split('#')[0]}`,
  `WebID : ${BOB}`,
  'Date : 2026-01-05T10:00:00.000Z',
  'Besoin : Cherche un développeur Solid pour une médiathèque.',
  ''
].join('\n')

function mockProfiles () {
  mocks.fetchWebIdProfile.mockImplementation(async (webId) => {
    if (webId === ALICE) {
      return {
        webId: ALICE,
        name: 'Alice',
        storage: 'https://alice.example.com/',
        knows: [BOB, BOB, ALICE],
        skills: ['Accessibilité']
      }
    }
    if (webId === BOB) {
      return {
        webId: BOB,
        name: 'Bob Martin',
        storage: 'https://bob.example.com/',
        knows: [],
        skills: ['Solid', 'JavaScript']
      }
    }
    return null
  })
}

describe('découverte des amis', () => {
  beforeEach(() => {
    mocks.fetchWebIdProfile.mockReset()
    mocks.isMockMode.mockReset()
    mocks.listContainer.mockReset()
    mocks.readFileInPod.mockReset()
    mocks.isMockMode.mockReturnValue(false)
  })

  it('normalise les besoins avec leur source Pod', () => {
    const friend = {
      webId: BOB,
      name: 'Bob Martin',
      publicUrl: BOB_PUBLIC,
      needsUrl: `${BOB_PUBLIC}needs.md`
    }

    const needs = normalizeFriendNeeds(NEEDS_MARKDOWN, friend)

    expect(needs).toHaveLength(1)
    expect(needs[0]).toMatchObject({
      id: 'bob-need-1',
      text: 'Cherche un développeur Solid pour une médiathèque.',
      author: BOB,
      authorName: 'Bob Martin',
      shared: true,
      sourceWebId: BOB,
      sourceName: 'Bob Martin',
      sourceUrl: `${BOB_PUBLIC}needs.md`,
      uri: `${BOB_PUBLIC}needs.md#need-bob-need-1`
    })
  })

  it('filtre les fichiers publics inutiles et attache leur auteur', () => {
    const friend = {
      webId: BOB,
      name: 'Bob Martin',
      publicUrl: BOB_PUBLIC
    }

    const resources = normalizeFriendResources([
      { name: 'needs.md', url: `${BOB_PUBLIC}needs.md`, isContainer: false },
      { name: 'needs.json', url: `${BOB_PUBLIC}needs.json`, isContainer: false },
      { name: '.acl', url: `${BOB_PUBLIC}.acl`, isContainer: false },
      { name: 'photos', url: `${BOB_PUBLIC}photos/`, isContainer: true },
      { name: 'projet.md', url: `${BOB_PUBLIC}projet.md`, isContainer: false }
    ], friend)

    expect(resources).toHaveLength(1)
    expect(resources[0]).toMatchObject({
      name: 'projet.md',
      author: BOB,
      authorName: 'Bob Martin',
      sourceWebId: BOB,
      sourceUrl: BOB_PUBLIC
    })
  })

  it('déduplique besoins et ressources', () => {
    const need = {
      sourceWebId: BOB,
      author: BOB,
      id: '1',
      text: 'Besoin'
    }

    expect(dedupeNeeds([need, { ...need }, { ...need, id: '2' }])).toHaveLength(2)
    expect(dedupeResources([
      { url: `${BOB_PUBLIC}a.md` },
      { url: `${BOB_PUBLIC}a.md` },
      { url: `${BOB_PUBLIC}b.md` }
    ])).toHaveLength(2)
  })

  it('résout les amis déclarés avec foaf:knows', async () => {
    mockProfiles()

    const friends = await loadFriends(ALICE)

    expect(friends).toHaveLength(1)
    expect(friends[0]).toMatchObject({
      webId: BOB,
      name: 'Bob Martin',
      podRoot: 'https://bob.example.com/',
      publicUrl: BOB_PUBLIC,
      needsUrl: `${BOB_PUBLIC}needs.md`,
      skills: ['Solid', 'JavaScript'],
      error: ''
    })
  })

  it('signale un ami dont le profil est inaccessible', async () => {
    mocks.fetchWebIdProfile.mockImplementation(async (webId) => {
      if (webId === ALICE) {
        return { webId: ALICE, name: 'Alice', storage: '', knows: [BOB] }
      }
      throw new Error('Pod hors ligne')
    })

    const friends = await loadFriends(ALICE)

    expect(friends[0]).toMatchObject({
      webId: BOB,
      error: 'Pod hors ligne',
      errorCode: 'unreachable'
    })
  })

  it('signale un profil sans stockage Solid', async () => {
    mocks.fetchWebIdProfile.mockImplementation(async (webId) => {
      if (webId === ALICE) {
        return { webId: ALICE, knows: [BOB] }
      }
      return { webId: BOB, name: 'Bob', storage: '' }
    })

    const friends = await loadFriends(ALICE)

    expect(friends[0]).toMatchObject({
      name: 'Bob',
      errorCode: 'no-storage',
      publicUrl: ''
    })
  })

  it('agrège les besoins et ressources des amis', async () => {
    mockProfiles()
    mocks.readFileInPod.mockResolvedValue(NEEDS_MARKDOWN)
    mocks.listContainer.mockResolvedValue([
      {
        name: 'needs.md',
        url: `${BOB_PUBLIC}needs.md`,
        isContainer: false,
        modified: '2026-01-05T10:00:00.000Z',
        size: 200
      },
      {
        name: 'projet.md',
        url: `${BOB_PUBLIC}projet.md`,
        isContainer: false,
        modified: '2026-01-04T10:00:00.000Z',
        size: 120
      }
    ])

    const result = await loadFriendDiscovery(ALICE)

    expect(result.friends).toHaveLength(1)
    expect(result.needs).toHaveLength(1)
    expect(result.resources).toHaveLength(1)
    expect(result.ownSkills).toEqual(['Accessibilité'])
    expect(result.resources[0].name).toBe('projet.md')
    expect(result.loadedAt).toBeTruthy()
    expect(mocks.readFileInPod).toHaveBeenCalledWith(
      `${BOB_PUBLIC}needs.md`,
      { public: true }
    )
    expect(mocks.listContainer).toHaveBeenCalledWith(
      BOB_PUBLIC,
      { public: true }
    )
  })

  it('ignore un fichier de besoins absent', async () => {
    mockProfiles()
    mocks.readFileInPod.mockRejectedValue(
      Object.assign(new Error('Not Found'), { statusCode: 404 })
    )
    mocks.listContainer.mockResolvedValue([])

    const result = await loadFriendDiscovery(ALICE)

    expect(result.needs).toEqual([])
    expect(result.friends[0].needsError).toBe('')
  })

  it('parcourt les sous-dossiers publics des amis', async () => {
    mockProfiles()
    mocks.readFileInPod.mockResolvedValue(NEEDS_MARKDOWN)
    mocks.listContainer.mockImplementation(async (url) => {
      if (url === BOB_PUBLIC) {
        return [
          {
            name: 'projets',
            url: `${BOB_PUBLIC}projets/`,
            isContainer: true
          },
          {
            name: 'racine.md',
            url: `${BOB_PUBLIC}racine.md`,
            isContainer: false
          }
        ]
      }
      if (url === `${BOB_PUBLIC}projets/`) {
        return [
          {
            name: 'nested.md',
            url: `${BOB_PUBLIC}projets/nested.md`,
            isContainer: false
          }
        ]
      }
      return []
    })

    const result = await loadFriendDiscovery(ALICE)
    const names = result.resources.map((resource) => resource.name)

    expect(names).toEqual(expect.arrayContaining(['racine.md', 'nested.md']))
    const nested = result.resources.find(
      (resource) => resource.name === 'nested.md'
    )
    expect(nested.relativePath).toBe('projets/nested.md')
  })

  it('utilise un ami simulé en mode mock', async () => {
    mocks.isMockMode.mockReturnValue(true)

    const friends = await loadFriends(ALICE)

    expect(friends).toHaveLength(1)
    expect(friends[0]).toMatchObject({
      webId: BOB,
      name: 'Bob Martin',
      needsUrl: `${BOB_PUBLIC}needs.md`,
      skills: ['Solid', 'JavaScript', 'Médiation']
    })
    expect(mocks.fetchWebIdProfile).not.toHaveBeenCalled()
  })
})
