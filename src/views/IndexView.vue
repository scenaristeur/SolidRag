<template>
  <div class="index-view">
    <div class="index-header">
      <div>
        <h2>{{ $t('index.title') }}</h2>
        <p class="hint">{{ $t('index.subtitle') }}</p>
      </div>
      <div class="index-actions">
        <button
          type="button"
          class="btn btn-outline"
          :disabled="loading || reindexing"
          @click="loadStatus"
        >
          {{ $t('index.refresh') }}
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="loading || reindexing"
          @click="reindexAll"
        >
          {{ reindexing ? $t('index.reindexing') : $t('index.reindexAll') }}
        </button>
      </div>
    </div>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('index.loginRequired') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('needs.login') }}</router-link>
    </div>

    <template v-else>
      <p v-if="loading" class="hint">{{ $t('common.loading') }}</p>
      <p v-else-if="error" class="error">{{ error }}</p>

      <template v-else>
        <div class="summary-grid">
          <div class="summary-card">
            <strong>{{ counts.total }}</strong>
            <span>{{ $t('index.summary.total') }}</span>
          </div>
          <div class="summary-card ok">
            <strong>{{ counts.upToDate }}</strong>
            <span>{{ $t('index.summary.upToDate') }}</span>
          </div>
          <div class="summary-card warn">
            <strong>{{ counts.outdated }}</strong>
            <span>{{ $t('index.summary.outdated') }}</span>
          </div>
          <div class="summary-card missing">
            <strong>{{ counts.missing }}</strong>
            <span>{{ $t('index.summary.missing') }}</span>
          </div>
        </div>

        <div class="index-tools">
          <label class="deep-check">
            <input
              v-model="deepCheck"
              type="checkbox"
              :disabled="loading || reindexing"
              @change="loadStatus"
            />
            {{ $t('index.deepCheck') }}
          </label>

          <div class="folder-reindex">
            <select
              v-model="selectedFolder"
              :aria-label="$t('index.folder.label')"
              :disabled="loading || reindexing"
            >
              <option value="">{{ $t('index.folder.choose') }}</option>
              <option
                v-for="folder in folders"
                :key="folder.url"
                :value="folder.url"
              >{{ folder.label }}</option>
            </select>
            <button
              type="button"
              class="btn btn-sm btn-outline"
              :disabled="!selectedFolder || loading || reindexing"
              @click="reindexFolder"
            >
              {{ $t('index.reindexFolder') }}
            </button>
          </div>
        </div>

        <div v-if="reindexing" class="progress" role="status">
          <div class="progress-track">
            <div class="progress-bar" :style="{ width: progressPercent + '%' }"></div>
          </div>
          <p class="hint">
            {{ $t('index.progress', { current: progressCurrent, total: progressTotal }) }}
          </p>
        </div>

        <p v-if="lastRun" class="hint">
          {{ $t('index.lastRun', { date: formatDate(lastRun) }) }}
        </p>

        <h3 class="section-title">{{ $t('index.files.title') }}</h3>
        <p v-if="status.files.length === 0" class="empty-state">
          {{ $t('index.empty') }}
        </p>

        <ul v-else class="file-list">
          <li v-for="file in status.files" :key="file.url" class="file-row">
            <div class="file-main">
              <span class="file-name">{{ file.name }}</span>
              <span class="file-path">{{ file.containerUrl }}</span>
              <span class="file-meta">
                <span v-if="file.modified">
                  {{ $t('index.file.podModified', { date: formatDate(file.modified) }) }}
                </span>
                <span v-if="file.albertCreated">
                  {{ $t('index.file.albertCreated', { date: formatDate(file.albertCreated * 1000) }) }}
                </span>
                <span v-if="file.expectedName !== file.name">
                  {{ $t('index.file.indexedAs', { name: file.expectedName }) }}
                </span>
                <span
                  v-if="file.reason && file.reason !== 'in-sync'"
                  class="file-reason"
                >
                  {{ $t(`index.reason.${file.reason}`) }}
                </span>
              </span>
            </div>
            <div class="file-status">
              <span class="badge" :class="statusClass(file.status)">
                {{ statusLabel(file.status) }}
              </span>
              <button
                type="button"
                class="btn btn-sm btn-outline"
                :disabled="reindexing"
                @click="reindexFile(file)"
              >
                {{ $t('index.file.reindex') }}
              </button>
            </div>
          </li>
        </ul>
      </template>
    </template>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import {
  filterFilesForFolder,
  getPublicIndexStatus,
  reindexPublicFile,
  reindexPublicFolder
} from '../services/indexStatus'
import { getUserFacingError } from '../utils/errors'
import { notifyError, notifyInfo, notifySuccess, notifyWarning } from '../services/notifications'

