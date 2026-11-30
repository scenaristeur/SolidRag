<template>
  <div class="discover-view">
    <div class="discover-header">
      <div>
        <h2>{{ $t('discover.title') }}</h2>
        <p class="hint">{{ $t('discover.subtitle') }}</p>
        <div v-if="isLoggedIn" class="own-skills">
          <span class="friend-skills-label">{{ $t('discover.mySkills') }}</span>
          <span
            v-for="skill in ownSkills"
            :key="skill"
            class="skill-chip"
          >
            {{ skill }}
            <button
              type="button"
              class="skill-remove"
              :aria-label="$t('discover.removeSkillLabel', { name: skill })"
              :disabled="profileBusy"
              @click="removeSkill(skill)"
            >×</button>
            <button
              type="button"
              class="skill-edit"
              :aria-label="$t('discover.editSkillLabel', { name: skill })"
              :disabled="profileBusy"
              @click="openSkillEdit(skill)"
            >✏️</button>
          </span>
          <form class="inline-form skill-form" @submit.prevent="addSkill">
            <input
              v-model="newSkillName"
              type="text"
              :placeholder="$t('discover.skillPlaceholder')"
              :aria-label="$t('discover.skillLabel')"
              :disabled="profileBusy"
            />
            <button
              type="submit"
              class="btn btn-sm btn-outline"
              :disabled="profileBusy || !newSkillName.trim()"
            >
              {{ $t('discover.addSkillSubmit') }}
            </button>
          </form>
        </div>
      </div>
      <button
        v-if="isLoggedIn"
        type="button"
        class="btn btn-sm btn-outline"
        :disabled="discoveryLoading || profileBusy"
        @click="refresh"
      >
        {{ discoveryLoading ? $t('common.loading') : $t('discover.refresh') }}
      </button>
    </div>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('discover.loginNotice') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('discover.login') }}</router-link>
    </div>

    <template v-else>
      <p v-if="discoveryError" class="error">
        {{ $t('discover.loadError', { error: discoveryError }) }}
      </p>

      <p v-if="discoveryLoading && friends.length === 0" class="hint">
        {{ $t('common.loading') }}
      </p>

      <!-- Les verbes s'exécutent ici, avec les amis déjà découverts comme contexte. -->
      <section class="discovery-section learn-panel" data-testid="learn-panel">
        <h3>{{ $t('discover.learnTitle') }}</h3>
        <form class="inline-form learn-form" @submit.prevent="runLearn">
          <input
            v-model="learnNotion"
            type="text"
            :placeholder="$t('discover.learnPlaceholder')"
            :aria-label="$t('discover.learnPlaceholder')"
            :disabled="learnBusy"
          />
          <button
            type="submit"
            class="btn btn-sm btn-primary"
            :disabled="learnBusy || !learnNotion.trim()"
          >
            {{ learnBusy ? $t('common.loading') : $t('discover.learnSubmit') }}
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline"
            :disabled="learnBusy || !learnNotion.trim()"
            @click="runFindPerson"
          >
            {{ $t('discover.findPersonSubmit') }}
          </button>
        </form>

        <p v-if="learnError" class="error">{{ learnError }}</p>
        <template v-if="learnResult">
          <p class="hint">
            {{ $t('discover.learnResultTitle', { notion: learnResult.notion }) }}
          </p>
          <p v-if="learnResult.people.length === 0 && learnResult.resources.length === 0" class="empty-state">
            {{ $t('discover.learnEmpty') }}
          </p>
          <ul v-else class="card-list learn-results">
            <li
              v-for="person in learnResult.people"
              :key="`learn-person-${person.webId}`"
              class="suggested-friend"
            >
              <strong>{{ person.name || authorName(person.webId) }}</strong>
              <span class="hint">{{ person.webId }}</span>
            </li>
            <li
              v-for="(resource, index) in learnResult.resources"
              :key="`learn-resource-${index}-${resource.uri}`"
              class="resource-item"
            >
              <strong>{{ resource.title }}</strong>
              <span v-if="resource.author" class="hint">{{ authorName(resource.author) }}</span>
            </li>
          </ul>
        </template>
      </section>

      <section
        v-if="!discoveryLoading && !discoveryError && friends.length === 0"
        class="empty-state"
      >
        <p>{{ $t('discover.noFriends') }}</p>
        <p class="hint">
          {{ $t('discover.noFriendsHint', { webId: user?.webId || '…' }) }}
        </p>
        <code class="friend-example">
          &lt;{{ user?.webId || 'https://vous.example/profile/card#me' }}&gt;
          foaf:knows &lt;https://ami.example/profile/card#me&gt; .
        </code>
        <form class="inline-form add-friend-form" @submit.prevent="addFriend">
          <input
            v-model="newFriendWebId"
            type="url"
            :placeholder="$t('discover.friendPlaceholder')"
            :aria-label="$t('discover.friendLabel')"
            :disabled="profileBusy"
          />
          <button
            type="submit"
            class="btn btn-sm btn-primary"
            :disabled="profileBusy || !newFriendWebId.trim()"
          >
            {{ $t('discover.addFriendSubmit') }}
          </button>
        </form>
      </section>

      <template v-if="friends.length > 0">
        <p v-if="discoveryLoadedAt" class="hint loaded-at">
          {{ $t('discover.loadedAt', { date: formatDateTime(discoveryLoadedAt) }) }}
        </p>

        <div class="discover-filter">
          <input
            v-model="filter"
            type="search"
            :placeholder="$t('discover.filterPlaceholder')"
            :aria-label="$t('discover.filterPlaceholder')"
          />
        </div>

        <section class="discovery-section">
          <h3>{{ $t('discover.friendsTitle', { count: friends.length }) }}</h3>

          <form class="inline-form add-friend-form" @submit.prevent="addFriend">
            <input
              v-model="newFriendWebId"
              type="url"
              :placeholder="$t('discover.friendPlaceholder')"
              :aria-label="$t('discover.friendLabel')"
              :disabled="profileBusy"
            />
            <button
              type="submit"
              class="btn btn-sm btn-primary"
              :disabled="profileBusy || !newFriendWebId.trim()"
            >
              {{ $t('discover.addFriendSubmit') }}
            </button>
          </form>

          <ul class="friend-list">
            <li
              v-for="friend in friends"
              :key="friend.webId"
              class="friend-card"
            >
              <div class="friend-main">
                <strong>{{ friend.name }}</strong>
                <a
                  :href="friend.profileUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ friend.webId }}</a>
                <div v-if="friend.skills && friend.skills.length" class="friend-skills">
                  <span class="friend-skills-label">{{ $t('discover.skillsLabel') }}</span>
                  <span
                    v-for="skill in friend.skills"
                    :key="skill"
                    class="skill-chip"
                  >{{ skill }}</span>
                </div>
                <p v-if="friendStatus(friend)" class="friend-error">
                  {{ friendStatus(friend) }}
                </p>
              </div>
              <div class="friend-side">
                <span class="friend-counts">
                  {{ $t('discover.friendCounts', {
                    needs: friend.needs.length,
                    resources: friend.resources.length
                  }) }}
                </span>
                <button
                  type="button"
                  class="btn btn-sm btn-outline danger"
                  :aria-label="$t('discover.removeFriendLabel', { name: friend.name })"
                  :disabled="profileBusy"
                  @click="removeFriend(friend)"
                >
                  {{ $t('discover.removeFriend') }}
                </button>
              </div>
            </li>
          </ul>
        </section>

        <section v-if="activeNeed && activeNeed.text" class="discovery-section matching-section">
          <h3>{{ $t('discover.matchingTitle') }}</h3>
          <p class="hint">
            {{ $t('discover.matchingNeed', { need: activeNeed.text }) }}
          </p>

          <p v-if="matchedFriends.length === 0" class="empty-state">
            {{ $t('discover.noMatching') }}
          </p>
          <ul v-else class="card-list">
            <li
              v-for="friend in matchedFriends"
              :key="`match-${friend.webId}`"
              class="match-card suggested-friend"
            >
              <div class="match-main">
                <strong>{{ friend.name || authorName(friend.webId) }}</strong>
                <a
                  :href="friend.profileUrl || authorProfileUrl(friend.webId)"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ friend.webId }}</a>
                <p class="hint">
                  {{ $t('discover.matchSkills', {
                    skills: friend.matchedSkills.join(', ')
                  }) }}
                </p>
              </div>
              <div class="card-actions">
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="contactMatchedFriend(friend)"
                >
                  {{ $t('inbox.contact') }}
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-outline"
                  @click="useActiveNeed"
                >
                  {{ $t('discover.openInChat') }}
                </button>
              </div>
            </li>
          </ul>
        </section>

        <section class="discovery-section">
          <h3>{{ $t('discover.needsTitle', { count: filteredNeeds.length }) }}</h3>

          <p v-if="friendNeeds.length === 0" class="empty-state">
            {{ $t('discover.noNeeds') }}
          </p>
          <p v-else-if="filteredNeeds.length === 0" class="empty-state">
            {{ $t('discover.noResults') }}
          </p>
          <ul v-else class="card-list">
            <li
              v-for="need in filteredNeeds"
              :key="needKey(need)"
              class="need-card"
            >
              <p class="need-text">{{ need.text }}</p>
              <p class="card-meta">
                {{ $t('needs.by') }}
                <a
                  v-if="need.author"
                  :href="authorProfileUrl(need.author)"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ need.authorName || authorName(need.author) }}</a>
                <span v-else>{{ $t('common.anonymous') }}</span>
                <span v-if="need.sourceName"> · {{ need.sourceName }}</span>
                <span v-if="need.date"> · {{ formatDate(need.date) }}</span>
              </p>
              <div class="card-actions">
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="useNeed(need)"
                >
                  {{ $t('needs.use') }}
                </button>
                <button
                  v-if="need.author"
                  type="button"
                  class="btn btn-sm btn-outline"
                  @click="contactNeed(need)"
                >
                  {{ $t('inbox.contact') }}
                </button>
                <a
                  v-if="need.sourceUrl"
                  :href="need.sourceUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn btn-sm btn-outline"
                >
                  {{ $t('discover.openSource') }}
                </a>
              </div>
            </li>
          </ul>
        </section>

        <section class="discovery-section">
          <h3>{{ $t('discover.resourcesTitle', { count: filteredResources.length }) }}</h3>

          <p v-if="friendResources.length === 0" class="empty-state">
            {{ $t('discover.noResources') }}
          </p>
          <p v-else-if="filteredResources.length === 0" class="empty-state">
            {{ $t('discover.noResults') }}
          </p>
          <ul v-else class="card-list">
            <li
              v-for="resource in filteredResources"
              :key="resource.url"
              class="resource-card"
            >
              <div class="resource-heading">
                <span class="resource-icon" aria-hidden="true">
                  {{ fileIcon(resource) }}
                </span>
                <div class="resource-main">
                  <strong>{{ resource.name }}</strong>
                  <span
                    v-if="resource.relativePath && resource.relativePath !== resource.name"
                    class="resource-path"
                  >{{ resource.relativePath }}</span>
                  <p class="card-meta">
                    <span>{{ resource.sourceName }}</span>
                    <span v-if="resource.modified"> · {{ formatDate(resource.modified) }}</span>
                    <span v-if="resource.size !== null && resource.size !== undefined">
                      · {{ formatFileSize(resource.size) }}
                    </span>
                  </p>
                </div>
              </div>
              <div class="card-actions">
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="openResource(resource)"
                >
                  {{ $t('search.view') }}
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-outline"
                  @click="contactResourceItem(resource)"
                >
                  {{ $t('inbox.contact') }}
                </button>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </template>

    <DocumentViewer
      :open="viewer.open"
      :title="viewer.title"
      :url="viewer.url"
      :content="viewer.content"
      :loading="viewer.loading"
      :error="viewer.error"
      :public-resource="viewer.publicResource"
      @close="closeViewer"
    />

    <ContactDialog
      :open="showContactDialog"
      :recipient="contactTarget"
      :resource-url="contactResource.url"
      :resource-title="contactResource.title"
      @close="showContactDialog = false"
    />

    <ModalSheet
      :open="showSkillEdit"
      :title="$t('discover.editSkillTitle')"
      @close="closeSkillEdit"
    >
      <form @submit.prevent="saveSkillEdit">
        <div class="form-group">
          <label for="editSkillName">{{ $t('discover.skillNameLabel') }}</label>
          <input
            id="editSkillName"
            v-model="editSkillName"
            type="text"
            required
            :placeholder="$t('discover.skillPlaceholder')"
          />
        </div>
        <div class="form-actions">
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="profileBusy || !editSkillName.trim()"
          >
            {{ $t('discover.saveSkill') }}
          </button>
          <button
            type="button"
            class="btn btn-outline"
            @click="closeSkillEdit"
          >
            {{ $t('common.cancel') }}
          </button>
        </div>
      </form>
    </ModalSheet>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { readFileInPod } from '../services/solid'
