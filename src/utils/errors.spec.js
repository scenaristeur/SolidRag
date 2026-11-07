import { describe, expect, it } from 'vitest'
import { getUserFacingError } from './errors'

const t = (key) => {
  const messages = {
    'errors.network': 'Réseau indisponible',
    'errors.unauthorized': 'Non autorisé',
    'errors.forbidden': 'Accès refusé',
    'errors.notFound': 'Introuvable',
    'errors.conflict': 'Conflit',
    'errors.albertUnavailable': 'Albert indisponible',
    'errors.unknown': 'Erreur inconnue'
  }
  return messages[key] || key
}

describe('getUserFacingError', () => {
  it('traduit une erreur réseau', () => {
    expect(getUserFacingError(new Error('Failed to fetch'), t)).toBe('Réseau indisponible')
  })

  it('traduit les statuts HTTP courants', () => {
    expect(getUserFacingError(new Error('401 Unauthorized'), t)).toBe('Non autorisé')
    expect(getUserFacingError(new Error('403 Forbidden'), t)).toBe('Accès refusé')
    expect(getUserFacingError(new Error('404 Not Found'), t)).toBe('Introuvable')
    expect(getUserFacingError(new Error('409 Conflict'), t)).toBe('Conflit')
  })

  it('signale une configuration Albert manquante', () => {
    expect(getUserFacingError(new Error('ALBERT_API_KEY non configurée.'), t))
      .toBe('Albert indisponible')
  })

  it('conserve un message métier explicite', () => {
    expect(getUserFacingError(new Error('Le contenu du document est requis.'), t))
      .toBe('Le contenu du document est requis.')
  })

  it('retombe sur un message générique', () => {
    expect(getUserFacingError(null, t)).toBe('Erreur inconnue')
  })
})
