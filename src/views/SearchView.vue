<template>
  <div class="search-view">
    <h2>{{ $t('search.title') }}</h2>
    <p class="hint">{{ $t('search.subtitle') }}</p>

    <form class="search-form" @submit.prevent="runSearch">
      <input
        v-model="query"
        type="search"
        :placeholder="$t('search.placeholder')"
        :aria-label="$t('search.placeholder')"
      />
      <button type="submit" class="btn btn-primary" :disabled="loading || !query.trim()">
        {{ $t('search.submit') }}
      </button>
    </form>

    <div v-if="history.length > 0" class="history">
      <span class="history-label">{{ $t('search.history') }}</span>
      <button
        v-for="item in history"
        :key="item"
        type="button"
        class="history-chip"
        @click="useHistory(item)"
      >
        {{ item }}
      </button>
      <button type="button" class="history-clear" @click="clearHistory">
        {{ $t('search.clearHistory') }}
      </button>
    </div>

    <p v-if="!isLoggedIn" class="hint login-hint">
      {{ $t('search.loginHint') }}
    </p>

    <p v-if="loading" class="hint">{{ $t('common.loading') }}</p>
    <p v-else-if="error" class="error">{{ error }}</p>

    <template v-else-if="hasSearched">
      <p v-if="isEmpty" class="empty-state">{{ $t('search.noResults') }}</p>

      <section v-if="results.files.length > 0" class="result-section">
        <h3 class="section-title">
          {{ $t('search.filesTitle', { count: results.files.length }) }}
        </h3>
        <ul class="result-list">
          <li v-for="file in results.files" :key="file.url" class="result-card">
            <div class="result-main">
              <strong>{{ file.name }}</strong>
              <span class="result-path">{{ file.containerUrl }}</span>
              <span v-if="file.modified" class="result-meta">
                {{ formatDate(file.modified) }}
              </span>
            </div>
            <button type="button" class="btn btn-sm btn-outline" @click="openFile(file)">
              {{ $t('search.view') }}
            </button>
          </li>
        </ul>
      </section>

      <section v-if="results.documents.length > 0" class="result-section">
        <h3 class="section-title">
          {{ $t('search.contentTitle', { count: results.documents.length }) }}
        </h3>
        <ul class="result-list">
          <li
            v-for="document in results.documents"
            :key="document.uri"
            class="result-card"
          >
            <div class="result-main">
              <strong>{{ document.title }}</strong>
              <a
                v-if="document.author"
                :href="profileUrl(document.author)"
                target="_blank"
                rel="noopener noreferrer"
                class="result-author"
              >{{ authorName(document.author) }}</a>
              <p class="result-snippet">{{ document.snippet }}</p>
            </div>
            <div class="result-actions">
              <button type="button" class="btn btn-sm btn-outline" @click="openDocument(document)">
                {{ $t('search.view') }}
              </button>
              <button
                v-if="document.author"
                type="button"
                class="btn btn-sm btn-primary"
                @click="contactDocument(document)"
              >
                {{ $t('search.contact') }}
              </button>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <DocumentViewer
      :open="viewer.open"
      :title="viewer.title"
      :url="viewer.url"
      :author="viewer.author"
      :content="viewer.content"
      :loading="viewer.loading"
      :error="viewer.error"
      show-actions
      :allowed-actions="viewerActions"
      @close="closeViewer"
      @action="handleViewerAction"
    />

    <ContactDialog
      :open="showContactDialog"
      :recipient="contactTarget"
      :resource-url="contactResource.url"
      :resource-title="contactResource.title"
      @close="showContactDialog = false"
    />
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { searchAll } from '../services/search'
import { readFileInPod } from '../services/solid'
import { parseDocumentMarkdown } from '../services/document'
import { getUserFacingError } from '../utils/errors'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'
import DocumentViewer from '../components/DocumentViewer.vue'
import ContactDialog from '../components/ContactDialog.vue'

