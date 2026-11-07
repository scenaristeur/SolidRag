import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  inboxState,
  markInboxSeen,
  refreshInboxUnread
} from './inboxState'

const mocks = vi.hoisted(() => ({
  listInboxMessages: vi.fn()
}))

vi.mock('./inbox', () => ({
  listInboxMessages: mocks.listInboxMessages
}))

describe('inboxState', () => {
  beforeEach(() => {
    localStorage.clear()
    inboxState.unread = 0
    inboxState.lastSeen = ''
    inboxState.loading = false
    inboxState.loaded = false
    mocks.listInboxMessages.mockReset()
  })

  it('compte les messages non lus', async () => {
    mocks.listInboxMessages.mockResolvedValue([
      { date: '2026-01-01T10:00:00.000Z' },
      { date: '2026-01-02T10:00:00.000Z' }
    ])

    await expect(refreshInboxUnread()).resolves.toBe(2)
    expect(inboxState.unread).toBe(2)
  })

  it('ne compte que les messages plus récents que la dernière visite', async () => {
    markInboxSeen('2026-01-01T12:00:00.000Z')
    mocks.listInboxMessages.mockResolvedValue([
      { date: '2026-01-01T10:00:00.000Z' },
      { date: '2026-01-02T10:00:00.000Z' }
    ])

    await expect(refreshInboxUnread()).resolves.toBe(1)
    expect(inboxState.unread).toBe(1)
  })

  it('marque tous les messages comme lus', () => {
    inboxState.unread = 3
    markInboxSeen('2026-01-03T10:00:00.000Z')

    expect(inboxState.unread).toBe(0)
    expect(localStorage.getItem('solid-inbox-last-seen'))
      .toBe('2026-01-03T10:00:00.000Z')
  })

  it('conserve le compteur si l’inbox est inaccessible', async () => {
    inboxState.unread = 2
    mocks.listInboxMessages.mockRejectedValue(new Error('offline'))

    await expect(refreshInboxUnread()).resolves.toBe(2)
    expect(inboxState.unread).toBe(2)
  })
})
