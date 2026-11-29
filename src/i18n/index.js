import { createI18n } from 'vue-i18n'
import { messages } from './messages'

export const SUPPORTED_LOCALES = ['fr', 'en', 'es', 'de']
export const LOCALE_STORAGE_KEY = 'solid-locale'

/** Libellés auto-dénommés des langues, affichés dans le sélecteur. */
export const LOCALE_LABELS = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  de: 'Deutsch'
}

/**
 * Détermine la langue initiale :
 * 1. choix explicite mémorisé dans localStorage ;
 * 2. langue du navigateur (préfixe `fr`, `en`, `es` ou `de`) ;
 * 3. français par défaut.
 * @returns {'fr'|'en'|'es'|'de'}
 */
export function resolveInitialLocale () {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (stored && SUPPORTED_LOCALES.includes(stored)) {
      return stored
    }
  } catch {
    // localStorage indisponible : on utilise la langue du navigateur.
  }

  const browserLocale = (
    typeof navigator !== 'undefined' && navigator.language
  ) || 'fr'
  const prefix = browserLocale.toLowerCase()

  const matched = SUPPORTED_LOCALES.find((locale) => prefix.startsWith(locale))
  return matched || 'fr'
}

/**
 * Mémorise la langue choisie et met à jour l'attribut `lang` du document.
 * @param {'fr'|'en'|'es'|'de'} locale
 */
export function persistLocale (locale) {
  if (!SUPPORTED_LOCALES.includes(locale)) return

  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // localStorage indisponible : le choix reste en mémoire.
  }

  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

const i18n = createI18n({
  legacy: true,
  locale: resolveInitialLocale(),
  fallbackLocale: 'fr',
  messages
})

/**
 * Met à jour les métadonnées du document selon la langue active :
 * attribut `lang`, description, titre et manifest PWA localisé.
 */
export function applyDocumentMetadata () {
  if (typeof document === 'undefined') return

  const locale = i18n.global.locale
  document.documentElement.lang = locale
  document.title = i18n.global.t('app.title')

  const description = document.querySelector('meta[name="description"]')
  if (description) {
    description.setAttribute('content', i18n.global.t('app.description'))
  }

  const manifest = document.querySelector('link[rel="manifest"]')
  const manifestHref = `/manifest.${locale}.webmanifest`

  if (manifest) {
    manifest.setAttribute('href', manifestHref)
  } else {
    // En développement, VitePWA n'injecte pas toujours le lien : on le crée.
    const link = document.createElement('link')
    link.rel = 'manifest'
    link.href = manifestHref
    document.head.appendChild(link)
  }
}

export default i18n
