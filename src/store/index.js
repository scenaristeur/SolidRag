import { createStore } from 'vuex'
import i18n from '../i18n'
import { getSessionInfo, switchSolidAccount } from '../services/solid'
import { clearProfileCache, fetchWebIdDisplayName } from '../services/profile'
import { getWebIdDisplayName } from '../utils/webid'
import {
  getSharedNeedsUrl,
  loadSharedNeedsFromPod,
  saveSharedNeedsToPod,
  syncSharedNeedsToAlbert
} from '../services/needs'
import { loadFriendDiscovery } from '../services/friends'
import {
  buildCarnetView,
  getSharedCarnetUrl,
  loadSharedCarnetFromPod,
  saveSharedCarnetToPod,
  syncSharedCarnetToAlbert
} from '../services/carnet'
import {
  buildAubergeDirectory,
  getSharedAubergesUrl,
  loadSharedAubergesFromPod,
  saveSharedAubergesToPod,
  syncSharedAubergesToAlbert
} from '../services/auberges'

const ACTIVE_NEED_KEY = 'solid-active-need'
const PERSONAL_NEEDS_KEY = 'solid-personal-needs'

function t (key, params = {}) {
  return i18n.global.t(`errors.${key}`, params)
}

function loadActiveNeed () {
  try {
    const stored = localStorage.getItem(ACTIVE_NEED_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

function loadPersonalNeeds () {
  try {
    const stored = localStorage.getItem(PERSONAL_NEEDS_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function savePersonalNeeds (needs) {
  try {
    localStorage.setItem(PERSONAL_NEEDS_KEY, JSON.stringify(needs))
  } catch {
    // localStorage indisponible : les besoins personnels restent en mémoire.
  }
}

async function enrichNeeds (needs) {
  const authors = [...new Set(needs.map((need) => need.author).filter(Boolean))]
  const entries = await Promise.all(
    authors.map(async (author) => [
      author,
      await fetchWebIdDisplayName(author)
    ])
  )
  const names = Object.fromEntries(entries)

  return needs.map((need) => ({
    ...need,
    authorName: need.authorName ||
      names[need.author] ||
      getWebIdDisplayName(need.author)
  }))
}

async function syncSharedCarnet (commit, entries) {
  let saved

  try {
    saved = await saveSharedCarnetToPod(entries)
    commit('SET_SHARED_CARNET_URL', saved.url)
  } catch (error) {
    console.warn('Publication du carnet impossible :', error.message)
    commit(
      'SET_CARNET_ERROR',
      t('carnetPublishFailed', { error: error.message || error })
    )
    return { success: false, saved: false, error, count: entries.length }
  }

  try {
    await syncSharedCarnetToAlbert(entries, saved.url, saved.markdown)
    commit('SET_CARNET_ERROR', '')
    commit('SET_CARNET_SYNC', {
      count: entries.length,
      syncedAt: new Date().toISOString()
    })
    return {
      success: true,
      saved: true,
      indexed: true,
      url: saved.url,
      count: entries.length
    }
  } catch (error) {
    console.warn('Indexation Albert du carnet impossible :', error.message)
    commit(
      'SET_CARNET_ERROR',
      t('carnetIndexFailed', { error: error.message || error })
    )
    // Le Markdown public est bien écrit : le carnet reste lisible sans Albert.
    return {
      success: true,
      saved: true,
      indexed: false,
      error,
      url: saved.url,
      count: entries.length
    }
  }
}

async function syncSharedAuberges (commit, entries) {
  let saved

  try {
    saved = await saveSharedAubergesToPod(entries)
    commit('SET_SHARED_AUBERGES_URL', saved.url)
  } catch (error) {
    console.warn('Publication des auberges impossible :', error.message)
    commit(
      'SET_AUBERGES_ERROR',
      t('aubergesPublishFailed', { error: error.message || error })
    )
    return { success: false, saved: false, error, count: entries.length }
  }

  try {
    await syncSharedAubergesToAlbert(entries, saved.url, saved.markdown)
    commit('SET_AUBERGES_ERROR', '')
    commit('SET_AUBERGES_SYNC', {
      count: entries.length,
      syncedAt: new Date().toISOString()
    })
    return {
      success: true,
      saved: true,
      indexed: true,
      url: saved.url,
      count: entries.length
    }
  } catch (error) {
    console.warn('Indexation Albert des auberges impossible :', error.message)
    commit(
      'SET_AUBERGES_ERROR',
      t('aubergesIndexFailed', { error: error.message || error })
    )
    // Le Markdown public est bien écrit : l'annuaire reste lisible sans Albert.
    return {
      success: true,
      saved: true,
      indexed: false,
      error,
      url: saved.url,
      count: entries.length
    }
  }
}

async function syncSharedNeeds (commit, needs) {
  const sharedNeeds = needs.filter((need) => need.shared)
  let saved

  try {
    saved = await saveSharedNeedsToPod(sharedNeeds)
    commit('SET_SHARED_NEEDS_URL', saved.url)
  } catch (error) {
    console.warn('Publication des besoins partagés impossible :', error.message)
    commit(
      'SET_SHARE_ERROR',
      t('needsPublishFailed', { error: error.message || error })
    )
    return { success: false, error, count: sharedNeeds.length }
  }

  try {
    // On indexe exactement le Markdown qui vient d'être écrit sur le Pod.
    await syncSharedNeedsToAlbert(sharedNeeds, saved.url, saved.markdown)
    commit('SET_SHARE_ERROR', '')
    commit('SET_SHARED_NEEDS_SYNC', {
      count: sharedNeeds.length,
      syncedAt: new Date().toISOString()
    })
    return { success: true, url: saved.url, count: sharedNeeds.length }
  } catch (error) {
    console.warn('Indexation Albert des besoins impossible :', error.message)
    commit(
      'SET_SHARE_ERROR',
      t('needsIndexFailed', { error: error.message || error })
    )
    return { success: false, error, count: sharedNeeds.length }
  }
}

export default createStore({
  state: {
    user: null,
    solidSession: null,
    needs: [],
    activeNeed: loadActiveNeed(),
    sharedNeedsUrl: '',
    sharedNeedsSync: {
      count: 0,
      syncedAt: ''
    },
    carnetEntries: [],
    sharedCarnetUrl: '',
    carnetSync: {
      count: 0,
      syncedAt: ''
    },
    carnetError: '',
    carnetLoading: false,
    aubergesEntries: [],
    sharedAubergesUrl: '',
    aubergesSync: {
      count: 0,
      syncedAt: ''
    },
    aubergesError: '',
    aubergesLoading: false,
    friends: [],
    friendNeeds: [],
    friendAuberges: [],
    friendResources: [],
    ownSkills: [],
    discoveryLoadedAt: '',
    discoveryLoading: false,
    discoveryError: '',
    shareError: '',
    loading: false
  },
  mutations: {
    SET_USER (state, user) {
      state.user = user
    },
    SET_SOLID_SESSION (state, session) {
      state.solidSession = session
    },
    SET_NEEDS (state, needs) {
      state.needs = needs
    },
    ADD_NEED (state, need) {
      state.needs.push(need)
    },
    DELETE_NEED (state, needId) {
      state.needs = state.needs.filter((need) => need.id !== needId)
    },
    TOGGLE_SHARE (state, needId) {
      const need = state.needs.find((item) => item.id === needId)
      if (need) {
        need.shared = !need.shared
      }
    },
    SET_ACTIVE_NEED (state, need) {
      state.activeNeed = need
      try {
        if (need) {
          localStorage.setItem(ACTIVE_NEED_KEY, JSON.stringify(need))
        } else {
          localStorage.removeItem(ACTIVE_NEED_KEY)
        }
      } catch {
        // localStorage indisponible : le besoin reste en mémoire.
      }
    },
    SET_SHARED_NEEDS_URL (state, url) {
      state.sharedNeedsUrl = url
    },
    SET_SHARED_NEEDS_SYNC (state, sync) {
      state.sharedNeedsSync = sync
    },
    SET_SHARE_ERROR (state, message) {
      state.shareError = message
    },
    SET_CARNET_ENTRIES (state, entries) {
      state.carnetEntries = entries
    },
    ADD_CARNET_ENTRY (state, entry) {
      state.carnetEntries.push(entry)
    },
    REMOVE_CARNET_ENTRY (state, entryId) {
      state.carnetEntries = state.carnetEntries.filter(
        (entry) => entry.id !== entryId
      )
    },
    SET_SHARED_CARNET_URL (state, url) {
      state.sharedCarnetUrl = url
    },
    SET_CARNET_SYNC (state, sync) {
      state.carnetSync = sync
    },
    SET_CARNET_ERROR (state, message) {
      state.carnetError = message
    },
    SET_CARNET_LOADING (state, loading) {
      state.carnetLoading = loading
    },
    CLEAR_CARNET (state) {
      state.carnetEntries = []
      state.sharedCarnetUrl = ''
      state.carnetSync = { count: 0, syncedAt: '' }
      state.carnetError = ''
      state.carnetLoading = false
    },
    SET_AUBERGES_ENTRIES (state, entries) {
      state.aubergesEntries = entries
    },
    SET_SHARED_AUBERGES_URL (state, url) {
      state.sharedAubergesUrl = url
    },
    SET_AUBERGES_SYNC (state, sync) {
      state.aubergesSync = sync
    },
    SET_AUBERGES_ERROR (state, message) {
      state.aubergesError = message
    },
    SET_AUBERGES_LOADING (state, loading) {
      state.aubergesLoading = loading
    },
    CLEAR_AUBERGES (state) {
      state.aubergesEntries = []
      state.sharedAubergesUrl = ''
      state.aubergesSync = { count: 0, syncedAt: '' }
      state.aubergesError = ''
      state.aubergesLoading = false
    },
    /**
     * Efface uniquement l'état lié au Pod courant. Les besoins personnels et le
     * besoin actif restent dans localStorage et survivent au changement de
     * compte.
     */
    CLEAR_POD_STATE (state) {
      state.needs = state.needs.filter((need) => !need.shared)
      state.sharedNeedsUrl = ''
      state.sharedNeedsSync = { count: 0, syncedAt: '' }
      state.shareError = ''
      state.carnetEntries = []
      state.sharedCarnetUrl = ''
      state.carnetSync = { count: 0, syncedAt: '' }
      state.carnetError = ''
      state.carnetLoading = false
      state.aubergesEntries = []
      state.sharedAubergesUrl = ''
      state.aubergesSync = { count: 0, syncedAt: '' }
      state.aubergesError = ''
      state.aubergesLoading = false
    },
    SET_DISCOVERY (state, {
      friends = [],
      needs = [],
      auberges = [],
      resources = [],
      ownSkills = [],
      loadedAt = ''
    }) {
      state.friends = friends
      state.friendNeeds = needs
      state.friendAuberges = auberges
      state.friendResources = resources
      state.ownSkills = ownSkills
      state.discoveryLoadedAt = loadedAt
    },
    SET_DISCOVERY_LOADING (state, loading) {
      state.discoveryLoading = loading
    },
    SET_DISCOVERY_ERROR (state, message) {
      state.discoveryError = message
    },
    CLEAR_DISCOVERY (state) {
      state.friends = []
      state.friendNeeds = []
      state.friendAuberges = []
      state.friendResources = []
      state.ownSkills = []
      state.discoveryLoadedAt = ''
      state.discoveryLoading = false
      state.discoveryError = ''
    },
    SET_LOADING (state, loading) {
      state.loading = loading
    }
  },
  actions: {
    async login ({ commit, state }, session) {
      commit('SET_SOLID_SESSION', session)
      const webId = session?.webId || session?.info?.webId
      if (state.user?.webId && state.user.webId !== webId) {
        commit('CLEAR_DISCOVERY')
        commit('CLEAR_POD_STATE')
        clearProfileCache()
      }
      // L'utilisateur provient de la session/des infos fournies par la vue
      commit('SET_USER', {
        id: webId,
        webId,
        name: session?.name || webId || 'Utilisateur connecté'
      })
    },
    async switchAccount ({ dispatch }, { webId, name = '', redirectUrl } = {}) {
      const info = await switchSolidAccount(webId, {
        name,
        redirectUrl: redirectUrl || window.location.origin
      })
      await dispatch('login', {
        webId: info.webId,
        name: name || info.name || getWebIdDisplayName(info.webId)
      })
      await dispatch('loadNeeds')
      return info
    },
    logout ({ commit }) {
      commit('SET_SOLID_SESSION', null)
      commit('SET_USER', null)
      commit('SET_ACTIVE_NEED', null)
      commit('CLEAR_DISCOVERY')
      commit('CLEAR_CARNET')
      clearProfileCache()
    },
    async loadNeeds ({ commit }) {
      commit('SET_LOADING', true)
      try {
        const sharedResult = await loadSharedNeedsFromPod()
        const sharedNeeds = sharedResult.needs.map((need, index) => ({
          ...need,
          id: need.id || `${need.author || 'anon'}-${need.date || ''}-${index}`,
          shared: true
        }))
        const personalNeeds = loadPersonalNeeds().map((need, index) => ({
          ...need,
          id: need.id || `personal-${index}`,
          shared: false
        }))
        const needs = await enrichNeeds([...personalNeeds, ...sharedNeeds])

        commit('SET_NEEDS', needs)

        try {
          commit('SET_SHARED_NEEDS_URL', await getSharedNeedsUrl())
        } catch {
          commit('SET_SHARED_NEEDS_URL', '')
        }

        commit('SET_SHARE_ERROR', '')

        // Migration de l'ancien public/needs.json vers public/needs.md.
        if (sharedResult.source === 'legacy' && sharedNeeds.length > 0) {
          await syncSharedNeeds(commit, needs)
        }
      } catch (error) {
        console.warn('Chargement des besoins impossible :', error.message)
        commit('SET_NEEDS', [])
      } finally {
        commit('SET_LOADING', false)
      }
    },
    async addNeed ({ commit, state }, need) {
      const info = getSessionInfo()
      if (!info.isLoggedIn || !info.webId) {
        throw new Error(t('loginRequired'))
      }

      const authorName = await fetchWebIdDisplayName(info.webId)
      const newNeed = {
        ...need,
        id: need.id || Date.now(),
        date: need.date || new Date().toISOString(),
        author: need.author || info.webId,
        authorName
      }

      commit('ADD_NEED', newNeed)

      if (newNeed.shared) {
        await syncSharedNeeds(commit, state.needs)
      } else {
        savePersonalNeeds(state.needs.filter((item) => !item.shared))
      }

      return newNeed
    },
    async deleteNeed ({ commit, state }, needId) {
      const wasShared = state.needs.some(
        (need) => need.id === needId && need.shared
      )
      if (state.activeNeed?.id === needId) {
        commit('SET_ACTIVE_NEED', null)
      }
      commit('DELETE_NEED', needId)

      if (wasShared) {
        await syncSharedNeeds(commit, state.needs)
      } else {
        savePersonalNeeds(state.needs.filter((item) => !item.shared))
      }
    },
    async toggleShare ({ commit, state }, need) {
      commit('TOGGLE_SHARE', need.id)
      savePersonalNeeds(state.needs.filter((item) => !item.shared))
      await syncSharedNeeds(commit, state.needs)
    },
    async reindexSharedNeeds ({ commit, state }) {
      const result = await syncSharedNeeds(commit, state.needs)
      if (!result.success) {
        throw result.error
      }
      return result
    },
    async loadCarnet ({ commit }) {
      commit('SET_CARNET_LOADING', true)
      commit('SET_CARNET_ERROR', '')
      try {
        const result = await loadSharedCarnetFromPod()
        commit('SET_CARNET_ENTRIES', result.entries)

        try {
          commit('SET_SHARED_CARNET_URL', await getSharedCarnetUrl())
        } catch {
          commit('SET_SHARED_CARNET_URL', '')
        }

        commit('SET_CARNET_SYNC', {
          count: result.entries.length,
          syncedAt: result.source === 'markdown' ? new Date().toISOString() : ''
        })
      } catch (error) {
        console.warn('Chargement du carnet impossible :', error.message)
        commit('SET_CARNET_ENTRIES', [])
      } finally {
        commit('SET_CARNET_LOADING', false)
      }
    },
    async addCarnetEntry ({ commit, state }, entry) {
      const info = getSessionInfo()
      if (!info.isLoggedIn || !info.webId) {
        throw new Error(t('loginRequired'))
      }

      const authorName = await fetchWebIdDisplayName(info.webId)
      const newEntry = {
        ...entry,
        id: entry.id || Date.now(),
        date: entry.date || new Date().toISOString(),
        author: entry.author || info.webId,
        authorName: entry.authorName || authorName
      }

      const entries = [...state.carnetEntries, newEntry]
      const result = await syncSharedCarnet(commit, entries)
      if (!result.success) throw result.error
      commit('SET_CARNET_ENTRIES', entries)
      return newEntry
    },
    async removeCarnetEntry ({ commit, state }, entryId) {
      const entries = state.carnetEntries.filter(
        (entry) => entry.id !== entryId
      )
      const result = await syncSharedCarnet(commit, entries)
      if (!result.success) throw result.error
      commit('SET_CARNET_ENTRIES', entries)
      return entries
    },
    async reindexSharedCarnet ({ commit, state }) {
      const result = await syncSharedCarnet(commit, state.carnetEntries)
      if (!result.success || result.indexed === false) {
        throw result.error || new Error(t('carnetIndexFailed', { error: '' }))
      }
      return result
    },
    async loadAuberges ({ commit }) {
      commit('SET_AUBERGES_LOADING', true)
      commit('SET_AUBERGES_ERROR', '')
      try {
        const result = await loadSharedAubergesFromPod()
        commit('SET_AUBERGES_ENTRIES', result.entries)

        try {
          commit('SET_SHARED_AUBERGES_URL', await getSharedAubergesUrl())
        } catch {
          commit('SET_SHARED_AUBERGES_URL', '')
        }

        commit('SET_AUBERGES_SYNC', {
          count: result.entries.length,
          syncedAt: result.source === 'markdown'
            ? new Date().toISOString()
            : ''
        })
      } catch (error) {
        console.warn('Chargement des auberges impossible :', error.message)
        commit('SET_AUBERGES_ENTRIES', [])
      } finally {
        commit('SET_AUBERGES_LOADING', false)
      }
    },
    async addAubergeEntry ({ commit, state }, entry) {
      const info = getSessionInfo()
      if (!info.isLoggedIn || !info.webId) {
        throw new Error(t('loginRequired'))
      }

      const authorName = await fetchWebIdDisplayName(info.webId)
      const newEntry = {
        ...entry,
        id: entry.id || Date.now(),
        date: entry.date || new Date().toISOString(),
        author: entry.author || info.webId,
        authorName: entry.authorName || authorName
      }

      const entries = [...state.aubergesEntries, newEntry]
      const result = await syncSharedAuberges(commit, entries)
      if (!result.success) throw result.error
      commit('SET_AUBERGES_ENTRIES', entries)
      return newEntry
    },
    async removeAubergeEntry ({ commit, state }, entryId) {
      const entries = state.aubergesEntries.filter(
        (entry) => entry.id !== entryId
      )
      const result = await syncSharedAuberges(commit, entries)
      if (!result.success) throw result.error
      commit('SET_AUBERGES_ENTRIES', entries)
      return entries
    },
    async reindexSharedAuberges ({ commit, state }) {
      const result = await syncSharedAuberges(commit, state.aubergesEntries)
      if (!result.success || result.indexed === false) {
        throw result.error || new Error(t('aubergesIndexFailed', { error: '' }))
      }
      return result
    },
    async loadDiscovery ({ commit, state }, { force = false } = {}) {
      if (!force && state.discoveryLoadedAt) {
        const age = Date.now() - Date.parse(state.discoveryLoadedAt)
        if (age >= 0 && age < 5 * 60 * 1000) return
      }

      const info = getSessionInfo()
      if (!info.isLoggedIn || !info.webId) {
        commit('SET_DISCOVERY_ERROR', t('loginRequired'))
        return
      }

      commit('SET_DISCOVERY_LOADING', true)
      commit('SET_DISCOVERY_ERROR', '')
      try {
        const result = await loadFriendDiscovery(info.webId)
        commit('SET_DISCOVERY', result)
      } catch (error) {
        console.warn('Chargement de la découverte impossible :', error.message)
        commit('SET_DISCOVERY_ERROR', error.message || String(error))
      } finally {
        commit('SET_DISCOVERY_LOADING', false)
      }
    }
  },
  getters: {
    isLoggedIn: (state) => !!state.user,
    user: (state) => state.user,
    userNeeds: (state) => state.needs.filter((need) => !need.shared),
    sharedNeeds: (state) => state.needs.filter((need) => need.shared),
    activeNeed: (state) => state.activeNeed,
    sharedNeedsUrl: (state) => state.sharedNeedsUrl,
    sharedNeedsSync: (state) => state.sharedNeedsSync,
    shareError: (state) => state.shareError,
    carnetEntries: (state) => state.carnetEntries,
    sharedCarnetUrl: (state) => state.sharedCarnetUrl,
    carnetSync: (state) => state.carnetSync,
    carnetError: (state) => state.carnetError,
    carnetLoading: (state) => state.carnetLoading,
    carnetView: (state) => buildCarnetView({
      needs: state.needs,
      ownSkills: state.ownSkills,
      friends: state.friends,
      entries: state.carnetEntries
    }),
    aubergesEntries: (state) => state.aubergesEntries,
    sharedAubergesUrl: (state) => state.sharedAubergesUrl,
    aubergesSync: (state) => state.aubergesSync,
    aubergesError: (state) => state.aubergesError,
    aubergesLoading: (state) => state.aubergesLoading,
    friendAuberges: (state) => state.friendAuberges,
    aubergeDirectory: (state) => buildAubergeDirectory({
      ownEntries: state.aubergesEntries,
      friendAuberges: state.friendAuberges
    }),
    friends: (state) => state.friends,
    friendNeeds: (state) => state.friendNeeds,
    friendResources: (state) => state.friendResources,
    ownSkills: (state) => state.ownSkills,
    discoveryLoadedAt: (state) => state.discoveryLoadedAt,
    discoveryLoading: (state) => state.discoveryLoading,
    discoveryError: (state) => state.discoveryError
  }
})
