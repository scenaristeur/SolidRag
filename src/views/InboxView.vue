<template>
  <div class="inbox-view">
    <div class="inbox-header">
      <h2>{{ $t('inbox.title') }}</h2>
      <button
        type="button"
        class="btn btn-sm btn-outline"
        :disabled="loading"
        @click="loadMessages"
      >
        {{ $t('inbox.refresh') }}
      </button>
    </div>
    <p class="hint">{{ $t('inbox.subtitle') }}</p>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('inbox.loginRequired') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('needs.login') }}</router-link>
    </div>

    <template v-else>
      <section v-if="blockedWebIds.length" class="blocked-senders">
        <h3>{{ $t('inbox.blockedTitle') }}</h3>
        <ul>
          <li v-for="webId in blockedWebIds" :key="webId">
            <span class="blocked-identity">
              <strong>{{ displayName(webId) }}</strong>
              <code>{{ webId }}</code>
            </span>
            <button
              type="button"
              class="btn btn-sm btn-outline"
              @click="unblock(webId)"
            >
              {{ $t('inbox.unblock') }}
            </button>
          </li>
        </ul>
      </section>

      <p v-if="loading" class="hint">{{ $t('common.loading') }}</p>
      <p v-else-if="error" class="error">{{ error }}</p>
      <div v-else-if="messages.length === 0" class="empty-state">
        {{ $t('inbox.empty') }}
      </div>

      <div v-else class="thread-list">
        <article
          v-for="thread in threads"
          :key="thread.id"
          class="inbox-thread"
        >
          <header class="thread-header">
            <h3>{{ thread.subject }}</h3>
            <p class="meta">
              {{ thread.participants.join(', ') }} — {{ formatDate(thread.latest.date) }}
              · {{ $t('inbox.messagesCount', { count: thread.count }) }}
            </p>
          </header>

          <div class="thread-messages">
            <div
              v-for="message in thread.messages"
              :key="message.url"
              class="thread-message"
              :class="{ 'reported-message': isMessageReported(message) }"
            >
              <p class="meta">
                {{ $t('inbox.from') }}
                <a
                  v-if="message.from"
                  :href="profileUrl(message.from)"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ message.fromName || displayName(message.from) }}</a>
                <span v-else>{{ $t('common.anonymous') }}</span>
                — {{ formatDate(message.date) }}
                <span
                  class="signature-badge"
                  :class="`signature-${signatureStatus(message)}`"
                  role="status"
                >
                  {{ signatureLabel(message) }}
                </span>
              </p>

              <div v-if="message.resourceUrl" class="resource-card">
                <span class="resource-card-label">{{ $t('inbox.relatedResource') }}</span>
                <a
                  :href="message.resourceUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ message.resourceTitle || message.resourceUrl }}</a>
              </div>

              <div class="message-body" v-html="renderMarkdown(message.body)"></div>

              <footer>
                <button
                  v-if="message.from"
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="reply(message)"
                >
                  {{ $t('inbox.reply') }}
                </button>
                <a
                  v-if="message.from"
                  class="btn btn-sm btn-outline"
                  :href="profileUrl(message.from)"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{ $t('inbox.openProfile') }}
                </a>
                <button
                  v-if="message.from"
                  type="button"
                  class="btn btn-sm btn-outline"
                  :disabled="isMessageReported(message)"
                  @click="report(message)"
                >
                  {{ isMessageReported(message)
                    ? $t('inbox.reported')
                    : $t('inbox.report') }}
                </button>
                <button
                  v-if="message.from && !isWebIdBlocked(message.from)"
                  type="button"
                  class="btn btn-sm btn-outline btn-danger"
                  @click="block(message)"
                >
                  {{ $t('inbox.block') }}
                </button>
              </footer>
            </div>
          </div>
        </article>
      </div>
    </template>

    <ContactDialog
      :open="showContactDialog"
      :recipient="contactTarget"
      :resource-url="contactResource.url"
      :resource-title="contactResource.title"
      :thread-id="contactThread.threadId"
      :in-reply-to="contactThread.inReplyTo"
      @close="showContactDialog = false"
      @sent="loadMessages"
    />
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { listInboxMessages } from '../services/inbox'
import { markInboxSeen } from '../services/inboxState'
import {
  blockWebId,
  getBlockedWebIds,
  getMessageKey,
  getReports,
  isWebIdBlocked as isBlockedWebId,
  reportMessage,
  unblockWebId
} from '../services/inboxModeration'
import { confirmAction } from '../services/confirm'
import { notifySuccess } from '../services/notifications'
import { renderMarkdown } from '../utils/markdown'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'
import { getUserFacingError } from '../utils/errors'
import ContactDialog from '../components/ContactDialog.vue'

