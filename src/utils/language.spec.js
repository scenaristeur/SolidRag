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

  it('détecte l’espagnol', () => {
    expect(detectLanguage('hola, ¿cómo estás?')).toBe('es')
    expect(detectLanguage('Busco documentos sobre protocolos descentralizados')).toBe('es')
    expect(detectLanguage('Quiero crear una historia')).toBe('es')
  })

  it('détecte l’allemand', () => {
    expect(detectLanguage('Hallo, wie geht es dir?')).toBe('de')
    expect(detectLanguage('Ich möchte einen Film über dezentrale Protokolle drehen')).toBe('de')
    expect(detectLanguage('Was für Geschichten magst du?')).toBe('de')
    expect(detectLanguage('Brauche Informationen zu meinen Dokumenten')).toBe('de')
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

  it('fournit les libellés espagnols', () => {
    expect(getChatStrings('es')).toMatchObject({
      languageName: 'espagnol',
      documentsFound: 'Documentos encontrados'
    })
    expect(getChatStrings('es').refusal).toContain('No encuentro')
  })

  it('fournit les libellés allemands', () => {
    expect(getChatStrings('de')).toMatchObject({
      languageName: 'allemand',
      documentsFound: 'Gefundene Dokumente'
    })
    expect(getChatStrings('de').refusal).toContain('Ich finde')
  })

  it('retombe sur le français pour une langue inconnue', () => {
    expect(getChatStrings('unknown').languageName).toBe('français')
    expect(getChatStrings('it').refusal).toContain('Je ne trouve pas')
  })
})
