import { beforeEach, describe, expect, it, vi } from 'vitest'
import { discussResource } from './discuss'

const mocks = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock('../services/inbox', () => ({ sendInboxMessage: mocks.send }))

describe('discussResource', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.send.mockResolvedValue('https://bob.example.com/inbox/message.md')
  })

  it('envoie un message lié à la ressource et signé par l’expéditeur', async () => {
    const result = await discussResource({
      recipientWebId: 'https://bob.example.com/profile/card#me',
      senderWebId: 'https://alice.example.com/profile/card#me',
      senderName: 'Alice',
      subject: 'À propos de votre note',
      body: 'Bonjour, je souhaiterais en discuter.',
      resourceUrl: 'https://bob.example.com/public/note.md',
      resourceTitle: 'Note'
    })

    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({
      recipientWebId: 'https://bob.example.com/profile/card#me',
      senderWebId: 'https://alice.example.com/profile/card#me',
      resourceUrl: 'https://bob.example.com/public/note.md',
      resourceTitle: 'Note'
    }))
    expect(result).toMatchObject({
      id: 'discuss',
      url: 'https://bob.example.com/inbox/message.md',
      recipientWebId: 'https://bob.example.com/profile/card#me',
      resourceUrl: 'https://bob.example.com/public/note.md'
    })
  })

  it('refuse d’envoyer sans expéditeur connecté', async () => {
    await expect(discussResource({
      recipientWebId: 'https://bob.example.com/profile/card#me',
      body: 'Bonjour'
    })).rejects.toThrow('senderWebId requis')
    expect(mocks.send).not.toHaveBeenCalled()
  })

  it('refuse un message vide ou sans destinataire', async () => {
    await expect(discussResource({
      senderWebId: 'https://alice.example.com/profile/card#me',
      body: 'Bonjour'
    })).rejects.toThrow('recipientWebId requis')

    await expect(discussResource({
      recipientWebId: 'https://bob.example.com/profile/card#me',
      senderWebId: 'https://alice.example.com/profile/card#me',
      body: '   '
    })).rejects.toThrow('body requis')
    expect(mocks.send).not.toHaveBeenCalled()
  })
})
