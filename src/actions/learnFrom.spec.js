import { beforeEach, describe, expect, it, vi } from 'vitest'

import { learnFrom } from './learnFrom'

describe('learnFrom', () => {
  let find
  let explore

  beforeEach(() => {
    find = vi.fn(() => [
      {
        webId: 'https://alice.example.com/profile/card#me',
        name: 'Alice',
        matchScore: 1
      }
    ])
    explore = vi.fn().mockResolvedValue({
      resources: [
        {
          uri: 'https://alice.example.com/public/solid.md',
          author: 'https://alice.example.com/profile/card#me'
        },
        {
          uri: 'https://bob.example.com/public/autre.md',
          author: 'https://bob.example.com/profile/card#me'
        }
      ]
    })
  })

  it('compose findPerson et exploreTopic et privilégie les ressources des personnes trouvées', async () => {
    const result = await learnFrom({
      notion: 'Solid',
      friends: [{ webId: 'https://alice.example.com/profile/card#me' }],
      dependencies: { findPerson: find, exploreTopic: explore }
    })

    expect(find).toHaveBeenCalledWith(expect.objectContaining({ topic: 'Solid' }))
    expect(explore).toHaveBeenCalledWith({ topic: 'Solid' })
    expect(result.id).toBe('learnFrom')
    expect(result.people).toHaveLength(1)
    expect(result.resources).toEqual([
      { uri: 'https://alice.example.com/public/solid.md', author: 'https://alice.example.com/profile/card#me' }
    ])
    expect(result.suggestedActions).toEqual(expect.arrayContaining([
      'discuss',
      'findPerson',
      'exploreTopic'
    ]))
  })

  it('conserve toutes les ressources si aucune ne provient des personnes trouvées', async () => {
    find.mockReturnValue([])

    const result = await learnFrom({
      notion: 'Solid',
      dependencies: { findPerson: find, exploreTopic: explore }
    })

    expect(result.resources).toHaveLength(2)
    expect(result.suggestedActions).not.toContain('findPerson')
  })

  it('signale une erreur d’exploration sans perdre les personnes trouvées', async () => {
    explore.mockRejectedValue(new Error('Albert indisponible'))

    const result = await learnFrom({
      notion: 'Solid',
      dependencies: { findPerson: find, exploreTopic: explore }
    })

    expect(result.people).toHaveLength(1)
    expect(result.resources).toEqual([])
    expect(result.exploreError).toBe('Albert indisponible')
  })

  it('refuse une notion vide', async () => {
    await expect(learnFrom({
      notion: '  ',
      dependencies: { findPerson: find, exploreTopic: explore }
    })).rejects.toThrow('notion requis')
    expect(find).not.toHaveBeenCalled()
    expect(explore).not.toHaveBeenCalled()
  })
})
