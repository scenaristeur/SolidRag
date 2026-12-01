import { describe, expect, it, vi } from 'vitest'

import { revealPossibilities } from './reveal'

vi.mock('../services/albert', () => ({
  searchAlbert: vi.fn().mockRejectedValue(new Error('Albert indisponible'))
}))

describe('action révéler', () => {
  it('compose exploration, personnes et carnet sans exposer de score', async () => {
    const search = vi.fn()
    const explore = vi.fn().mockResolvedValue({
      resources: [{
        uri: 'https://alice.example/public/note.md',
        title: 'Atelier vélo',
        author: 'https://alice.example/profile/card#me'
      }]
    })
    const find = vi.fn().mockReturnValue([{
      webId: 'https://bob.example/profile/card#me',
      name: 'Bob',
      matchedSkills: ['Réparation vélo'],
      matchScore: 0.9
    }])
    const matcher = vi.fn().mockReturnValue([{
      id: 1,
      kind: 'envie',
      text: 'ouvrir un atelier vélo'
    }])

    const result = await revealPossibilities({
      topic: 'vélo',
      search,
      friends: [{ webId: 'https://bob.example/profile/card#me' }],
      carnetEntries: [{ id: 1, text: 'ouvrir un atelier vélo' }],
      dependencies: {
        exploreTopic: explore,
        findPerson: find,
        matchCarnetEntries: matcher
      }
    })

    expect(explore).toHaveBeenCalledWith(expect.objectContaining({
      topic: 'vélo',
      search
    }))
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ topic: 'vélo' }))
    expect(matcher).toHaveBeenCalledWith(
      [{ id: 1, text: 'ouvrir un atelier vélo' }],
      'vélo'
    )
    expect(result.id).toBe('reveal')
    expect(result.resources).toHaveLength(1)
    expect(result.people).toHaveLength(1)
    expect(result.possibilities).toHaveLength(1)
    expect(result.suggestedActions).toContain('reveal')
  })

  it('reste utile quand Albert est indisponible', async () => {
    const result = await revealPossibilities({
      topic: 'vélo',
      friends: [{
        webId: 'https://bob.example/profile/card#me',
        name: 'Bob',
        skills: ['Réparation vélo']
      }],
      carnetEntries: [{
        id: 1,
        kind: 'envie',
        text: 'ouvrir un atelier vélo'
      }]
    })

    expect(result.resources).toEqual([])
    expect(result.people).toHaveLength(1)
    expect(result.possibilities).toHaveLength(1)
    expect(result.suggestedActions).toContain('reveal')
  })

  it('exige un sujet', async () => {
    await expect(revealPossibilities({ topic: '   ' })).rejects.toThrow('topic requis')
  })
})
