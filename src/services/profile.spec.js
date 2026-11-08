import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearProfileCache,
  fetchWebIdDisplayName,
  fetchWebIdProfile,
  FOAF_KNOWS
} from './profile'

const mocks = vi.hoisted(() => ({
  getSolidDataset: vi.fn(),
  getThing: vi.fn(),
  getStringNoLocale: vi.fn(),
  getUrlAll: vi.fn(),
  isMockMode: vi.fn(),
  session: { fetch: vi.fn() },
  publicFetch: vi.fn()
}))

vi.mock('@inrupt/solid-client', () => ({
  getSolidDataset: mocks.getSolidDataset,
  getThing: mocks.getThing,
  getStringNoLocale: mocks.getStringNoLocale,
  getUrlAll: mocks.getUrlAll
}))

vi.mock('./solid', () => ({
  isMockMode: mocks.isMockMode,
  session: mocks.session,
  publicFetch: mocks.publicFetch
}))

const FOAF_NAME = 'http://xmlns.com/foaf/0.1/name'
const VCARD_FN = 'http://www.w3.org/2006/vcard/ns#fn'
const SOLID_STORAGE = 'http://www.w3.org/ns/solid/terms#storage'
const PIM_SPACE = 'http://www.w3.org/ns/pim/space#space'

describe('profils WebID', () => {
  beforeEach(() => {
    clearProfileCache()
    mocks.getSolidDataset.mockReset()
    mocks.getThing.mockReset()
    mocks.getStringNoLocale.mockReset()
    mocks.getUrlAll.mockReset()
    mocks.isMockMode.mockReset()
    mocks.isMockMode.mockReturnValue(false)
    mocks.getSolidDataset.mockResolvedValue({})
    mocks.getThing.mockReturnValue({})
    mocks.getUrlAll.mockReturnValue([])
  })

  it('lit foaf:name en priorité', async () => {
    mocks.getStringNoLocale.mockImplementation((thing, predicate) =>
      predicate === FOAF_NAME ? 'Alice' : ''
    )

    await expect(
      fetchWebIdDisplayName('https://alice.example.com/profile/card#me')
    ).resolves.toBe('Alice')
  })

  it('retombe sur vcard:fn', async () => {
    mocks.getStringNoLocale.mockImplementation((thing, predicate) =>
      predicate === VCARD_FN ? 'Bob' : ''
    )

    await expect(
      fetchWebIdDisplayName('https://bob.example.com/profile/card#me')
    ).resolves.toBe('Bob')
  })

  it('retombe sur le nom déduit du WebID', async () => {
    mocks.getStringNoLocale.mockReturnValue('')

    await expect(
      fetchWebIdDisplayName('https://carol.example.com/profile/card#me')
    ).resolves.toBe('carol')
  })

  it('met le résultat en cache', async () => {
    mocks.getStringNoLocale.mockReturnValue('Alice')

    await fetchWebIdDisplayName('https://dave.example.com/profile/card#me')
    await fetchWebIdDisplayName('https://dave.example.com/profile/card#me')

    expect(mocks.getSolidDataset).toHaveBeenCalledTimes(1)
  })

  it('retombe sur le nom déduit en mode mock', async () => {
    mocks.isMockMode.mockReturnValue(true)

    await expect(
      fetchWebIdDisplayName('https://eve.example.com/profile/card#me')
    ).resolves.toBe('eve')
    expect(mocks.getSolidDataset).not.toHaveBeenCalled()
  })

  it('extrait le nom, le stockage et les amis du profil', async () => {
    mocks.getStringNoLocale.mockReturnValue('Alice')
    mocks.getUrlAll.mockImplementation((thing, predicate) => {
      if (predicate === SOLID_STORAGE) return ['https://alice.example.com']
      if (predicate === FOAF_KNOWS) {
        return ['https://bob.example.com/profile/card#me']
      }
      return []
    })

    const profile = await fetchWebIdProfile(
      'https://alice.example.com/profile/card#me'
    )

    expect(profile).toMatchObject({
      name: 'Alice',
      storage: 'https://alice.example.com/',
      knows: ['https://bob.example.com/profile/card#me']
    })
  })

  it('retombe sur pim:space quand le stockage Solid est absent', async () => {
    mocks.getUrlAll.mockImplementation((thing, predicate) =>
      predicate === PIM_SPACE ? ['https://alice.pod.example'] : []
    )

    const profile = await fetchWebIdProfile(
      'https://alice.example.com/profile/card#me'
    )

    expect(profile.storage).toBe('https://alice.pod.example/')
  })

  it('force le rafraîchissement du profil', async () => {
    const webId = 'https://frank.example.com/profile/card#me'

    await fetchWebIdProfile(webId)
    await fetchWebIdProfile(webId, { force: true })

    expect(mocks.getSolidDataset).toHaveBeenCalledTimes(2)
  })

  it('renvoie un profil vide quand le sujet est introuvable', async () => {
    mocks.getThing.mockReturnValue(null)

    const profile = await fetchWebIdProfile(
      'https://ghost.example.com/profile/card#me'
    )

    expect(profile).toEqual({
      webId: 'https://ghost.example.com/profile/card#me',
      name: '',
      storage: '',
      knows: []
    })
  })
})
