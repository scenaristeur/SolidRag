import { reactive } from 'vue'

/**
 * File d'attente de notifications globales (toasts).
 *
 * Ce module est volontairement indépendant de Vuex : il peut être importé
 * depuis n'importe quel service ou vue sans créer de dépendance circulaire.
 */

const MAX_NOTIFICATIONS = 5
let nextId = 1

export const notifications = reactive([])

/**
 * Ferme une notification par son identifiant.
 * @param {number} id
 */
export function dismissNotification (id) {
  const index = notifications.findIndex((notification) => notification.id === id)
  if (index !== -1) {
    notifications.splice(index, 1)
  }
}

/** Ferme toutes les notifications (utile dans les tests). */
export function clearNotifications () {
  notifications.splice(0, notifications.length)
}

/**
 * Affiche une notification.
 * @param {string} message
 * @param {{ type?: 'info'|'success'|'error'|'warning', title?: string, duration?: number }} [options]
 * @returns {number} identifiant de la notification
 */
export function notify (message, options = {}) {
  const type = options.type || 'info'
  const id = nextId++
  const duration = options.duration ?? (type === 'error' ? 8000 : 4000)

  notifications.push({
    id,
    type,
    title: options.title || '',
    message: String(message ?? '')
  })

  while (notifications.length > MAX_NOTIFICATIONS) {
    notifications.shift()
  }

  if (duration > 0 && typeof window !== 'undefined') {
    window.setTimeout(() => dismissNotification(id), duration)
  }

  return id
}

export function notifySuccess (message, options = {}) {
  return notify(message, { ...options, type: 'success' })
}

export function notifyError (message, options = {}) {
  return notify(message, { ...options, type: 'error' })
}

export function notifyWarning (message, options = {}) {
  return notify(message, { ...options, type: 'warning' })
}

export function notifyInfo (message, options = {}) {
  return notify(message, { ...options, type: 'info' })
}

export default {
  notifications,
  notify,
  notifySuccess,
  notifyError,
  notifyWarning,
  notifyInfo,
  dismissNotification,
  clearNotifications
}