export default {
  name: 'InboxView',
  components: {
    ContactDialog
  },
  data () {
    return {
      messages: [],
      loading: false,
      error: '',
      showContactDialog: false,
      contactTarget: {
        webId: '',
        name: ''
      },
      contactResource: {
        url: '',
        title: ''
      },
      contactThread: {
        threadId: '',
        inReplyTo: ''
      },
      blockedWebIds: getBlockedWebIds(),
      reportedKeys: getReports().map((entry) => entry.messageKey),
      refreshTimer: null
    }
  },
  computed: {
    ...mapGetters(['isLoggedIn', 'user']),
    threads () {
      const groups = new Map()

      for (const message of this.messages) {
        const key = message.threadId || message.url
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key).push(message)
      }

      return [...groups.entries()]
        .map(([id, messages]) => {
          const sorted = [...messages].sort(
            (a, b) => new Date(a.date) - new Date(b.date)
          )
          const latest = sorted[sorted.length - 1]
          const participants = [
            ...new Set(
              sorted
                .map((message) => message.fromName || this.displayName(message.from))
                .filter(Boolean)
            )
          ]

          return {
            id,
            messages: sorted,
            latest,
            subject: latest.subject ||
              sorted[0].subject ||
              this.$t('inbox.noSubject'),
            participants,
            count: sorted.length
          }
        })
        .sort((a, b) => new Date(b.latest.date) - new Date(a.latest.date))
    }
  },
  watch: {
    isLoggedIn (loggedIn) {
      if (loggedIn) this.loadMessages()
    }
  },
  mounted () {
    if (this.isLoggedIn) this.loadMessages()
    this.refreshTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && this.isLoggedIn) {
        this.loadMessages()
      }
    }, 30000)
  },
  beforeUnmount () {
    if (this.refreshTimer) clearInterval(this.refreshTimer)
  },
  methods: {
    async loadMessages () {
      this.loading = true
      this.error = ''
      try {
        this.blockedWebIds = getBlockedWebIds()
        this.reportedKeys = getReports().map((entry) => entry.messageKey)
        this.messages = await listInboxMessages()
        markInboxSeen()
      } catch (error) {
        console.error('Chargement des messages impossible :', error)
        this.error = this.$t('inbox.loadError', {
          error: getUserFacingError(error, this.$t)
        })
      } finally {
        this.loading = false
      }
    },
    reply (message) {
      if (!message.from) return
      this.contactTarget = {
        webId: message.from,
        name: message.fromName || this.displayName(message.from)
      }
      this.contactResource = {
        url: message.url,
        title: message.subject || message.url
      }
      this.contactThread = {
        threadId: message.threadId || message.url,
        inReplyTo: message.url
      }
      this.showContactDialog = true
    },
    async block (message) {
      if (!message.from) return

      const name = message.fromName || this.displayName(message.from)
      const confirmed = await confirmAction({
        title: this.$t('inbox.blockTitle'),
        message: this.$t('inbox.blockConfirm', { name }),
        confirmLabel: this.$t('inbox.block'),
        cancelLabel: this.$t('common.cancel'),
        danger: true
      })
      if (!confirmed) return

      blockWebId(message.from)
      await this.loadMessages()
      notifySuccess(this.$t('inbox.blockedNotice'))
    },
    async unblock (webId) {
      unblockWebId(webId)
      await this.loadMessages()
      notifySuccess(this.$t('inbox.unblockedNotice'))
    },
    report (message) {
      if (this.isMessageReported(message)) return
      reportMessage(message)
      this.reportedKeys = getReports().map((entry) => entry.messageKey)
      notifySuccess(this.$t('inbox.reportedNotice'))
    },
    isMessageReported (message) {
      const key = getMessageKey(message)
      return Boolean(key) && this.reportedKeys.includes(key)
    },
    isWebIdBlocked (webId) {
      return isBlockedWebId(webId)
    },
    signatureStatus (message) {
      return message.signature?.status || 'unsigned'
    },
    signatureLabel (message) {
      const status = this.signatureStatus(message)
      const labels = {
        verified: 'inbox.signature.verified',
        unsigned: 'inbox.signature.unsigned',
        invalid: 'inbox.signature.invalid',
        unknownKey: 'inbox.signature.unknownKey',
        unavailable: 'inbox.signature.unavailable'
      }
      return this.$t(labels[status] || labels.unsigned)
    },
    displayName (webId) {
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
    },
    renderMarkdown
  }
}
</script>

