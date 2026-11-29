import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildDocumentMarkdown,
  parseDocumentMarkdown
} from '../services/document'
import { SIGNATURE_STATUS } from '../services/messageSignature'
import { brainstorm, documentProofFields } from './brainstorm'

const TOPIC = 'https://alice.example.com/public/brainstorm.md'
const NOTE_URL = 'https://alice.example.com/public/idee-1.md'
const AUTHOR = 'https://alice.example.com/profile/card#me'

function documentMarkdown (body = 'Une idée', proof = null) {
  return buildDocumentMarkdown({
    uri: NOTE_URL,
    title: 'Idée',
    body,
    author: AUTHOR,
    date: '2026-01-01T00:00:00.000Z',
    parentUri: TOPIC,
    proof
  })
}

function setup (overrides = {}) {
  return {
    readResource: vi.fn().mockResolvedValue(documentMarkdown()),
    subscribe: vi.fn().mockResolvedValue({
      mode: 'subscribed',
      channel: { id: 'channel-1', type: 'WebSocketChannel2023' }
    }),
    createPoller: vi.fn(() => ({ start: vi.fn(), stop: vi.fn() })),
    createProof: vi.fn().mockResolvedValue({ type: 'JsonWebSignature2020' }),
    verifyProof: vi.fn().mockResolvedValue({ status: SIGNATURE_STATUS.VERIFIED }),
    publish: vi.fn().mockResolvedValue({ uri: NOTE_URL, url: NOTE_URL }),
    readPublicKey: vi.fn(),
    ...overrides
  }
}

function notification (type = 'Update', object = NOTE_URL) {
  return {
    id: 'urn:uuid:1',
    type,
    object,
    published: '2026-01-01T00:00:01.000Z'
  }
}

describe('documentProofFields', () => {
  it('reconstruit exactement les champs signés d’un document', () => {
    const markdown = documentMarkdown('Une idée', { type: 'Proof' })
    const { frontmatter, body } = parseDocumentMarkdown(markdown)

    expect(documentProofFields({ frontmatter, body })).toEqual({
      context: 'https://solid-albert-bridge.example/ns/message/v1',
      type: 'Document',
      from: AUTHOR,
      fromName: '',
      to: '',
      date: '2026-01-01T00:00:00.000Z',
      subject: 'Idée',
      body: 'Une idée',
      resource: TOPIC,
      resourceTitle: '',
      threadId: '',
      inReplyTo: ''
    })
  })
})

