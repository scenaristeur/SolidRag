import { createStore } from 'vuex'

export default createStore({
  state: {
    user: null,
    solidSession: null,
    needs: [],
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
      state.needs = state.needs.filter(need => need.id !== needId)
    },
    TOGGLE_SHARE (state, needId) {
      const need = state.needs.find(n => n.id === needId)
      if (need) {
        need.shared = !need.shared
      }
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
    },
    async loadNeeds ({ commit }) {
      commit('SET_LOADING', true)
      try {
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 500))
        // In a real app, this would fetch from Solid or local storage
        const storedNeeds = localStorage.getItem('userNeeds')
        if (storedNeeds) {
          commit('SET_NEEDS', JSON.parse(storedNeeds))
        } else {
          commit('SET_NEEDS', [
            { id: 1, text: 'Rechercher des documents sur l\'IA générative', date: '2023-11-04', shared: true },
            { id: 2, text: 'Trouver des informations sur les protocoles décentralisés', date: '2023-11-03', shared: false }
          ])
        }
      } finally {
        commit('SET_LOADING', false)
      }
    },
    async addNeed ({ commit, state }, need) {
      const newNeed = { ...need }
      commit('ADD_NEED', newNeed)
      // Save to localStorage in a real app
      localStorage.setItem('userNeeds', JSON.stringify(state.needs))
      return newNeed
    },
    async deleteNeed ({ commit, state }, needId) {
      commit('DELETE_NEED', needId)
      // Update localStorage in a real app
      localStorage.setItem('userNeeds', JSON.stringify(state.needs))
    },
    async toggleShare ({ commit, state }, need) {
      commit('TOGGLE_SHARE', need.id)
      // Update localStorage in a real app
      localStorage.setItem('userNeeds', JSON.stringify(state.needs))
    }
  },
  getters: {
    isLoggedIn: (state) => !!state.user,
    user: (state) => state.user,
    userNeeds: (state) => state.needs.filter(need => !need.shared),
    sharedNeeds: (state) => state.needs.filter(need => need.shared)
  }
})
