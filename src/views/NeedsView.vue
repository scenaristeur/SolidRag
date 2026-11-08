<template>
  <div class="needs-view">
    <h2>{{ $t('needs.title') }}</h2>

    <div class="needs-intro">
      <p>{{ $t('needs.intro') }}</p>
    </div>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('needs.loginNotice') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('needs.login') }}</router-link>
    </div>

    <div v-if="isLoggedIn" class="needs-form">
      <h3>{{ $t('needs.addTitle') }}</h3>
      <form @submit.prevent="addNeed">
        <div class="form-group">
          <label for="needText">{{ $t('needs.describe') }}</label>
          <textarea
            id="needText"
            v-model="newNeed.text"
            rows="4"
            required
            :placeholder="$t('needs.placeholder')"
          ></textarea>
        </div>

        <div class="form-group">
          <label>
            <input
              type="checkbox"
              v-model="newNeed.shared"
            />
            {{ $t('needs.share') }}
          </label>
        </div>

        <button type="submit" class="btn btn-primary">{{ $t('needs.submit') }}</button>
      </form>
    </div>

    <div v-if="isLoggedIn" class="needs-list">
      <p v-if="shareError" class="share-error">{{ shareError }}</p>

      <h3>{{ $t('needs.personalTitle') }}</h3>

      <div v-if="userNeeds.length === 0" class="empty-state">
        <p>{{ $t('needs.empty') }}</p>
      </div>

      <div v-else class="needs-grid">
        <div
          class="need-card"
          v-for="need in userNeeds"
          :key="need.id"
        >
          <div class="need-content">
            <p>{{ need.text }}</p>
            <small class="need-date">{{ formatDate(need.date) }}</small>
          </div>
          <div class="need-actions">
            <button
              v-if="!need.shared"
              @click="toggleShare(need)"
              class="btn btn-sm btn-outline"
            >
              {{ $t('needs.shareAction') }}
            </button>
            <button
              v-if="need.shared"
              @click="toggleShare(need)"
              class="btn btn-sm btn-secondary"
            >
              {{ $t('needs.sharedAction') }}
            </button>
            <button
              @click="deleteNeed(need.id)"
              class="btn btn-sm btn-danger"
            >
              {{ $t('needs.delete') }}
            </button>
          </div>
        </div>
      </div>

      <h3>{{ $t('needs.sharedTitle') }}</h3>
      <p class="hint">
        {{ $t('needs.sharedHint', { file: 'public/needs.md' }) }}
      </p>
      <router-link to="/discover" class="discover-link">
        {{ $t('needs.discoverLink') }}
      </router-link>

      <div v-if="sharedNeeds.length > 0" class="shared-actions">
        <button
          type="button"
          class="btn btn-sm btn-outline"
          @click="reindexSharedNeeds"
          :disabled="isReindexing"
        >
          {{ isReindexing ? $t('needs.syncing') : $t('needs.sync') }}
        </button>
      </div>

      <p v-if="sharedNeedsSync.syncedAt" class="hint sync-status">
        {{ $t('needs.syncStatus', {
          count: sharedNeedsSync.count,
          date: formatDateTime(sharedNeedsSync.syncedAt)
        }) }}
      </p>

      <div v-if="sharedNeeds.length === 0" class="empty-state">
        <p>{{ $t('needs.emptyShared') }}</p>
      </div>

      <div v-else class="needs-grid">
        <div
          class="need-card shared"
          v-for="need in sharedNeeds"
          :key="need.id"
        >
          <div class="need-content">
            <p>{{ need.text }}</p>
            <small class="need-date">
              {{ $t('needs.by') }}
              <a
                v-if="need.author"
                :href="authorProfileUrl(need.author)"
                target="_blank"
                rel="noopener noreferrer"
              >{{ need.authorName || authorName(need.author) }}</a>
              <span v-else>{{ $t('common.anonymous') }}</span>
              - {{ formatDate(need.date) }}
            </small>
          </div>
          <div class="need-actions">
            <button @click="useNeed(need)" class="btn btn-sm btn-primary">
              {{ $t('needs.use') }}
            </button>
            <button
              v-if="need.author"
              @click="contactNeed(need)"
              class="btn btn-sm btn-outline"
            >
              {{ $t('inbox.contact') }}
            </button>
            <button @click="toggleShare(need)" class="btn btn-sm btn-outline">
              {{ $t('needs.unshare') }}
            </button>
            <button @click="deleteNeed(need.id)" class="btn btn-sm btn-danger">
              {{ $t('needs.delete') }}
            </button>
          </div>
        </div>
      </div>
    </div>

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
import { mapGetters, mapActions } from 'vuex'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'
import {
  notifyError,
  notifySuccess
} from '../services/notifications'
import { confirmAction } from '../services/confirm'
import { getUserFacingError } from '../utils/errors'
import ContactDialog from '../components/ContactDialog.vue'

