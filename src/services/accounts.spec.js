import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearActiveAccountWebId,
  forgetAccount,
  getActiveAccountWebId,
  getSavedAccounts,
  normalizeWebId,
  rememberAccount,
  saveAccounts
} from './accounts'

const ALICE = 'https://alice.example.com/profile/card#me'
const BOB = 'https://bob.example.com/profile/card#me'

describe('comptes Solid', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('normalise les WebID sans accepter les schémas non HTTP', () => {
    expect(normalizeWebId(`  ${ALICE}  `)).toBe(ALICE)
    expect(normalizeWebId('not a url')).toBe('')
    expect(normalizeWebId('file:///tmp/profile#me')).toBe('')
  })

  it('enregistre les comptes sans doublon et conserve le nom connu', () => {
    rememberAccount({ webId: ALICE, name: 'Alice' })
    rememberAccount({ webId: BOB, name: 'Bob Martin' })
    rememberAccount({ webId: ALICE })

    expect(getSavedAccounts()).toEqual([
      { webId: ALICE, name: 'Alice' },
      { webId: BOB, name: 'Bob Martin' }
    ])
  })

  it('remplace la liste et retire un compte', () => {
    saveAccounts([
      { webId: ALICE, name: 'Alice' },
      { webId: ALICE, name: 'Doublon' },
      { webId: 'invalid' },
      { webId: BOB, name: 'Bob' }
    ])

    expect(getSavedAccounts()).toHaveLength(2)
    expect(forgetAccount(BOB).map((account) => account.webId)).toEqual([ALICE])
  })

  it('mémorise le compte actif sans toucher à la liste', () => {
    rememberAccount({ webId: ALICE, name: 'Alice' })

    expect(getActiveAccountWebId()).toBe('')
    expect(normalizeWebId('')).toBe('')

    localStorage.setItem('solid-active-account', JSON.stringify(BOB))
    expect(getActiveAccountWebId()).toBe(BOB)

    clearActiveAccountWebId()
    expect(getActiveAccountWebId()).toBe('')
    expect(getSavedAccounts()).toHaveLength(1)
  })
})
