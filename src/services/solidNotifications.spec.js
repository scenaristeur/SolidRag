import { describe, expect, it, vi } from 'vitest'

import {
  ACTIVITYSTREAMS_CONTEXT,
  NOTIFICATIONS_CONTEXT,
  buildSubscriptionBody,
  createNotificationChannel,
  createTopicPoller,
  discoverNotificationServices,
  isRelevantNotification,
  isResourceOrChild,
  isSafeChannelUrl,
  isSafeSubscriptionUrl,
  normalizeDescriptionResource,
  normalizeNotification,
  parseLinkHeader,
  shouldRefreshResource,
  subscribeToTopic
} from './solidNotifications'

const TOPIC = 'https://alice.example.com/public/brainstorm.md'
const DESCRIPTION = 'https://alice.example.com/public/brainstorm.description'
const SERVICE = 'https://notifications.example.com/subscription'

function response ({ ok = true, status = 200, link = '', json = {} } = {}) {
  return {
    ok,
    status,
    headers: { get: (name) => name.toLowerCase() === 'link' ? link : null },
    json: async () => json
  }
}

function descriptionDocument () {
  return {
    '@context': [NOTIFICATIONS_CONTEXT],
    id: TOPIC,
    subscription: [{
      id: SERVICE,
      channelType: 'WebSocketChannel2023',
      feature: ['startAt', 'rate']
    }],
    channel: [{
      id: 'https://channel.example.com/1',
      type: 'WebSocketChannel2023',
      topic: TOPIC,
      receiveFrom: 'wss://channel.example.com/1'
    }]
  }
}

describe('parseLinkHeader', () => {
  it('extrait les relations describedby, même multiples', () => {
    const links = parseLinkHeader(
      `<${DESCRIPTION}>; rel="describedby", <https://example.com/other>; rel="alternate"`
    )

    expect(links[0]).toMatchObject({ uri: DESCRIPTION, rel: ['describedby'] })
    expect(links[1].rel).toEqual(['alternate'])
  })
})

describe('isSafeSubscriptionUrl', () => {
  it('accepte uniquement des URL HTTP(S) distantes', () => {
    expect(isSafeSubscriptionUrl(SERVICE)).toBe(true)
    expect(isSafeSubscriptionUrl('http://localhost:3000/sub')).toBe(false)
    expect(isSafeSubscriptionUrl('http://127.0.0.1/sub')).toBe(false)
    expect(isSafeSubscriptionUrl('wss://channel.example.com')).toBe(false)
    expect(isSafeSubscriptionUrl('https://user:pass@example.com/sub')).toBe(false)
    expect(isSafeSubscriptionUrl('pas-une-url')).toBe(false)
  })
})

describe('normalizeDescriptionResource', () => {
  it('lit un document JSON-LD compacté', () => {
    const result = normalizeDescriptionResource(descriptionDocument())

    expect(result.subscriptionServices).toEqual([{
      id: SERVICE,
      channelType: 'WebSocketChannel2023',
      features: ['startAt', 'rate']
    }])
    expect(result.channels[0]).toMatchObject({
      type: 'WebSocketChannel2023',
      topics: [TOPIC],
      receiveFrom: 'wss://channel.example.com/1'
    })
  })

  it('lit aussi un document JSON-LD développé', () => {
    const result = normalizeDescriptionResource({
      subscription: [{
        id: [{ '@value': SERVICE }],
        channelType: [{ '@value': 'SSEChannel2023' }]
      }]
    })

    expect(result.subscriptionServices[0]).toMatchObject({
      id: SERVICE,
      channelType: 'SSEChannel2023'
    })
  })
})

