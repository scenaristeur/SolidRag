import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import i18n, { applyDocumentMetadata } from './i18n'
import { applyTheme, resolveInitialTheme } from './utils/theme'
import { getSessionInfo, restorePreviousSession } from './services/solid'
import './assets/css/main.css'

async function bootstrap () {
  // Restaure la session Solid avant le montage des vues.
  // Sur /redirect, RedirectView finalise elle-même le flux OIDC.
  const redirectPath = `${import.meta.env.BASE_URL}redirect`
  if (window.location.pathname !== redirectPath) {
    await restorePreviousSession().catch((error) => {
      console.warn('Restauration de session impossible :', error)
    })
  }

  const info = getSessionInfo()
  if (info.isLoggedIn && info.webId) {
    await store.dispatch('login', { webId: info.webId })
  }

  applyTheme(resolveInitialTheme())
  applyDocumentMetadata()

  createApp(App)
    .use(router)
    .use(store)
    .use(i18n)
    .mount('#app')
}

bootstrap()
