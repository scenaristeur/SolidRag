<template>
  <div class="chat-view">
    <h2>{{ $t('chat.title') }}</h2>

    <div v-if="activeNeed" class="active-need">
      <div>
        <strong>{{ $t('chat.activeNeed') }}</strong> {{ activeNeed.text }}
      </div>
      <button type="button" class="btn btn-sm btn-outline" @click="clearActiveNeed">
        {{ $t('chat.removeActiveNeed') }}
      </button>
    </div>

    <div v-if="activeNeed" class="suggestions">
      <div class="suggestions-header">
        <h3>{{ $t('chat.suggestions.title') }}</h3>
        <button
          type="button"
          class="btn btn-sm btn-outline"
          @click="toggleSuggestions"
        >
          {{ showSuggestions ? $t('chat.suggestions.hide') : $t('chat.suggestions.show') }}
        </button>
      </div>

      <div v-if="showSuggestions" class="suggestions-body">
        <p v-if="suggestionsLoading" class="hint">{{ $t('common.loading') }}</p>
        <p v-else-if="suggestionsError" class="error">{{ suggestionsError }}</p>
        <p v-else-if="suggestions.length === 0" class="hint">
          {{ $t('chat.suggestions.empty') }}
        </p>

        <ul v-else class="suggestion-list">
          <li
            v-for="suggestion in suggestions"
            :key="suggestion.webId"
            class="suggestion-card"
          >
            <div class="suggestion-main">
              <a
                :href="profileUrl(suggestion.webId)"
                target="_blank"
                rel="noopener noreferrer"
              >{{ suggestion.name }}</a>
              <p class="hint">{{ suggestionReason(suggestion) }}</p>
              <p
                v-if="suggestion.matchedSkills && suggestion.matchedSkills.length"
                class="suggestion-skills"
              >
                {{ $t('chat.suggestions.skills', {
                  skills: suggestion.matchedSkills.join(', ')
                }) }}
              </p>

              <ul v-if="suggestion.documents.length" class="suggestion-docs">
                <li v-for="doc in suggestion.documents" :key="doc.uri">
                  <button
                    type="button"
                    class="source-open"
                    @click="openSource(doc)"
                  >{{ doc.title }}</button>
                </li>
              </ul>

              <ul v-if="suggestion.needs.length" class="suggestion-needs">
                <li v-for="need in suggestion.needs" :key="need.id">
                  {{ need.text }}
                </li>
              </ul>
            </div>

            <button
              type="button"
              class="btn btn-sm btn-primary"
              @click="contactSuggestion(suggestion)"
            >
              {{ $t('inbox.contact') }}
            </button>
          </li>
        </ul>
      </div>
    </div>

    <div class="chat-settings">
      <div class="setting">
        <label for="relevanceMode">{{ $t('chat.settings.relevance') }}</label>
        <select id="relevanceMode" v-model="settings.relevance">
          <option value="extended">{{ $t('chat.settings.relevanceExtended') }}</option>
          <option value="direct">{{ $t('chat.settings.relevanceDirect') }}</option>
        </select>
      </div>

      <div class="setting">
        <label for="searchMethod">{{ $t('chat.settings.method') }}</label>
        <select id="searchMethod" v-model="settings.method">
          <option value="hybrid">{{ $t('chat.settings.methodHybrid') }}</option>
          <option value="semantic">{{ $t('chat.settings.methodSemantic') }}</option>
          <option value="lexical">{{ $t('chat.settings.methodLexical') }}</option>
        </select>
      </div>

      <div class="setting">
        <label for="documentLimit">{{ $t('chat.settings.documents') }}</label>
        <select id="documentLimit" v-model.number="settings.limit">
          <option :value="3">3</option>
          <option :value="5">5</option>
          <option :value="10">10</option>
        </select>
      </div>

      <div class="setting setting-checkbox">
        <label>
          <input type="checkbox" v-model="settings.rerank" />
          {{ $t('chat.settings.rerank') }}
        </label>
      </div>

      <div class="setting setting-checkbox">
        <label>
          <input type="checkbox" v-model="settings.llmFilter" />
          {{ $t('chat.settings.llmFilter') }}
        </label>
      </div>

      <button
        type="button"
        class="btn btn-sm btn-outline"
        @click="showFilters = !showFilters"
      >
        {{ showFilters ? $t('chat.settings.hideFilters') : $t('chat.settings.filters') }}
      </button>

      <button
        type="button"
        class="btn btn-sm btn-outline"
        @click="showCollectionSettings = !showCollectionSettings"
      >
        {{ $t('chat.settings.collection') }}
      </button>
    </div>

    <div v-if="showCollectionSettings" class="chat-filters collection-settings">
      <div class="setting">
        <label for="collectionId">{{ $t('chat.settings.collectionId') }}</label>
        <input
          id="collectionId"
          v-model="collectionId"
          type="text"
          :placeholder="$t('chat.settings.collectionPlaceholder')"
        />
        <p class="hint">{{ $t('chat.settings.collectionHint') }}</p>
      </div>

      <p class="hint collection-current">
        {{ $t('chat.settings.collectionCurrent', { id: activeCollectionId || '—' }) }}
      </p>

      <button
        type="button"
        class="btn btn-sm btn-outline"
        :disabled="resolvingCollection"
        @click="resolveCollection"
      >
        {{ $t('chat.settings.resolveCollection') }}
      </button>
      <button type="button" class="btn btn-sm btn-primary" @click="saveCollection">
        {{ $t('chat.settings.saveCollection') }}
      </button>
    </div>

    <div v-if="showFilters" class="chat-filters">
      <div class="setting">
        <label for="filterAuthor">{{ $t('chat.settings.author') }}</label>
        <input
          id="filterAuthor"
          v-model="settings.author"
          type="text"
          placeholder="https://..."
        />
      </div>

      <div class="setting">
        <label for="filterUri">{{ $t('chat.settings.uri') }}</label>
        <input
          id="filterUri"
          v-model="settings.uri"
          type="text"
          placeholder="https://..."
        />
      </div>

      <div class="setting">
        <label for="filterDate">{{ $t('chat.settings.date') }}</label>
        <input
          id="filterDate"
          v-model="settings.date"
          type="text"
          placeholder="2026-11"
        />
      </div>

      <button type="button" class="btn btn-sm btn-outline" @click="resetFilters">
        {{ $t('chat.settings.reset') }}
      </button>
    </div>

    <p class="settings-hint">
      {{ $t('chat.settings.hint') }}
    </p>

    <div class="chat-container">
      <div class="chat-messages" ref="messagesContainer" role="log" aria-live="polite" :aria-label="$t('chat.conversation')">
        <div
          v-for="message in messages"
          :key="message.id"
          class="message"
          :class="{ 'user-message': message.role === 'user', 'assistant-message': message.role === 'assistant' }"
        >
          <div class="message-header">
            <strong>{{ message.role === 'user' ? $t('chat.you') : $t('chat.assistant') }}</strong>
          </div>
          <div
            class="message-content"
            v-html="renderMarkdown(message.content)"
            @click="handleMessageClick($event, message)"
          ></div>

          <details
            v-if="message.sources && message.sources.length > 0"
            class="message-sources"
          >
            <summary>{{ $t('chat.sources', { count: message.sources.length }) }}</summary>
            <ul>
              <li v-for="source in message.sources" :key="source.uri">
                <button
                  type="button"
                  class="source-open"
                  @click="openSource(source)"
                >
                  {{ source.title || source.uri }}
                </button>
                <a
                  class="source-external"
                  :href="source.uri"
                  target="_blank"
                  rel="noopener noreferrer"
                  :aria-label="$t('viewer.openSource')"
                  :title="$t('viewer.openSource')"
                >
                  ↗
                </a>
                <button
                  v-if="source.author"
                  type="button"
                  class="btn btn-sm btn-outline source-contact"
                  @click="contactSource(source)"
                >
                  {{ $t('inbox.contact') }}
                </button>
              </li>
            </ul>
          </details>
        </div>

        <div v-if="loading" class="message assistant-message">
          <div
            class="message-content loading-content typing-indicator"
            role="status"
            aria-live="polite"
          >
            <span class="spinner" aria-hidden="true"></span>
            <span>{{ loadingStep || $t('chat.processing') }}</span>
          </div>
        </div>
      </div>

      <div class="chat-input">
        <form @submit.prevent="sendMessage">
          <div class="input-group">
            <input
              ref="inputField"
              v-model="userInput"
              type="text"
              :aria-label="$t('chat.question')"
              :placeholder="$t('chat.questionPlaceholder')"
              :disabled="loading"
            />
            <button
              type="submit"
              :disabled="loading || !userInput.trim()"
              class="btn btn-primary"
            >
              {{ $t('chat.send') }}
            </button>
            <button
              type="button"
              class="btn btn-outline"
              :disabled="loading || !userInput.trim()"
              @click="saveReflection"
            >
              {{ $t('chat.reflect') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <section class="brainstorm-panel" data-testid="brainstorm-panel">
      <h3>{{ $t('chat.brainstormTitle') }}</h3>
      <form class="brainstorm-form" @submit.prevent="startBrainstorm">
        <input
          v-model="brainstormTopicUrl"
          type="url"
          :placeholder="$t('chat.brainstormTopicUrl')"
          :aria-label="$t('chat.brainstormTopicUrl')"
          :disabled="brainstormBusy"
        />
        <input
          v-model="brainstormIdea"
          type="text"
          :placeholder="$t('chat.brainstormIdea')"
          :aria-label="$t('chat.brainstormIdea')"
          :disabled="brainstormBusy"
        />
        <button
          type="submit"
          class="btn btn-sm btn-primary"
          :disabled="brainstormBusy || (!brainstormTopicUrl.trim() && !brainstormIdea.trim())"
        >
          {{ $t('chat.brainstormStart') }}
        </button>
        <button
          v-if="brainstormSession"
          type="button"
          class="btn btn-sm btn-outline"
          @click="refreshBrainstorm"
        >
          {{ $t('chat.brainstormRefresh') }}
        </button>
        <button
          v-if="brainstormSession"
          type="button"
          class="btn btn-sm btn-outline"
          @click="stopBrainstorm"
        >
          {{ $t('chat.brainstormStop') }}
        </button>
      </form>

      <p v-if="brainstormError" class="error">{{ brainstormError }}</p>
      <template v-if="brainstormSnapshot">
        <p class="hint">{{ $t('chat.brainstormMode', { mode: brainstormSnapshot.mode }) }}</p>
        <h4>{{ $t('chat.brainstormContributions') }}</h4>
        <ul class="brainstorm-list coherence-card">
          <li v-for="item in brainstormSnapshot.contributions" :key="item.url">
            <strong>{{ item.title || item.url }}</strong>
            <span class="hint">{{ item.author }} · {{ item.date }}</span>
            <p>{{ item.body }}</p>
          </li>
        </ul>
        <h4>{{ $t('chat.brainstormUnverified') }}</h4>
        <ul class="brainstorm-list coherence-card">
          <li v-for="item in brainstormSnapshot.unverified" :key="item.url">
            <strong>{{ item.title || item.url }}</strong>
            <span class="hint">{{ item.signature.status }}</span>
            <p>{{ item.body }}</p>
          </li>
        </ul>
        <p v-if="!brainstormSnapshot.contributions.length && !brainstormSnapshot.unverified.length" class="empty-state">
          {{ $t('chat.brainstormEmpty') }}
        </p>
      </template>
    </section>

    <div class="chat-info">
      <h3>{{ $t('chat.howItWorks') }}</h3>
      <p>{{ $t('chat.howItWorksIntro') }}</p>
      <ul>
        <li>{{ $t('chat.howItWorksItems.indexed') }}</li>
        <li>{{ $t('chat.howItWorksItems.semantic') }}</li>
        <li>{{ $t('chat.howItWorksItems.generated') }}</li>
      </ul>
    </div>

    <ContactDialog
      :open="showContactDialog"
      :recipient="contactTarget"
      :resource-url="contactResource.url"
      :resource-title="contactResource.title"
      @close="showContactDialog = false"
    />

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
import {
  searchAlbert,
  chatCompletion,
  listDocuments,
  getCollectionId,
  setCollectionId,
  resolveCollectionId
} from '../services/albert'
import { notifyError, notifySuccess } from '../services/notifications'
import { parseDocumentMarkdown } from '../services/document'
import { fetchWebIdDisplayName } from '../services/profile'
import { renderMarkdown } from '../utils/markdown'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'
import { detectLanguage, getChatStrings } from '../utils/language'
import { buildChatHistory } from '../utils/chatHistory'
import { getUserFacingError } from '../utils/errors'
import { filterCitedSources, replaceDocumentReferences } from '../utils/chatSources'
import { readFileInPod, getPodRoot } from '../services/solid'
import { getContactSuggestions } from '../services/suggestions'
import { brainstorm } from '../actions/brainstorm'
import { reflectOn } from '../actions/reflect'
import ContactDialog from '../components/ContactDialog.vue'
import DocumentViewer from '../components/DocumentViewer.vue'

export default {
  name: 'ChatView',
  components: {
    ContactDialog,
    DocumentViewer
  },
  data () {
    return {
      userInput: '',
      messages: [
        {
          id: 1,
          role: 'assistant',
          greeting: true,
          content: this.$t('chat.greeting')
        }
      ],
      loading: false,
      loadingStep: '',
      showFilters: false,
      showCollectionSettings: false,
      collectionId: getCollectionId(),
      activeCollectionId: getCollectionId(),
      resolvingCollection: false,
      showContactDialog: false,
      contactTarget: {
        webId: '',
        name: ''
      },
      contactResource: {
        url: '',
        title: ''
      },
      viewer: {
        open: false,
        title: '',
        url: '',
        content: '',
        loading: false,
        error: ''
      },
      suggestions: [],
      suggestionsLoading: false,
      suggestionsError: '',
      showSuggestions: false,
      brainstormTopicUrl: '',
      brainstormIdea: '',
      brainstormSession: null,
      brainstormSnapshot: null,
      brainstormBusy: false,
      brainstormError: '',
      settings: {
        relevance: 'extended',
        method: 'hybrid',
        limit: 5,
        rerank: true,
        llmFilter: true,
        author: '',
        uri: '',
        date: ''
      }
    }
  },
  computed: {
    ...mapGetters(['activeNeed', 'sharedNeeds', 'sharedNeedsUrl', 'user', 'friends'])
  },
  watch: {
    activeNeed () {
      if (this.showSuggestions) {
        this.suggestions = []
        this.loadSuggestions()
      }
    },
    friends () {
      if (this.showSuggestions && this.activeNeed?.text) {
        this.suggestions = []
        this.loadSuggestions()
      }
    }
  },
  mounted () {
    // Pré-remplissage depuis un autre verbe (ex. « brainstormer » depuis un document).
    const { topicUrl, topic } = this.$route.query
    if (typeof topicUrl === 'string') this.brainstormTopicUrl = topicUrl
    if (typeof topic === 'string' && topic.trim()) this.brainstormIdea = topic

    // Scroll vers le bas quand les messages changent
    this.$nextTick(() => {
      this.scrollToBottom()
      this.focusInput()
    })
  },
  updated () {
    this.scrollToBottom()
  },
  methods: {
    renderMarkdown (content) {
      return renderMarkdown(content)
    },

    focusInput () {
      this.$nextTick(() => {
        this.$refs.inputField?.focus()
      })
    },

    async saveReflection () {
      const body = this.userInput.trim()
      const author = this.user?.webId
      if (!body || !author || this.loading) return

      try {
        const containerUrl = await getPodRoot()
        await reflectOn({
          topic: body.slice(0, 120),
          body,
          containerUrl,
          author
        })
        notifySuccess(this.$t('chat.reflectionSaved'))
      } catch (error) {
        notifyError(this.$t('chat.reflectionError', { error: this.friendlyError(error) }))
      }
    },

    async startBrainstorm () {
      if (this.brainstormBusy) return
      const topicUrl = this.brainstormTopicUrl.trim()
      const idea = this.brainstormIdea.trim()
      if (!topicUrl && !idea) return

      this.brainstormBusy = true
      this.brainstormError = ''
      try {
        if (this.brainstormSession) this.brainstormSession.stop()

        const options = {
          topic: topicUrl || idea,
          topicUrl,
          idea,
          dependencies: {
            onUpdate: (snapshot) => { this.brainstormSnapshot = snapshot }
          }
        }
        if (idea) {
          const author = this.user?.webId
          if (!author) {
            notifyError(this.$t('pod.notifications.noWebId'))
            return
          }
          options.containerUrl = await getPodRoot()
          options.author = author
        }

        const session = await brainstorm(options)
        this.brainstormSession = session
        this.brainstormSnapshot = session.getSnapshot()
        session.start()
      } catch (error) {
        this.brainstormError = this.friendlyError(error)
      } finally {
        this.brainstormBusy = false
      }
    },

    async refreshBrainstorm () {
      if (!this.brainstormSession) return
      try {
        this.brainstormSnapshot = await this.brainstormSession.refresh()
      } catch (error) {
        this.brainstormError = this.friendlyError(error)
      }
    },

    stopBrainstorm () {
      if (!this.brainstormSession) return
      this.brainstormSession.stop()
      this.brainstormSession = null
    },

    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },

    saveCollection () {
      const id = this.collectionId.trim()
      setCollectionId(id)
      this.activeCollectionId = id
      notifySuccess(this.$t('chat.settings.collectionSaved', { id: id || '—' }))
    },

    async resolveCollection () {
      this.resolvingCollection = true
      try {
        const result = await resolveCollectionId()
        this.collectionId = String(result.id)
        this.activeCollectionId = String(result.id)
        setCollectionId(result.id)
        notifySuccess(this.$t('chat.settings.collectionResolved', {
          name: result.name,
          id: result.id
        }))
      } catch (error) {
        notifyError(this.$t('chat.settings.collectionError', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.resolvingCollection = false
      }
    },

    contactSource (source) {
      if (!source.author) return
      this.contactTarget = {
        webId: source.author,
        name: getWebIdDisplayName(source.author)
      }
      this.contactResource = {
        url: source.uri,
        title: source.title
      }
      this.showContactDialog = true
    },

    toggleSuggestions () {
      this.showSuggestions = !this.showSuggestions
      if (this.showSuggestions && this.suggestions.length === 0) {
        this.loadSuggestions()
      }
    },

    async loadSuggestions () {
      if (!this.activeNeed?.text) return

      this.suggestionsLoading = true
      this.suggestionsError = ''
      try {
        this.suggestions = await getContactSuggestions({
          query: this.activeNeed.text,
          sharedNeeds: this.sharedNeeds.filter(
            (need) => need.id !== this.activeNeed?.id
          ),
          friends: this.friends,
          excludeWebId: this.user?.webId || ''
        })
      } catch (error) {
        console.error('Chargement des suggestions impossible :', error)
        this.suggestionsError = this.$t('chat.suggestions.error', {
          error: this.friendlyError(error)
        })
      } finally {
        this.suggestionsLoading = false
      }
    },

    contactSuggestion (suggestion) {
      const document = suggestion.documents[0]
      this.contactTarget = {
        webId: suggestion.webId,
        name: suggestion.name
      }
      this.contactResource = document
        ? { url: document.uri, title: document.title }
        : { url: '', title: '' }
      this.showContactDialog = true
    },

    suggestionReason (suggestion) {
      const hasDocuments = suggestion.documents.length > 0
      const hasNeeds = suggestion.needs.length > 0
      let reason = ''
      if (hasDocuments && hasNeeds) reason = this.$t('chat.suggestions.reasonBoth')
      else if (hasDocuments) reason = this.$t('chat.suggestions.reasonDocuments')
      else if (hasNeeds) reason = this.$t('chat.suggestions.reasonNeeds')

      const skills = suggestion.matchedSkills || []
      if (skills.length === 0) return reason
      if (!reason) {
        return this.$t('chat.suggestions.reasonSkills', {
          skills: skills.join(', ')
        })
      }
      return `${this.$t('chat.suggestions.reasonSkills', {
        skills: skills.join(', ')
      })} ${reason}`
    },

    profileUrl (webId) {
      return getWebIdProfileUrl(webId)
    },

    openSource (source) {
      if (!source?.uri) return

      this.viewer = {
        open: true,
        title: source.title || source.uri,
        url: source.uri,
        content: source.content || '',
        loading: !source.content,
        error: ''
      }

      if (!source.content) {
        this.loadSourceContent(source)
      }
    },

    async loadSourceContent (source) {
      try {
        const content = await readFileInPod(source.uri)
        let title = source.title || source.uri
        let body = content

        if (/\.(md|markdown)$/i.test(source.uri)) {
          const { frontmatter, body: markdownBody } = parseDocumentMarkdown(content)
          title = frontmatter.name || title
          body = markdownBody.trim()
        }

        this.viewer = {
          open: true,
          title,
          url: source.uri,
          content: body,
          loading: false,
          error: ''
        }
      } catch {
        // Repli pour les ressources publiques d'un autre Pod.
        try {
          const response = await fetch(source.uri)
          if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
          const content = await response.text()
          this.viewer = {
            open: true,
            title: source.title || source.uri,
            url: source.uri,
            content,
            loading: false,
            error: ''
          }
        } catch (error) {
          this.viewer = {
            ...this.viewer,
            loading: false,
            error: this.$t('viewer.loadError', { error: this.friendlyError(error) })
          }
        }
      }
    },

    handleMessageClick (event, message) {
      const anchor = event.target.closest?.('a')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      if (!href) return

      const source = (message.sources || []).find((item) =>
        item.uri === href ||
        href.startsWith(item.uri) ||
        item.uri.startsWith(href)
      )

      if (!source) return

      event.preventDefault()
      this.openSource(source)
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

    normalizeDate (value) {
      if (value instanceof Date) return value.toISOString()
      return value || ''
    },

    buildMetadataFilters () {
      const filters = []

      if (this.settings.author.trim()) {
        filters.push({
          key: 'author',
          type: 'eq',
          value: this.settings.author.trim()
        })
      }
      if (this.settings.uri.trim()) {
        filters.push({
          key: 'uri',
          type: 'co',
          value: this.settings.uri.trim()
        })
      }
      if (this.settings.date.trim()) {
        filters.push({
          key: 'date',
          type: 'co',
          value: this.settings.date.trim()
        })
      }

      if (filters.length === 0) return undefined
      if (filters.length === 1) return filters[0]
      return { operator: 'and', filters }
    },

    resetFilters () {
      this.settings.author = ''
      this.settings.uri = ''
      this.settings.date = ''
    },

    clearActiveNeed () {
      this.$store.commit('SET_ACTIVE_NEED', null)
    },

    scrollToBottom () {
      const container = this.$refs.messagesContainer
      if (container) {
        container.scrollTop = container.scrollHeight
      }
    },

    async sendMessage () {
      if (!this.userInput.trim() || this.loading) return

      // Ajouter le message utilisateur
      const userMessage = {
        id: Date.now(),
        role: 'user',
        content: this.userInput
      }

      this.messages.push(userMessage)
      this.userInput = ''
      this.loading = true
      this.loadingStep = this.$t('chat.steps.searching')

      // Langue de la conversation : la dernière question fait foi, avec
      // repli sur l'historique si elle est trop courte (« and for python? »).
      const userTexts = this.messages
        .filter((message) => message.role === 'user')
        .map((message) => message.content)
      const latestLanguage = detectLanguage(userTexts[userTexts.length - 1])
      const language = latestLanguage === 'unknown'
        ? detectLanguage(userTexts.join(' '))
        : latestLanguage
      const strings = getChatStrings(language)

      try {
        // 1. Récupération des documents pertinents dans la collection du projet
        let documentContext = ''
        let needsContext = ''
        let sourceItems = []
        try {
          const userMessages = this.messages.filter((message) => message.role === 'user')
          const currentQuestion = userMessages[userMessages.length - 1]?.content ||
            userMessage.content
          const previousQuestion = userMessages[userMessages.length - 2]?.content || ''
          const isFollowUp = currentQuestion.length < 30 ||
            /^¿?(en|ou|et|pour|avec|dans|sur|au|aux|y|o|para|con|de)\b/i.test(currentQuestion)
          const baseQuery = isFollowUp && previousQuestion
            ? `${previousQuestion} ${currentQuestion}`
            : currentQuestion
          // Le besoin actif reste dans le prompt, mais ne doit pas polluer
          // la recherche d'une question sur un autre sujet.
          const searchQuery = baseQuery

          const searchOptions = {
            method: this.settings.method,
            limit: this.settings.limit,
            rerank: this.settings.rerank,
            llm_filter: this.settings.llmFilter
          }
          const metadataFilters = this.buildMetadataFilters()
          if (metadataFilters) {
            searchOptions.metadata_filters = metadataFilters
          }

          const searchResult = await searchAlbert(searchQuery, searchOptions)
          this.loadingStep = this.$t('chat.steps.analyzing')
          const results = searchResult?.data ?? []

          // Écarte les résultats d'index obsolètes : un document supprimé
          // peut rester quelques temps dans le vector store.
          let allowedDocumentIds = null
          try {
            const documentsResponse = await listDocuments()
            const currentDocuments = documentsResponse?.data || []
            allowedDocumentIds = new Set(
              currentDocuments.map((document) => document.id)
            )
          } catch (documentsError) {
            console.warn(
              'Vérification des documents courants impossible :',
              documentsError.message
            )
          }

          const chunks = results
            .map((result) => result.chunk || result)
            .filter((chunk) => chunk && chunk.content)
            .filter((chunk) =>
              !allowedDocumentIds || allowedDocumentIds.has(chunk.document_id)
            )

          // Regroupe les chunks par document et retire le frontmatter YAML
          // du contexte envoyé au modèle.
          const documentsByUri = new Map()
          for (const chunk of chunks) {
            const { frontmatter, body } = parseDocumentMarkdown(chunk.content)
            const uri = frontmatter.uri || chunk.metadata?.uri ||
              `document-${chunk.document_id}`
            const cleanBody = body.trim()
            if (!cleanBody) continue

            const existing = documentsByUri.get(uri)
            if (existing) {
              existing.body += `\n\n${cleanBody}`
            } else {
              documentsByUri.set(uri, {
                uri,
                title: frontmatter.name || strings.untitled,
                type: frontmatter.type === 'NeedCollection'
                  ? 'besoins partagés'
                  : 'document',
                author: frontmatter.author || chunk.metadata?.author || '',
                date: this.normalizeDate(frontmatter.date || chunk.metadata?.date),
                body: cleanBody
              })
            }
          }

          const documents = [...documentsByUri.values()]
          sourceItems = documents.map((document) => ({
            uri: document.uri,
            title: document.title,
            author: document.author,
            content: document.body
          }))

          documentContext = documents
            .map((document) => [
              `[Titre : ${document.title}]`,
              `Type : ${document.type}`,
              `URI : ${document.uri}`,
              document.author ? `Auteur : ${document.author}` : '',
              document.date ? `Date : ${document.date}` : '',
              'Contenu :',
              document.body
            ].filter(Boolean).join('\n'))
            .join('\n\n---\n\n')
        } catch (searchError) {
          console.warn('Recherche RAG indisponible, poursuite sans contexte :', searchError.message)
        }

        // 1-bis. Ajout du besoin actif et des besoins partagés au contexte.
        // Ces éléments ne sont pas dans le vector store Albert : ils vivent
        // sur le Pod et doivent être fournis explicitement au modèle.
        const activeAuthor = this.activeNeed?.author || this.user?.webId || ''
        let activeAuthorName = this.activeNeed?.authorName || ''
        if (activeAuthor && !activeAuthorName) {
          activeAuthorName = await fetchWebIdDisplayName(activeAuthor)
        }

        const needs = []
        if (this.activeNeed?.text) {
          const activeFriend = this.friends.find(
            (friend) => friend.webId === this.activeNeed.sourceWebId
          )
          needs.push({
            type: 'active',
            id: this.activeNeed.id,
            text: this.activeNeed.text,
            author: activeAuthor,
            authorName: activeAuthorName || getWebIdDisplayName(activeAuthor),
            date: this.activeNeed.date || '',
            skills: activeFriend?.skills || [],
            uri: this.activeNeed.uri ||
              (this.activeNeed.shared && this.sharedNeedsUrl
                ? `${this.sharedNeedsUrl}#need-${this.activeNeed.id}`
                : '')
          })
        }
        for (const need of this.sharedNeeds) {
          if (!need.text || need.id === this.activeNeed?.id) continue
          needs.push({
            type: 'shared',
            id: need.id,
            text: need.text,
            author: need.author || '',
            authorName: need.authorName || getWebIdDisplayName(need.author),
            date: need.date || '',
            uri: this.sharedNeedsUrl ? `${this.sharedNeedsUrl}#need-${need.id}` : ''
          })
        }

        needsContext = needs
          .map((need) => [
            `[Besoin exprimé par ${need.authorName || 'anonyme'}]`,
            `Type : ${need.type === 'active' ? 'besoin actif de l’utilisateur' : 'besoin partagé'}`,
            need.author ? `Auteur : ${need.authorName}` : '',
            need.author ? `Profil : ${getWebIdProfileUrl(need.author)}` : '',
            need.skills?.length ? `${strings.skills} : ${need.skills.join(', ')}` : '',
            need.date ? `Date : ${need.date}` : '',
            need.uri ? `URI : ${need.uri}` : '',
            `Besoin : ${need.text}`
          ].filter(Boolean).join('\n'))
          .join('\n\n')

        const context = [documentContext, needsContext]
          .filter(Boolean)
          .join('\n\n---\n\n')

        if (needsContext && this.sharedNeedsUrl) {
          sourceItems.push({
            uri: this.sharedNeedsUrl,
            title: strings.sharedNeeds
          })
        }

        // Besoin actif provenant d'un ami : sa source est le needs.md de son Pod.
        if (
          this.activeNeed?.sourceUrl &&
          this.activeNeed.sourceUrl !== this.sharedNeedsUrl
        ) {
          sourceItems.push({
            uri: this.activeNeed.sourceUrl,
            title: this.activeNeed.sourceName
              ? `${strings.sharedNeeds} — ${this.activeNeed.sourceName}`
              : strings.sharedNeeds
          })
        }

        this.loadingStep = this.$t('chat.steps.generating')

        // 2. Prompt constructif, limité aux documents et besoins fournis
        const relevanceInstructions = this.settings.relevance === 'direct'
          ? [
              '1. Une affirmation courte sur une activité (« je suis film-maker », « je suis développeur ») est une demande de mise en relation : retiens les documents qui parlent d\'activités connexes.',
              '2. Ne retiens ensuite que les documents et besoins qui répondent directement à la question ou à cette activité.',
              '3. Ignore les documents et besoins seulement connexes ou hors sujet.',
              '4. Termine par une synthèse répondant à la question.'
            ]
          : [
              '1. Identifie les documents et besoins qui ont un rapport avec la question, même indirect.',
              '2. Pour chaque élément pertinent, indique son titre ou son type, son lien et l\'information utile.',
              '3. Termine par une synthèse répondant à la question.'
            ]

        const relevanceConstraints = this.settings.relevance === 'direct'
          ? [
              `- Si aucun document ou besoin ne répond directement (ou via une activité connexe pour une affirmation courte), réponds exactement : « ${strings.refusal} »`,
              '- Ne mentionne pas les documents ou besoins qui ne répondent pas directement.'
            ]
          : [
              '- Ne commence pas par une phrase négative.',
              `- Ne dis pas « ${strings.refusal} » s'il existe au moins un document ou besoin en rapport avec la question.`
            ]

        const groundingRules = this.settings.relevance === 'direct'
          ? [
              '- Chaque affirmation factuelle doit être présente dans les documents fournis ; tu peux reformuler et traduire, sans ajouter d\'information absente.',
              '- N\'utilise aucune connaissance générale sur Python, les frameworks, les outils ou les méthodes.'
            ]
          : [
              '- Chaque affirmation factuelle doit être présente dans les documents fournis ; tu peux reformuler et traduire, sans ajouter d\'information absente.',
              '- Si la question demande des outils, bibliothèques, étapes ou conseils absents des documents, ne les invente pas : présente les documents et besoins pertinents, puis indique que ces détails ne sont pas présents.',
              '- N\'utilise aucune connaissance générale sur Python, les frameworks, les outils ou les méthodes.',
              '- Mentionne explicitement tous les documents et besoins pertinents, y compris les profils de développeurs ou les compétences.',
              '- Pour une question comme « qui d\'autre ? » ou « c\'est tout ? », vérifie tous les éléments fournis et liste ceux qui sont pertinents.',
              `- Si aucun document ou besoin n'est pertinent, réponds exactement : « ${strings.refusal} »`
            ]

        const systemPrompt = context
          ? [
              'Tu es un assistant documentaire.',
              'Réponds à la question en utilisant uniquement les documents et besoins fournis.',
              `- Réponds en ${strings.languageName}, dans la même langue que la question de l'utilisateur.`,
              '- Tous les titres de section que tu produis doivent être dans la langue de la réponse.',
              '- Ne traduis pas les titres des documents ni les citations : conserve-les tels quels.',
              '',
              'Règle absolue :',
              '- Si au moins un document ou besoin fourni a un rapport avec la question, tu DOIS répondre en présentant ces éléments. Le refus n\'est autorisé que si AUCUN document fourni n\'a de rapport.',
              '- Une affirmation courte sur une identité ou une activité (par exemple « je suis film-maker », « je suis réalisateur », « je suis développeur ») est une demande de mise en relation : présente les documents qui parlent d\'activités connexes (écriture, scénarios, cinéma, développement, etc.), même si les mots exacts n\'y figurent pas.',
              '- Ne dis jamais qu\'aucun document ne mentionne un sujet si un document du contexte aborde ce sujet, même avec des mots différents.',
              '- Le besoin actif ne doit être mentionné que si la question porte sur les besoins, les centres d\'intérêt ou un sujet directement lié à son texte. Pour une question sur un métier ou une activité, ignore-le s\'il n\'a aucun rapport.',
              '- Les documents peuvent être dans une autre langue que la question : comprends-les et réponds dans la langue de la question.',
              '',
              'Méthode obligatoire :',
              ...relevanceInstructions,
              '',
              'Contraintes :',
              ...relevanceConstraints,
              '- Pour les questions sur les centres d\'intérêt, les attentes ou les besoins, appuie-toi sur le besoin actif et les besoins partagés.',
              '- Certains documents peuvent être des collections de besoins partagés (type NeedCollection) : utilise-les pour répondre aux questions sur les centres d\'intérêt ou les besoins.',
              '- Pour désigner l\'auteur d\'un besoin, utilise son identifiant et un lien Markdown vers son profil. N\'écris pas « l\'utilisateur actuel ».',
              '- Exemple : [connect](https://connect.solidcommunity.net/profile/card) est intéressé par la cuisine.',
              '- Le besoin actif est celui de l\'utilisateur courant ; désigne-le par son identifiant et son profil.',
              '- Ne mentionne le besoin actif que s\'il est pertinent pour la question ; sinon ignore-le.',
              '- Ne confonds pas un besoin avec un document : présente-le comme un besoin exprimé.',
              '- Ne recopie pas les en-têtes « Document » ou « Besoin » ni les URI dans le corps de la réponse.',
              '- Ne numérote jamais les documents ou besoins (« Document 1 », « Document 4 », « Besoin 1 »). Utilise leur titre ou le nom de l\'auteur.',
              '- Ne commence pas par une section « Documents et besoins pertinents ». Réponds directement à la question.',
              '- Ne mentionne que les documents et besoins réellement pertinents. Ignore les documents hors sujet, même s\'ils figurent dans le contexte.',
              '- Pour citer une source, utilise un libellé lisible (le titre du document ou « ' + strings.sharedNeeds + ' »), pas « Document 1 ».',
              '- Cite les sources avec un lien Markdown.',
              '- N\'ajoute pas de connaissances externes, d\'anecdotes ou de propositions de services.',
              '',
              'Règles de grounding :',
              ...groundingRules,
              '',
              'Documents et besoins :',
              context
            ].join('\n')
          : [
              'Tu es un assistant documentaire.',
              'Aucun document ni besoin pertinent n\'a été trouvé.',
              `Réponds exactement : « ${strings.refusal} »`
            ].join('\n')

        // Le message d'accueil est purement décoratif : l'envoyer comme
        // historique « assistant » pousse le modèle à répondre par un refus
        // lorsqu'il croit que la conversation a déjà commencé.
        const chatMessages = buildChatHistory(this.messages)

        const data = await chatCompletion(
          [
            { role: 'system', content: systemPrompt },
            ...chatMessages
          ],
          { model: 'openweight-medium', temperature: 0 }
        )

        let assistantContent = data?.choices?.[0]?.message?.content || strings.noAnswer

        // Remplace les références numériques « Document N » par le titre réel.
        // Cela évite les réponses qui commencent par « Document 4 ».
        assistantContent = replaceDocumentReferences(assistantContent, sourceItems)

        // 3. Afficher uniquement les sources réellement utilisées.
        // Si le modèle n'en cite aucune, on retombe sur toutes les sources
        // trouvées pour ne pas perdre l'information.
        const uniqueSources = [...new Map(
          sourceItems.map((item) => [item.uri, item])
        ).values()]

        const displayedSources = filterCitedSources(
          assistantContent,
          uniqueSources,
          this.sharedNeedsUrl
        )

        // Les sources sont affichées dans un panneau repliable sous la
        // réponse, plutôt que concaténées au texte du modèle.
        const assistantMessage = {
          id: Date.now() + 1,
          role: 'assistant',
          content: assistantContent,
          sources: displayedSources
        }

        this.messages.push(assistantMessage)
      } catch (error) {
        const errorMessage = {
          id: Date.now() + 1,
          role: 'assistant',
          content: this.$t('chat.error', { error: this.friendlyError(error) })
        }
        this.messages.push(errorMessage)
      } finally {
        this.loading = false
        this.loadingStep = ''
        this.focusInput()
      }
    }
  }
}
</script>

<style scoped>
.chat-view {
  max-width: 800px;
  margin: 0 auto;
}

.active-need {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  background: #e8f5e9;
  border: 1px solid #a5d6a7;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
}

.suggestions {
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
}

.suggestions-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.suggestions-header h3 {
  margin: 0;
  font-size: 1rem;
}

.suggestions-body {
  margin-top: 0.75rem;
}

.suggestion-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.6rem;
}

.suggestion-card {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  background: #f8f9fa;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
}

.suggestion-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.suggestion-main > a {
  font-weight: 600;
  color: #1976D2;
}

.suggestion-skills {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: #2e7d32;
}

.suggestion-docs,
.suggestion-needs {
  margin: 0.2rem 0 0 1rem;
  padding: 0;
  font-size: 0.85rem;
}

.suggestion-needs li {
  color: #455a64;
}

.error {
  color: #c62828;
}

[data-theme="dark"] .suggestions,
[data-theme="dark"] .suggestion-card {
  background: #1e1e1e;
  border-color: #3a3a3a;
  color: #e6e6e6;
}

[data-theme="dark"] .suggestion-needs li {
  color: #b0bec5;
}

[data-theme="dark"] .suggestion-skills {
  color: #a5d6a7;
}

.chat-settings,
.chat-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
}

.chat-filters {
  background: #f8f9fa;
}

.collection-settings {
  align-items: center;
}

.collection-settings .setting {
  min-width: 16rem;
}

.collection-current {
  margin: 0;
  align-self: center;
}

.chat-settings .setting,
.chat-filters .setting {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.chat-settings label,
.chat-filters label {
  font-size: 0.72rem;
  font-weight: bold;
  color: #495057;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.setting-checkbox {
  justify-content: flex-end;
}

.setting-checkbox label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  text-transform: none;
  letter-spacing: normal;
  font-size: 0.85rem;
}

.chat-settings select,
.chat-filters select,
.chat-settings input,
.chat-filters input {
  min-width: 150px;
  padding: 0.35rem 0.5rem;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-family: inherit;
}

.settings-hint {
  margin: -0.5rem 0 1rem;
  color: #6c757d;
  font-size: 0.8rem;
}

.loading-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid #c7c7c7;
  border-top-color: #1976D2;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.btn-sm {
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
}

.btn-outline {
  background-color: transparent;
  color: #1976D2;
  border: 1px solid #1976D2;
}

.chat-container {
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 2rem;
  height: 500px;
  display: flex;
  flex-direction: column;
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  background: #f8f9fa;
}

.message {
  margin-bottom: 1rem;
  max-width: 80%;
}

.message-header {
  font-size: 0.875rem;
  margin-bottom: 0.25rem;
}

.message-content {
  padding: 0.75rem;
  border-radius: 8px;
  background: #e9ecef;
  overflow-wrap: anywhere;
}

.message-content :deep(a) {
  color: inherit;
  text-decoration: underline;
}

.message-content :deep(a:hover) {
  text-decoration-thickness: 2px;
}

.message-content :deep(code) {
  padding: 0 0.25rem;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.08);
  font-family: monospace;
}