const HISTORY_KEY = 'solid-search-history'

export default {
  name: 'SearchView',
  components: {
    DocumentViewer,
    ContactDialog
  },
  data () {
    return {
      query: '',
      results: {
        files: [],
        documents: []
      },
      loading: false,
      error: '',
      hasSearched: false,
      history: [],
      viewer: {
        open: false,
        title: '',
        url: '',
        author: '',
        content: '',
        loading: false,
        error: ''
      },
      showContactDialog: false,
      contactTarget: {
        webId: '',
        name: ''
      },
      contactResource: {
        url: '',
        title: ''
      }
    }
  },
  computed: {
    ...mapGetters(['isLoggedIn']),
    isEmpty () {
      return this.results.files.length === 0 && this.results.documents.length === 0
    },
    // Depuis le visualiseur d'un document, « publier » et « réfléchir »
    // appartiennent au flux personnel : on ne les propose pas sur la ressource
    // de quelqu'un d'autre.
    viewerActions () {
      return ['discuss', 'learnFrom', 'exploreTopic', 'brainstorm']
    }
  },
  mounted () {
    this.loadHistory()
    const initial = this.$route.query.q
    if (typeof initial === 'string' && initial.trim()) {
      this.query = initial
      this.runSearch()
    }
  },
  methods: {
    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },
    loadHistory () {
      try {
        const stored = localStorage.getItem(HISTORY_KEY)
        this.history = stored ? JSON.parse(stored) : []
        if (!Array.isArray(this.history)) this.history = []
      } catch {
        this.history = []
      }
    },
    saveHistory (value) {
      this.history = [
        value,
        ...this.history.filter((item) => item !== value)
      ].slice(0, 8)

      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history))
      } catch {
        // localStorage indisponible.
      }
    },
    clearHistory () {
      this.history = []
      try {
        localStorage.removeItem(HISTORY_KEY)
      } catch {
        // localStorage indisponible.
      }
    },
    useHistory (value) {
      this.query = value
      this.runSearch()
    },
    async runSearch () {
      const value = this.query.trim()
      if (!value) return

      this.loading = true
      this.error = ''
      this.hasSearched = true

      try {
        this.results = await searchAll(value)
        this.saveHistory(value)
      } catch (error) {
        console.error('Recherche impossible :', error)
        this.error = this.$t('search.loadError', {
          error: this.friendlyError(error)
        })
      } finally {
        this.loading = false
      }
    },
    isTextResource (name) {
      return /\.(md|markdown|txt|html?|json|jsonld|ttl|csv)$/i.test(name)
    },
    async openFile (file) {
      const text = this.isTextResource(file.name)
      this.viewer = {
        open: true,
        title: file.name,
        url: file.url,
        author: '',
        content: '',
        loading: text,
        error: ''
      }

      if (!text) return

      try {
        const content = await readFileInPod(file.url)
        const { frontmatter, body } = parseDocumentMarkdown(content)
        this.viewer = {
          open: true,
          title: frontmatter.name || file.name,
          url: file.url,
          author: frontmatter.author || frontmatter.from || '',
          content: body.trim(),
          loading: false,
          error: ''
        }
      } catch (error) {
        this.viewer = {
          ...this.viewer,
          loading: false,
          error: this.$t('viewer.loadError', {
            error: this.friendlyError(error)
          })
        }
      }
    },
    openDocument (document) {
      this.viewer = {
        open: true,
        title: document.title,
        url: document.uri,
        author: document.author || '',
        content: document.body,
        loading: false,
        error: ''
      }
    },
    closeViewer () {
      this.viewer = {
        open: false,
        title: '',
        url: '',
        author: '',
        content: '',
        loading: false,
        error: ''
      }
    },
    handleViewerAction ({ id, context }) {
      const author = context.resource?.author || ''
      const notion = this.viewer.title || this.viewer.url

      if (id === 'discuss' && author) {
        this.contactDocument({
          author,
          uri: this.viewer.url,
          title: this.viewer.title
        })
        return
      }

      if (id === 'learnFrom') {
        this.closeViewer()
        this.$router.push({ path: '/discover', query: { notion } })
        return
      }

      if (id === 'brainstorm') {
        this.closeViewer()
        this.$router.push({
          path: '/chat',
          query: { topicUrl: this.viewer.url, topic: this.viewer.title }
        })
        return
      }

      if (id === 'exploreTopic') {
        this.query = notion
        this.closeViewer()
        this.runSearch()
      }
    },
    contactDocument (document) {
      this.contactTarget = {
        webId: document.author,
        name: this.authorName(document.author)
      }
      this.contactResource = {
        url: document.uri,
        title: document.title
      }
      this.showContactDialog = true
    },
    authorName (webId) {
      return getWebIdDisplayName(webId)
    },
    profileUrl (webId) {
      return getWebIdProfileUrl(webId)
    },
    formatDate (value) {
      if (!value) return ''
      return new Date(value).toLocaleString(this.$i18n.locale, {
        dateStyle: 'short',
        timeStyle: 'short'
      })
    }
  }
}
</script>

