import { describe, expect, it } from 'vitest'

import {
  AUBERGE_KINDS,
  buildAubergeDirectory,
  normalizeAubergeKind
} from './auberges'

const ALICE = 'https://alice.example.com/profile/card#me'
const BOB = 'https://bob.example.com/profile/card#me'
const BOB_PUBLIC = 'https://bob.example.com/public/'

describe('auberges et relais', () => {
  it('expose les cinq types de contribution du formulaire universel', () => {
    expect(AUBERGE_KINDS).toEqual([
      'lieu',
      'organisation',
      'competence',
      'idee',
      'participation'
    ])
  })

  it('normalise un type inconnu sans inventer de classement', () => {
    expect(normalizeAubergeKind('LIEU')).toBe('lieu')
    expect(normalizeAubergeKind('association')).toBe('lieu')
  })

  it('agrège les contributions du Pod et des amis sans score', () => {
    const directory = buildAubergeDirectory({
      ownEntries: [{
        id: 'own-1',
        kind: 'lieu',
        name: 'La Halte',
        territory: 'Lyon',
        themes: ['numérique', 'jardinage'],
        description: 'Une salle ouverte.',
        author: ALICE,
        authorName: 'Alice'
      }],
      friendAuberges: [{
        id: 'bob-1',
        kind: 'competence',
        name: 'Atelier vélo',
        territory: 'Villeurbanne',
        themes: 'réparation, entraide',
        description: 'Apprendre à réparer un vélo.',
        author: BOB,
        authorName: 'Bob Martin',
        sourceWebId: BOB,
        sourceName: 'Bob Martin',
        sourceUrl: `${BOB_PUBLIC}auberges.md`
      }]
    })

    expect(directory).toHaveLength(2)
    expect(directory[0]).toMatchObject({
      name: 'La Halte',
      kind: 'lieu',
      own: true,
      themes: ['numérique', 'jardinage']
    })
    expect(directory[1]).toMatchObject({
      name: 'Atelier vélo',
      kind: 'competence',
      own: false,
      themes: ['réparation', 'entraide'],
      sourceWebId: BOB
    })
    expect(directory[1]).not.toHaveProperty('matchScore')
    expect(directory[1]).not.toHaveProperty('score')
  })

  it('déduplique une même contribution découverte deux fois', () => {
    const entry = {
      id: 'bob-1',
      kind: 'lieu',
      name: 'La Médiathèque des possibles',
      description: 'Une médiathèque ouverte.',
      author: BOB,
      sourceWebId: BOB
    }

    expect(buildAubergeDirectory({
      friendAuberges: [entry, { ...entry }]
    })).toHaveLength(1)
  })
})
