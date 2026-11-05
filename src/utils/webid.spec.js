import { describe, it, expect } from 'vitest'
import {
  getWebIdDisplayName,
  getWebIdMarkdownLink,
  getWebIdProfileUrl
} from './webid'

describe('affichage des WebID', () => {
  it('déduit un nom court depuis le WebID', () => {
    expect(getWebIdDisplayName('https://connect.solidcommunity.net/profile/card#me'))
      .toBe('connect')
    expect(getWebIdDisplayName('https://alice.example.com/profile/card#me'))
      .toBe('alice')
  })

  it('retourne l’URL du profil sans fragment', () => {
    expect(getWebIdProfileUrl('https://connect.solidcommunity.net/profile/card#me'))
      .toBe('https://connect.solidcommunity.net/profile/card')
  })

  it('construit un lien Markdown vers le profil', () => {
    expect(getWebIdMarkdownLink('https://connect.solidcommunity.net/profile/card#me'))
      .toBe('[connect](https://connect.solidcommunity.net/profile/card)')
  })

  it('gère les valeurs absentes', () => {
    expect(getWebIdDisplayName('')).toBe('Anonyme')
    expect(getWebIdProfileUrl('')).toBe('')
  })
})