<style scoped>
.search-view {
  max-width: 900px;
  margin: 0 auto;
}

.search-form {
  display: flex;
  gap: 0.5rem;
  margin: 1rem 0;
}

.search-form input {
  flex: 1;
  min-height: 2.75rem;
  padding: 0.6rem 0.8rem;
  border: 1px solid #cfd8dc;
  border-radius: 10px;
  font: inherit;
}

.history {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 1rem;
}

.history-label {
  font-size: 0.8rem;
  color: #6c757d;
  font-weight: bold;
}

.history-chip {
  border: 1px solid #cfd8dc;
  border-radius: 999px;
  background: #f8f9fa;
  color: #455a64;
  padding: 0.25rem 0.6rem;
  font: inherit;
  font-size: 0.8rem;
  cursor: pointer;
}

.history-chip:hover,
.history-chip:focus-visible {
  background: #e3f2fd;
}

.history-clear {
  border: none;
  background: transparent;
  color: #c62828;
  font: inherit;
  font-size: 0.8rem;
  cursor: pointer;
  text-decoration: underline;
}

.login-hint {
  margin-bottom: 1rem;
}

.result-section {
  margin-top: 1.5rem;
}

.section-title {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #607d8b;
}

.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.6rem;
}

.result-card {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 10px;
  padding: 0.75rem;
}

.result-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.result-path,
.result-meta,
.result-author {
  font-size: 0.78rem;
  color: #6c757d;
  overflow-wrap: anywhere;
}

.result-author {
  color: #1976D2;
}

.result-snippet {
  margin: 0.2rem 0 0;
  font-size: 0.85rem;
  color: #455a64;
  overflow-wrap: anywhere;
}

.result-actions {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #6c757d;
  background: #f8f9fa;
  border-radius: 8px;
}

.error {
  color: #c62828;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-weight: bold;
}

.btn-primary {
  background-color: #1976D2;
  color: white;
}

.btn-outline {
  background-color: transparent;
  color: #1976D2;
  border: 1px solid #1976D2;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.8rem;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

[data-theme="dark"] .result-card {
  background: #1e1e1e;
  border-color: #3a3a3a;
  color: #e6e6e6;
}

[data-theme="dark"] .result-path,
[data-theme="dark"] .result-meta,
[data-theme="dark"] .result-snippet {
  color: #a8a8a8;
}

[data-theme="dark"] .empty-state {
  background: #262626;
  color: #a8a8a8;
}

@media (max-width: 640px) {
  .search-form {
    flex-direction: column;
  }

  .result-card {
    flex-direction: column;
  }

  .result-actions {
    flex-direction: row;
    flex-wrap: wrap;
  }
}
</style>