.message-sources {
  margin-top: 0.4rem;
  font-size: 0.85rem;
}

.message-sources summary {
  cursor: pointer;
  color: #1565C0;
  font-weight: bold;
  padding: 0.2rem 0;
}

.message-sources summary:focus-visible {
  outline: 2px solid #1565C0;
  outline-offset: 2px;
  border-radius: 3px;
}

.message-sources ul {
  margin: 0.4rem 0 0 1.2rem;
  padding: 0;
}

.message-sources li {
  margin-bottom: 0.25rem;
  overflow-wrap: anywhere;
}

.message-sources a {
  color: #1565C0;
}

.source-open {
  border: none;
  background: transparent;
  color: #1565C0;
  font: inherit;
  font-weight: 600;
  text-align: left;
  padding: 0;
  cursor: pointer;
  text-decoration: underline;
}

.source-open:hover,
.source-open:focus-visible {
  color: #0d47a1;
  text-decoration-thickness: 2px;
}

.source-external {
  display: inline-block;
  margin-left: 0.35rem;
  color: #1565C0;
  text-decoration: none;
  font-weight: bold;
}

.source-contact {
  margin-left: 0.5rem;
  padding: 0.1rem 0.4rem;
  font-size: 0.75rem;
}

.user-message {
  margin-left: auto;
}

