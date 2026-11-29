<template>
  <div class="coherence-view">
    <div class="coherence-header">
      <div>
        <h2>{{ $t('coherence.title') }}</h2>
        <p class="hint">{{ $t('coherence.subtitle') }}</p>
      </div>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="loading"
        @click="analyze"
      >
        {{ analyzeLabel }}
      </button>
    </div>

    <div class="comparison-controls">
      <label class="compare-toggle">
        <input v-model="comparePods" type="checkbox" />
        {{ $t('coherence.comparePods') }}
      </label>
      <p class="hint">{{ $t('coherence.compareHint') }}</p>
      <div v-if="comparePods" class="account-options">
        <label
          v-for="account in comparisonCandidates"
          :key="account.webId"
          class="account-option"
        >
          <input
            v-model="selectedComparisonWebIds"
            type="checkbox"
            :value="account.webId"
          />
          <span>
            <strong>{{ account.name || account.webId }}</strong>
            <code>{{ account.webId }}</code>
          </span>
        </label>
        <p v-if="comparisonCandidates.length === 0" class="hint">
          {{ $t('coherence.noAccounts') }}
        </p>
      </div>
    </div>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('coherence.loginRequired') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('needs.login') }}</router-link>
    </div>

    <template v-else>
      <div v-if="loading" class="progress" role="status">
        <div class="progress-track">
          <div class="progress-bar" :style="{ width: progressPercent + '%' }"></div>
        </div>
        <p class="hint">
          {{ $t('coherence.progress', { current: progressCurrent, total: progressTotal }) }}
        </p>
      </div>

      <p v-if="error" class="error">{{ error }}</p>

      <template v-if="analysis">
        <div class="summary-grid">
          <div class="summary-card">
            <strong>{{ counts.files }}</strong>
            <span>{{ $t('coherence.summary.files') }}</span>
          </div>
          <div class="summary-card warn">
            <strong>{{ counts.duplicates }}</strong>
            <span>{{ $t('coherence.summary.duplicates') }}</span>
          </div>
          <div class="summary-card warn">
            <strong>{{ counts.similar }}</strong>
            <span>{{ $t('coherence.summary.similar') }}</span>
          </div>
          <div class="summary-card missing">
            <strong>{{ counts.sameName }}</strong>
            <span>{{ $t('coherence.summary.sameName') }}</span>
          </div>
        </div>

        <h3 class="section-title">{{ $t('coherence.suggestions.title') }}</h3>
        <p v-if="analysis.suggestions.length === 0" class="empty-state">
          {{ $t('coherence.empty') }}
        </p>

        <ul v-else class="suggestion-list">
          <li
            v-for="(suggestion, index) in analysis.suggestions"
            :key="index"
            class="coherence-card"
          >
            <header class="coherence-card-header">
              <span class="badge" :class="typeClass(suggestion.type)">
                {{ typeLabel(suggestion.type) }}
              </span>
              <span class="score">{{ formatScore(suggestion.score) }}</span>
            </header>

            <p class="reason">{{ reasonLabel(suggestion.reason) }}</p>

            <ul class="file-pair">
              <li v-for="file in suggestion.files" :key="file.url">
                <div class="file-info">
                  <strong>{{ file.title || file.name }}</strong>
                  <span class="file-path">{{ file.name }} — {{ file.containerUrl }}</span>
                  <p v-if="file.sourceName" class="source-pod">
                    {{ $t('coherence.sourcePod', { name: file.sourceName }) }}
                  </p>
                  <p v-if="file.snippet" class="snippet">{{ file.snippet }}</p>
                </div>
                <button
                  type="button"
                  class="btn btn-sm btn-outline"
                  @click="openFile(file)"
                >
                  {{ $t('coherence.open') }}
                </button>
              </li>
            </ul>

            <p class="hint">{{ $t('coherence.hint') }}</p>
          </li>
        </ul>
      </template>

      <div v-else-if="!loading && !error" class="empty-state">
        {{ $t('coherence.intro') }}
      </div>
    </template>

    <DocumentViewer
      :open="viewer.open"
      :title="viewer.title"
      :url="viewer.url"
      :content="viewer.content"
      :loading="viewer.loading"
      :error="viewer.error"
      @close="closeViewer"
    />
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { analyzeAccounts, analyzePod } from '../services/coherence'
import { isMockMode, MOCK_ACCOUNTS, readFileInPod } from '../services/solid'
import { getSavedAccounts } from '../services/accounts'
import { buildAccountCandidates, resolveComparisonAccounts } from '../services/multiPod'
import { parseDocumentMarkdown } from '../services/document'
import { getUserFacingError } from '../utils/errors'
import DocumentViewer from '../components/DocumentViewer.vue'

