import { beforeEach, describe, expect, it } from 'vitest'
import {
  blockWebId,
  canSendMessage,
  canSendWithTimestamps,
  clearModerationData,
  getBlockedWebIds,
  getMessageKey,
  getRemainingMessages,
  getReports,
  isMessageReported,
  isMessageTooLong,
  isWebIdBlocked,
  MESSAGE_WINDOW_MS,
  recentTimestamps,
  recordMessageSent,
  reportMessage,
  unblockWebId
} from './inboxModeration'

describe('modération locale de l’inbox', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('bloque et débloque un expéditeur sans doublon', () => {
    blockWebId(' https://bob.example.com/profile/card#me ')
    blockWebId('https://bob.example.com/profile/card#me')
    blockWebId('https://carol.example.com/profile/card#me')

    expect(getBlockedWebIds()).toEqual([
      'https://bob.example.com/profile/card#me',
      'https://carol.example.com/profile/card#me'
    ])
    expect(isWebIdBlocked('https://bob.example.com/profile/card#me')).toBe(true)
    expect(isWebIdBlocked('https://dave.example.com/profile/card#me')).toBe(false)

    unblockWebId('https://bob.example.com/profile/card#me')
    expect(getBlockedWebIds()).toEqual([
      'https://carol.example.com/profile/card#me'
    ])
  })

  it('signale un message une seule fois', () => {
    const message = {
      url: 'https://pod.example/inbox/1.md',
      from: 'https://bob.example.com/profile/card#me',
      fromName: 'Bob',
      date: '2026-01-05T09:00:00.000Z'
    }

    expect(isMessageReported(message)).toBe(false)
    const report = reportMessage(message, 'spam')
    expect(report).toMatchObject({
      messageKey: message.url,
      messageUrl: message.url,
      from: message.from,
      reason: 'spam'
    })

    reportMessage(message, 'encore du spam')
    expect(getReports()).toHaveLength(1)
    expect(isMessageReported(message)).toBe(true)
    expect(getMessageKey({ from: message.from, date: message.date })).toContain('|')
  })

  it('refuse un message trop long', () => {
    expect(isMessageTooLong('a'.repeat(4000))).toBe(false)
    expect(isMessageTooLong('a'.repeat(4001))).toBe(true)
    expect(isMessageTooLong(null)).toBe(false)
  })

  it('ne garde que les envois de la fenêtre glissante', () => {
    const now = Date.parse('2026-01-10T12:00:00.000Z')
    const timestamps = [
      now - MESSAGE_WINDOW_MS - 1000,
      now - MESSAGE_WINDOW_MS + 1000,
      now + 1000
    ]

    expect(recentTimestamps(timestamps, { now })).toEqual([
      now - MESSAGE_WINDOW_MS + 1000
    ])
    expect(canSendWithTimestamps(timestamps, { now, limit: 1 })).toBe(false)
    expect(canSendWithTimestamps([], { now })).toBe(true)
  })

  it('limite le nombre d’envois puis libère la fenêtre', () => {
    const now = Date.parse('2026-01-10T12:00:00.000Z')

    expect(canSendMessage(now)).toBe(true)
    for (let index = 0; index < 10; index++) {
      recordMessageSent(now)
    }

    expect(getRemainingMessages(now)).toBe(0)
    expect(canSendMessage(now)).toBe(false)
    expect(canSendMessage(now + MESSAGE_WINDOW_MS + 1)).toBe(true)
    expect(getRemainingMessages(now + MESSAGE_WINDOW_MS + 1)).toBe(10)
  })

  it('efface toutes les données locales', () => {
    blockWebId('https://bob.example.com/profile/card#me')
    reportMessage({ url: 'https://pod.example/inbox/1.md' })
    recordMessageSent()

    clearModerationData()

    expect(getBlockedWebIds()).toEqual([])
    expect(getReports()).toEqual([])
    expect(getRemainingMessages()).toBe(10)
  })
})
