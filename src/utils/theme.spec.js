import { describe, expect, it, beforeEach, vi } from 'vitest'
import { applyTheme, resolveInitialTheme, THEMES } from './theme'

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    vi.unstubAllGlobals()
  })

  it('expose les thèmes supportés', () => {
    expect(THEMES).toEqual(['light', 'dark'])
  })

  it('privilégie le thème mémorisé', () => {
    localStorage.setItem('solid-theme', 'dark')
    expect(resolveInitialTheme()).toBe('dark')
  })

  it('suit la préférence système sombre', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(resolveInitialTheme()).toBe('dark')
  })

  it('retombe sur le thème clair', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    expect(resolveInitialTheme()).toBe('light')
  })

  it('applique et mémorise le thème', () => {
    applyTheme('dark')

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('solid-theme')).toBe('dark')
  })
})
