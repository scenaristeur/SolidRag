import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  notifications,
  clearNotifications,
  dismissNotification,
  notify,
  notifyError,
  notifyInfo,
  notifySuccess,
  notifyWarning
} from './notifications'

describe('notifications', () => {
  beforeEach(() => {
    clearNotifications()
    vi.useRealTimers()
  })

  it('ajoute une notification avec un type par défaut', () => {
    const id = notify('Bonjour', { duration: 0 })

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id,
      type: 'info',
      message: 'Bonjour'
    })
  })

  it('expose des raccourcis pour chaque type', () => {
    notifySuccess('succès', { duration: 0 })
    notifyError('erreur', { duration: 0 })
    notifyWarning('avertissement', { duration: 0 })
    notifyInfo('info', { duration: 0 })

    expect(notifications.map((notification) => notification.type)).toEqual([
      'success',
      'error',
      'warning',
      'info'
    ])
  })

  it('ferme une notification par identifiant', () => {
    const id = notify('À fermer', { duration: 0 })
    dismissNotification(id)

    expect(notifications).toHaveLength(0)
  })

  it('limite le nombre de notifications affichées', () => {
    for (let index = 0; index < 8; index++) {
      notify(`Message ${index}`, { duration: 0 })
    }

    expect(notifications).toHaveLength(5)
    expect(notifications[0].message).toBe('Message 3')
  })

  it('ferme automatiquement une notification après le délai', () => {
    vi.useFakeTimers()
    notify('Temporaire', { duration: 1000 })

    expect(notifications).toHaveLength(1)
    vi.advanceTimersByTime(1000)
    expect(notifications).toHaveLength(0)
  })

  it('conserve les erreurs plus longtemps que les informations', () => {
    vi.useFakeTimers()
    notifyError('Erreur persistante')
    notifyInfo('Info rapide')

    vi.advanceTimersByTime(4000)
    expect(notifications.map((notification) => notification.message))
      .toEqual(['Erreur persistante'])

    vi.advanceTimersByTime(4000)
    expect(notifications).toHaveLength(0)
  })
})
