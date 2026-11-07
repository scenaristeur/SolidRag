const THEME_STORAGE_KEY = 'solid-theme'

export const THEMES = ['light', 'dark']

/**
 * Thème initial : choix mémorisé, sinon préférence système, sinon clair.
 * @returns {'light'|'dark'}
 */
export function resolveInitialTheme () {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (THEMES.includes(stored)) return stored
  } catch {
    // localStorage indisponible : on utilise la préférence système.
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark'
  }

  return 'light'
}

/**
 * Applique un thème au document et le mémorise.
 * @param {'light'|'dark'} theme
 */
export function applyTheme (theme) {
  if (!THEMES.includes(theme)) return

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // localStorage indisponible : le thème reste appliqué pour la session.
  }
}

export default {
  THEMES,
  resolveInitialTheme,
  applyTheme
}
