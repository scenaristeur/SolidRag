import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  isMockMode: vi.fn(),
  fetchWebIdProfile: vi.fn()
}))

vi.mock('./solid', () => ({
  isMockMode: mocks.isMockMode
}))

vi.mock('./profile', () => ({
  fetchWebIdProfile: mocks.fetchWebIdProfile
}))

const { buildAccountCandidates, resolveComparisonAccounts } = await import('./multiPod')

const ALICE = 'https://alice.example.com/profile/card#me'
const BOB = 'https://bob.example.com/profile/card#me'

describe('comparaison multi-Pod', () => {
  beforeEach(() => {
    mocks.isMockMode.mockReset()
    mocks.fetchWebIdProfile.mockReset()
  })

  it('fusionne les comptes courants, enregistrés et amis sans doublon', () => {
    const candidates = buildAccountCandidates({
      currentWebId: ALICE,
      savedAccounts: [
        { webId: ALICE },
        { webId: BOB, name: 'Bob' }
      ],
      friends: [
        { webId: BOB, name: 'Bob Martin', podRoot: 'https://bob.example.com/' }
      ]
    })

    expect(candidates).toHaveLength(2)
    expect(candidates[0]).toMatchObject({ webId: ALICE, source: 'current' })
    expect(candidates[1]).toMatchObject({
      webId: BOB,
      name: 'Bob Martin',
      podRoot: 'https://bob.example.com/',
      source: 'saved'
    })
    expect(mocks.fetchWebIdProfile).not.toHaveBeenCalled()
  })

  it('inclut les comptes fournis par l’hôte', () => {
    const candidates = buildAccountCandidates({
      fixedAccounts: [{ webId: BOB, name: 'Bob Martin' }]
    })

    expect(candidates).toEqual([{
      webId: BOB,
      name: 'Bob Martin',
      podRoot: '',
      publicUrl: '',
      source: 'fixed'
    }])
  })

  it('déduit la racine du WebID en mode mock', async () => {
    mocks.isMockMode.mockReturnValue(true)

    const resolved = await resolveComparisonAccounts([
      { webId: BOB, name: 'Bob Martin' }
    ])

    expect(resolved).toEqual([{
      webId: BOB,
      name: 'Bob Martin',
      podRoot: 'https://bob.example.com/',
      publicUrl: 'https://bob.example.com/public/'
    }])
    expect(mocks.fetchWebIdProfile).not.toHaveBeenCalled()
  })

  it('lit le stockage du profil public en mode réel', async () => {
    mocks.isMockMode.mockReturnValue(false)
    mocks.fetchWebIdProfile.mockResolvedValue({
      webId: BOB,
      name: 'Bob Martin',
      storage: 'https://storage.example.com/bob'
    })

    const resolved = await resolveComparisonAccounts([{ webId: BOB }])

    expect(mocks.fetchWebIdProfile).toHaveBeenCalledWith(BOB, { public: true })
    expect(resolved[0]).toMatchObject({
      podRoot: 'https://storage.example.com/bob/',
      publicUrl: 'https://storage.example.com/bob/public/',
      name: 'Bob Martin'
    })
  })

  it('ignore les comptes sans Pod accessible', async () => {
    mocks.isMockMode.mockReturnValue(false)
    mocks.fetchWebIdProfile.mockResolvedValue({ webId: BOB, storage: '' })

    await expect(
      resolveComparisonAccounts([{ webId: BOB }])
    ).resolves.toEqual([])
  })
})
