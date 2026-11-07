<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="picker-overlay" @click.self="$emit('close')">
        <div
          ref="panel"
          class="folder-picker"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
        >
          <header class="picker-header">
            <h2>{{ title }}</h2>
            <button
              type="button"
              class="picker-close"
              :aria-label="$t('common.close')"
              @click="$emit('close')"
            >
              ×
            </button>
          </header>

          <div class="picker-path">
            <button
              v-if="currentUrl !== rootUrl"
              type="button"
              class="path-btn"
              @click="goUp"
            >
              ↑ {{ $t('pod.folderPicker.parent') }}
            </button>
            <button type="button" class="path-btn" @click="goRoot">
              🏠 {{ $t('pod.folderPicker.root') }}
            </button>
          </div>

          <p class="picker-current">{{ currentUrl }}</p>

          <p v-if="loading" class="picker-state">{{ $t('common.loading') }}</p>
          <p v-else-if="error" class="picker-state error">{{ error }}</p>
          <p v-else-if="folders.length === 0" class="picker-state">
            {{ $t('pod.folderPicker.empty') }}
          </p>
          <ul v-else class="folder-list">
            <li v-for="folder in folders" :key="folder.url">
              <button type="button" class="folder-row" @click="load(folder.url)">
                <span aria-hidden="true">📁</span>
                <span class="folder-name">{{ folder.name }}</span>
                <span class="folder-chevron" aria-hidden="true">›</span>
              </button>
            </li>
          </ul>

          <footer class="picker-footer">
            <button type="button" class="btn btn-outline" @click="$emit('close')">
              {{ $t('common.cancel') }}
            </button>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="currentUrl === excludeUrl"
              @click="$emit('select', currentUrl)"
            >
              {{ $t('pod.folderPicker.select') }}
            </button>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { listContainer } from '../services/solid'
import { getUserFacingError } from '../utils/errors'

export default {
  name: 'FolderPicker',
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, default: '' },
    startUrl: { type: String, default: '' },
    rootUrl: { type: String, default: '' },
    excludeUrl: { type: String, default: '' }
  },
  emits: ['select', 'close'],
  data () {
    return {
      currentUrl: '',
      folders: [],
      loading: false,
      error: ''
    }
  },
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.load(this.startUrl || this.rootUrl)
      }
    }
  },
  mounted () {
    document.addEventListener('keydown', this.handleKeydown)
  },
  beforeUnmount () {
    document.removeEventListener('keydown', this.handleKeydown)
  },
  methods: {
    handleKeydown (event) {
      if (this.open && event.key === 'Escape') {
        event.preventDefault()
        this.$emit('close')
      }
    },
    async load (url) {
      if (!url) return
      this.loading = true
      this.error = ''
      try {
        const items = await listContainer(url)
        this.currentUrl = url
        this.folders = items
          .filter((item) => item.isContainer)
          .sort((a, b) => a.name.localeCompare(b.name, this.$i18n.locale))
      } catch (error) {
        this.error = this.$t('pod.folderPicker.loadError', {
          error: getUserFacingError(error, this.$t)
        })
      } finally {
        this.loading = false
      }
    },
    goUp () {
      const trimmed = this.currentUrl.replace(/\/+$/, '')
      const parent = trimmed.slice(0, trimmed.lastIndexOf('/') + 1)
      if (parent) this.load(parent)
    },
    goRoot () {
      if (this.rootUrl) this.load(this.rootUrl)
    }
  }
}
</script>

<style scoped>
.picker-overlay {
  position: fixed;
  inset: 0;
  z-index: 2250;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(15, 23, 42, 0.55);
}

.folder-picker {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 90vh;
  background: #ffffff;
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.28);
  outline: none;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem 0.5rem;
}

.picker-header h2 {
  margin: 0;
  font-size: 1.1rem;
  color: #1a237e;
}

.picker-close {
  border: none;
  background: transparent;
  color: #546e7a;
  font-size: 1.75rem;
  line-height: 1;
  cursor: pointer;
}

.picker-path {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0 1.25rem;
}

.path-btn {
  border: 1px solid #cfd8dc;
  border-radius: 999px;
  background: #f8f9fa;
  color: #455a64;
  padding: 0.35rem 0.7rem;
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}

.path-btn:hover,
.path-btn:focus-visible {
  background: #e3f2fd;
}

.picker-current {
  margin: 0.5rem 1.25rem;
  font-size: 0.75rem;
  color: #90a4ae;
  overflow-wrap: anywhere;
}

.picker-state {
  margin: 1rem 1.25rem;
  color: #6c757d;
}

.picker-state.error {
  color: #c62828;
}

.folder-list {
  flex: 1;
  list-style: none;
  margin: 0;
  padding: 0 0.75rem;
  overflow-y: auto;
}

.folder-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.25rem;
  padding: 0.5rem 0.75rem;
  border: none;
  border-radius: 10px;
  background: #f8f9fa;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  margin-bottom: 0.35rem;
}

.folder-row:hover,
.folder-row:focus-visible {
  background: #e3f2fd;
}

.folder-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.folder-chevron {
  color: #90a4ae;
  font-size: 1.4rem;
}

.picker-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.9rem 1.25rem calc(1rem + env(safe-area-inset-bottom));
  border-top: 1px solid #e0e0e0;
}

.btn {
  padding: 0.6rem 1rem;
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

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.2s ease;
}

.sheet-enter-active .folder-picker,
.sheet-leave-active .folder-picker {
  transition: transform 0.2s ease;
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .folder-picker,
.sheet-leave-to .folder-picker {
  transform: translateY(100%);
}

@media (min-width: 720px) {
  .picker-overlay {
    align-items: center;
    padding: 1rem;
  }

  .folder-picker {
    width: min(34rem, 100%);
    border-radius: 14px;
  }
}

[data-theme="dark"] .folder-picker {
  background: #1e1e1e;
  color: #e6e6e6;
}

[data-theme="dark"] .picker-header h2 {
  color: #90caf9;
}

[data-theme="dark"] .folder-row,
[data-theme="dark"] .path-btn {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}

[data-theme="dark"] .folder-row:hover,
[data-theme="dark"] .folder-row:focus-visible,
[data-theme="dark"] .path-btn:hover,
[data-theme="dark"] .path-btn:focus-visible {
  background: #2f3b45;
}

[data-theme="dark"] .picker-footer {
  border-color: #3a3a3a;
}
</style>
