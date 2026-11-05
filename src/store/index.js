import { createStore } from 'vuex'
import { getSessionInfo } from '../services/solid'
import { fetchWebIdDisplayName } from '../services/profile'
import { getWebIdDisplayName } from '../utils/webid'
import {
  getSharedNeedsUrl,
  loadNeedsFromPod,
  saveNeedsToPod,
  saveSharedNeedsToPod,
  syncSharedNeedsToAlbert
} from '../services/needs'

const ACTIVE_NEED_KEY = 'solid-active-need'

function loadActiveNeed () {
  try {
    const stored = localStorage.getItem(ACTIVE_NEED_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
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
  let url = ''

  try {
    url = await saveSharedNeedsToPod(sharedNeeds)
    commit('SET_SHARED_NEEDS_URL', url)
  } catch (error) {
    console.warn('Publication des besoins partagés impossible :', error.message)
    commit(
      'SET_SHARE_ERROR',
      `Publication publique impossible : ${error.message || error}`
    )
    return
  }

  try {
    await syncSharedNeedsToAlbert(sharedNeeds, url)
    commit('SET_SHARE_ERROR', '')
  } catch (error) {
    console.warn('Indexation Albert des besoins impossible :', error.message)
    commit(
      'SET_SHARE_ERROR',
      `Indexation Albert impossible : ${error.message || error}`
    )
  }
}

export default createStore({
  state: {
    user: null,
    solidSession: null,
    needs: [],
    activeNeed: loadActiveNeed(),
    sharedNeedsUrl: '',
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
        const needs = await enrichNeeds(await loadNeedsFromPod())
        commit('SET_NEEDS', needs)
        try {
          commit('SET_SHARED_NEEDS_URL', await getSharedNeedsUrl())
        } catch {
          commit('SET_SHARED_NEEDS_URL', '')
        }
        commit('SET_SHARE_ERROR', '')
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
        throw new Error('Connectez-vous à votre Pod pour enregistrer un besoin.')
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
      await saveNeedsToPod(state.needs)
      if (newNeed.shared) {
        await syncSharedNeeds(commit, state.needs)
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
      await saveNeedsToPod(state.needs)
      if (wasShared) {
        await syncSharedNeeds(commit, state.needs)
      }
    },
    async toggleShare ({ commit, state }, need) {
      commit('TOGGLE_SHARE', need.id)
      await saveNeedsToPod(state.needs)
      await syncSharedNeeds(commit, state.needs)
    },
    async reindexSharedNeeds ({ commit, state }) {
      const sharedNeeds = state.needs.filter((need) => need.shared)
      let url = state.sharedNeedsUrl

      if (!url) {
        try {
          url = await getSharedNeedsUrl()
          commit('SET_SHARED_NEEDS_URL', url)
        } catch (error) {
          throw new Error(
            `URL des besoins partagés indisponible : ${error.message || error}`
          )
        }
      }

      await syncSharedNeedsToAlbert(sharedNeeds, url)
      commit('SET_SHARE_ERROR', '')
    }
  },
  getters: {
    isLoggedIn: (state) => !!state.user,
    user: (state) => state.user,
    userNeeds: (state) => state.needs.filter((need) => !need.shared),
    sharedNeeds: (state) => state.needs.filter((need) => need.shared),
    activeNeed: (state) => state.activeNeed,
    sharedNeedsUrl: (state) => state.sharedNeedsUrl,
    shareError: (state) => state.shareError
  }
})
