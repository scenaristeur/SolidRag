/**
 * Client minimal pour le protocole Solid Notifications (Community Group Draft
 * v0.3.0, 2024-05-12) : https://solidproject.org/TR/notifications-protocol
 *
 * Points importants pour l'application :
 *  - la découverte passe par un en-tête `Link: rel="describedby"` puis par une
 *    resource de description en JSON-LD ;
 *  - un abonnement est une requête POST vers un service découvert, avec un
 *    canal compatible ; les types de canaux varient selon les serveurs ;
 *  - le contenu d'une notification n'est jamais une preuve : l'action qui reçoit
 *    un `Update`/`Add` doit relire la resource avec `cache: 'no-store'` et
 *    vérifier sa signature avant de l'afficher ;
 *  - quand aucun service n'est disponible, un polling explicite sert de repli.
 *
 * Ce service ne contient ni état applicatif ni logique de vue : toutes les
 * entrées réseau sont injectables pour les tests.
 */

export const NOTIFICATIONS_CONTEXT =
  'https://www.w3.org/ns/solid/notifications-context/v1'
export const ACTIVITYSTREAMS_CONTEXT = 'https://www.w3.org/ns/activitystreams'
export const NOTIFY_NS = 'http://www.w3.org/ns/solid/notifications#'

/** Types d'activité qui justifient une relecture de la ressource. */
export const REFRESH_TYPES = Object.freeze([
  'Update',
  'Add',
  'Create'
])

const LINK_RE = /<([^>]+)>\s*;([^,]+)/g

function asArray (value) {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

function textValue (value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.length ? textValue(value[0]) : ''
  if (value && typeof value === 'object') {
    return textValue(value['@value'] ?? value.id ?? value['@id'] ?? '')
  }
  return ''
}

function pick (object, names) {
  if (!object || typeof object !== 'object') return []
  for (const name of names) {
    const value = object[name]
    if (value !== undefined && value !== null) return asArray(value)
  }
  return []
}

/** Analyse l'en-tête HTTP `Link` et renvoie ses relations. */
export function parseLinkHeader (header = '') {
  const links = []
  for (const match of String(header).matchAll(LINK_RE)) {
    const params = {}
    for (const part of String(match[2]).split(';')) {
      const separator = part.indexOf('=')
      if (separator < 0) continue
      const key = part.slice(0, separator).trim().toLowerCase()
      if (!key) continue
      params[key] = part.slice(separator + 1).trim().replace(/^"|"$/g, '')
    }
    links.push({
      uri: match[1],
      rel: (params.rel || '').toLowerCase().split(/\s+/).filter(Boolean),
      params
    })
  }
  return links
}

/**
 * Refuse les services d'abonnement locaux ou non HTTP(S), comme le recommande
 * le protocole (§ Security Considerations).
 */
export function isSafeSubscriptionUrl (url) {
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) return false
    if (parsed.username || parsed.password) return false
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    return ![
      'localhost',
      '127.0.0.1',
      '0.0.0.0',
      '::1'
    ].includes(host) && !host.endsWith('.localhost')
  } catch {
    return false
  }
}

/** Normalise un canal (compacté ou développé) de la ressource de description. */
export function normalizeNotificationChannel (channel = {}) {
  return {
    id: textValue(pick(channel, ['id', '@id', `${NOTIFY_NS}id`])[0]),
    type: textValue(pick(channel, ['type', '@type', `${NOTIFY_NS}type`])[0]),
    topics: pick(channel, ['topic', `${NOTIFY_NS}topic`]).flat().map(textValue).filter(Boolean),
    receiveFrom: textValue(pick(channel, ['receiveFrom', `${NOTIFY_NS}receiveFrom`])[0]),
    rate: textValue(pick(channel, ['rate', `${NOTIFY_NS}rate`])[0]),
    state: textValue(pick(channel, ['state', `${NOTIFY_NS}state`])[0])
  }
}

/** Normalise une ressource de description JSON-LD. */
export function normalizeDescriptionResource (document = {}) {
  const subscriptionServices = pick(document, [
    'subscription',
    `${NOTIFY_NS}subscription`
  ]).flat()
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: textValue(pick(item, ['id', '@id', `${NOTIFY_NS}id`])[0]),
      channelType: textValue(pick(item, [
        'channelType',
        `${NOTIFY_NS}channelType`
      ])[0]),
      features: pick(item, ['feature', `${NOTIFY_NS}feature`])
        .flat()
        .map(textValue)
        .filter(Boolean)
    }))
    .filter((item) => item.id)

  const channels = pick(document, ['channel', `${NOTIFY_NS}channel`])
    .flat()
    .filter((item) => item && typeof item === 'object')
    .map(normalizeNotificationChannel)
    .filter((channel) => channel.id)

  return { subscriptionServices, channels }
}