<style scoped>
.inbox-view {
  max-width: 800px;
  margin: 0 auto;
}

.inbox-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.inbox-header h2 {
  margin: 0;
}

.login-notice {
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
  margin: 2rem 0;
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

.message-list,
.thread-list {
  display: grid;
  gap: 1rem;
  margin-top: 1.5rem;
}

.inbox-message,
.inbox-thread {
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 1rem;
}

.inbox-message header h3,
.thread-header h3 {
  margin: 0 0 0.25rem;
}

.thread-messages {
  display: grid;
  gap: 0.75rem;
  margin-top: 0.75rem;
}

.thread-message {
  border-top: 1px solid #e0e0e0;
  padding-top: 0.75rem;
}

.thread-message:first-child {
  border-top: none;
  padding-top: 0;
}

.thread-message.reported-message {
  border-left: 3px solid #ef6c00;
  padding-left: 0.75rem;
}

.blocked-senders {
  margin-top: 1.5rem;
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 8px;
  padding: 0.75rem 1rem;
}

.blocked-senders h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}

.blocked-senders ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5rem;
}

.blocked-senders li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.blocked-identity {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}

.blocked-identity code {
  font-size: 0.75rem;
  color: #6c757d;
}

.thread-message footer {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.9rem;
}

.meta {
  color: #6c757d;
  font-size: 0.85rem;
  margin: 0 0 0.75rem;
  overflow-wrap: anywhere;
}

.meta a {
  color: #1976D2;
}

.signature-badge {
  display: inline-block;
  margin-left: 0.35rem;
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

.signature-verified {
  background: #e8f5e9;
  color: #1b5e20;
}

.signature-unsigned,
.signature-unavailable {
  background: #e9ecef;
  color: #495057;
}

.signature-invalid,
.signature-unknownKey {
  background: #ffebee;
  color: #b71c1c;
}

.resource-card {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  background: #e3f2fd;
  border: 1px solid #90caf9;
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
  margin: 0.75rem 0;
  overflow-wrap: anywhere;
}

.resource-card-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #1565C0;
  font-weight: bold;
}

.resource-card a {
  color: #1565C0;
  font-weight: 600;
}

[data-theme="dark"] .resource-card {
  background: #1e3a5f;
  border-color: #3a6a9a;
}

[data-theme="dark"] .inbox-thread {
  background: #1e1e1e;
  border-color: #3a3a3a;
  color: #e6e6e6;
}

[data-theme="dark"] .thread-message {
  border-color: #3a3a3a;
}

[data-theme="dark"] .blocked-senders {
  background: #3e2f1d;
  border-color: #8d6e3a;
}

[data-theme="dark"] .blocked-identity code {
  color: #b0bec5;
}

[data-theme="dark"] .btn-danger {
  color: #ef9a9a;
  border-color: #ef9a9a;
}

[data-theme="dark"] .resource-card-label,
[data-theme="dark"] .resource-card a {
  color: #90caf9;
}

.message-body {
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.message-body :deep(a) {
  color: #1976D2;
}

.inbox-message footer {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.9rem;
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

.btn-danger {
  color: #c62828;
  border-color: #c62828;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .inbox-header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