export default {
  name: 'CoherenceView',
  components: {
    DocumentViewer
  },
  data () {
    return {
      analysis: null,
      loading: false,
      error: '',
      comparePods: false,
      selectedComparisonWebIds: [],
      progressCurrent: 0,
      progressTotal: 0,
      viewer: {
        open: false,
        title: '',
        url: '',
        content: '',
        loading: false,
        error: ''
      }
    }
  },
  computed: {
    ...mapGetters(['isLoggedIn', 'user', 'friends']),
    analyzeLabel () {
      if (this.loading) return this.$t('coherence.analyzing')
      return this.comparePods
        ? this.$t('coherence.analyzePods')
        : this.$t('coherence.analyze')
    },
    comparisonCandidates () {
      return buildAccountCandidates({
        currentWebId: this.user?.webId || '',
        fixedAccounts: isMockMode() ? MOCK_ACCOUNTS : [],
        savedAccounts: getSavedAccounts(),
        friends: this.friends || []
      })
    },
    counts () {
      return this.analysis?.counts || {
        files: 0,
        duplicates: 0,
        similar: 0,
        sameName: 0
      }
    },
    progressPercent () {
      if (!this.progressTotal) return 0
      return Math.round((this.progressCurrent / this.progressTotal) * 100)
    }
  },
  watch: {
    comparePods () {
      this.analysis = null
      this.error = ''
      this.syncComparisonSelection()
    },
    'user.webId' () {
      this.syncComparisonSelection()
    },
    friends () {
      this.syncComparisonSelection()
    }
  },
  mounted () {
    this.syncComparisonSelection()
  },
  methods: {
    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },
    syncComparisonSelection () {
      const candidates = this.comparisonCandidates
      const valid = new Set(candidates.map((account) => account.webId))

      if (this.selectedComparisonWebIds.length === 0) {
        this.selectedComparisonWebIds = [...valid]
        return
      }

      this.selectedComparisonWebIds = this.selectedComparisonWebIds.filter(
        (webId) => valid.has(webId)
      )
    },
    async analyze () {
      this.loading = true
      this.error = ''
      this.progressCurrent = 0
      this.progressTotal = 0

      try {
        const onProgress = ({ current, total }) => {
          this.progressCurrent = current
          this.progressTotal = total
        }

        if (!this.comparePods) {
          this.analysis = await analyzePod({ onProgress })
          return
        }

        const selected = new Set(this.selectedComparisonWebIds)
        const candidates = this.comparisonCandidates.filter(
          (account) => selected.has(account.webId)
        )
        const accounts = await resolveComparisonAccounts(candidates)

        if (accounts.length === 0) {
          throw new Error(this.$t('coherence.noAccounts'))
        }

        this.analysis = await analyzeAccounts({ accounts, onProgress })
      } catch (error) {
        console.error('Analyse de cohérence impossible :', error)
        this.error = this.$t('coherence.loadError', {
          error: this.friendlyError(error)
        })
      } finally {
        this.loading = false
      }
    },
    async openFile (file) {
      this.viewer = {
        open: true,
        title: file.title || file.name,
        url: file.url,
        content: '',
        loading: true,
        error: ''
      }

      try {
        const content = file.publicRead
          ? await readFileInPod(file.url, { public: true })
          : await readFileInPod(file.url)
        const { frontmatter, body } = parseDocumentMarkdown(content)
        this.viewer = {
          open: true,
          title: frontmatter.name || file.title || file.name,
          url: file.url,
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
    closeViewer () {
      this.viewer = {
        open: false,
        title: '',
        url: '',
        content: '',
        loading: false,
        error: ''
      }
    },
    typeLabel (type) {
      return this.$t(`coherence.type.${type}`)
    },
    typeClass (type) {
      return `badge-${type}`
    },
    reasonLabel (reason) {
      return this.$t(`coherence.reason.${reason}`)
    },
    formatScore (score) {
      return `${Math.round(Number(score) * 100)} %`
    }
  }
}
</script>

<style scoped>
.coherence-view {
  max-width: 960px;
  margin: 0 auto;
}

.coherence-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.coherence-header h2 {
  margin: 0 0 0.25rem;
}

.comparison-controls {
  margin: 1rem 0;
  padding: 0.75rem 1rem;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  background: #f8f9fa;
}

.comparison-controls .hint {
  margin: 0.35rem 0 0;
}

.compare-toggle,
.account-option {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}

.account-options {
  display: grid;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.account-option span {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}

.account-option code {
  font-size: 0.75rem;
  color: #6c757d;
}

.source-pod {
  margin: 0.25rem 0;
  font-size: 0.8rem;
  color: #1976D2;
  font-weight: 600;
}

.login-notice {
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
  margin: 2rem 0;
}

.progress {
  margin: 1rem 0;
}

.progress-track {
  width: 100%;
  height: 0.6rem;
  background: #e0e0e0;
  border-radius: 999px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: #1976D2;
  transition: width 0.2s ease;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 1.5rem 0;
}

.summary-card {
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 10px;
  padding: 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.summary-card strong {
  font-size: 1.5rem;
}

.summary-card span {
  color: #6c757d;
  font-size: 0.8rem;
}

.summary-card.warn {
  border-left: 4px solid #ef6c00;
}

.summary-card.missing {
  border-left: 4px solid #c62828;
}

.section-title {
  margin: 1.5rem 0 0.5rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #607d8b;
}

.suggestion-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.coherence-card {
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 10px;
  padding: 0.9rem;
}

.coherence-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.badge {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: bold;
}

.badge-duplicate {
  background: #ffebee;
  color: #c62828;
}

.badge-similar {
  background: #fff3e0;
  color: #e65100;
}

.badge-same-name {
  background: #e3f2fd;
  color: #1565C0;
}

.score {
  color: #6c757d;
  font-size: 0.8rem;
  font-weight: bold;
}

.reason {
  margin: 0.4rem 0 0.6rem;
  font-size: 0.85rem;
  color: #455a64;
}

.file-pair {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}

.file-pair li {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  background: #f8f9fa;
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
}

.file-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.file-path {
  font-size: 0.75rem;
  color: #6c757d;
  overflow-wrap: anywhere;
}

.snippet {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: #455a64;
  overflow-wrap: anywhere;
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

[data-theme="dark"] .summary-card,
[data-theme="dark"] .coherence-card,
[data-theme="dark"] .comparison-controls,
[data-theme="dark"] .file-pair li {
  background: #1e1e1e;
  border-color: #3a3a3a;
  color: #e6e6e6;
}

[data-theme="dark"] .summary-card span,
[data-theme="dark"] .file-path,
[data-theme="dark"] .snippet,
[data-theme="dark"] .account-option code {
  color: #a8a8a8;
}

[data-theme="dark"] .source-pod {
  color: #90caf9;
}

[data-theme="dark"] .progress-track {
  background: #3a3a3a;
}

[data-theme="dark"] .empty-state {
  background: #262626;
  color: #a8a8a8;
}

@media (min-width: 720px) {
  .summary-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
