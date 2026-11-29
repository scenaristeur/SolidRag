import { describe, expect, it } from 'vitest'
import {
  matchFriendsToNeed,
  mergeSkillMatches,
  normalizeMatchText,
  scoreSkillForNeed,
  tokenizeMatchText
} from './matching'

const friends = [
  {
    webId: 'https://bob.example.com/profile/card#me',
    name: 'Bob Martin',
    skills: ['Solid', 'JavaScript', 'Médiation']
  },
  {
    webId: 'https://carol.example.com/profile/card#me',
    name: 'Carol',
    skills: ['Cuisine', 'Pâtisserie']
  },
  {
    webId: 'https://dave.example.com/profile/card#me',
    name: 'Dave',
    skills: []
  }
]

describe('matching', () => {
  it('normalise et tokenise en ignorant accents et mots vides', () => {
    expect(normalizeMatchText('Décentralisation—Solid !')).toBe('decentralisation solid')
    expect(tokenizeMatchText('Je cherche un expert JavaScript'))
      .toEqual(['cherche', 'expert', 'javascript'])
  })

  it('donne 1 pour une compétence exactement contenue dans le besoin', () => {
    expect(scoreSkillForNeed('JavaScript', 'Besoin en JavaScript avancé')).toBe(1)
  })

  it('gère les variantes de pluriel et de radical', () => {
    expect(scoreSkillForNeed('Decentralisation', 'protocoles decentralises'))
      .toBeGreaterThan(0)
  })

  it('ne invente pas de correspondance sans mots communs', () => {
    expect(scoreSkillForNeed('Pâtisserie', 'réseau décentralisé')).toBe(0)
  })

  it('classe les amis par pertinence et expose les compétences correspondantes', () => {
    const matches = matchFriendsToNeed(
      friends,
      'Je cherche un développeur Solid et JavaScript'
    )

    expect(matches).toHaveLength(1)
    expect(matches[0].webId).toBe('https://bob.example.com/profile/card#me')
    expect(matches[0].matchedSkills).toContain('JavaScript')
    expect(matches[0].matchScore).toBeGreaterThan(0)
  })

  it('accepte un besoin sous forme d’objet', () => {
    const matches = matchFriendsToNeed(friends, { text: 'atelier cuisine' })
    expect(matches.map((item) => item.webId)).toEqual([
      'https://carol.example.com/profile/card#me'
    ])
  })

  it('ne renvoie rien sans texte de besoin', () => {
    expect(matchFriendsToNeed(friends, '')).toEqual([])
  })

  it('fusionne les suggestions Albert et les compétences sans doublon', () => {
    const merged = mergeSkillMatches(
      [{
        webId: 'https://bob.example.com/profile/card#me',
        name: 'Bob Martin',
        documents: [],
        needs: [],
        score: 2
      }],
      [{
        webId: 'https://bob.example.com/profile/card#me',
        name: 'Bob Martin',
        matchScore: 0.8,
        matchedSkills: ['JavaScript']
      }, {
        webId: 'https://carol.example.com/profile/card#me',
        name: 'Carol',
        matchScore: 0.6,
        matchedSkills: ['Cuisine']
      }]
    )

    expect(merged).toHaveLength(2)
    expect(merged[0].webId).toBe('https://bob.example.com/profile/card#me')
    expect(merged[0].score).toBe(2.8)
    expect(merged[0].matchedSkills).toEqual(['JavaScript'])
    expect(merged[1].name).toBe('Carol')
  })
})
