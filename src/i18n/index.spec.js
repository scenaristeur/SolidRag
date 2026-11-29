import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n, {
  applyDocumentMetadata,
  LOCALE_STORAGE_KEY,
  persistLocale,
  resolveInitialLocale,
  SUPPORTED_LOCALES
} from './index'
import { messages } from './messages'

function flattenKeys (value, prefix = '') {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return child && typeof child === 'object'
      ? flattenKeys(child, path)
      : [path]
  })
}

describe('i18n', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('expose les langues supportées', () => {
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'en', 'es', 'de'])
  })

  it('a les mêmes clés de messages dans toutes les langues', () => {
    const reference = flattenKeys(messages.fr).sort()
    for (const locale of SUPPORTED_LOCALES) {
      expect(flattenKeys(messages[locale]).sort()).toEqual(reference)
    }
  })

  it('vérifie que les paramètres des messages sont identiques', () => {
    const parameters = (value, prefix = '') => Object.entries(value).flatMap(([key, child]) => {
      const path = prefix ? `${prefix}.${key}` : key
      if (child && typeof child === 'object') return parameters(child, path)
      const names = [...String(child).matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1]).sort()
      return names.length ? [[path, names]] : []
    })
    const reference = new Map(parameters(messages.fr))

    for (const locale of SUPPORTED_LOCALES) {
      const translated = new Map(parameters(messages[locale]))
      expect([...translated.keys()].sort()).toEqual([...reference.keys()].sort())
      for (const [key, names] of reference) {
        expect(translated.get(key)).toEqual(names)
      }
    }
  })

  it('privilégie le choix mémorisé', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    expect(resolveInitialLocale()).toBe('en')
  })

  it('ignore une langue mémorisée non supportée', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'it')
    vi.stubGlobal('navigator', { language: 'fr-FR' })
    expect(resolveInitialLocale()).toBe('fr')
  })

  it('détecte l’anglais depuis le navigateur', () => {
    vi.stubGlobal('navigator', { language: 'en-US' })
    expect(resolveInitialLocale()).toBe('en')
  })

  it('détecte l’espagnol depuis le navigateur', () => {
    vi.stubGlobal('navigator', { language: 'es-ES' })
    expect(resolveInitialLocale()).toBe('es')
  })

  it('détecte l’allemand depuis le navigateur', () => {
    vi.stubGlobal('navigator', { language: 'de-DE' })
    expect(resolveInitialLocale()).toBe('de')
  })

  it('retombe sur le français pour les autres langues', () => {
    vi.stubGlobal('navigator', { language: 'it-IT' })
    expect(resolveInitialLocale()).toBe('fr')
  })

  it('mémorise la langue et met à jour le document', () => {
    persistLocale('en')

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('refuse une langue non supportée', () => {
    persistLocale('it')

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull()
  })

  it('mémorise et applique l’espagnol', () => {
    persistLocale('es')
    i18n.global.locale = 'es'

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('es')
    expect(document.documentElement.lang).toBe('es')

    const manifest = document.createElement('link')
    manifest.rel = 'manifest'
    document.head.appendChild(manifest)

    applyDocumentMetadata()

    expect(document.title).toBe(messages.es.app.title)
    expect(manifest.getAttribute('href')).toBe('/manifest.es.webmanifest')
    manifest.remove()
  })

  it('mémorise et applique l’allemand', () => {
    persistLocale('de')
    i18n.global.locale = 'de'

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('de')
    expect(document.documentElement.lang).toBe('de')

    const manifest = document.createElement('link')
    manifest.rel = 'manifest'
    document.head.appendChild(manifest)

    applyDocumentMetadata()

    expect(document.title).toBe(messages.de.app.title)
    expect(manifest.getAttribute('href')).toBe('/manifest.de.webmanifest')
    manifest.remove()
  })

  it('applique les métadonnées du document selon la langue', () => {
    i18n.global.locale = 'fr'

    const description = document.createElement('meta')
    description.name = 'description'
    document.head.appendChild(description)

    const manifest = document.createElement('link')
    manifest.rel = 'manifest'
    document.head.appendChild(manifest)

    applyDocumentMetadata()

    expect(document.documentElement.lang).toBe('fr')
    expect(document.title).toBe('Solid-Albert Bridge')
    expect(description.getAttribute('content'))
      .toBe(messages.fr.app.description)
    expect(manifest.getAttribute('href')).toBe('/manifest.fr.webmanifest')

    description.remove()
    manifest.remove()
  })
})