.user-message .message-content {
  background: #1976D2;
  color: white;
}

.assistant-message {
  margin-right: auto;
}

.assistant-message .message-content {
  background: #e9ecef;
}

.typing-indicator {
  color: #6c757d;
  font-style: italic;
}

.chat-input {
  border-top: 1px solid #dee2e6;
  padding: 1rem;
  background: #fff;
}

.input-group {
  display: flex;
  gap: 0.5rem;
}

.input-group input {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid #ccc;
  border-radius: 4px;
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

.chat-info {
  background: #e3f2fd;
  padding: 1rem;
  border-radius: 8px;
}

.chat-info ul {
  margin: 1rem 0;
  padding-left: 1.5rem;
}

.chat-info li {
  margin-bottom: 0.5rem;
}

.brainstorm-panel {
  margin-top: 1rem;
  padding: 1rem;
  border: 1px solid var(--border);
  border-left: 4px solid var(--primary);
  border-radius: 10px;
  background: var(--surface);
}

.brainstorm-form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.brainstorm-form input {
  flex: 1 1 14rem;
  min-width: 0;
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: 6px;
}

.brainstorm-list {
  list-style: none;
  margin: 0.35rem 0 0.9rem;
  padding: 0;
}

.brainstorm-list li {
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid var(--border);
}

.brainstorm-list li:last-child {
  border-bottom: none;
}

.input-group input:focus-visible,
.btn:focus-visible {
  outline: 2px solid #1565C0;
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .chat-container {
    height: 60vh;
  }

  .message {
    max-width: 95%;
  }

  .chat-settings,
  .chat-filters {
    flex-direction: column;
    align-items: stretch;
  }

  .input-group {
    flex-direction: column;
  }
}
</style>
