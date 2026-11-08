import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shareResourceWithAgent } from './sharing'

const mocks = vi.hoisted(() => ({
  setAgentAccess: vi.fn(),
  isMockMode: vi.fn(),
  session: { fetch: vi.fn() }
}))

vi.mock('@inrupt/solid-client', () => ({
  universalAccess: {
    setAgentAccess: mocks.setAgentAccess
  }
}))

vi.mock('./solid', () => ({
  isMockMode: mocks.isMockMode,
  session: mocks.session
}))

describe('sharing', () => {
  beforeEach(() => {
    mocks.setAgentAccess.mockReset()
    mocks.isMockMode.mockReset()
    mocks.session.fetch.mockReset()
  })

  it('simule le partage en mode mock', async () => {
    mocks.isMockMode.mockReturnValue(true)

    await expect(
      shareResourceWithAgent('https://pod/doc.md', 'https://pod/alice#me')
    ).resolves.toEqual({ read: true })
    expect(mocks.setAgentAccess).not.toHaveBeenCalled()
  })

  it('appelle universalAccess en mode réel', async () => {
    mocks.isMockMode.mockReturnValue(false)
    mocks.setAgentAccess.mockResolvedValue({ read: true })

    await shareResourceWithAgent(
      'https://pod/doc.md',
      'https://pod/alice#me',
      { read: true }
    )

    expect(mocks.setAgentAccess).toHaveBeenCalledWith(
      'https://pod/doc.md',
      'https://pod/alice#me',
      { read: true },
      { fetch: mocks.session.fetch }
    )
  })

  it('signale une permission insuffisante', async () => {
    mocks.isMockMode.mockReturnValue(false)
    mocks.setAgentAccess.mockResolvedValue(null)

    await expect(
      shareResourceWithAgent('https://pod/doc.md', 'https://pod/alice#me')
    ).rejects.toThrow(/permission/i)
  })

  it('exige une ressource et un WebID', async () => {
    await expect(shareResourceWithAgent('', '')).rejects.toThrow(/ressource/i)
  })
})