describe('brainstorm', () => {
  let dependencies

  beforeEach(() => {
    dependencies = setup()
  })

  it('publie et signe une première idée sur le Pod', async () => {
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: TOPIC,
      idea: 'Une idée',
      title: 'Idée',
      containerUrl: 'https://alice.example.com/public/',
      author: AUTHOR,
      dependencies
    })

    expect(dependencies.createProof).toHaveBeenCalledWith(
      expect.objectContaining({
        from: AUTHOR,
        subject: 'Idée',
        body: 'Une idée',
        resource: TOPIC
      }),
      AUTHOR
    )
    expect(dependencies.publish).toHaveBeenCalledWith(expect.objectContaining({
      containerUrl: 'https://alice.example.com/public/',
      title: 'Idée',
      proof: { type: 'JsonWebSignature2020' },
      reindex: false
    }))
    expect(session.watchUrl).toBe(NOTE_URL)
    expect(session.ideaUrl).toBe(NOTE_URL)
  })

  it('utilise un abonnement Solid Notifications quand il est disponible', async () => {
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    expect(dependencies.subscribe).toHaveBeenCalledWith(
      NOTE_URL,
      expect.objectContaining({ channelType: '' })
    )
    expect(session.mode).toBe('subscribed')
    expect(session.channel).toEqual({ id: 'channel-1', type: 'WebSocketChannel2023' })
    expect(dependencies.createPoller).not.toHaveBeenCalled()
  })

  it('relit avec cache no-store et vérifie la signature après un Update', async () => {
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    const snapshot = await session.handleNotification(notification())

    expect(dependencies.readResource).toHaveBeenCalledWith(NOTE_URL, {
      cache: 'no-store',
      fresh: true
    })
    expect(dependencies.verifyProof).toHaveBeenCalledWith(
      expect.objectContaining({ from: AUTHOR, body: 'Une idée' }),
      null,
      { readPublicKey: dependencies.readPublicKey }
    )
    expect(snapshot.contributions).toHaveLength(1)
    expect(snapshot.contributions[0]).toMatchObject({
      url: NOTE_URL,
      author: AUTHOR,
      verified: true,
      signature: { status: 'verified' }
    })
    expect(snapshot.unverified).toEqual([])
  })

  it('ne présente jamais comme vérifiées les signatures absentes ou invalides', async () => {
    for (const status of [
      SIGNATURE_STATUS.UNSIGNED,
      SIGNATURE_STATUS.INVALID,
      SIGNATURE_STATUS.UNKNOWN_KEY,
      SIGNATURE_STATUS.UNAVAILABLE
    ]) {
      dependencies = setup({
        verifyProof: vi.fn().mockResolvedValue({ status })
      })
      const session = await brainstorm({
        topic: 'Solid',
        topicUrl: NOTE_URL,
        dependencies
      })

      const snapshot = await session.refresh()

      expect(snapshot.contributions).toEqual([])
      expect(snapshot.unverified).toHaveLength(1)
      expect(snapshot.unverified[0].verified).toBe(false)
      expect(snapshot.unverified[0].signature.status).toBe(status)
    }
  })

  it('ignore les notifications sans rapport ou sans relecture nécessaire', async () => {
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    expect((await session.handleNotification(notification('Update', 'https://evil.test/note.md'))).contributions).toEqual([])
    expect((await session.handleNotification(notification('Remove'))).contributions).toEqual([])
    expect((await session.handleNotification({ id: '1', type: 'Update' })).contributions).toEqual([])
    expect(dependencies.readResource).not.toHaveBeenCalled()
  })

  it('ne suit que les objets appartenant à la ressource observée', async () => {
    const childUrl = `${NOTE_URL}#idee-2`
    dependencies.readResource.mockResolvedValue(documentMarkdown('Deuxième idée'))
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    const snapshot = await session.handleNotification(notification('Add', childUrl))

    expect(dependencies.readResource).toHaveBeenCalledWith(childUrl, {
      cache: 'no-store',
      fresh: true
    })
    expect(snapshot.contributions[0].url).toBe(childUrl)
  })

  it('deduplique les relectures identiques', async () => {
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    await session.refresh()
    const snapshot = await session.refresh()

    expect(snapshot.contributions).toHaveLength(1)
  })

  it('bascule sur le polling quand aucun abonnement n’est possible', async () => {
    const start = vi.fn()
    const stop = vi.fn()
    dependencies.subscribe = vi.fn().mockRejectedValue(new Error('Serveur sans notifications'))
    dependencies.createPoller = vi.fn(() => ({ start, stop }))

    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    expect(session.mode).toBe('polling')
    expect(session.subscriptionError).toBe('Serveur sans notifications')
    expect(start).toHaveBeenCalledTimes(1)
    session.stop()
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('n’abonne pas quand le temps réel est désactivé', async () => {
    await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      realtime: false,
      dependencies
    })

    expect(dependencies.subscribe).not.toHaveBeenCalled()
    expect(dependencies.createPoller).toHaveBeenCalled()
  })

  it('exige une ressource à observer ou une idée à publier', async () => {
    await expect(brainstorm({ topic: 'Solid', dependencies }))
      .rejects.toThrow('topicUrl requis')
    await expect(brainstorm({
      topic: 'Solid',
      idea: 'Une idée',
      dependencies
    })).rejects.toThrow('containerUrl et author requis')
  })
})
