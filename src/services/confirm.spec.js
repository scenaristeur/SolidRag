import { beforeEach, describe, expect, it } from 'vitest'
import { confirmAction, confirmState, resolveConfirm } from './confirm'

describe('confirmAction', () => {
  beforeEach(() => {
    confirmState.open = false
    confirmState.resolve = null
  })

  it('ouvre la modale avec les options fournies', async () => {
    const promise = confirmAction({
      title: 'Supprimer',
      message: 'Confirmer la suppression ?',
      confirmLabel: 'Oui',
      cancelLabel: 'Non',
      danger: true
    })

    expect(confirmState.open).toBe(true)
    expect(confirmState.title).toBe('Supprimer')
    expect(confirmState.message).toBe('Confirmer la suppression ?')
    expect(confirmState.confirmLabel).toBe('Oui')
    expect(confirmState.cancelLabel).toBe('Non')
    expect(confirmState.danger).toBe(true)

    resolveConfirm(true)
    await expect(promise).resolves.toBe(true)
  })

  it('résout false quand on annule', async () => {
    const promise = confirmAction({ message: 'Annuler ?' })

    resolveConfirm(false)

    await expect(promise).resolves.toBe(false)
    expect(confirmState.open).toBe(false)
  })

  it('accepte une chaîne comme message', async () => {
    const promise = confirmAction('Message simple')

    expect(confirmState.message).toBe('Message simple')
    expect(confirmState.title).toBe('Confirmation')
    expect(confirmState.danger).toBe(false)

    resolveConfirm(false)
    await promise
  })

  it('annule la demande précédente si une nouvelle arrive', async () => {
    const first = confirmAction('Première')
    const second = confirmAction('Seconde')

    await expect(first).resolves.toBe(false)
    expect(confirmState.message).toBe('Seconde')

    resolveConfirm(true)
    await expect(second).resolves.toBe(true)
  })
})
