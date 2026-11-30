<template>
  <Teleport to="body">
    <Transition name="viewer">
      <div
        v-if="open"
        class="viewer-overlay"
        @click.self="$emit('close')"
      >
        <section
          ref="dialog"
          class="viewer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="viewer-title"
          tabindex="-1"
        >
          <header class="viewer-header">
            <div class="viewer-heading">
              <h2 id="viewer-title">{{ title || $t('viewer.document') }}</h2>
              <a
                v-if="url"
                class="viewer-url"
                :href="url"
                target="_blank"
                rel="noopener noreferrer"
              >{{ url }}</a>
            </div>
            <button
              ref="closeButton"
              type="button"
              class="viewer-close"
              :aria-label="$t('viewer.closeLabel')"
              @click="$emit('close')"
            >
              ×
            </button>
          </header>

          <div class="viewer-body">
            <p v-if="loading" class="viewer-state">{{ $t('viewer.loading') }}</p>
            <p v-else-if="error" class="viewer-state viewer-error">{{ error }}</p>
            <template v-else-if="!isText">
              <p v-if="previewLoading" class="viewer-state">{{ $t('viewer.loading') }}</p>
              <p v-else-if="previewError" class="viewer-state viewer-error">{{ previewError }}</p>
              <img
                v-else-if="previewType === 'image'"
                :src="blobUrl"
                class="viewer-media"
                :alt="title"
              />
              <iframe
                v-else-if="previewType === 'pdf'"
                :src="blobUrl"
                class="viewer-pdf"
                :title="title"
              ></iframe>
              <audio
                v-else-if="previewType === 'audio'"
                :src="blobUrl"
                controls
                class="viewer-audio"
              ></audio>
              <video
                v-else-if="previewType === 'video'"
                :src="blobUrl"
                controls
                class="viewer-video"
              ></video>
            </template>
            <div
              v-else
              class="viewer-content markdown-body"
              v-html="renderedContent"
            ></div>
          </div>

          <footer class="viewer-footer">
            <a
              v-if="url"
              class="btn btn-outline"
              :href="url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t('viewer.openSource') }}
            </a>
            <button type="button" class="btn btn-primary" @click="$emit('close')">
              {{ $t('viewer.close') }}
            </button>
          </footer>

          <div v-if="showActions && isText" class="viewer-actions">
            <ActionBar
              :context="actionContext"
              :allowed="allowedActions"
              @select="(id) => $emit('action', { id, context: actionContext })"
            />
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { renderMarkdown } from '../utils/markdown'
import { parseDocumentMarkdown } from '../services/document'
import { readFileBlobInPod } from '../services/solid'
import ActionBar from './ActionBar.vue'

export default {
  name: 'DocumentViewer',
  components: { ActionBar },
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, default: '' },
    url: { type: String, default: '' },
    author: { type: String, default: '' },
    content: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    error: { type: String, default: '' },
    publicResource: { type: Boolean, default: false },
    showActions: { type: Boolean, default: false },
    /** Verbes autorisés dans la barre contextuelle (tous si `null`). */
    allowedActions: { type: Array, default: null }
  },
  emits: ['close', 'action'],
  data () {
    return {
      blobUrl: '',
      previewLoading: false,
      previewError: ''
    }
  },
  computed: {
    renderedContent () {
      return renderMarkdown(this.content)
    },
    previewType () {
      const url = String(this.url || '').split('?')[0].toLowerCase()
      if (/\.(png|jpe?g|gif|webp|svg|avif)$/.test(url)) return 'image'
      if (/\.pdf$/.test(url)) return 'pdf'
      if (/\.(mp3|wav|ogg|m4a)$/.test(url)) return 'audio'
      if (/\.(mp4|webm|mov|ogv)$/.test(url)) return 'video'
      return 'text'
    },
    isText () {
      return this.previewType === 'text'
    },
    actionContext () {
      const resource = {
        uri: this.url,
        title: this.title,
        author: this.author
      }
      try {
        const { frontmatter } = parseDocumentMarkdown(this.content)
        const parsedAuthor = frontmatter.author || frontmatter.from || ''
        if (parsedAuthor) resource.author = parsedAuthor
        if (frontmatter.name) resource.title = frontmatter.name
      } catch {
        // Un frontmatter invalide ne doit pas empêcher la lecture du document.
      }
      return {
        type: 'resource',
        resource,
        resources: [resource]
      }
    }
  },
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.$nextTick(() => this.$refs.closeButton?.focus())
        this.preparePreview()
      } else {
        this.revokeBlob()
      }
    },
    url () {
      if (this.open) this.preparePreview()
    }
  },
  mounted () {
    document.addEventListener('keydown', this.handleKeydown)
  },
  beforeUnmount () {
    document.removeEventListener('keydown', this.handleKeydown)
    this.revokeBlob()
  },
  methods: {
    handleKeydown (event) {
      if (this.open && event.key === 'Escape') {
        event.preventDefault()
        this.$emit('close')
      }
    },
    async preparePreview () {
      this.revokeBlob()
      this.previewError = ''

      if (this.isText || !this.url) return

      this.previewLoading = true
      try {
        const blob = await readFileBlobInPod(this.url, {
          public: this.publicResource
        })
        this.blobUrl = URL.createObjectURL(blob)
      } catch (error) {
        this.previewError = this.$t('viewer.loadError', {
          error: error.message || error
        })
      } finally {
        this.previewLoading = false
      }
    },
    revokeBlob () {
      if (this.blobUrl) {
        URL.revokeObjectURL(this.blobUrl)
        this.blobUrl = ''
      }
    }
  }
}
</script>

