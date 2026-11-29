import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  blockWebId,
  clearModerationData,
  MAX_MESSAGE_LENGTH
} from './inboxModeration'
import { SIGNATURE_STATUS } from './messageSignature'

let getInboxUrl
let listInboxMessages
let sendInboxMessage
let buildInboxMessageMarkdown

beforeAll(async () => {
  vi.stubEnv('VITE_SOLID_MOCK', '1')
  const inbox = await import('./inbox')
  getInboxUrl = inbox.getInboxUrl
  listInboxMessages = inbox.listInboxMessages
  sendInboxMessage = inbox.sendInboxMessage
  buildInboxMessageMarkdown = inbox.buildInboxMessageMarkdown
})

beforeEach(() => {
  clearModerationData()
})

describe('inbox Solid (mode mock)', () => {
  it('découvre l’inbox d’un WebID', async () => {
    await expect(
      getInboxUrl('https://alice.example.com/profile/card#me')
    ).resolves.toBe('https://alice.example.com/inbox/')

    await expect(
      getInboxUrl('https://spoggy32.solidcommunity.net/profile/card#me')
    ).resolves.toBe('https://spoggy32.solidcommunity.net/inbox/')
  })

  it('liste les messages reçus', async () => {
    const messages = await listInboxMessages()

    expect(messages.length).toBeGreaterThan(0)
    expect(messages[0]).toMatchObject({
      from: 'https://spoggy32.solidcommunity.net/profile/card#me',
      subject: 'Bienvenue sur le réseau'
    })
  })

  it('envoie un message dans l’inbox d’un destinataire', async () => {
    const url = await sendInboxMessage({
      recipientWebId: 'https://spoggy32.solidcommunity.net/profile/card#me',
      subject: 'Collaboration',
      body: 'Bonjour, ton projet Madmax2308 m’intéresse.',
      senderWebId: 'https://alice.example.com/profile/card#me',
      senderName: 'alice'
    })

    expect(url).toContain('/inbox/message-')

    const messages = await listInboxMessages()
    expect(messages[0]).toMatchObject({
      subject: 'Collaboration',
      body: 'Bonjour, ton projet Madmax2308 m’intéresse.',
      fromName: 'alice'
    })
  })

  it('vérifie la signature d’un message envoyé avec une ressource liée', async () => {
    await sendInboxMessage({
      recipientWebId: 'https://spoggy32.solidcommunity.net/profile/card#me',
      subject: 'Collaboration signée',
      body: 'Parlons de cette ressource.',
      senderWebId: 'https://alice.example.com/profile/card#me',
      senderName: 'alice',
      resourceUrl: 'https://spoggy32.solidcommunity.net/public/film.md',
      resourceTitle: 'Projet de film'
    })

    const messages = await listInboxMessages()
    const sent = messages.find((message) => message.subject === 'Collaboration signée')
    expect(sent).toBeTruthy()
    expect(sent.signature).toEqual({ status: SIGNATURE_STATUS.VERIFIED })
  })

  it('marque le message de bienvenue comme non signé', async () => {
    const messages = await listInboxMessages()
    const welcome = messages.find((message) => message.subject === 'Bienvenue sur le réseau')
    expect(welcome.signature).toEqual({ status: SIGNATURE_STATUS.UNSIGNED })
  })

  it('refuse un message vide', async () => {
    await expect(sendInboxMessage({
      recipientWebId: 'https://alice.example.com/profile/card#me',
      body: '   '
    })).rejects.toThrow(/message/i)
  })

  it('sérialise le lien de ressource dans le frontmatter', async () => {
    const { parseDocumentMarkdown } = await import('./document')
    const markdown = buildInboxMessageMarkdown({
      recipientWebId: 'https://spoggy32.solidcommunity.net/profile/card#me',
      subject: 'À propos du document',
      body: 'Bonjour, parlons de ce document.',
      senderWebId: 'https://alice.example.com/profile/card#me',
      senderName: 'alice',
      resourceUrl: 'https://spoggy32.solidcommunity.net/public/film.md',
      resourceTitle: 'Projet de film : Madmax2308',
      threadId: 'thread-42',
      inReplyTo: 'https://alice.example.com/inbox/message-1.md'
    })

    const { frontmatter, body } = parseDocumentMarkdown(markdown)

    expect(frontmatter).toMatchObject({
      type: 'Message',
      from: 'https://alice.example.com/profile/card#me',
      resource: 'https://spoggy32.solidcommunity.net/public/film.md',
      resourceTitle: 'Projet de film : Madmax2308',
      threadId: 'thread-42',
      inReplyTo: 'https://alice.example.com/inbox/message-1.md'
    })
    expect(body.trim()).toBe('Bonjour, parlons de ce document.')
  })

  it('masque les messages des expéditeurs bloqués', async () => {
    const from = 'https://spoggy32.solidcommunity.net/profile/card#me'
    blockWebId(from)

    const messages = await listInboxMessages()
    expect(messages.some((message) => message.from === from)).toBe(false)
  })

  it('refuse un message trop long', async () => {
    await expect(sendInboxMessage({
      recipientWebId: 'https://alice.example.com/profile/card#me',
      body: 'x'.repeat(MAX_MESSAGE_LENGTH + 1)
    })).rejects.toThrow(/caractères/)
  })

  it('limite le nombre de messages envoyés dans la fenêtre', async () => {
    const recipientWebId = 'https://alice.example.com/profile/card#me'

    for (let index = 0; index < 10; index++) {
      await sendInboxMessage({
        recipientWebId,
        body: `Message ${index}`
      })
    }

    await expect(sendInboxMessage({
      recipientWebId,
      body: 'Un message de trop'
    })).rejects.toThrow(/Limite atteinte/)
  })
})