/**
 * Découvre les services et canaux annoncés pour une ressource.
 * @param {string} topicUrl URI de la ressource observée.
 * @param {object} [options]
 * @param {Function} [options.fetcher] Fonction fetch injectée.
 * @param {string} [options.method] Méthode utilisée pour la découverte.
 * @returns {Promise<object>} `{ topicUrl, descriptionUrl, subscriptionServices, channels }`.
 */
export async function discoverNotificationServices (
  topicUrl,
  { fetcher = globalThis.fetch, method = 'HEAD' } = {}
) {
  if (!topicUrl) throw new Error('topicUrl requis')
  if (typeof fetcher !== 'function') throw new Error('fetcher requis')

  const response = await fetcher(topicUrl, {
    method,
    headers: { Accept: 'application/ld+json' }
  })
  if (!response?.ok) {
    throw new Error(`Découverte impossible : HTTP ${response?.status || 'invalide'}`)
  }

  const links = parseLinkHeader(response.headers?.get?.('link') || '')
  const describedBy = links.find((link) => link.rel.includes('describedby'))
  if (!describedBy) {
    return {
      topicUrl,
      descriptionUrl: '',
      subscriptionServices: [],
      channels: []
    }
  }

  const descriptionUrl = new URL(describedBy.uri, topicUrl).toString()
  const descriptionResponse = await fetcher(descriptionUrl, {
    headers: { Accept: 'application/ld+json' },
    cache: 'no-store'
  })
  if (!descriptionResponse?.ok) {
    throw new Error(
      `Description indisponible : HTTP ${descriptionResponse?.status || 'invalide'}`
    )
  }

  return {
    topicUrl,
    descriptionUrl,
    ...normalizeDescriptionResource(await descriptionResponse.json())
  }
}

/** Construit le corps JSON-LD d'une demande d'abonnement. */
export function buildSubscriptionBody ({ topic, channelType, features = [], sendTo = '' }) {
  if (!channelType) throw new Error('channelType requis')
  const topics = asArray(topic).map(textValue).filter(Boolean)
  if (topics.length === 0) throw new Error('topic requis')

  const body = {
    '@context': [ACTIVITYSTREAMS_CONTEXT, NOTIFICATIONS_CONTEXT],
    type: channelType,
    topic: topics
  }
  if (sendTo) body.sendTo = sendTo

  for (const feature of asArray(features)) {
    if (feature && typeof feature === 'object') {
      Object.assign(body, feature)
    }
  }
  return body
}

/**
 * S'abonne à une ressource ou réutilise un canal existant. Renvoie
 * `mode: 'none'` quand le serveur n'annonce rien d'exploitable : l'appelant
 * doit alors basculer sur le polling.
 */
export async function subscribeToTopic (
  topicUrl,
  { fetcher = globalThis.fetch, channelType = '', sendTo = '', features = [] } = {}
) {
  const discovery = await discoverNotificationServices(topicUrl, { fetcher })

  const service = discovery.subscriptionServices.find((candidate) =>
    isSafeSubscriptionUrl(candidate.id) &&
    (!channelType || candidate.channelType === channelType)
  )

  if (!service) {
    const channel = discovery.channels.find((candidate) =>
      (!channelType || candidate.type === channelType) &&
      candidate.topics.includes(topicUrl)
    ) || null
    return { ...discovery, mode: channel ? 'existing-channel' : 'none', channel }
  }

  const response = await fetcher(service.id, {
    method: 'POST',
    headers: {
      Accept: 'application/ld+json',
      'Content-Type': 'application/ld+json'
    },
    body: JSON.stringify(buildSubscriptionBody({
      topic: topicUrl,
      channelType: service.channelType || channelType,
      features,
      sendTo
    }))
  })
  if (!response?.ok) {
    throw new Error(`Abonnement refusé : HTTP ${response?.status || 'invalide'}`)
  }

  const document = await response.json()
  const normalized = normalizeDescriptionResource(document)
  const channel = normalized.channels[0] ||
    (document?.type ? normalizeNotificationChannel(document) : null)

  return { ...discovery, mode: 'subscribed', service, channel }
}

/** Normalise un message ActivityStreams du protocole. */
export function normalizeNotification (message = {}) {
  const id = textValue(pick(message, ['id', '@id'])[0])
  const types = pick(message, ['type', '@type']).flat().map(textValue).filter(Boolean)
  const object = textValue(pick(message, ['object', `${NOTIFY_NS}object`])[0])
  if (!id || types.length === 0 || !object) return null

  return {
    id,
    types,
    object,
    targets: pick(message, ['target', `${NOTIFY_NS}target`])
      .flat()
      .map(textValue)
      .filter(Boolean),
    published: textValue(pick(message, ['published', `${NOTIFY_NS}published`])[0]),
    state: textValue(pick(message, ['state', `${NOTIFY_NS}state`])[0])
  }
}