<style scoped>
.viewer-overlay {
  position: fixed;
  inset: 0;
  z-index: 2050;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(15, 23, 42, 0.55);
}

.viewer {
  display: flex;
  flex-direction: column;
  width: min(52rem, 100%);
  max-height: min(85vh, 900px);
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  outline: none;
}

.viewer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.5rem 0.75rem;
  border-bottom: 1px solid #e0e0e0;
}

.viewer-heading {
  min-width: 0;
}

.viewer-heading h2 {
  margin: 0 0 0.25rem;
  font-size: 1.2rem;
  color: #1a237e;
  overflow-wrap: anywhere;
}

.viewer-url {
  display: block;
  font-size: 0.8rem;
  color: #1976D2;
  overflow-wrap: anywhere;
}

.viewer-close {
  flex: none;
  border: none;
  background: transparent;
  font-size: 1.75rem;
  line-height: 1;
  cursor: pointer;
  color: #546e7a;
  padding: 0 0.25rem;
}

.viewer-close:hover,
.viewer-close:focus-visible {
  color: #1a237e;
}

.viewer-body {
  padding: 1.25rem 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.viewer-state {
  color: #6c757d;
  text-align: center;
  padding: 2rem 0;
}

.viewer-error {
  color: #c62828;
}

.viewer-content {
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.viewer-content :deep(a) {
  color: #1976D2;
}

.viewer-content :deep(code) {
  background: #eceff1;
  padding: 0.1rem 0.3rem;
  border-radius: 3px;
  font-size: 0.9em;
}

.viewer-media {
  display: block;
  max-width: 100%;
  max-height: 65vh;
  margin: 0 auto;
  object-fit: contain;
}

.viewer-pdf {
  width: 100%;
  height: 65vh;
  border: none;
}

.viewer-audio {
  width: 100%;
  margin: 2rem 0;
}

.viewer-video {
  width: 100%;
  max-height: 65vh;
  background: #000000;
}

.viewer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 0.9rem 1.5rem;
  border-top: 1px solid #e0e0e0;
  flex-wrap: wrap;
}

.viewer-actions {
  padding: 0 1.5rem 1rem;
  border-top: 1px solid #eef2ff;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 4px;
  border: none;
  cursor: pointer;
  font-weight: bold;
  text-decoration: none;
  display: inline-block;
  text-align: center;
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

.viewer-enter-active,
.viewer-leave-active {
  transition: opacity 0.15s ease;
}

.viewer-enter-from,
.viewer-leave-to {
  opacity: 0;
}

@media (max-width: 480px) {
  .viewer-overlay {
    padding: 0;
  }

  .viewer {
    max-height: 100vh;
    height: 100%;
    border-radius: 0;
  }
}
</style>