import {
  addFriendToProfile,
  addSkillToProfile,
  removeFriendFromProfile,
  removeSkillFromProfile,
  renameSkillInProfile
} from '../services/profileEdit'
import { parseDocumentMarkdown } from '../services/document'
import { matchFriendsToNeed } from '../services/matching'
import { notifyError, notifySuccess } from '../services/notifications'
import { confirmAction } from '../services/confirm'
import { getUserFacingError } from '../utils/errors'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'
import { findPerson } from '../actions/findPerson'
import { learnFrom } from '../actions/learnFrom'
import DocumentViewer from '../components/DocumentViewer.vue'
import ContactDialog from '../components/ContactDialog.vue'
import ModalSheet from '../components/ModalSheet.vue'

export default {
  name: 'DiscoverView',
  components: {
    DocumentViewer,
    ContactDialog,
    ModalSheet
  },
  data () {
    return {
      filter: '',
      learnNotion: '',
      learnBusy: false,
      learnError: '',
      learnResult: null,
      newFriendWebId: '',
      newSkillName: '',
      profileBusy: false,
      showSkillEdit: false,
      editingSkill: '',
      editSkillName: '',
      viewer: {
        open: false,
        title: '',
        url: '',
        content: '',
        loading: false,
        error: '',
        publicResource: true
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
    ...mapGetters([
      'isLoggedIn',
      'user',
      'friends',
      'activeNeed',
      'friendNeeds',
      'friendResources',
      'ownSkills',
      'discoveryLoadedAt',
      'discoveryLoading',
      'discoveryError'
    ]),
    normalizedFilter () {
      return this.filter.trim().toLowerCase()
    },
    matchedFriends () {
      if (!this.activeNeed?.text) return []
      return matchFriendsToNeed(this.friends, this.activeNeed.text)
    },
    filteredNeeds () {
      const query = this.normalizedFilter
      if (!query) return this.friendNeeds
      return this.friendNeeds.filter((need) =>
        [
          need.text,
          need.authorName,
          need.sourceName
        ].filter(Boolean).some((value) =>
          String(value).toLowerCase().includes(query)
        )
      )
    },
    filteredResources () {
      const query = this.normalizedFilter
      if (!query) return this.friendResources
      return this.friendResources.filter((resource) =>
        [
          resource.name,
          resource.sourceName,
          resource.authorName
        ].filter(Boolean).some((value) =>
          String(value).toLowerCase().includes(query)
        )
      )
    }
  },
  watch: {
    isLoggedIn (loggedIn) {
      if (loggedIn) this.loadDiscovery()
    }
  },
  mounted () {
    // Pré-remplissage depuis un autre verbe (ex. « apprendre » depuis un document).
    const notion = this.$route.query.notion
    if (typeof notion === 'string' && notion.trim()) this.learnNotion = notion
    if (this.isLoggedIn) this.loadDiscovery()
  },
  methods: {
    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },

    async loadDiscovery (force = false) {
      await this.$store.dispatch('loadDiscovery', { force })
    },

    refresh () {
      this.loadDiscovery(true)
    },

    async runLearn () {
      const notion = this.learnNotion.trim()
      if (!notion || this.learnBusy) return

      this.learnBusy = true
      this.learnError = ''
      try {
        this.learnResult = await learnFrom({
          notion,
          friends: this.friends,
          need: this.activeNeed || ''
        })
      } catch (error) {
        this.learnError = this.friendlyError(error)
      } finally {
        this.learnBusy = false
      }
    },

    runFindPerson () {
      const topic = this.learnNotion.trim()
      if (!topic || this.learnBusy) return

      this.learnError = ''
      this.learnResult = {
        notion: topic,
        people: findPerson({
          topic,
          friends: this.friends,
          need: this.activeNeed || ''
        }),
        resources: []
      }
    },

    async addFriend () {
      if (!this.newFriendWebId.trim()) return

      this.profileBusy = true
      try {
        const friendWebId = await addFriendToProfile(
          this.user.webId,
          this.newFriendWebId
        )
        this.newFriendWebId = ''
        notifySuccess(this.$t('discover.friendAdded', {
          name: getWebIdDisplayName(friendWebId)
        }))
        await this.loadDiscovery(true)
      } catch (error) {
        notifyError(this.$t('discover.profileError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.profileBusy = false
      }
    },

    async removeFriend (friend) {
      const confirmed = await confirmAction({
        title: this.$t('discover.removeFriendTitle'),
        message: this.$t('discover.removeFriendMessage', { name: friend.name }),
        confirmLabel: this.$t('discover.removeFriend'),
        cancelLabel: this.$t('common.cancel'),
        danger: true
      })
      if (!confirmed) return

      this.profileBusy = true
      try {
        await removeFriendFromProfile(this.user.webId, friend.webId)
        notifySuccess(this.$t('discover.friendRemoved', { name: friend.name }))
        await this.loadDiscovery(true)
      } catch (error) {
        notifyError(this.$t('discover.profileError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.profileBusy = false
      }
    },

    async addSkill () {
      if (!this.newSkillName.trim()) return

      this.profileBusy = true
      try {
        const skill = await addSkillToProfile(
          this.user.webId,
          this.newSkillName
        )
        this.newSkillName = ''
        notifySuccess(this.$t('discover.skillAdded', { name: skill }))
        await this.loadDiscovery(true)
      } catch (error) {
        notifyError(this.$t('discover.profileError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.profileBusy = false
      }
    },

    async removeSkill (skill) {
      const confirmed = await confirmAction({
        title: this.$t('discover.removeSkillTitle'),
        message: this.$t('discover.removeSkillMessage', { name: skill }),
        confirmLabel: this.$t('discover.removeSkill'),
        cancelLabel: this.$t('common.cancel'),
        danger: true
      })
      if (!confirmed) return

      this.profileBusy = true
      try {
        await removeSkillFromProfile(this.user.webId, skill)
        notifySuccess(this.$t('discover.skillRemoved', { name: skill }))
        await this.loadDiscovery(true)
      } catch (error) {
        notifyError(this.$t('discover.profileError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.profileBusy = false
      }
    },

    openSkillEdit (skill) {
      this.editingSkill = skill
      this.editSkillName = skill
      this.showSkillEdit = true
    },

    closeSkillEdit () {
      this.showSkillEdit = false
      this.editingSkill = ''
      this.editSkillName = ''
    },

    async saveSkillEdit () {
      if (!this.editSkillName.trim()) return

      this.profileBusy = true
      try {
        const skill = await renameSkillInProfile(
          this.user.webId,
          this.editingSkill,
          this.editSkillName
        )
        notifySuccess(this.$t('discover.skillRenamed', { name: skill }))
        this.closeSkillEdit()
        await this.loadDiscovery(true)
      } catch (error) {
        notifyError(this.$t('discover.profileError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.profileBusy = false
      }
    },

    friendStatus (friend) {
      if (friend.errorCode === 'no-storage') {
        return this.$t('discover.friendNoStorage')
      }
      if (friend.error) {
        return this.$t('discover.friendUnreachable', { error: friend.error })
      }
      if (friend.needsError) {
        return this.$t('discover.friendNeedsError', { error: friend.needsError })
      }
      if (friend.resourcesError) {
        return this.$t('discover.friendResourcesError', {
          error: friend.resourcesError
        })
      }
      return ''
    },

    needKey (need) {
      return `${need.sourceWebId || ''}|${need.id || need.text}`
    },

    authorName (webId) {
      return getWebIdDisplayName(webId)
    },

    authorProfileUrl (webId) {
      return getWebIdProfileUrl(webId)
    },

    useNeed (need) {
      this.$store.commit('SET_ACTIVE_NEED', need)
      this.$router.push('/chat')
    },

    contactMatchedFriend (friend) {
      const resource = friend.resources?.[0]
      this.contactTarget = {
        webId: friend.webId,
        name: friend.name || this.authorName(friend.webId)
      }
      this.contactResource = resource
        ? { url: resource.url, title: resource.name }
        : { url: '', title: '' }
      this.showContactDialog = true
    },

    useActiveNeed () {
      this.$router.push('/chat')
    },

    contactNeed (need) {
      if (!need.author) return
      this.contactTarget = {
        webId: need.author,
        name: need.authorName || this.authorName(need.author)
      }
      this.contactResource = {
        url: need.sourceUrl || need.uri || '',
        title: need.text
      }
      this.showContactDialog = true
    },

    contactResourceItem (resource) {
      this.contactTarget = {
        webId: resource.author,
        name: resource.authorName || this.authorName(resource.author)
      }
      this.contactResource = {
        url: resource.url,
        title: resource.name
      }
      this.showContactDialog = true
    },

    isTextResource (name) {
      return /\.(md|markdown|txt|html?|csv|json|jsonld|ttl)$/i.test(name || '')
    },

    async openResource (resource) {
      const isText = this.isTextResource(resource.name)
      this.viewer = {
        open: true,
        title: resource.name,
        url: resource.url,
        content: '',
        loading: isText,
        error: '',
        publicResource: true
      }

      if (!isText) return

      const requestedUrl = resource.url
      try {
        const content = await readFileInPod(requestedUrl, { public: true })
        if (!this.viewer.open || this.viewer.url !== requestedUrl) return

        let title = resource.name
        let body = content
        if (/\.(md|markdown)$/i.test(resource.name)) {
          const parsed = parseDocumentMarkdown(content)
          title = parsed.frontmatter.name || title
          body = parsed.body.trim()
        }

        this.viewer = {
          open: true,
          title,
          url: requestedUrl,
          content: body,
          loading: false,
          error: '',
          publicResource: true
        }
      } catch (error) {
        if (!this.viewer.open || this.viewer.url !== requestedUrl) return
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
      this.viewer.open = false
    },

    formatDate (value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      return date.toLocaleDateString(this.$i18n.locale, {
        dateStyle: 'medium'
      })
    },

    formatDateTime (value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      return date.toLocaleString(this.$i18n.locale, {
        dateStyle: 'short',
        timeStyle: 'short'
      })
    },

    formatFileSize (bytes) {
      if (bytes === null || bytes === undefined) return ''
      const locale = this.$i18n.locale
      if (bytes < 1024) {
        return new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: 'byte',
          unitDisplay: 'short'
        }).format(bytes)
      }
      if (bytes < 1024 * 1024) {
        return new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: 'kilobyte',
          unitDisplay: 'short',
          maximumFractionDigits: 1
        }).format(bytes / 1024)
      }
      if (bytes < 1024 * 1024 * 1024) {
        return new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: 'megabyte',
          unitDisplay: 'short',
          maximumFractionDigits: 1
        }).format(bytes / (1024 * 1024))
      }
      return new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'gigabyte',
        unitDisplay: 'short',
        maximumFractionDigits: 1
      }).format(bytes / (1024 * 1024 * 1024))
    },

    fileIcon (resource) {
      const name = String(resource?.name || '').toLowerCase()
      if (/\.(png|jpe?g|gif|webp|svg|avif)$/.test(name)) return '🖼️'
      if (/\.pdf$/.test(name)) return '📕'
      if (/\.(md|markdown)$/.test(name)) return '📝'
      if (/\.(html?|xml)$/.test(name)) return '🌐'
      if (/\.(json|jsonld|ttl)$/.test(name)) return '🧾'
      if (/\.(txt|csv)$/.test(name)) return '📄'
      if (/\.(mp3|wav|ogg|m4a)$/.test(name)) return '🎵'
      if (/\.(mp4|webm|mov|ogv)$/.test(name)) return '🎬'
      return '📄'
    }
  }
}
</script>

<style scoped>
.discover-view {
  max-width: 900px;
  margin: 0 auto;
}

.discover-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.discover-header h2 {
  margin-bottom: 0.35rem;
}

.own-skills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.5rem;
}

.inline-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.inline-form input {
  flex: 1;
  min-width: 12rem;
  min-height: 2.5rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid #cfd8dc;
  border-radius: 8px;
  font: inherit;
}

.skill-form {
  flex: 1 1 100%;
  margin: 0.35rem 0 0;
}

.skill-remove {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0 0 0.25rem;
}

.skill-edit {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.8rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0 0 0.2rem;
}

.skill-remove:disabled,
.skill-edit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}

.hint {
  color: #6c757d;
  font-size: 0.9rem;
}

.loaded-at {
  margin-top: -0.75rem;
}

.login-notice {
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
}

.login-notice p {
  margin-bottom: 1rem;
}

.error {
  background: #ffebee;
  color: #c62828;
  border: 1px solid #ffcdd2;
  border-radius: 6px;
  padding: 0.75rem;
}

.discover-filter {
  margin-bottom: 1.5rem;
}

.discover-filter input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0.6rem 0.8rem;
  border: 1px solid #cfd8dc;
  border-radius: 10px;
  font: inherit;
}

.discovery-section {
  margin-bottom: 2.5rem;
}

.discovery-section h3 {
  margin-bottom: 0.75rem;
}

.friend-list,
.card-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.friend-card,
.need-card,
.resource-card,
.match-card {
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 10px;
  padding: 1rem;
}

.match-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  border-left: 4px solid #2e7d32;
}

