import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearReindexHistory,
  DEFAULT_SCHEDULE_SETTINGS,
  getReindexSettings,
  hasStaleIndex,
  readReindexHistory,
  recordReindexRun,
  saveReindexSettings,
  shouldRunScheduledReindex
} from './reindexHistory'

function createStorage () {
  const values = new Map()
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key)
  }
}

const staleStatus = {
  counts: {
    total: 3,
    upToDate: 1,
    outdated: 1,
    missing: 1
  }
}

const freshStatus = {
  counts: {
    total: 2,
    upToDate: 2,
    outdated: 0,
    missing: 0
  }
}

describe('reindexHistory', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('active la réindexation planifiée uniquement sur demande explicite', () => {
    expect(getReindexSettings()).toEqual(DEFAULT_SCHEDULE_SETTINGS)

    saveReindexSettings({ enabled: true, intervalMinutes: 30 })
    expect(getReindexSettings()).toEqual({
      enabled: true,
      intervalMinutes: 30
    })
  })

  it('borne l’intervalle configuré', () => {
    saveReindexSettings({ enabled: true, intervalMinutes: 1 })
    expect(getReindexSettings().intervalMinutes).toBe(15)

    saveReindexSettings({ enabled: true, intervalMinutes: 999999 })
    expect(getReindexSettings().intervalMinutes).toBe(10080)
  })

  it('enregistre les exécutions du plus récent au plus ancien', () => {
    recordReindexRun({
      at: '2026-01-01T10:00:00.000Z',
      trigger: 'manual',
      total: 2,
      reindexed: 2
    })
    recordReindexRun({
      at: '2026-01-02T10:00:00.000Z',
      trigger: 'scheduled',
      folderUrl: 'https://pod.example/public/projets/',
      total: 3,
      reindexed: 2,
      failed: 1,
      staleCount: 3
    })

    const history = readReindexHistory()
    expect(history).toHaveLength(2)
    expect(history[0]).toMatchObject({
      trigger: 'scheduled',
      total: 3,
      reindexed: 2,
      failed: 1,
      staleCount: 3
    })
    expect(history[1].trigger).toBe('manual')

    clearReindexHistory()
    expect(readReindexHistory()).toEqual([])
  })

  it('détecte un index obsolète', () => {
    expect(hasStaleIndex(staleStatus)).toBe(true)
    expect(hasStaleIndex(freshStatus)).toBe(false)
  })

  it('ne planifie rien quand l’option est désactivée', () => {
    expect(shouldRunScheduledReindex({
      status: staleStatus,
      settings: { enabled: false, intervalMinutes: 60 },
      history: []
    })).toBe(false)
  })

  it('planifie un index obsolète sans exécution antérieure', () => {
    expect(shouldRunScheduledReindex({
      status: staleStatus,
      settings: { enabled: true, intervalMinutes: 60 },
      history: [],
      now: Date.parse('2026-01-02T10:00:00.000Z')
    })).toBe(true)
  })

  it('ne planifie pas un index à jour', () => {
    expect(shouldRunScheduledReindex({
      status: freshStatus,
      settings: { enabled: true, intervalMinutes: 60 },
      history: []
    })).toBe(false)
  })

  it('respecte l’historique, y compris les exécutions manuelles', () => {
    const now = Date.parse('2026-01-02T10:30:00.000Z')
    const history = [{
      at: '2026-01-02T10:00:00.000Z',
      trigger: 'manual',
      reindexed: 2,
      failed: 0
    }]

    expect(shouldRunScheduledReindex({
      status: staleStatus,
      settings: { enabled: true, intervalMinutes: 60 },
      history,
      now
    })).toBe(false)

    expect(shouldRunScheduledReindex({
      status: staleStatus,
      settings: { enabled: true, intervalMinutes: 15 },
      history,
      now
    })).toBe(true)
  })
})
