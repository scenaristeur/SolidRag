import { createStore } from 'vuex'
import i18n from '../i18n'
import { getSessionInfo } from '../services/solid'
import { fetchWebIdDisplayName } from '../services/profile'
import { getWebIdDisplayName } from '../utils/webid'
import {
  getSharedNeedsUrl,
  loadSharedNeedsFromPod,
  saveSharedNeedsToPod,
  syncSharedNeedsToAlbert
} from '../services/needs'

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
    SET_LOADING (state, loading) {
      state.loading = loading
    }
  },
  actions: {
    async login ({ commit }, session) {
      commit('SET_SOLID_SESSION', session)
      const webId = session?.webId || session?.info?.webId
      // L'utilisateur provient de la session/des infos fournies par la vue
      commit('SET_USER', {
        id: webId,
        webId,
        name: session?.name || webId || 'Utilisateur connecté'
      })
    },
    logout ({ commit }) {
      commit('SET_SOLID_SESSION', null)
      commit('SET_USER', null)
      commit('SET_ACTIVE_NEED', null)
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
    shareError: (state) => state.shareError
  }
})
