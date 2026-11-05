<template>
  <div class="redirect-view">
    <h2>Connexion en cours…</h2>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-else>Finalisation de l'authentification Solid, veuillez patienter.</p>
  </div>
</template>

<script>
import { handleRedirect } from '../services/solid'
import { mapActions } from 'vuex'

export default {
  name: 'RedirectView',
  data () {
    return { error: '' }
  },
  async mounted () {
    try {
      const info = await handleRedirect()
      if (info.isLoggedIn && info.webId) {
        await this.login({ webId: info.webId })
        this.$router.replace('/pod')
      } else {
        this.error = 'Authentification annulée ou non reconnue.'
      }
    } catch (e) {
      console.error('Erreur lors du retour d\'authentification :', e)
      this.error = 'Échec de l\'authentification Solid : ' + (e.message || e)
    }
  },
  methods: {
    ...mapActions(['login'])
  }
}
</script>

<style scoped>
.redirect-view {
  max-width: 600px;
  margin: 3rem auto;
  text-align: center;
}
.error {
  color: #c62828;
}
</style>
