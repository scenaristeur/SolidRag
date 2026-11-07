import { describe, expect, it } from 'vitest'
import { buildChatHistory } from './chatHistory'

describe('buildChatHistory', () => {
  it('exclut le message d’accueil décoratif', () => {
    const history = buildChatHistory([
      { role: 'assistant', content: 'Bonjour !', greeting: true },
      { role: 'user', content: 'i\'m a film maker' }
    ])

    expect(history).toEqual([
      { role: 'user', content: 'i\'m a film maker' }
    ])
  })

  it('conserve l’ordre des messages utiles', () => {
    const history = buildChatHistory([
      { role: 'assistant', content: 'Bienvenue', greeting: true },
      { role: 'user', content: 'Question 1' },
      { role: 'assistant', content: 'Réponse 1' },
      { role: 'user', content: 'Question 2' }
    ])

    expect(history.map((message) => message.content)).toEqual([
      'Question 1',
      'Réponse 1',
      'Question 2'
    ])
  })

  it('ignore les messages vides ou invalides', () => {
    const history = buildChatHistory([
      null,
      { role: 'user', content: '' },
      { role: 'assistant', content: 'Réponse' }
    ])

    expect(history).toEqual([
      { role: 'assistant', content: 'Réponse' }
    ])
  })
})
