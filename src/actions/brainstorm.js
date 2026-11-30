/**
 * Action « brainstormer » : observe une ressource et recueille les idées qui y
 * sont publiées. Le temps réel utilise Solid Notifications quand le serveur le
 * permet ; sinon, un polling explicite prend le relais.
 *
 * Une notification n'est jamais une preuve : à chaque `Update`/`Add`, la
 * ressource est relue avec `cache: 'no-store'` (`fresh: true` contourne aussi
 * le cache hors ligne) puis sa signature ES256 est vérifiée avec la clé
 * publique publiée dans le profil WebID. Les contributions non vérifiées sont
 * renvoyées séparément et ne doivent jamais être affichées comme vérifiées.
 */
import { parseDocumentMarkdown } from '../services/document'
import { readFileInPod, isMockMode, session } from '../services/solid'
import { fetchWebIdProfile } from '../services/profile'
import { getMockProfile } from '../services/profileMock'
import {
  createMessageProof,
  proofFieldsFromMessage,
  verifyMessageProof,
  SIGNATURE_STATUS
} from '../services/messageSignature'
import {
  subscribeToTopic,
  normalizeNotification,
  isRelevantNotification,
  isResourceOrChild,
  shouldRefreshResource,
  createTopicPoller,
  createNotificationChannel
} from '../services/solidNotifications'
import { publishResource } from './publish'
import { ACTION_IDS } from './ids'

/**
 * Champs signés d'un document, reconstruits exactement comme lors de la
 * publication (les valeurs absentes valent chaîne vide).
 */
export function documentProofFields ({ frontmatter = {}, body = '' } = {}) {
  return proofFieldsFromMessage({
    type: frontmatter.type || 'Document',
    from: frontmatter.author || frontmatter.from || '',
    fromName: frontmatter.fromName || '',
    to: frontmatter.to || '',
    date: frontmatter.date || '',
    subject: frontmatter.name || frontmatter.subject || '',
    body,
    resource: frontmatter.parentUri || frontmatter.resource || '',
    resourceTitle: frontmatter.resourceTitle || '',
    threadId: frontmatter.threadId || '',
    inReplyTo: frontmatter.inReplyTo || ''
  })
}

async function defaultReadPublicKey (webId) {
  try {
    if (isMockMode()) return getMockProfile().publicKeyJwk || null
    const profile = await fetchWebIdProfile(webId, {
      public: true,
      force: true,
      cache: false
    })
    return profile?.publicKeyJwk || null
  } catch {
    return null
  }
}

/**
 * Démarre une session de brainstorm.
 * @param {object} params
 * @param {string} [params.topic] Sujet du brainstorm.
 * @param {string} [params.topicUrl] Ressource à observer.
 * @param {string} [params.idea] Première idée, publiée et signée si fournie.
 * @param {string} [params.title] Titre de l'idée publiée.
 * @param {string} [params.containerUrl] Conteneur Pod de l'idée publiée.
 * @param {string} [params.author] WebID de l'auteur de l'idée.
 * @param {string[]} [params.participants] Participants pressentis.
 * @param {object} [params.readOptions] Options de lecture (ex. `{ public: true }`).
 * @param {boolean} [params.allowUnsigned] Inclut les idées non signées comme vérifiées (déconseillé).
 * @param {boolean} [params.realtime] Tente un abonnement Solid Notifications.
 * @param {boolean} [params.autoStart] Démarre immédiatement le canal ou le polling (opt-in).
 * @param {object} [params.dependencies] Dépendances injectées pour les tests.
 * @returns {Promise<object>} Session avec `start`, `refresh`, `handleNotification` et `stop`.
 */
