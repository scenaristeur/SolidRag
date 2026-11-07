<template>
  <div class="redirect-view">
    <h2>{{ $t('redirect.title') }}</h2>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-else>{{ $t('redirect.pending') }}</p>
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
        this.error = this.$t('redirect.cancelled')
      }
    } catch (e) {
      console.error('Erreur lors du retour d\'authentification :', e)
      this.error = this.$t('redirect.error', { error: e.message || e })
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
