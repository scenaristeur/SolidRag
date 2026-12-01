import { describe, expect, it, vi } from 'vitest'

import i18n from '../i18n'
import {
  ACTIONS,
  ACTION_IDS,
  IMPLEMENTED_ACTION_IDS,
  availableActionIds,
  getAction,
  runAction
} from './index'

describe('registre des actions', () => {
  it('décrit chaque verbe avec des clés i18n traduites en français', () => {
    for (const id of Object.values(ACTION_IDS)) {
      const action = getAction(id)
      expect(action).toBeTruthy()
      expect(i18n.global.t(action.labelKey, { name: 'Alice' })).toBeTruthy()
      expect(i18n.global.t(action.descriptionKey)).toBeTruthy()
      expect(i18n.global.te(action.labelKey)).toBe(true)
      expect(i18n.global.te(action.descriptionKey)).toBe(true)
    }
  })

  it('propose tous les verbes, y compris brainstorm', () => {
    expect(getAction(ACTION_IDS.BRAINSTORM).run).toBeTypeOf('function')
    expect(IMPLEMENTED_ACTION_IDS).toContain(ACTION_IDS.BRAINSTORM)
    expect(IMPLEMENTED_ACTION_IDS).toContain(ACTION_IDS.PUBLISH)
    expect(IMPLEMENTED_ACTION_IDS).toHaveLength(Object.keys(ACTION_IDS).length)
  })

  it('adapte les verbes au contexte ressource, personne ou sujet', () => {
    expect(availableActionIds({
      type: 'resource',
      resource: { author: 'https://alice.example.com/profile/card#me' }
    })).toEqual(expect.arrayContaining([
      'publish',
      'reflect',
      'exploreTopic',
      'discuss',
      'learnFrom'
    ]))
    expect(availableActionIds({ type: 'resource' })).not.toContain('discuss')
    expect(availableActionIds({ type: 'person' })).toEqual(expect.arrayContaining([
      'discuss',
      'learnFrom',
      'findPerson'
    ]))
    expect(availableActionIds({ type: 'topic' })).toEqual(expect.arrayContaining([
      'publish',
      'reflect',
      'exploreTopic',
      'findPerson',
      'reveal'
    ]))
    expect(availableActionIds({ type: 'resource' })).not.toContain('reveal')
    expect(availableActionIds({ type: 'person' })).not.toContain('reveal')
    expect(availableActionIds({ type: 'topic' })).not.toContain('brainstorm')
    expect(availableActionIds({
      type: 'topic',
      resources: [{ uri: 'https://alice.example.com/public/note.md' }]
    })).toContain('brainstorm')
  })

  it('déduit le type quand seule une ressource est fournie', () => {
    const ids = availableActionIds({
      resources: [{ author: 'https://alice.example.com/profile/card#me' }]
    })
    expect(ids).toContain('discuss')
    expect(ids).toContain('learnFrom')
  })

  it('exécute une action par identifiant', async () => {
    const run = vi.fn().mockResolvedValue('ok')
    const action = getAction(ACTION_IDS.PUBLISH)
    const original = action.run

    action.run = run
    try {
      await expect(runAction(ACTION_IDS.PUBLISH, { title: 'Test' }))
        .resolves.toBe('ok')
      expect(run).toHaveBeenCalledWith({ title: 'Test' })
    } finally {
      action.run = original
    }
  })

  it('rejette les identifiants inconnus et les actions non implantées', async () => {
    await expect(runAction('inconnu')).rejects.toThrow('Action inconnue')
    expect(Object.keys(ACTIONS)).toHaveLength(Object.keys(ACTION_IDS).length)
  })
})
