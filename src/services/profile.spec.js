import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchWebIdDisplayName } from './profile'

const mocks = vi.hoisted(() => ({
  getSolidDataset: vi.fn(),
  getThing: vi.fn(),
  getStringNoLocale: vi.fn(),
  isMockMode: vi.fn(),
  session: { fetch: vi.fn() }
}))

vi.mock('@inrupt/solid-client', () => ({
  getSolidDataset: mocks.getSolidDataset,
  getThing: mocks.getThing,
  getStringNoLocale: mocks.getStringNoLocale
}))

vi.mock('./solid', () => ({
  isMockMode: mocks.isMockMode,
  session: mocks.session
}))

const FOAF_NAME = 'http://xmlns.com/foaf/0.1/name'
const VCARD_FN = 'http://www.w3.org/2006/vcard/ns#fn'

describe('fetchWebIdDisplayName', () => {
  beforeEach(() => {
    mocks.getSolidDataset.mockReset()
    mocks.getThing.mockReset()
    mocks.getStringNoLocale.mockReset()
    mocks.isMockMode.mockReset()
    mocks.isMockMode.mockReturnValue(false)
    mocks.getSolidDataset.mockResolvedValue({})
    mocks.getThing.mockReturnValue({})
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
})