describe('discoverNotificationServices', () => {
  it('suit le lien describedby puis lit la description en JSON-LD', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({
        link: `<${DESCRIPTION}>; rel="describedby"`
      }))
      .mockResolvedValueOnce(response({ json: descriptionDocument() }))

    const result = await discoverNotificationServices(TOPIC, { fetcher })

    expect(fetcher).toHaveBeenNthCalledWith(1, TOPIC, {
      method: 'HEAD',
      headers: { Accept: 'application/ld+json' }
    })
    expect(fetcher).toHaveBeenNthCalledWith(2, DESCRIPTION, {
      headers: { Accept: 'application/ld+json' },
      cache: 'no-store'
    })
    expect(result.descriptionUrl).toBe(DESCRIPTION)
    expect(result.subscriptionServices).toHaveLength(1)
  })

  it('renvoie des listes vides sans lien describedby', async () => {
    const fetcher = vi.fn().mockResolvedValue(response())
    const result = await discoverNotificationServices(TOPIC, { fetcher })

    expect(result).toMatchObject({
      descriptionUrl: '',
      subscriptionServices: [],
      channels: []
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('signale une ressource ou description inaccessible', async () => {
    const failing = vi.fn().mockResolvedValue(response({ ok: false, status: 404 }))
    await expect(discoverNotificationServices(TOPIC, { fetcher: failing }))
      .rejects.toThrow('Découverte impossible : HTTP 404')

    const missingDescription = vi.fn()
      .mockResolvedValueOnce(response({ link: `<${DESCRIPTION}>; rel="describedby"` }))
      .mockResolvedValueOnce(response({ ok: false, status: 403 }))
    await expect(discoverNotificationServices(TOPIC, { fetcher: missingDescription }))
      .rejects.toThrow('Description indisponible : HTTP 403')
  })
})

describe('buildSubscriptionBody', () => {
  it('décrit le canal et la ressource observée', () => {
    expect(buildSubscriptionBody({
      topic: TOPIC,
      channelType: 'WebSocketChannel2023',
      features: [{ rate: 'PT1M' }],
      sendTo: 'https://receiver.example.com/callback'
    })).toEqual({
      '@context': [ACTIVITYSTREAMS_CONTEXT, NOTIFICATIONS_CONTEXT],
      type: 'WebSocketChannel2023',
      topic: [TOPIC],
      sendTo: 'https://receiver.example.com/callback',
      rate: 'PT1M'
    })
  })

  it('refuse une demande incomplète', () => {
    expect(() => buildSubscriptionBody({ topic: TOPIC })).toThrow('channelType requis')
    expect(() => buildSubscriptionBody({ channelType: 'WebSocketChannel2023' }))
      .toThrow('topic requis')
  })
})

describe('subscribeToTopic', () => {
  it('POSTe un abonnement vers un service sûr et compatible', async () => {
    const channelDocument = {
      id: 'https://channel.example.com/2',
      type: 'WebSocketChannel2023',
      topic: TOPIC,
      receiveFrom: 'wss://channel.example.com/2'
    }
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ link: `<${DESCRIPTION}>; rel="describedby"` }))
      .mockResolvedValueOnce(response({ json: descriptionDocument() }))
      .mockResolvedValueOnce(response({ json: channelDocument }))

    const result = await subscribeToTopic(TOPIC, {
      fetcher,
      channelType: 'WebSocketChannel2023',
      features: [{ rate: 'PT1M' }]
    })

    expect(result.mode).toBe('subscribed')
    expect(result.channel.receiveFrom).toBe('wss://channel.example.com/2')
    const request = fetcher.mock.calls[2][1]
    expect(request.method).toBe('POST')
    expect(request.headers['Content-Type']).toBe('application/ld+json')
    expect(JSON.parse(request.body)).toMatchObject({
      type: 'WebSocketChannel2023',
      topic: [TOPIC],
      rate: 'PT1M'
    })
  })

  it('réutilise un canal existant si aucun abonnement n’est disponible', async () => {
    const document = descriptionDocument()
    document.subscription = []
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ link: `<${DESCRIPTION}>; rel="describedby"` }))
      .mockResolvedValueOnce(response({ json: document }))

    const result = await subscribeToTopic(TOPIC, { fetcher })

    expect(result.mode).toBe('existing-channel')
    expect(result.channel.id).toBe('https://channel.example.com/1')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('indique qu’aucun canal n’est disponible (repli polling)', async () => {
    const fetcher = vi.fn().mockResolvedValue(response())
    const result = await subscribeToTopic(TOPIC, { fetcher })

    expect(result.mode).toBe('none')
    expect(result.channel).toBeNull()
  })

  it('ignore un service d’abonnement local', async () => {
    const document = descriptionDocument()
    document.subscription[0].id = 'http://localhost/subscription'
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ link: `<${DESCRIPTION}>; rel="describedby"` }))
      .mockResolvedValueOnce(response({ json: document }))

    const result = await subscribeToTopic(TOPIC, { fetcher })
    expect(result.mode).toBe('existing-channel')
    expect(result.channel.id).toBe('https://channel.example.com/1')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('signale un abonnement refusé', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response({ link: `<${DESCRIPTION}>; rel="describedby"` }))
      .mockResolvedValueOnce(response({ json: descriptionDocument() }))
      .mockResolvedValueOnce(response({ ok: false, status: 422 }))

    await expect(subscribeToTopic(TOPIC, { fetcher }))
      .rejects.toThrow('Abonnement refusé : HTTP 422')
  })
})

