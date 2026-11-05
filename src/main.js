import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import { getSessionInfo, restorePreviousSession } from './services/solid'
import './assets/css/main.css'

async function bootstrap () {
  // Restaure la session Solid avant le montage des vues.
  // Sur /redirect, RedirectView finalise elle-même le flux OIDC.
  if (window.location.pathname !== '/redirect') {
    await restorePreviousSession().catch((error) => {
      console.warn('Restauration de session impossible :', error)
    })
  }

  const info = getSessionInfo()
  if (info.isLoggedIn && info.webId) {
    await store.dispatch('login', { webId: info.webId })
  }

  createApp(App)
    .use(router)
    .use(store)
    .mount('#app')
}

bootstrap()
