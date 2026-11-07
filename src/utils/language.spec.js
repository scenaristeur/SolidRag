import { describe, expect, it } from 'vitest'
import { detectLanguage, getChatStrings } from './language'

describe('detectLanguage', () => {
  it('détecte l’anglais', () => {
    expect(detectLanguage("i'm a film maker")).toBe('en')
    expect(detectLanguage('what films do you like?')).toBe('en')
    expect(detectLanguage('I want to create a story')).toBe('en')
  })

  it('détecte le français', () => {
    expect(detectLanguage('je veux créer une application')).toBe('fr')
    expect(detectLanguage("qui s'intéresse à la cuisine ?")).toBe('fr')
    expect(detectLanguage("j'aime bien écrire des histoires et des scénarios")).toBe('fr')
  })

  it('retourne unknown pour un texte sans indice', () => {
    expect(detectLanguage('')).toBe('unknown')
    expect(detectLanguage('python')).toBe('unknown')
  })
})

describe('getChatStrings', () => {
  it('fournit les libellés anglais', () => {
    expect(getChatStrings('en')).toMatchObject({
      languageName: 'anglais',
      documentsFound: 'Documents found'
    })
    expect(getChatStrings('en').refusal).toContain('cannot find')
  })

  it('retombe sur le français pour une langue inconnue', () => {
    expect(getChatStrings('unknown').languageName).toBe('français')
    expect(getChatStrings('es').refusal).toContain('Je ne trouve pas')
  })
})