describe('normalizeNotification', () => {
  it('normalise un Update ActivityStreams', () => {
    const notification = normalizeNotification({
      id: 'urn:uuid:1',
      type: 'Update',
      object: TOPIC,
      published: '2026-01-01T00:00:00.000Z',
      state: 'etag-1'
    })

    expect(notification).toEqual({
      id: 'urn:uuid:1',
      types: ['Update'],
      object: TOPIC,
      targets: [],
      published: '2026-01-01T00:00:00.000Z',
      state: 'etag-1'
    })
    expect(isRelevantNotification(notification, TOPIC)).toBe(true)
    expect(shouldRefreshResource(notification)).toBe(true)
  })

  it('gère un Add avec cible et plusieurs types', () => {
    const notification = normalizeNotification({
      id: 'urn:uuid:2',
      type: ['Add', 'Create'],
      object: `${TOPIC}#idee-1`,
      target: TOPIC
    })

    expect(notification.types).toEqual(['Add', 'Create'])
    expect(notification.targets).toEqual([TOPIC])
    expect(isRelevantNotification(notification, TOPIC)).toBe(true)
  })

  it('considère une ressource enfant comme pertinente', () => {
    const notification = normalizeNotification({
      id: 'urn:uuid:3',
      type: 'Add',
      object: `${TOPIC}#idee-1`
    })

    expect(isRelevantNotification(notification, TOPIC)).toBe(true)
    expect(isRelevantNotification(notification, 'https://evil.test/note.md')).toBe(false)
  })

  it('rejette un message incomplet et ignore les types non pertinents', () => {
    expect(normalizeNotification({ type: 'Update' })).toBeNull()
    expect(normalizeNotification({ id: '1', object: TOPIC })).toBeNull()
    expect(shouldRefreshResource(normalizeNotification({
      id: '1', type: 'Remove', object: TOPIC
    }))).toBe(false)
  })
})

describe('createTopicPoller', () => {
  it('relit la ressource avec cache no-store et fresh avant chaque tick', async () => {
    const readResource = vi.fn().mockResolvedValue('contenu frais')
    const onTick = vi.fn()
    const poller = createTopicPoller({ topicUrl: TOPIC, readResource, onTick })

    await poller.tick()

    expect(readResource).toHaveBeenCalledWith(TOPIC, {
      cache: 'no-store',
      fresh: true
    })
    expect(onTick).toHaveBeenCalledWith({ topicUrl: TOPIC, content: 'contenu frais' })
  })

  it('démarre et arrête le timer de repli', () => {
    const schedule = vi.fn(() => 42)
    const cancel = vi.fn()
    const poller = createTopicPoller({
      topicUrl: TOPIC,
      readResource: vi.fn(),
      onTick: vi.fn(),
      intervalMs: 1000,
      schedule,
      cancel
    })

    poller.start()
    poller.start()
    expect(schedule).toHaveBeenCalledTimes(1)
    expect(poller.isRunning()).toBe(true)

    poller.stop()
    expect(cancel).toHaveBeenCalledWith(42)
    expect(poller.isRunning()).toBe(false)
  })

  it('refuse un poller incomplet', () => {
    expect(() => createTopicPoller({})).toThrow('topicUrl requis')
    expect(() => createTopicPoller({ topicUrl: TOPIC })).toThrow('readResource requis')
  })
})

