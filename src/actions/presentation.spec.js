import { describe, expect, it, vi } from 'vitest'

import i18n from '../i18n'
import { ACTION_ICONS, actionItems, filterActionItems } from './presentation'

const translate = (key) => i18n.global.t(key)

describe('actionItems', () => {
  it('expose les huit verbes avec libellé, description, icône et route', () => {
    const items = actionItems(translate)

    expect(items).toHaveLength(8)
    expect(items.map((item) => item.id)).toEqual([
      'publish',
      'reflect',
      'discuss',
      'findPerson',
      'learnFrom',
      'exploreTopic',
      'brainstorm',
      'reveal'
    ])
    for (const item of items) {
      expect(item.label).toBeTruthy()
      expect(item.description).toBeTruthy()
      expect(item.icon).toBe(ACTION_ICONS[item.id])
      expect(item.route).toMatch(/^\/(pod|inbox|discover|search|chat|carnet)$/)
    }
  })

  it('utilise la fonction de traduction injectée', () => {
    const fakeTranslate = vi.fn((key) => `trad:${key}`)
    const items = actionItems(fakeTranslate)

    expect(items[0].label).toBe('trad:actions.labels.publish')
    expect(items[0].description).toBe('trad:actions.descriptions.publish')
    expect(fakeTranslate).toHaveBeenCalled()
  })

  it('exige une fonction de traduction', () => {
    expect(() => actionItems()).toThrow('translate requis')
  })
})

describe('filterActionItems', () => {
  it('filtre sur le libellé et la description', () => {
    const items = actionItems(translate)

    expect(filterActionItems(items, 'explorer').map((item) => item.id))
      .toEqual(['exploreTopic'])
    expect(filterActionItems(items, 'pod').map((item) => item.id))
      .toContain('publish')
  })

  it('renvoie tout sans requête et rien sans résultat', () => {
    const items = actionItems(translate)

    expect(filterActionItems(items, '   ')).toEqual(items)
    expect(filterActionItems(items, 'inexistant')).toEqual([])
  })
})
