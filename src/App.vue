<template>
  <div id="app">
    <a class="skip-link" href="#main-content">{{ $t('app.skipToContent') }}</a>

    <header class="app-header">
      <h1>Solid-Albert Bridge</h1>
      <nav :aria-label="$t('app.nav.label')">
        <router-link to="/">{{ $t('app.nav.home') }}</router-link>
        <router-link to="/pod">{{ $t('app.nav.pod') }}</router-link>
        <router-link to="/chat">{{ $t('app.nav.chat') }}</router-link>
        <router-link to="/needs">{{ $t('app.nav.needs') }}</router-link>
        <router-link to="/inbox" class="nav-inbox">
          {{ $t('app.nav.inbox') }}
          <span
            v-if="inboxUnread > 0"
            class="nav-badge"
            :aria-label="$t('app.nav.unread', { count: inboxUnread })"
          >{{ inboxUnread }}</span>
        </router-link>
        <router-link to="/index">{{ $t('app.nav.index') }}</router-link>
        <router-link to="/coherence">{{ $t('app.nav.coherence') }}</router-link>
        <router-link to="/search">{{ $t('app.nav.search') }}</router-link>
        <router-link to="/discover">{{ $t('app.nav.discover') }}</router-link>
        <router-link to="/carnet">{{ $t('app.nav.carnet') }}</router-link>
        <router-link to="/auberges">{{ $t('app.nav.auberges') }}</router-link>
      </nav>

      <div class="language-switcher">
        <label for="localeSelect" class="language-label">{{ $t('app.language') }}</label>
        <select
          id="localeSelect"
          :value="$i18n.locale"
          :aria-label="$t('app.language')"
          @change="changeLocale"
        >
          <option
            v-for="option in localeOptions"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </option>
        </select>

        <button
          type="button"
          class="action-launcher"
          data-testid="command-palette-open"
          :aria-label="$t('actions.title')"
          :title="$t('actions.title')"
          @click="paletteOpen = true"
        >
          <span aria-hidden="true">✨</span>
          <span class="action-launcher-label">{{ $t('actions.title') }}</span>
        </button>

        <button
          type="button"
          class="theme-toggle"
          :aria-label="$t('app.themeToggle')"
          :title="$t('app.themeToggle')"
          @click="toggleTheme"
        >
          <span aria-hidden="true">{{ theme === 'dark' ? '☀️' : '🌙' }}</span>
        </button>
      </div>
    </header>

    <main id="main-content" class="app-main" tabindex="-1">
      <router-view />
    </main>

    <footer class="app-footer">
      <p>{{ $t('app.footer') }}</p>
    </footer>

    <AppToasts />
    <ConfirmDialog />
    <CommandPalette
      :open="paletteOpen"
      @close="paletteOpen = false"
      @select="runVerb"
    />
  </div>
</template>

<script>
import AppToasts from './components/AppToasts.vue'
import CommandPalette from './components/CommandPalette.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import { actionRoute } from './actions'
import {
  applyDocumentMetadata,
  LOCALE_LABELS,
  persistLocale,
  SUPPORTED_LOCALES
} from './i18n'
import { applyTheme, resolveInitialTheme } from './utils/theme'
import { mapGetters } from 'vuex'
import { inboxState, refreshInboxUnread } from './services/inboxState'
import { notifyInfo } from './services/notifications'

export default {
  name: 'App',
  components: {
    AppToasts,
    CommandPalette,
    ConfirmDialog
  },
  data () {
    return {
      localeOptions: SUPPORTED_LOCALES.map((value) => ({
        value,
        label: LOCALE_LABELS[value]
      })),
      theme: resolveInitialTheme(),
      paletteOpen: false,
      inboxTimer: null,
      inboxInitialized: false
    }
  },
  computed: {
    ...mapGetters(['isLoggedIn']),
    inboxUnread () {
      return inboxState.unread
    }
  },
  watch: {
    isLoggedIn (loggedIn) {
      if (loggedIn) refreshInboxUnread()
    },
    inboxUnread (value, oldValue) {
      if (this.inboxInitialized && value > oldValue) {
        notifyInfo(this.$t('app.nav.unread', { count: value }))
      }
      if (value > 0 || this.inboxInitialized) {
        this.inboxInitialized = true
      }
    }
  },
  mounted () {
    if (this.isLoggedIn) refreshInboxUnread()
    this.inboxTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && this.isLoggedIn) {
        refreshInboxUnread()
      }
    }, 30000)
  },
  beforeUnmount () {
    if (this.inboxTimer) clearInterval(this.inboxTimer)
  },
  methods: {
    changeLocale (event) {
      const locale = event.target.value
      this.$i18n.locale = locale
      persistLocale(locale)
      applyDocumentMetadata()
    },
    toggleTheme () {
      this.theme = this.theme === 'dark' ? 'light' : 'dark'
      applyTheme(this.theme)
    },
    runVerb (id) {
      this.paletteOpen = false
      this.$router.push(actionRoute(id))
    }
  }
}
</script>

<style scoped>
.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  z-index: 3000;
  background: #ffffff;
  color: #1976D2;
  padding: 0.75rem 1rem;
  border-radius: 0 0 6px 0;
  font-weight: bold;
}

.skip-link:focus {
  left: 0;
}

.app-header {
  background-color: #1976D2;
  color: white;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.app-header h1 {
  margin: 0;
  font-size: 1.4rem;
}

.app-header nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.app-header nav a {
  color: white;
  padding: 0.35rem 0.6rem;
  border-radius: 4px;
  text-decoration: none;
}

.app-header nav a:hover,
.app-header nav a:focus-visible {
  background: rgba(255, 255, 255, 0.16);
  text-decoration: underline;
}

.app-header nav a.router-link-active {
  background: rgba(255, 255, 255, 0.22);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.language-switcher {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.language-label {
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.language-switcher select {
  padding: 0.3rem 0.4rem;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.12);
  color: white;
  font: inherit;
}

.language-switcher select option {
  color: #263238;
}

.nav-inbox {
  position: relative;
}

.nav-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.1rem;
  height: 1.1rem;
  margin-left: 0.3rem;
  padding: 0 0.25rem;
  border-radius: 999px;
  background: #ff5252;
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: bold;
  line-height: 1;
  vertical-align: middle;
}

.action-launcher {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  border: 1px solid rgba(255, 255, 255, 0.7);
  background: rgba(255, 255, 255, 0.18);
  color: white;
  border-radius: 999px;
  padding: 0.4rem 0.7rem;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.2;
}

.action-launcher-label {
  white-space: nowrap;
}

.action-launcher:hover,
.action-launcher:focus-visible {
  background: rgba(255, 255, 255, 0.3);
}

@media (max-width: 700px) {
  .action-launcher-label {
    display: none;
  }
}

.theme-toggle {
  border: 1px solid rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.12);
  color: white;
  border-radius: 4px;
  padding: 0.3rem 0.45rem;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
}

.theme-toggle:hover,
.theme-toggle:focus-visible {
  background: rgba(255, 255, 255, 0.24);
}

.app-main {
  min-height: calc(100vh - 120px);
  padding: 2rem;
  outline: none;
}

.app-main:focus-visible {
  outline: 2px solid #1976D2;
  outline-offset: -2px;
}

.app-footer {
  background-color: #f5f5f5;
  text-align: center;
  padding: 1rem;
  border-top: 1px solid #ddd;
}

@media (max-width: 640px) {
  .app-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .app-main {
    padding: 1rem;
  }
}
</style>
