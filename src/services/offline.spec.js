import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CACHE_TTL_MS,
  MAX_CACHED_CONTAINERS,
  cacheBlob,
  cacheContainer,
  cacheText,
  clearOfflineAccount,
  deserializeBlob,
  enqueueOfflineWrite,
  fingerprintBlob,
  fingerprintEntries,
  fingerprintText,
  getCachedBlob,
  getCachedContainer,
  getCachedFingerprint,
  getCachedText,
  getOfflineStatus,
  getPendingWrites,
  invalidateCachedContainer,
  isNetworkFailure,
  isNetworkOffline,
  isOfflineActive,
  isOfflineEnabled,
  removePendingWrite,
  replayOfflineWrites,
  serializeBlob,
  setOfflineEnabled
} from './offline'

const WEB_ID = 'https://alice.example.com/profile/card#me'
const OTHER_WEB_ID = 'https://bob.example.com/profile/card#me'
const DOCUMENT_URL = 'https://alice.example.com/public/note.md'
const CONTAINER_URL = 'https://alice.example.com/public/'

beforeEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('mode hors ligne : activation', () => {
  it('est désactivé par défaut et mémorise le choix', () => {
    expect(isOfflineEnabled()).toBe(false)
    expect(setOfflineEnabled(true)).toBe(true)
    expect(isOfflineEnabled()).toBe(true)
    expect(localStorage.getItem('solid-offline-enabled')).toBe('true')
  })

  it('n’est actif que si le réseau est coupé', () => {
    setOfflineEnabled(true)
    expect(isOfflineActive()).toBe(false)

    vi.stubGlobal('navigator', { onLine: false })
    expect(isNetworkOffline()).toBe(true)
    expect(isOfflineActive()).toBe(true)
  })

  it('distingue une panne réseau d’une erreur applicative', () => {
    expect(isNetworkFailure(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkFailure(new Error('Accès refusé'))).toBe(false)
  })
})

describe('mode hors ligne : cache', () => {
  it('conserve et restitue un listing de conteneur', () => {
    const entries = [
      { url: DOCUMENT_URL, name: 'note.md', isContainer: false, modified: '', size: 12 }
    ]
    cacheContainer(WEB_ID, CONTAINER_URL, entries)

    expect(getCachedContainer(WEB_ID, CONTAINER_URL)).toEqual(entries)
    expect(getCachedContainer(OTHER_WEB_ID, CONTAINER_URL)).toBeNull()
  })

  it('conserve et restitue un document texte et son empreinte', async () => {
    cacheText(WEB_ID, DOCUMENT_URL, 'Bonjour', 'text/markdown')

    expect(getCachedText(WEB_ID, DOCUMENT_URL)).toEqual({
      content: 'Bonjour',
      contentType: 'text/markdown'
    })
    expect(await getCachedFingerprint(WEB_ID, DOCUMENT_URL, 'text')).toBe(fingerprintText('Bonjour'))
  })

  it('conserve un binaire avec son type et son empreinte', async () => {
    const blob = new Blob(['abc'], { type: 'image/png' })
    expect(await cacheBlob(WEB_ID, DOCUMENT_URL, blob)).toBe(true)

    const cached = await getCachedBlob(WEB_ID, DOCUMENT_URL)
    expect(await serializeBlob(cached)).toEqual(await serializeBlob(blob))
    expect(cached.type).toBe('image/png')
    expect(await getCachedFingerprint(WEB_ID, DOCUMENT_URL, 'blob')).toBe(
      await fingerprintBlob(blob)
    )
  })

  it('ignore les binaires trop volumineux', async () => {
    const blob = new Blob([new Uint8Array(600 * 1024)])
    expect(await serializeBlob(blob)).toBeNull()
    expect(await cacheBlob(WEB_ID, DOCUMENT_URL, blob)).toBe(false)
  })

  it('expire les entrées après la durée de vie configurée', async () => {
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    cacheText(WEB_ID, DOCUMENT_URL, 'Ancien contenu')

    vi.spyOn(Date, 'now').mockReturnValue(now + CACHE_TTL_MS + 1)

    expect(getCachedText(WEB_ID, DOCUMENT_URL)).toBeNull()
    expect(await getCachedFingerprint(WEB_ID, DOCUMENT_URL, 'text')).toBeNull()
  })

  it('limite le nombre de conteneurs mis en cache', () => {
    for (let index = 0; index <= MAX_CACHED_CONTAINERS; index++) {
      cacheContainer(WEB_ID, `https://alice.example.com/${index}/`, [])
    }
    expect(Object.keys(JSON.parse(localStorage.getItem('solid-offline-cache-v1'))[WEB_ID].containers))
      .toHaveLength(MAX_CACHED_CONTAINERS)
  })

  it('permet d’invalider un conteneur et de vider un compte', async () => {
    cacheText(WEB_ID, DOCUMENT_URL, 'Bonjour')
    cacheContainer(WEB_ID, CONTAINER_URL, [])
    await cacheBlob(WEB_ID, DOCUMENT_URL, new Blob(['abc']))

    invalidateCachedContainer(WEB_ID, CONTAINER_URL)
    expect(getCachedContainer(WEB_ID, CONTAINER_URL)).toBeNull()

    clearOfflineAccount(WEB_ID)
    expect(getCachedText(WEB_ID, DOCUMENT_URL)).toBeNull()
    expect(getPendingWrites(WEB_ID)).toEqual([])
  })
})

describe('mode hors ligne : file d’attente', () => {
  it('ajoute, lit et retire une écriture par compte', () => {
    const id = enqueueOfflineWrite(WEB_ID, { type: 'writeText', url: DOCUMENT_URL, content: 'x' })
    expect(id).toBeTruthy()
    expect(getPendingWrites(WEB_ID)).toHaveLength(1)
    expect(getPendingWrites(OTHER_WEB_ID)).toHaveLength(0)
    expect(getOfflineStatus(WEB_ID)).toMatchObject({
      pending: 1,
      conflicts: 0,
      cachedContainers: 0,
      cachedDocuments: 0
    })

    removePendingWrite(WEB_ID, id)
    expect(getPendingWrites(WEB_ID)).toEqual([])
  })

  it('rejoue les écritures dans l’ordre', async () => {
    enqueueOfflineWrite(WEB_ID, { type: 'ensureContainer', url: CONTAINER_URL, base: null })
    enqueueOfflineWrite(WEB_ID, { type: 'writeText', url: DOCUMENT_URL, content: 'A', base: null })
    const applied = []
    const summary = await replayOfflineWrites(WEB_ID, {
      readFingerprint: () => fingerprintText('A'),
      apply: (operation) => applied.push(operation.type)
    })

    expect(summary).toMatchObject({ applied: 2, skipped: 0 })
    expect(applied).toEqual(['ensureContainer', 'writeText'])
    expect(getPendingWrites(WEB_ID)).toEqual([])
  })

  it('marque un conflit quand la version distante a changé', async () => {
    enqueueOfflineWrite(WEB_ID, {
      type: 'writeText',
      url: DOCUMENT_URL,
      content: 'Local',
      base: fingerprintText('Base')
    })
    const apply = vi.fn()

    const summary = await replayOfflineWrites(WEB_ID, {
      readFingerprint: () => fingerprintText('Distant'),
      apply
    })

    expect(apply).not.toHaveBeenCalled()
    expect(summary.conflicts).toHaveLength(1)
    expect(summary.conflicts[0].conflict.reason).toBe('remoteChanged')
    expect(getOfflineStatus(WEB_ID)).toMatchObject({ pending: 1, conflicts: 1 })

    // Un conflit est ignoré tant que l'utilisateur ne le résout pas.
    const second = await replayOfflineWrites(WEB_ID, {
      readFingerprint: () => fingerprintText('Distant'),
      apply
    })
    expect(second).toMatchObject({ applied: 0, skipped: 1 })
  })

  it('applique un conflit explicitement forcé', async () => {
    const id = enqueueOfflineWrite(WEB_ID, {
      type: 'writeText',
      url: DOCUMENT_URL,
      content: 'Local',
      base: fingerprintText('Base')
    })
    await replayOfflineWrites(WEB_ID, {
      readFingerprint: () => fingerprintText('Distant'),
      apply: vi.fn()
    })

    const apply = vi.fn()
    const summary = await replayOfflineWrites(WEB_ID, {
      readFingerprint: () => fingerprintText('Distant'),
      apply
    }, { forceIds: [id] })

    expect(apply).toHaveBeenCalledTimes(1)
    expect(summary.applied).toBe(1)
    expect(getPendingWrites(WEB_ID)).toEqual([])
  })

  it('arrête le rejeu en cas de panne réseau', async () => {
    enqueueOfflineWrite(WEB_ID, { type: 'ensureContainer', url: CONTAINER_URL, base: null })
    enqueueOfflineWrite(WEB_ID, { type: 'writeText', url: DOCUMENT_URL, content: 'B', base: null })

    const apply = vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const summary = await replayOfflineWrites(WEB_ID, {
      readFingerprint: () => null,
      apply
    })

    expect(summary).toMatchObject({ applied: 1, skipped: 0 })
    expect(summary.failed).toHaveLength(1)
    expect(getPendingWrites(WEB_ID)).toHaveLength(1)
  })

  it('compare les listings indépendamment de leur ordre', () => {
    const entries = [
      { url: 'https://alice.example.com/a', isContainer: false },
      { url: 'https://alice.example.com/b', isContainer: true }
    ]
    expect(fingerprintEntries(entries)).toBe(fingerprintEntries([...entries].reverse()))
  })

  it('reconstruit un blob sérialisé', async () => {
    const serialized = await serializeBlob(new Blob(['abc'], { type: 'text/plain' }))
    expect(await serializeBlob(deserializeBlob(serialized))).toEqual(serialized)
  })
})