/**
 * Vrai si `url` est la ressource observée ou un de ses enfants directs
 * (chemin, fragment ou query). Un fichier voisin dans le même dossier n'est
 * PAS un enfant : le contenu d'une notification ne doit jamais permettre de
 * suivre une URL arbitraire.
 */
export function isResourceOrChild (url, topicUrl) {
  if (!url || !topicUrl) return false
  if (url === topicUrl) return true
  if (topicUrl.endsWith('/')) return url.startsWith(topicUrl)
  return url.startsWith(`${topicUrl}/`) ||
    url.startsWith(`${topicUrl}#`) ||
    url.startsWith(`${topicUrl}?`)
}

export function isRelevantNotification (notification, topicUrl) {
  return Boolean(
    notification &&
    topicUrl &&
    (
      isResourceOrChild(notification.object, topicUrl) ||
      notification.targets.some((target) => isResourceOrChild(target, topicUrl))
    )
  )
}

export function shouldRefreshResource (notification) {
  return Boolean(
    notification?.types?.some((type) => REFRESH_TYPES.includes(type))
  )
}

/**
 * Polling de repli. `tick()` est explicite pour pouvoir être piloté par les
 * tests ; `start()`/`stop()` gèrent le timer réel.
 */
export function createTopicPoller ({
  topicUrl,
  readResource,
  onTick,
  intervalMs = 30000,
  schedule = setInterval,
  cancel = clearInterval
} = {}) {
  if (!topicUrl) throw new Error('topicUrl requis')
  if (typeof readResource !== 'function') throw new Error('readResource requis')
  if (typeof onTick !== 'function') throw new Error('onTick requis')

  let handle = null

  const tick = async () => {
    const content = await readResource(topicUrl, {
      cache: 'no-store',
      fresh: true
    })
    return onTick({ topicUrl, content })
  }

  return {
    intervalMs,
    tick,
    start () {
      if (handle === null) handle = schedule(tick, intervalMs)
      return handle
    },
    stop () {
      if (handle !== null) cancel(handle)
      handle = null
    },
    isRunning () {
      return handle !== null
    }
  }
}

/**
 * Valide une URL de canal. `receiveFrom` est une URL WebSocket (`ws`/`wss`)
 * pour `WebSocketChannel2023` et HTTP(S) pour `SSEChannel2023`. On refuse les
 * hôtes locaux, comme pour les services d'abonnement.
 */
export function isSafeChannelUrl (url, { protocols = ['https:', 'http:'] } = {}) {
  try {
    const parsed = new URL(url)
    if (!protocols.includes(parsed.protocol)) return false
    if (parsed.username || parsed.password) return false
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    return ![
      'localhost',
      '127.0.0.1',
      '0.0.0.0',
      '::1'
    ].includes(host) && !host.endsWith('.localhost')
  } catch {
    return false
  }
}

function parseChannelMessage (data) {
  try {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

/**
 * Client de canal temps réel. Les constructeurs sont injectables pour les
 * tests. Renvoie `null` si le canal est inexploitable : l'appelant garde alors
 * le polling comme repli. Le message reçu n'est jamais une preuve : il est
 * transmis tel quel à l'action, qui doit relire et vérifier la ressource.
 */
export function createNotificationChannel ({
  channel,
  onMessage,
  webSocket: WebSocketImpl = globalThis.WebSocket,
  eventSource: EventSourceImpl = globalThis.EventSource
} = {}) {
  const url = channel?.receiveFrom || ''
  const type = channel?.type || ''
  if (!url || typeof onMessage !== 'function') return null

  const listen = (source, event = 'message') => {
    source.addEventListener(event, (payload) => {
      const message = parseChannelMessage(payload?.data)
      if (message) onMessage(message)
    })
  }

  if (type === 'WebSocketChannel2023') {
    if (!isSafeChannelUrl(url, { protocols: ['wss:', 'ws:'] })) return null
    if (typeof WebSocketImpl !== 'function') return null
    let socket = null
    return {
      mode: 'websocket',
      start () {
        if (socket) return socket
        socket = new WebSocketImpl(url)
        listen(socket)
        return socket
      },
      stop () {
        try {
          socket?.close()
        } catch {
          // Fermeture déjà en cours : on ignore.
        }
        socket = null
      },
      isRunning () {
        return Boolean(socket)
      }
    }
  }

  if (type === 'SSEChannel2023') {
    if (!isSafeChannelUrl(url)) return null
    if (typeof EventSourceImpl !== 'function') return null
    let source = null
    return {
      mode: 'sse',
      start () {
        if (source) return source
        source = new EventSourceImpl(url)
        listen(source)
        return source
      },
      stop () {
        try {
          source?.close()
        } catch {
          // Fermeture déjà en cours : on ignore.
        }
        source = null
      },
      isRunning () {
        return Boolean(source)
      }
    }
  }

  return null
}

export default {
  discoverNotificationServices,
  subscribeToTopic,
  normalizeNotification,
  createTopicPoller,
  createNotificationChannel,
  isResourceOrChild
}