export default {
  name: 'IndexView',
  data () {
    return {
      status: {
        publicUrl: '',
        files: [],
        orphans: [],
        counts: {
          total: 0,
          upToDate: 0,
          outdated: 0,
          missing: 0,
          empty: 0,
          unknown: 0,
          orphans: 0
        }
      },
      loading: false,
      reindexing: false,
      error: '',
      lastRun: '',
      deepCheck: true,
      selectedFolder: '',
      progressCurrent: 0,
      progressTotal: 0
    }
  },
  computed: {
    ...mapGetters(['isLoggedIn']),
    counts () {
      return this.status.counts || {
        total: 0,
        upToDate: 0,
        outdated: 0,
        missing: 0,
        empty: 0,
        unknown: 0,
        orphans: 0
      }
    },
    progressPercent () {
      if (!this.progressTotal) return 0
      return Math.round((this.progressCurrent / this.progressTotal) * 100)
    },
    folders () {
      const publicUrl = this.status.publicUrl
      const map = new Map()
      if (publicUrl) map.set(publicUrl, this.$t('index.folder.root'))

      for (const file of this.status.files) {
        if (!file.containerUrl || map.has(file.containerUrl)) continue
        const relative = publicUrl && file.containerUrl.startsWith(publicUrl)
          ? file.containerUrl.slice(publicUrl.length).replace(/\/$/, '')
          : file.containerUrl
        map.set(file.containerUrl, relative || this.$t('index.folder.root'))
      }

      return [...map.entries()]
        .map(([url, label]) => ({ url, label }))
        .sort((a, b) => a.label.localeCompare(b.label, this.$i18n.locale))
    },
    selectedFolderLabel () {
      return this.folders.find(
        (folder) => folder.url === this.selectedFolder
      )?.label || ''
    }
  },
  watch: {
    isLoggedIn (loggedIn) {
      if (loggedIn) this.loadStatus()
    }
  },
  mounted () {
    if (this.isLoggedIn) this.loadStatus()
  },
  methods: {
    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },
    async loadStatus () {
      this.loading = true
      this.error = ''
      try {
        this.status = await getPublicIndexStatus({
          deepCheck: this.deepCheck
        })
        if (
          this.selectedFolder &&
          !this.folders.some((folder) => folder.url === this.selectedFolder)
        ) {
          this.selectedFolder = ''
        }
        this.lastRun = new Date().toISOString()
      } catch (error) {
        console.error('Chargement de l\'état de l\'index impossible :', error)
        this.error = this.$t('index.loadError', { error: this.friendlyError(error) })
      } finally {
        this.loading = false
      }
    },
    async reindexAll () {
      const indexable = this.status.files.filter((file) => file.status !== 'empty')
      if (indexable.length === 0) {
        notifyInfo(this.$t('index.empty'))
        return
      }

      this.reindexing = true
      this.progressCurrent = 0
      this.progressTotal = indexable.length
      try {
        const result = await reindexPublicFolder({
          onProgress: ({ current, total }) => {
            this.progressCurrent = current
            this.progressTotal = total
          }
        })

        this.status = result.status
        this.lastRun = new Date().toISOString()

        if (result.failed > 0) {
          notifyWarning(this.$t('index.reindexWarning', {
            count: result.reindexed,
            failed: result.failed
          }))
        } else {
          notifySuccess(this.$t('index.reindexSuccess', {
            count: result.reindexed
          }))
        }
      } catch (error) {
        console.error('Réindexation complète impossible :', error)
        notifyError(this.$t('index.reindexError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.reindexing = false
      }
    },
    async reindexFolder () {
      if (!this.selectedFolder) return

      const files = filterFilesForFolder(
        this.status.files,
        this.selectedFolder
      ).filter((file) => file.status !== 'empty')

      if (files.length === 0) {
        notifyInfo(this.$t('index.folderEmpty'))
        return
      }

      const folderLabel = this.selectedFolderLabel
      this.reindexing = true
      this.progressCurrent = 0
      this.progressTotal = files.length
      try {
        const result = await reindexPublicFolder({
          folderUrl: this.selectedFolder,
          onProgress: ({ current, total }) => {
            this.progressCurrent = current
            this.progressTotal = total
          }
        })

        this.status = result.status
        this.lastRun = new Date().toISOString()

        if (result.failed > 0) {
          notifyWarning(this.$t('index.reindexWarning', {
            count: result.reindexed,
            failed: result.failed
          }))
        } else {
          notifySuccess(this.$t('index.reindexFolderSuccess', {
            count: result.reindexed,
            folder: folderLabel
          }))
        }
      } catch (error) {
        console.error('Réindexation du dossier impossible :', error)
        notifyError(this.$t('index.reindexError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.reindexing = false
      }
    },
    async reindexFile (file) {
      this.reindexing = true
      try {
        await reindexPublicFile(file)
        await this.loadStatus()
        notifySuccess(this.$t('index.reindexSuccess', { count: 1 }))
      } catch (error) {
        console.error(`Réindexation de ${file.name} impossible :`, error)
        notifyError(this.$t('index.reindexError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.reindexing = false
      }
    },
    statusLabel (status) {
      return this.$t(`index.status.${status}`)
    },
    statusClass (status) {
      return `badge-${status}`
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
.index-view {
  max-width: 960px;
  margin: 0 auto;
}

.index-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.index-header h2 {
  margin: 0 0 0.25rem;
}

.index-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.login-notice {
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
  margin: 2rem 0;
}

.error {
  color: #c62828;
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

.summary-card.ok {
  border-left: 4px solid #2e7d32;
}

.summary-card.warn {
  border-left: 4px solid #ef6c00;
}

.summary-card.missing {
  border-left: 4px solid #c62828;
}

.index-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0 0 1rem;
}

.deep-check {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9rem;
}

.folder-reindex {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.folder-reindex select {
  min-height: 2.5rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid #cfd8dc;
  border-radius: 8px;
  background: #ffffff;
  color: inherit;
  font: inherit;
}

[data-theme="dark"] .folder-reindex select {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}

.summary-card.neutral {
  border-left: 4px solid #607d8b;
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

.section-title {
  margin: 1.5rem 0 0.5rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #607d8b;
}

.file-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}

.file-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 10px;
  padding: 0.75rem;
}

.file-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.file-name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.file-path,
.file-meta {
  font-size: 0.75rem;
  color: #6c757d;
  overflow-wrap: anywhere;
}

.file-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.file-reason {
  color: #e65100;
  font-weight: 600;
}

.file-status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.4rem;
}

.badge {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: bold;
  white-space: nowrap;
}

.badge-up-to-date {
  background: #e8f5e9;
  color: #2e7d32;
}

.badge-outdated {
  background: #fff3e0;
  color: #e65100;
}

.badge-missing {
  background: #ffebee;
  color: #c62828;
}

.badge-empty,
.badge-unknown,
.badge-neutral {
  background: #eceff1;
  color: #455a64;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #6c757d;
  background: #f8f9fa;
  border-radius: 8px;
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
[data-theme="dark"] .file-row {
  background: #1e1e1e;
  border-color: #3a3a3a;
  color: #e6e6e6;
}

[data-theme="dark"] .summary-card span,
[data-theme="dark"] .file-path,
[data-theme="dark"] .file-meta {
  color: #a8a8a8;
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
