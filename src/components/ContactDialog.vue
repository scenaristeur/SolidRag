<template>
  <Teleport to="body">
    <Transition name="dialog">
      <div v-if="open" class="dialog-overlay" @click.self="close">
        <div
          ref="dialog"
          class="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-dialog-title"
          tabindex="-1"
        >
          <h2 id="contact-dialog-title" class="dialog-title">
            {{ $t('inbox.contactTitle', { name: recipientName }) }}
          </h2>
          <p class="hint dialog-recipient">{{ recipientWebId }}</p>

          <p v-if="resourceUrl" class="contact-resource">
            <span class="contact-resource-label">{{ $t('inbox.relatedResource') }}</span>
            <a
              :href="resourceUrl"
              target="_blank"
              rel="noopener noreferrer"
            >{{ resourceTitle || resourceUrl }}</a>
          </p>

          <form @submit.prevent="send">
            <div class="form-group">
              <label for="contactSubject">{{ $t('inbox.contactSubject') }}</label>
              <input
                id="contactSubject"
                ref="subjectField"
                v-model="subject"
                type="text"
                :placeholder="$t('inbox.contactSubjectPlaceholder')"
              />
            </div>

            <div class="form-group">
              <label for="contactMessage">{{ $t('inbox.contactMessage') }}</label>
              <textarea
                id="contactMessage"
                v-model="message"
                rows="6"
                required
                :placeholder="$t('inbox.contactMessagePlaceholder')"
              ></textarea>
            </div>

            <p v-if="error" class="error">{{ error }}</p>

            <div class="dialog-actions">
              <button type="button" class="btn btn-outline" @click="close">
                {{ $t('common.cancel') }}
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="sending || !message.trim()"
              >
                {{ sending ? $t('inbox.sending') : $t('inbox.send') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { mapGetters } from 'vuex'
import { sendInboxMessage } from '../services/inbox'
import { getSessionInfo } from '../services/solid'
import { fetchWebIdDisplayName } from '../services/profile'
import { notifyError, notifySuccess } from '../services/notifications'
import { getUserFacingError } from '../utils/errors'

export default {
  name: 'ContactDialog',
  props: {
    open: { type: Boolean, default: false },
    recipient: {
      type: Object,
      default: () => ({ webId: '', name: '' })
    },
    resourceUrl: { type: String, default: '' },
    resourceTitle: { type: String, default: '' },
    threadId: { type: String, default: '' },
    inReplyTo: { type: String, default: '' }
  },
  emits: ['close', 'sent'],
  data () {
    return {
      subject: '',
      message: '',
      sending: false,
      error: ''
    }
  },
  computed: {
    ...mapGetters(['user']),
    recipientWebId () {
      return this.recipient?.webId || ''
    },
    recipientName () {
      return this.recipient?.name || this.recipientWebId
    }
  },
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.subject = ''
        this.message = ''
        this.error = ''
        this.sending = false
        this.$nextTick(() => this.$refs.subjectField?.focus())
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
        this.close()
      }
    },
    close () {
      if (this.sending) return
      this.$emit('close')
    },
    async send () {
      if (!this.message.trim()) return

      const info = getSessionInfo()
      if (!info.isLoggedIn || !info.webId) {
        this.error = this.$t('inbox.loginRequired')
        notifyError(this.error)
        return
      }

      this.sending = true
      this.error = ''

      try {
        const senderName = await fetchWebIdDisplayName(info.webId)
        await sendInboxMessage({
          recipientWebId: this.recipientWebId,
          subject: this.subject.trim(),
          body: this.message,
          senderWebId: info.webId,
          senderName,
          resourceUrl: this.resourceUrl,
          resourceTitle: this.resourceTitle,
          threadId: this.threadId,
          inReplyTo: this.inReplyTo
        })

        notifySuccess(this.$t('inbox.sent', { name: this.recipientName }))
        this.$emit('sent')
        this.$emit('close')
      } catch (error) {
        console.error('Envoi du message impossible :', error)
        this.error = this.$t('inbox.sendError', {
          error: getUserFacingError(error, this.$t)
        })
        notifyError(this.error)
      } finally {
        this.sending = false
      }
    }
  }
}
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 2150;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(15, 23, 42, 0.55);
}

.dialog {
  width: min(34rem, 100%);
  max-height: 90vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 10px;
  padding: 1.5rem;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  outline: none;
}

.dialog-title {
  margin: 0 0 0.25rem;
  font-size: 1.2rem;
  color: #1a237e;
  overflow-wrap: anywhere;
}

.dialog-recipient {
  overflow-wrap: anywhere;
  margin-bottom: 1rem;
}

.contact-resource {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
  margin: 0 0 1rem;
  overflow-wrap: anywhere;
}

.contact-resource-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #6c757d;
}

.contact-resource a {
  color: #1976D2;
  font-weight: 600;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: bold;
}

.form-group input,
.form-group textarea {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-family: inherit;
}

.error {
  color: #c62828;
  margin: 0 0 1rem;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 4px;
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
  opacity: 0.6;
  cursor: not-allowed;
}

.dialog-enter-active,
.dialog-leave-active {
  transition: opacity 0.15s ease;
}

.dialog-enter-from,
.dialog-leave-to {
  opacity: 0;
}
</style>
