import { describe, expect, it, vi } from 'vitest'

import { findPerson } from './findPerson'

const ALICE = 'https://alice.example.com/profile/card#me'
const BOB = 'https://bob.example.com/profile/card#me'

function friend (overrides = {}) {
  return {
    webId: ALICE,
    name: 'Alice',
    profileUrl: 'https://alice.example.com/profile/card',
    podRoot: 'https://alice.example.com/',
    skills: [],
    resources: [],
    needs: [],
    ...overrides
  }
}

describe('findPerson', () => {
  it('classe les amis par compétences avec la fonction de matching existante', () => {
    const friends = [
      friend({ webId: BOB, name: 'Bob', skills: ['JavaScript'] }),
      friend({ skills: ['Solid', 'JavaScript'] })
    ]

    const result = findPerson({ topic: 'Solid', friends })

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      id: 'findPerson',
      webId: ALICE,
      matchedSkills: expect.arrayContaining(['Solid'])
    })
    expect(result[0].matchScore).toBeGreaterThan(0)
  })

  it('trouve une personne via ses ressources partagées même sans compétence déclarée', () => {
    const result = findPerson({
      topic: 'protocoles décentralisés',
      friends: [friend({
        resources: [{
          name: 'Protocoles décentralisés',
          relativePath: 'notes/protocoles.md',
          url: 'https://alice.example.com/public/notes/protocoles.md'
        }]
      })]
    })

    expect(result).toHaveLength(1)
    expect(result[0].sharedResources[0].relativePath).toBe('notes/protocoles.md')
    expect(result[0].matchScore).toBeCloseTo(0.05)
  })

  it('additionne compétences et ressources puis trie par score décroissant', () => {
    const alice = friend({
      skills: ['Solid'],
      resources: [{ name: 'Solid', relativePath: 'solid.md' }]
    })
    const bob = friend({
      webId: BOB,
      name: 'Bob',
      resources: [{ name: 'Solid', relativePath: 'bob.md' }]
    })

    const result = findPerson({ need: { text: 'Solid' }, friends: [bob, alice] })

    expect(result.map((person) => person.webId)).toEqual([ALICE, BOB])
    expect(result[0].matchScore).toBeGreaterThan(result[1].matchScore)
  })

  it('limite le nombre de personnes et respecte une dépendance injectée', () => {
    const matcher = vi.fn(() => [
      { webId: ALICE, matchScore: 1, matchedSkills: ['Solid'] }
    ])
    const result = findPerson({
      topic: 'Solid',
      friends: [friend()],
      options: { limit: 1 },
      dependencies: { matchFriendsToNeed: matcher }
    })

    expect(matcher).toHaveBeenCalledWith(
      [expect.objectContaining({ webId: ALICE })],
      'Solid',
      { limit: 1 }
    )
    expect(result).toHaveLength(1)
  })

  it('renvoie une liste vide sans requête', () => {
    expect(findPerson({ friends: [friend()] })).toEqual([])
    expect(findPerson({ topic: '   ', friends: [friend()] })).toEqual([])
  })
})
