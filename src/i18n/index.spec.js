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
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'en'])
  })

  it('a les mêmes clés de messages en français et en anglais', () => {
    expect(flattenKeys(messages.en).sort()).toEqual(flattenKeys(messages.fr).sort())
  })

  it('privilégie le choix mémorisé', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    expect(resolveInitialLocale()).toBe('en')
  })

  it('ignore une langue mémorisée non supportée', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'de')
    vi.stubGlobal('navigator', { language: 'fr-FR' })
    expect(resolveInitialLocale()).toBe('fr')
  })

  it('détecte l’anglais depuis le navigateur', () => {
    vi.stubGlobal('navigator', { language: 'en-US' })
    expect(resolveInitialLocale()).toBe('en')
  })

  it('retombe sur le français pour les autres langues', () => {
    vi.stubGlobal('navigator', { language: 'es-ES' })
    expect(resolveInitialLocale()).toBe('fr')
  })

  it('mémorise la langue et met à jour le document', () => {
    persistLocale('en')

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('refuse une langue non supportée', () => {
    persistLocale('de')

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull()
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
