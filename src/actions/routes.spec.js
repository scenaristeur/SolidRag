import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import { ACTION_IDS, IMPLEMENTED_ACTION_IDS } from './index'
import { ACTION_ROUTES, actionLabelKey, actionRoute } from './routes'

describe('routes des actions', () => {
  it('associe chaque verbe implanté à une vue existante', () => {
    for (const id of IMPLEMENTED_ACTION_IDS) {
      expect(actionRoute(id)).toMatch(/^\/(pod|inbox|discover|search|chat|carnet)$/)
    }
    expect(Object.keys(ACTION_ROUTES)).toHaveLength(Object.keys(ACTION_IDS).length)
  })

  it('retombe sur l’accueil pour un identifiant inconnu', () => {
    expect(actionRoute('inconnu')).toBe('/')
    expect(actionRoute('inconnu', '/search')).toBe('/search')
  })

  it('utilise un libellé sans nom pour « apprendre »', () => {
    expect(actionLabelKey(ACTION_IDS.LEARN_FROM)).toBe('actions.labels.learnFromGeneric')
    expect(i18n.global.te(actionLabelKey(ACTION_IDS.LEARN_FROM))).toBe(true)
    expect(i18n.global.t(actionLabelKey(ACTION_IDS.PUBLISH))).toBeTruthy()
  })
})