export default {
  name: 'NeedsView',
  components: {
    ContactDialog
  },
  data () {
    return {
      newNeed: {
        text: '',
        shared: true
      },
      isReindexing: false,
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
    ...mapGetters([
      'isLoggedIn',
      'userNeeds',
      'sharedNeeds',
      'sharedNeedsSync',
      'sharedNeedsUrl',
      'shareError'
    ])
  },
  mounted () {
    this.loadNeeds()
  },
  methods: {
    ...mapActions(['loadNeeds']),

    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },

    async addNeed () {
      if (!this.newNeed.text.trim()) return

      try {
        const shared = this.newNeed.shared
        await this.$store.dispatch('addNeed', {
          ...this.newNeed,
          id: Date.now(),
          date: new Date().toISOString()
        })
        this.newNeed = { text: '', shared: true }
        notifySuccess(
          shared
            ? this.$t('needs.notifications.addedShared')
            : this.$t('needs.notifications.added')
        )
      } catch (error) {
        console.error('Erreur lors de l\'ajout du besoin:', error)
        notifyError(this.$t('needs.notifications.addError', { error: this.friendlyError(error) }))
      }
    },

    async deleteNeed (needId) {
      const confirmed = await confirmAction({
        title: this.$t('needs.deleteConfirmTitle'),
        message: this.$t('needs.deleteConfirmMessage'),
        confirmLabel: this.$t('common.delete'),
        cancelLabel: this.$t('common.cancel'),
        danger: true
      })
      if (!confirmed) return

      try {
        await this.$store.dispatch('deleteNeed', needId)
        notifySuccess(this.$t('needs.notifications.deleted'))
      } catch (error) {
        console.error('Erreur lors de la suppression du besoin:', error)
        notifyError(this.$t('needs.notifications.deleteError', { error: this.friendlyError(error) }))
      }
    },

    async toggleShare (need) {
      try {
        await this.$store.dispatch('toggleShare', need)
      } catch (error) {
        console.error('Erreur lors du partage du besoin:', error)
        notifyError(this.$t('needs.notifications.shareError', { error: this.friendlyError(error) }))
      }
    },

    async reindexSharedNeeds () {
      this.isReindexing = true
      try {
        await this.$store.dispatch('reindexSharedNeeds')
        notifySuccess(this.$t('needs.notifications.synced'))
      } catch (error) {
        console.error('Erreur lors de la réindexation des besoins :', error)
        notifyError(this.$t('needs.notifications.syncError', { error: this.friendlyError(error) }))
      } finally {
        this.isReindexing = false
      }
    },

    authorName (webId) {
      return getWebIdDisplayName(webId)
    },

    authorProfileUrl (webId) {
      return getWebIdProfileUrl(webId)
    },

    formatDate (dateString) {
      const options = { year: 'numeric', month: 'long', day: 'numeric' }
      return new Date(dateString).toLocaleDateString(this.$i18n.locale, options)
    },

    formatDateTime (dateString) {
      return new Date(dateString).toLocaleString(this.$i18n.locale, {
        dateStyle: 'short',
        timeStyle: 'short'
      })
    },

    useNeed (need) {
      this.$store.commit('SET_ACTIVE_NEED', need)
      this.$router.push('/chat')
    },

    contactNeed (need) {
      if (!need.author) return
      this.contactTarget = {
        webId: need.author,
        name: need.authorName || this.authorName(need.author)
      }
      this.contactResource = {
        url: need.uri || this.sharedNeedsUrl || '',
        title: need.text
      }
      this.showContactDialog = true
    }
  }
}
</script>

<style scoped>
.needs-view {
  max-width: 800px;
  margin: 0 auto;
}

.needs-intro {
  background: #e3f2fd;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 2rem;
}

.login-notice {
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
  margin-bottom: 2rem;
}

.login-notice p {
  margin-bottom: 1rem;
}

.share-error {
  background: #ffebee;
  color: #c62828;
  border: 1px solid #ffcdd2;
  border-radius: 6px;
  padding: 0.75rem;
  margin-bottom: 1rem;
}

.shared-actions {
  margin-bottom: 1rem;
}

.sync-status {
  margin-top: -0.5rem;
}

.hint {
  color: #6c757d;
  font-size: 0.9rem;
}

.discover-link {
  display: inline-block;
  margin-bottom: 1rem;
  color: #1976D2;
  font-weight: 600;
}

.needs-form {
  background: #f8f9fa;
  padding: 1.5rem;
  border-radius: 8px;
  margin-bottom: 2rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: bold;
}

.form-group textarea {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ccc;
  border-radius: 4px;
  resize: vertical;
}

.needs-list {
  margin-top: 2rem;
}

.needs-grid {
  display: grid;
  gap: 1rem;
  margin-bottom: 2rem;
}

.need-card {
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.need-card.shared {
  border-left: 4px solid #4CAF50;
}

.need-content {
  flex: 1;
}

.need-content p {
  margin: 0 0 0.5rem 0;
  line-height: 1.4;
}

.need-date {
  color: #6c757d;
  font-size: 0.875rem;
}

.need-date a {
  color: #1976D2;
}

.need-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-left: 1rem;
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

.btn-secondary {
  background-color: #4CAF50;
  color: white;
}

.btn-outline {
  background-color: transparent;
  color: #1976D2;
  border: 1px solid #1976D2;
}

.btn-danger {
  background-color: #f44336;
  color: white;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
}

@media (max-width: 640px) {
  .need-card {
    flex-direction: column;
  }

  .need-actions {
    flex-direction: row;
    flex-wrap: wrap;
    margin-left: 0;
    margin-top: 0.75rem;
  }
}
</style>