export async function brainstorm ({
  topic = '',
  topicUrl = '',
  idea = '',
  title = '',
  containerUrl = '',
  author = '',
  participants = [],
  readOptions = {},
  allowUnsigned = false,
  realtime = true,
  autoStart = false,
  dependencies = {}
}) {
  const publish = dependencies.publish || publishResource
  const subscribe = dependencies.subscribe || subscribeToTopic
  const createPoller = dependencies.createPoller || createTopicPoller
  const createChannel = dependencies.createChannel || createNotificationChannel
  const readResource = dependencies.readResource || readFileInPod
  const parseDocument = dependencies.parseDocument || parseDocumentMarkdown
  const createProof = dependencies.createProof || createMessageProof
  const verifyProof = dependencies.verifyProof || verifyMessageProof
  const normalize = dependencies.normalizeNotification || normalizeNotification
  const readPublicKey = dependencies.readPublicKey || defaultReadPublicKey

  let watchUrl = topicUrl
  let ideaUrl = ''

  if (String(idea || '').trim()) {
    if (!containerUrl || !author) {
      throw new Error('containerUrl et author requis pour publier une idée')
    }
    const date = dependencies.now
      ? dependencies.now()
      : new Date().toISOString()
    const ideaTitle = title || `${topic || 'Brainstorm'} — idée`
    const fields = proofFieldsFromMessage({
      type: 'Document',
      from: author,
      date,
      subject: ideaTitle,
      body: String(idea).trim(),
      resource: topicUrl
    })
    const proof = await createProof(fields, author)
    const published = await publish({
      containerUrl,
      title: ideaTitle,
      body: idea,
      author,
      date,
      parentUri: topicUrl || null,
      proof,
      reindex: false,
      dependencies: dependencies.publishDependencies || {}
    })
    ideaUrl = published.uri || published.url
    watchUrl = ideaUrl
  }

  if (!watchUrl) throw new Error('topicUrl requis')

  const contributions = []
  const unverified = []
  const seen = new Set()
  let mode = 'polling'
  let channel = null
  let channelClient = null
  let poller = null
  let subscriptionError = ''

  const snapshot = () => ({
    id: ACTION_IDS.BRAINSTORM,
    topic,
    topicUrl,
    watchUrl,
    ideaUrl,
    participants,
    mode,
    channel,
    ...(subscriptionError ? { subscriptionError } : {}),
    contributions: [...contributions],
    unverified: [...unverified]
  })

  const recordRefresh = async (url) => {
    const content = await readResource(url, {
      ...readOptions,
      cache: 'no-store',
      fresh: true
    })
    const { frontmatter, body } = parseDocument(content)
    const fields = documentProofFields({ frontmatter, body })

    let signature
    try {
      signature = await verifyProof(fields, frontmatter.proof || null, {
        readPublicKey
      })
    } catch {
      signature = { status: SIGNATURE_STATUS.UNAVAILABLE }
    }

    const verified = Boolean(allowUnsigned) ||
      signature.status === SIGNATURE_STATUS.VERIFIED
    const contribution = {
      url,
      title: frontmatter.name || '',
      author: frontmatter.author || fields.from,
      date: frontmatter.date || '',
      body: String(body || '').trim(),
      signature,
      verified
    }
    const key = `${url}|${contribution.date}|${contribution.body}`
    if (!seen.has(key)) {
      seen.add(key)
      const list = verified ? contributions : unverified
      list.unshift(contribution)
    }
    const current = snapshot()
    if (typeof dependencies.onUpdate === 'function') dependencies.onUpdate(current)
    return current
  }

  const handleNotification = async (message) => {
    const notification = normalize(message)
    if (
      !isRelevantNotification(notification, watchUrl) ||
      !shouldRefreshResource(notification)
    ) {
      return snapshot()
    }

    // Le contenu d'une notification n'est pas une preuve : on ne relit que la
    // ressource observée ou un de ses enfants (fragment/query/chemin). Une
    // cible `target` peut rendre la notification pertinente sans autoriser pour
    // autant la lecture d'un fichier voisin annoncé dans `object`.
    const object = notification.object
    return recordRefresh(isResourceOrChild(object, watchUrl) ? object : watchUrl)
  }

  if (realtime) {
    try {
      const subscription = await subscribe(watchUrl, {
        channelType: dependencies.channelType || '',
        features: dependencies.features || [],
        // Le fetch de session est authentifié (DPoP) : indispensable pour
        // abonner une ressource privée. Injectable pour les tests.
        fetcher: dependencies.fetcher || session.fetch
      })
      if (
        subscription.mode === 'subscribed' ||
        subscription.mode === 'existing-channel'
      ) {
        mode = subscription.mode
        channel = subscription.channel
      }
    } catch (error) {
      subscriptionError = error?.message || String(error)
    }
  }

  // Un message de canal n'est jamais une preuve : il déclenche uniquement une
  // relecture fraîche puis la vérification de la signature dans `handleNotification`.
  if (mode !== 'polling' && channel) {
    try {
      channelClient = createChannel({
        channel,
        onMessage: (message) => {
          handleNotification(message).catch((error) => {
            if (typeof dependencies.onNotificationError === 'function') {
              dependencies.onNotificationError(error)
            }
          })
        },
        ...(dependencies.webSocket ? { webSocket: dependencies.webSocket } : {}),
        ...(dependencies.eventSource ? { eventSource: dependencies.eventSource } : {})
      })
    } catch (error) {
      subscriptionError = error?.message || String(error)
    }
    if (!channelClient) {
      // Canal inexploitable : le polling est obligatoire en repli.
      mode = 'polling'
      channel = null
    }
  }

  if (mode === 'polling') {
    poller = createPoller({
      topicUrl: watchUrl,
      readResource,
      onTick: () => recordRefresh(watchUrl),
      intervalMs: dependencies.intervalMs || 30000,
      ...(dependencies.schedule ? { schedule: dependencies.schedule } : {}),
      ...(dependencies.cancel ? { cancel: dependencies.cancel } : {})
    })
  }

  const start = () => {
    if (channelClient) channelClient.start()
    else if (poller) poller.start()
    return mode
  }
  if (autoStart) start()

  return {
    id: ACTION_IDS.BRAINSTORM,
    topic,
    topicUrl,
    watchUrl,
    ideaUrl,
    participants,
    mode,
    channel,
    channelMode: channelClient?.mode || '',
    subscriptionError,
    contributions,
    unverified,
    start,
    refresh: () => recordRefresh(watchUrl),
    handleNotification,
    getSnapshot: snapshot,
    stop: () => {
      if (channelClient) channelClient.stop()
      if (poller) poller.stop()
    }
  }
}

export default brainstorm
