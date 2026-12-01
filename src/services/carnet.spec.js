import { describe, expect, it } from 'vitest'

import {
  CARNET_KINDS,
  buildCarnetView,
  matchCarnetEntries
} from './carnet'

describe('carnet des possibles', () => {
  it('expose les quatre genres sans registre de mérite', () => {
    expect(CARNET_KINDS).toEqual([
      'envie',
      'capacite',
      'realisation',
      'disponibilite'
    ])
  })

  it('agrège besoins, compétences et entrées sans classer les personnes', () => {
    const view = buildCarnetView({
      needs: [{
        id: 'need-1',
        text: 'trouver un atelier vélo',
        author: 'https://alice.example/profile/card#me',
        authorName: 'Alice'
      }],
      ownSkills: ['Menuiserie'],
      friends: [{
        webId: 'https://bob.example/profile/card#me',
        name: 'Bob',
        profileUrl: 'https://bob.example/profile/card',
        skills: ['Réparation vélo', 'Menuiserie']
      }],
      entries: [
        { id: 10, kind: 'envie', text: 'une fête de quartier' },
        { id: 11, kind: 'capacité', text: 'Cuisine collective' },
        { id: 12, kind: 'réalisation', title: 'Fresque', text: 'Peinte ensemble' },
        { id: 13, kind: 'disponibilité', title: 'Samedis libres', availability: 'samedi' }
      ]
    })

    expect(view.desires.map((entry) => entry.text)).toContain('trouver un atelier vélo')
    expect(view.desires.map((entry) => entry.text)).toContain('une fête de quartier')
    expect(view.capacities.map((entry) => entry.text)).toEqual(
      expect.arrayContaining(['Menuiserie', 'Réparation vélo', 'Cuisine collective'])
    )
    expect(view.capacities).toHaveLength(4)
    expect(view.capacities.filter((entry) => entry.text === 'Menuiserie')).toHaveLength(2)
    expect(view.realisations).toHaveLength(1)
    expect(view.availabilities).toHaveLength(1)

    for (const entry of [
      ...view.desires,
      ...view.capacities,
      ...view.realisations,
      ...view.availabilities
    ]) {
      expect(entry).not.toHaveProperty('matchScore')
      expect(entry).not.toHaveProperty('points')
      expect(entry).not.toHaveProperty('karma')
    }
  })

  it('dédoublonne une même capacité déclarée par la même personne', () => {
    const view = buildCarnetView({
      ownSkills: ['Jardinage', 'jardinage'],
      friends: []
    })

    expect(view.capacities).toHaveLength(1)
  })

  it('retrouve les entrées liées à un sujet sans exposer de score', () => {
    const matches = matchCarnetEntries([
      { id: 1, kind: 'envie', text: 'ouvrir un atelier de réparation de vélos' },
      { id: 2, kind: 'capacite', title: 'Cuisine' },
      { id: 3, kind: 'realisation', title: 'Fresque', text: 'vélo peint' }
    ], 'réparation vélo')

    expect(matches).toHaveLength(2)
    expect(matches[0].id).toBe(1)
    for (const entry of matches) {
      expect(entry).not.toHaveProperty('matchScore')
    }
  })

  it('renvoie un carnet vide sans sujet', () => {
    expect(matchCarnetEntries([{ id: 1, text: 'vélo' }], '   ')).toEqual([])
  })
})
