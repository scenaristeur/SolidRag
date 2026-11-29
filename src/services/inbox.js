import {
  getSolidDataset,
  getThing,
  getUrlAll,
  saveFileInContainer,
  getSourceUrl
} from '@inrupt/solid-client'
import yaml from 'js-yaml'
import {
  session,
  isMockMode,
  getSessionInfo,
  listContainer,
  readFileInPod
} from './solid'
import { parseDocumentMarkdown } from './document'
import { fetchWebIdProfile } from './profile'
import { setPublicKeyInProfile } from './profileEdit'
import { getMockProfile } from './profileMock'
import {
  createMessageProof,
  proofFieldsFromMessage,
  SIGNATURE_STATUS,
  verifyMessageProof
} from './messageSignature'
import {
  isWebIdBlocked,
  isMessageTooLong,
  canSendMessage,
  recordMessageSent,
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES_PER_WINDOW,
  MESSAGE_WINDOW_MINUTES,
  MAX_INBOX_MESSAGES
} from './inboxModeration'
import i18n from '../i18n'

const NS_SOLID = 'http://www.w3.org/ns/solid/terms#'
const NS_LDP = 'http://www.w3.org/ns/ldp#'

const MOCK_INBOX_URL = 'https://alice.example.com/inbox/'
const MOCK_MESSAGES = [
  {
    url: 'https://alice.example.com/inbox/message-bienvenue.md',
    from: 'https://spoggy32.solidcommunity.net/profile/card#me',
    fromName: 'spoggy32',
    to: 'https://alice.example.com/profile/card#me',
    date: '2026-01-05T09:00:00.000Z',
    subject: 'Bienvenue sur le réseau',
    body: 'Bonjour ! Ravie de découvrir tes projets. On peut échanger sur nos besoins respectifs.'
  }
]

function t (key, params = {}) {
  return i18n.global.t(`errors.${key}`, params)
}

/**
 * Adaptateurs de clés publiques : lecture depuis le profil WebID (en lecture
 * publique pour les autres Pods) et publication dans le profil de l'expéditeur.
 */
function signatureAdapters () {
  return {
    async readPublicKey (webId) {
      try {
        if (isMockMode()) {
          const profile = getMockProfile()
          return webId === profile.webId ? (profile.publicKeyJwk || null) : null
        }
        const profile = await fetchWebIdProfile(webId, {
          public: true,
          force: true,
          cache: false
        })
        return profile?.publicKeyJwk || null
      } catch {
        return null
      }
    },
    async publishPublicKey (webId, jwk) {
      return setPublicKeyInProfile(webId, jwk)
    }
  }
}

const SIGNATURE_ERROR_KEYS = {
  unavailable: 'signatureUnavailable',
  publishUnavailable: 'signaturePublishUnavailable',
  publishFailed: 'signaturePublishFailed',
  keyMismatch: 'signatureKeyMismatch',
  localKeyMissing: 'signatureLocalKeyMissing',
  senderRequired: 'signatureSenderRequired'
}

function signatureFailure (error) {
  const key = SIGNATURE_ERROR_KEYS[error?.code] || 'signatureFailed'
  return new Error(t(key, { error: error?.message || String(error) }))
}

/**
 * Devine l'URL d'inbox d'un WebID en mode simulé.
 * @param {string} webId
 * @returns {string}
 */
function mockInboxUrl (webId) {
  if (!webId) return MOCK_INBOX_URL
  if (webId.includes('alice.example.com')) return MOCK_INBOX_URL
  try {
    const url = new URL(webId)
    return `${url.origin}/inbox/`
  } catch {
    return MOCK_INBOX_URL
  }
}

/**
 * Découvre l'inbox Solid déclarée dans le profil d'un WebID.
 * @param {string} webId
 * @returns {Promise<string|null>}
 */
export async function getInboxUrl (webId) {
  if (!webId) return null
  if (isMockMode()) return mockInboxUrl(webId)

  try {
    const profile = await getSolidDataset(webId, { fetch: session.fetch })
    const profileUrl = webId.split('#')[0]
    const thing = getThing(profile, webId) || getThing(profile, profileUrl)
    if (!thing) return null

    return (
      getUrlAll(thing, `${NS_SOLID}inbox`)[0] ||
      getUrlAll(thing, `${NS_LDP}inbox`)[0] ||
      null
    )
  } catch (error) {
    console.warn('Découverte de l\'inbox impossible :', error.message)
    return null
  }
}

/**
 * Construit le Markdown d'un message d'inbox.
 * @param {object} params
 * @returns {string}
 */
export function buildInboxMessageMarkdown ({
  recipientWebId,
  subject = '',
  body,
  senderWebId = '',
  senderName = '',
  resourceUrl = '',
  resourceTitle = '',
  threadId = '',
  inReplyTo = '',
  date = new Date().toISOString(),
  proof = null
}) {
  const frontmatter = {
    type: 'Message',
    from: senderWebId,
    fromName: senderName,
    to: recipientWebId,
    date,
    subject
  }

  if (resourceUrl) frontmatter.resource = resourceUrl
  if (resourceTitle) frontmatter.resourceTitle = resourceTitle
  if (threadId) frontmatter.threadId = threadId
  if (inReplyTo) frontmatter.inReplyTo = inReplyTo
  if (proof) frontmatter.proof = proof

  const yamlText = yaml.dump(frontmatter, {
    lineWidth: -1,
    noRefs: true,
    sortKeys: false
  })

  return `---\n${yamlText}---\n\n${body.trim()}\n`
}

