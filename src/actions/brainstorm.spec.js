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

function fakeWebSocket (instances = []) {
  return vi.fn().mockImplementation((url) => {
    const socket = {
      url,
      handlers: {},
      addEventListener: vi.fn((type, callback) => { socket.handlers[type] = callback }),
      close: vi.fn(),
      emit: (data) => socket.handlers.message?.({ data })
    }
    instances.push(socket)
    return socket
  })
}

function setup (overrides = {}) {
  return {
    readResource: vi.fn().mockResolvedValue(documentMarkdown()),
    subscribe: vi.fn().mockResolvedValue({
      mode: 'subscribed',
      channel: {
        id: 'channel-1',
        type: 'WebSocketChannel2023',
        receiveFrom: 'wss://channel.example.com/1'
      }
    }),
    webSocket: fakeWebSocket(),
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

  it('utilise un abonnement authentifié et consomme le canal quand il est disponible', async () => {
    const sockets = []
    dependencies.webSocket = fakeWebSocket(sockets)
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    expect(dependencies.subscribe).toHaveBeenCalledWith(
      NOTE_URL,
      expect.objectContaining({ channelType: '', fetcher: expect.any(Function) })
    )
    expect(session.mode).toBe('subscribed')
    expect(session.channelMode).toBe('websocket')
    expect(session.channel).toMatchObject({ id: 'channel-1', type: 'WebSocketChannel2023' })
    expect(dependencies.createPoller).not.toHaveBeenCalled()

    expect(sockets).toEqual([])
    session.start()
    expect(sockets).toHaveLength(1)
    sockets[0].emit(JSON.stringify(notification()))
    await vi.waitFor(() => expect(dependencies.readResource).toHaveBeenCalled())

    session.stop()
    expect(sockets[0].close).toHaveBeenCalledTimes(1)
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

  it('accepte un enfant query sans confondre un fichier voisin', async () => {
    const childUrl = `${NOTE_URL}?etat=2`
    const sibling = 'https://alice.example.com/public/autre.md'
    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    await session.handleNotification(notification('Update', childUrl))
    expect(dependencies.readResource).toHaveBeenCalledWith(childUrl, {
      cache: 'no-store',
      fresh: true
    })

    // Une cible pertinente ne doit pas autoriser la lecture d'un voisin.
    dependencies.readResource.mockClear()
    const withTarget = {
      ...notification('Update', sibling),
      target: NOTE_URL
    }
    await session.handleNotification(withTarget)
    expect(dependencies.readResource).toHaveBeenCalledTimes(1)
    expect(dependencies.readResource).toHaveBeenCalledWith(NOTE_URL, {
      cache: 'no-store',
      fresh: true
    })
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
      autoStart: true,
      dependencies
    })

    expect(session.mode).toBe('polling')
    expect(session.subscriptionError).toBe('Serveur sans notifications')
    expect(start).toHaveBeenCalledTimes(1)
    session.stop()
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('ne démarre rien avant un appel explicite à start()', async () => {
    const start = vi.fn()
    dependencies.subscribe = vi.fn().mockRejectedValue(new Error('Pas de notifications'))
    dependencies.createPoller = vi.fn(() => ({ start, stop: vi.fn() }))

    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    expect(start).not.toHaveBeenCalled()
    session.start()
    expect(start).toHaveBeenCalledTimes(1)
  })

  it('retombe sur le polling si le type de canal n’est pas exploitable', async () => {
    dependencies.subscribe = vi.fn().mockResolvedValue({
      mode: 'existing-channel',
      channel: {
        id: 'channel-1',
        type: 'CanalInconnu',
        receiveFrom: 'https://channel.example.com/1'
      }
    })

    const session = await brainstorm({
      topic: 'Solid',
      topicUrl: NOTE_URL,
      dependencies
    })

    expect(session.mode).toBe('polling')
    expect(session.channel).toBeNull()
    expect(dependencies.createPoller).toHaveBeenCalledTimes(1)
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
