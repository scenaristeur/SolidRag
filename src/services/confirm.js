import { reactive } from 'vue'
import i18n from '../i18n'

/**
 * Boîte de dialogue de confirmation globale.
 *
 * Remplace `window.confirm()` par une modale accessible et testable.
 * Le composant `ConfirmDialog.vue` affiche l'état réactif ci-dessous.
 */

export const confirmState = reactive({
  open: false,
  title: 'Confirmation',
  message: '',
  confirmLabel: 'Confirmer',
  cancelLabel: 'Annuler',
  danger: false,
  resolve: null
})

/**
 * Ouvre une confirmation et attend la réponse de l'utilisateur.
 * @param {string|{ title?: string, message?: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean }} options
 * @returns {Promise<boolean>} true si l'utilisateur confirme
 */
export function confirmAction (options = {}) {
  const normalized = typeof options === 'string' ? { message: options } : options

  // Une nouvelle demande annule proprement la précédente.
  if (confirmState.resolve) {
    const previous = confirmState.resolve
    confirmState.resolve = null
    previous(false)
  }

  confirmState.title = normalized.title || i18n.global.t('confirm.title')
  confirmState.message = normalized.message || ''
  confirmState.confirmLabel = normalized.confirmLabel || i18n.global.t('confirm.confirm')
  confirmState.cancelLabel = normalized.cancelLabel || i18n.global.t('confirm.cancel')
  confirmState.danger = Boolean(normalized.danger)

  return new Promise((resolve) => {
    confirmState.resolve = resolve
    confirmState.open = true
  })
}

/**
 * Ferme la modale et résout la promesse en cours.
 * @param {boolean} value
 */
export function resolveConfirm (value) {
  const resolve = confirmState.resolve
  confirmState.resolve = null
  confirmState.open = false
  if (resolve) {
    resolve(Boolean(value))
  }
}

export default {
  confirmState,
  confirmAction,
  resolveConfirm
}