/**
 * Envoie un message Markdown dans l'inbox d'un destinataire.
 * @param {object} params
 * @param {string} params.recipientWebId
 * @param {string} [params.subject]
 * @param {string} params.body
 * @param {string} [params.senderWebId]
 * @param {string} [params.senderName]
 * @param {string} [params.resourceUrl]
 * @param {string} [params.resourceTitle]
 * @returns {Promise<string>} URL du message créé
 */
export async function sendInboxMessage ({
  recipientWebId,
  subject = '',
  body,
  senderWebId = '',
  senderName = '',
  resourceUrl = '',
  resourceTitle = '',
  threadId = '',
  inReplyTo = ''
}) {
  if (!recipientWebId) {
    throw new Error(t('inboxNotFound'))
  }
  if (!body || !body.trim()) {
    throw new Error(t('messageRequired'))
  }
  if (isMessageTooLong(body)) {
    throw new Error(t('messageTooLong', { max: MAX_MESSAGE_LENGTH }))
  }
  if (!canSendMessage()) {
    throw new Error(t('rateLimited', {
      limit: MAX_MESSAGES_PER_WINDOW,
      minutes: MESSAGE_WINDOW_MINUTES
    }))
  }

  const inboxUrl = await getInboxUrl(recipientWebId)
  if (!inboxUrl) {
    throw new Error(t('inboxNotFound'))
  }

  const date = new Date().toISOString()
  const resolvedThreadId = threadId ||
    `thread-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  // Un message émis par l'application est signé : on ne l'envoie pas
  // silencieusement sans preuve quand l'expéditeur est connu.
  let proof = null
  if (senderWebId) {
    try {
      proof = await createMessageProof({
        type: 'Message',
        from: senderWebId,
        fromName: senderName,
        to: recipientWebId,
        date,
        subject,
        body,
        resource: resourceUrl,
        resourceTitle,
        threadId: resolvedThreadId,
        inReplyTo
      }, senderWebId, signatureAdapters())
    } catch (error) {
      throw signatureFailure(error)
    }
  }

  const markdown = buildInboxMessageMarkdown({
    recipientWebId,
    subject,
    body,
    senderWebId,
    senderName,
    resourceUrl,
    resourceTitle,
    threadId: resolvedThreadId,
    inReplyTo,
    date,
    proof
  })

  if (isMockMode()) {
    const url = `${inboxUrl}message-${Date.now()}.md`
    MOCK_MESSAGES.unshift({
      url,
      from: senderWebId,
      fromName: senderName,
      to: recipientWebId,
      date,
      subject,
      body: body.trim(),
      resourceUrl,
      resourceTitle,
      threadId: resolvedThreadId,
      inReplyTo,
      proof
    })
    recordMessageSent()
    return url
  }

  const filename = `message-${Date.now()}.md`
  const file = new File([markdown], filename, { type: 'text/markdown' })
  const saved = await saveFileInContainer(inboxUrl, file, {
    slug: filename,
    contentType: 'text/markdown',
    fetch: session.fetch
  })

  const url = getSourceUrl(saved)
  recordMessageSent()
  return url
}

/**
 * Liste les messages présents dans l'inbox de l'utilisateur connecté.
 * @returns {Promise<Array>}
 */
export async function listInboxMessages () {
  let messages = []

  if (isMockMode()) {
    messages = [...MOCK_MESSAGES]
  } else {
    const info = getSessionInfo()
    if (!info.isLoggedIn || !info.webId) return []

    const inboxUrl = await getInboxUrl(info.webId)
    if (!inboxUrl) return []

    const items = await listContainer(inboxUrl)
    const files = items
      .filter((item) => !item.isContainer)
      .filter((item) => /\.(md|markdown|txt|jsonld|ttl)$/i.test(item.name))
      .slice(0, MAX_INBOX_MESSAGES)

    messages = (await Promise.all(files.map(async (item) => {
      try {
        const content = await readFileInPod(item.url)
        const { frontmatter, body } = parseDocumentMarkdown(content)
        return {
          url: item.url,
          from: frontmatter.from || '',
          fromName: frontmatter.fromName || '',
          to: frontmatter.to || '',
          date: frontmatter.date || item.modified || '',
          subject: frontmatter.subject || '',
          body: body.trim() || content,
          resourceUrl: frontmatter.resource || '',
          resourceTitle: frontmatter.resourceTitle || '',
          threadId: frontmatter.threadId || item.url,
          inReplyTo: frontmatter.inReplyTo || '',
          proof: frontmatter.proof || null
        }
      } catch (error) {
        console.warn(`Lecture du message ${item.url} impossible :`, error.message)
        return null
      }
    }))).filter(Boolean)
  }

  const visible = messages
    .filter((message) => !isWebIdBlocked(message.from))
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, MAX_INBOX_MESSAGES)

  const { readPublicKey } = signatureAdapters()
  return Promise.all(visible.map(async (message) => {
    let signature
    try {
      signature = await verifyMessageProof(
        proofFieldsFromMessage({
          ...message,
          resource: message.resourceUrl || ''
        }),
        message.proof,
        { readPublicKey }
      )
    } catch (error) {
      signature = { status: SIGNATURE_STATUS.UNAVAILABLE }
    }
    return { ...message, signature }
  }))
}

export default {
  getInboxUrl,
  buildInboxMessageMarkdown,
  sendInboxMessage,
  listInboxMessages
}