.match-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.match-main a {
  color: #1976D2;
  overflow-wrap: anywhere;
}

.friend-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.friend-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.friend-main a {
  color: #1976D2;
  overflow-wrap: anywhere;
  font-size: 0.85rem;
}

.friend-skills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.35rem;
}

.friend-skills-label {
  color: #546e7a;
  font-size: 0.8rem;
  font-weight: 600;
}

.skill-chip {
  display: inline-block;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: #e3f2fd;
  color: #0d47a1;
  font-size: 0.78rem;
}

.friend-error {
  color: #c62828;
  font-size: 0.85rem;
  margin: 0.25rem 0 0;
}

.friend-counts {
  flex: none;
  color: #546e7a;
  font-size: 0.8rem;
  text-align: right;
}

.friend-side {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
}

.btn.danger {
  color: #c62828;
  border-color: #c62828;
}

.need-card {
  border-left: 4px solid #4CAF50;
}

.need-text {
  margin: 0 0 0.5rem;
  line-height: 1.45;
}

.card-meta {
  margin: 0;
  color: #6c757d;
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

.card-meta a {
  color: #1976D2;
}

.resource-heading {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.resource-icon {
  flex: none;
  font-size: 1.5rem;
  line-height: 1;
}

.resource-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  overflow-wrap: anywhere;
}

.resource-path {
  color: #90a4ae;
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.btn-sm {
  padding: 0.3rem 0.65rem;
  font-size: 0.85rem;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #6c757d;
  background: #f8f9fa;
  border-radius: 8px;
}

.friend-example {
  display: block;
  margin-top: 1rem;
  padding: 0.75rem;
  background: #263238;
  color: #eceff1;
  border-radius: 6px;
  font-size: 0.8rem;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .friend-card {
    flex-direction: column;
  }

  .friend-counts {
    text-align: left;
  }

  .friend-side {
    align-items: flex-start;
  }
}

[data-theme="dark"] .friend-card,
[data-theme="dark"] .need-card,
[data-theme="dark"] .resource-card,
[data-theme="dark"] .match-card {
  background: #262626;
  border-color: #3a3a3a;
}

[data-theme="dark"] .friend-counts,
[data-theme="dark"] .card-meta,
[data-theme="dark"] .resource-path,
[data-theme="dark"] .hint {
  color: #b0bec5;
}

[data-theme="dark"] .friend-skills-label {
  color: #b0bec5;
}

[data-theme="dark"] .skill-chip {
  background: #1e3a5f;
  color: #90caf9;
}

[data-theme="dark"] .discover-filter input {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}

[data-theme="dark"] .inline-form input {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}

[data-theme="dark"] .btn.danger {
  color: #ef9a9a;
  border-color: #ef9a9a;
}

[data-theme="dark"] .empty-state {
  background: #1f1f1f;
  color: #b0bec5;
}

[data-theme="dark"] .login-notice {
  background: #3e2723;
  border-color: #8d6e63;
  color: #ffe0b2;
}

[data-theme="dark"] .error {
  background: #3e1f1f;
  border-color: #b71c1c;
  color: #ffcdd2;
}
</style>