describe('isResourceOrChild', () => {
  it('accepte la ressource observée et ses fragments, queries ou enfants', () => {
    expect(isResourceOrChild(TOPIC, TOPIC)).toBe(true)
    expect(isResourceOrChild(`${TOPIC}#idee-1`, TOPIC)).toBe(true)
    expect(isResourceOrChild(`${TOPIC}?state=1`, TOPIC)).toBe(true)
    expect(isResourceOrChild(`${TOPIC}/idee-1`, TOPIC)).toBe(true)
    expect(isResourceOrChild(`${TOPIC}/idee-1`, `${TOPIC}/`)).toBe(true)
  })

  it('rejette un voisin, un parent ou une autre ressource', () => {
    expect(isResourceOrChild('https://alice.example.com/public/autre.md', TOPIC)).toBe(false)
    expect(isResourceOrChild('https://alice.example.com/public', TOPIC)).toBe(false)
    expect(isResourceOrChild('https://evil.test/note.md', TOPIC)).toBe(false)
    expect(isResourceOrChild('', TOPIC)).toBe(false)
    expect(isResourceOrChild(TOPIC, '')).toBe(false)
  })
})

describe('isSafeChannelUrl', () => {
  it('accepte uniquement des canaux distants avec le protocole attendu', () => {
    expect(isSafeChannelUrl('wss://channel.example.com/1', { protocols: ['wss:'] })).toBe(true)
    expect(isSafeChannelUrl('https://channel.example.com/events')).toBe(true)
    expect(isSafeChannelUrl('ws://localhost/1', { protocols: ['ws:'] })).toBe(false)
    expect(isSafeChannelUrl('wss://user:pass@channel.example.com/1', { protocols: ['wss:'] })).toBe(false)
    expect(isSafeChannelUrl('ftp://channel.example.com/1')).toBe(false)
    expect(isSafeChannelUrl('pas-une-url')).toBe(false)
  })
})

describe('createNotificationChannel', () => {
  function fakeSource (instances) {
    return vi.fn().mockImplementation((url) => {
      const source = {
        url,
        handlers: {},
        addEventListener: vi.fn((type, callback) => { source.handlers[type] = callback }),
        close: vi.fn(),
        emit: (data) => source.handlers.message?.({ data })
      }
      instances.push(source)
      return source
    })
  }

  it('consomme un canal WebSocket et transmet les messages analysés', () => {
    const instances = []
    const onMessage = vi.fn()
    const client = createNotificationChannel({
      channel: {
        type: 'WebSocketChannel2023',
        receiveFrom: 'wss://channel.example.com/1'
      },
      onMessage,
      webSocket: fakeSource(instances)
    })

    expect(client.mode).toBe('websocket')
    expect(client.isRunning()).toBe(false)
    const socket = client.start()
    client.start()
    expect(instances).toHaveLength(1)

    socket.emit(JSON.stringify({ id: '1', type: 'Update', object: TOPIC }))
    socket.emit('message invalide')
    expect(onMessage).toHaveBeenCalledTimes(1)
    expect(onMessage).toHaveBeenCalledWith({ id: '1', type: 'Update', object: TOPIC })

    client.stop()
    expect(socket.close).toHaveBeenCalledTimes(1)
    expect(client.isRunning()).toBe(false)
  })

  it('consomme un canal SSE', () => {
    const instances = []
    const onMessage = vi.fn()
    const client = createNotificationChannel({
      channel: {
        type: 'SSEChannel2023',
        receiveFrom: 'https://channel.example.com/events'
      },
      onMessage,
      eventSource: fakeSource(instances)
    })

    expect(client.mode).toBe('sse')
    const source = client.start()
    source.emit(JSON.stringify({ id: '2', type: 'Add', object: TOPIC }))
    expect(onMessage).toHaveBeenCalledWith({ id: '2', type: 'Add', object: TOPIC })
    client.stop()
    expect(source.close).toHaveBeenCalledTimes(1)
  })

  it('refuse un canal sans URL sûre, sans type connu ou sans adaptateur', () => {
    expect(createNotificationChannel({ onMessage: vi.fn() })).toBeNull()
    expect(createNotificationChannel({
      channel: { type: 'WebSocketChannel2023', receiveFrom: 'ws://localhost/1' },
      onMessage: vi.fn(),
      webSocket: fakeSource([])
    })).toBeNull()
    expect(createNotificationChannel({
      channel: { type: 'Inconnu', receiveFrom: 'https://channel.example.com/1' },
      onMessage: vi.fn()
    })).toBeNull()
    expect(createNotificationChannel({
      channel: { type: 'WebSocketChannel2023', receiveFrom: 'wss://channel.example.com/1' },
      onMessage: vi.fn(),
      webSocket: null
    })).toBeNull()
  })
})
