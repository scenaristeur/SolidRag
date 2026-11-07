import { reactive } from 'vue'
import { listInboxMessages } from './inbox'

const LAST_SEEN_KEY = 'solid-inbox-last-seen'

function loadLastSeen () {
  try {
    return localStorage.getItem(LAST_SEEN_KEY) || ''
  } catch {
    return ''
  }
}

export const inboxState = reactive({
  unread: 0,
  lastSeen: loadLastSeen(),
  loading: false,
  loaded: false
})

/**
 * Marque tous les messages comme lus jusqu'à maintenant.
 * @param {string} [date]
 */
export function markInboxSeen (date = new Date().toISOString()) {
  inboxState.lastSeen = date
  inboxState.unread = 0
  try {
    localStorage.setItem(LAST_SEEN_KEY, date)
  } catch {
    // localStorage indisponible : le statut reste en mémoire.
  }
}

/**
 * Recharge l'inbox et met à jour le nombre de messages non lus.
 * @returns {Promise<number>}
 */
export async function refreshInboxUnread () {
  if (inboxState.loading) return inboxState.unread

  inboxState.loading = true
  try {
    const messages = await listInboxMessages()
    const lastSeenMs = inboxState.lastSeen
      ? new Date(inboxState.lastSeen).getTime()
      : 0

    inboxState.unread = messages.filter((message) => {
      if (!message.date) return false
      return new Date(message.date).getTime() > lastSeenMs
    }).length
    inboxState.loaded = true
    return inboxState.unread
  } catch {
    // Inbox inaccessible : on conserve le dernier compteur connu.
    return inboxState.unread
  } finally {
    inboxState.loading = false
  }
}

export default {
  inboxState,
  markInboxSeen,
  refreshInboxUnread
}
