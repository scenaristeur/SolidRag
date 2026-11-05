<template>
  <div class="chat-view">
    <h2>Chat RAG avec Albert</h2>

    <div v-if="activeNeed" class="active-need">
      <div>
        <strong>Besoin actif :</strong> {{ activeNeed.text }}
      </div>
      <button type="button" class="btn btn-sm btn-outline" @click="clearActiveNeed">
        Retirer
      </button>
    </div>

    <div class="chat-settings">
      <div class="setting">
        <label for="relevanceMode">Pertinence</label>
        <select id="relevanceMode" v-model="settings.relevance">
          <option value="extended">Étendue</option>
          <option value="direct">Directe</option>
        </select>
      </div>

      <div class="setting">
        <label for="searchMethod">Méthode</label>
        <select id="searchMethod" v-model="settings.method">
          <option value="hybrid">Hybride</option>
          <option value="semantic">Sémantique</option>
          <option value="lexical">Lexicale</option>
        </select>
      </div>

      <div class="setting">
        <label for="documentLimit">Documents</label>
        <select id="documentLimit" v-model.number="settings.limit">
          <option :value="3">3</option>
          <option :value="5">5</option>
          <option :value="10">10</option>
        </select>
      </div>

      <button
        type="button"
        class="btn btn-sm btn-outline"
        @click="showFilters = !showFilters"
      >
        {{ showFilters ? 'Masquer les filtres' : 'Filtres' }}
      </button>
    </div>

    <div v-if="showFilters" class="chat-filters">
      <div class="setting">
        <label for="filterAuthor">Auteur (WebID)</label>
        <input
          id="filterAuthor"
          v-model="settings.author"
          type="text"
          placeholder="https://..."
        />
      </div>

      <div class="setting">
        <label for="filterUri">URI du document</label>
        <input
          id="filterUri"
          v-model="settings.uri"
          type="text"
          placeholder="https://..."
        />
      </div>

      <div class="setting">
        <label for="filterDate">Date</label>
        <input
          id="filterDate"
          v-model="settings.date"
          type="text"
          placeholder="2026-11"
        />
      </div>

      <button type="button" class="btn btn-sm btn-outline" @click="resetFilters">
        Réinitialiser
      </button>
    </div>

    <p class="settings-hint">
      Directe : réponses strictement liées. Étendue : inclut les documents connexes.
    </p>

    <div class="chat-container">
      <div class="chat-messages" ref="messagesContainer">
        <div
          v-for="message in messages"
          :key="message.id"
          class="message"
          :class="{ 'user-message': message.role === 'user', 'assistant-message': message.role === 'assistant' }"
        >
          <div class="message-header">
            <strong>{{ message.role === 'user' ? 'Vous' : 'Assistant' }}</strong>
          </div>
          <div class="message-content" v-html="renderMarkdown(message.content)"></div>
        </div>

        <div v-if="loading" class="message assistant-message">
          <div
            class="message-content loading-content typing-indicator"
            role="status"
            aria-live="polite"
          >
            <span class="spinner" aria-hidden="true"></span>
            <span>{{ loadingStep || 'Traitement en cours…' }}</span>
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
              placeholder="Posez votre question..."
              :disabled="loading"
            />
            <button
              type="submit"
              :disabled="loading || !userInput.trim()"
              class="btn btn-primary"
            >
              Envoyer
            </button>
          </div>
        </form>
      </div>
    </div>

    <div class="chat-info">
      <h3>Comment ça marche ?</h3>
      <p>
        Cette fonctionnalité utilise Albert RAG pour rechercher des informations
        dans vos documents publiés sur Solid et vous fournir des réponses pertinentes.
      </p>
      <ul>
        <li>Les documents sont indexés automatiquement</li>
        <li>La recherche sémantique trouve les contenus les plus pertinents</li>
        <li>Un modèle d'IA génère une réponse basée sur le contexte trouvé</li>
      </ul>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { searchAlbert, chatCompletion, listDocuments } from '../services/albert'
import { parseDocumentMarkdown } from '../services/document'
import { renderMarkdown } from '../utils/markdown'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'

export default {
  name: 'ChatView',
  data () {
    return {
      userInput: '',
      messages: [
        {
          id: 1,
          role: 'assistant',
          content: 'Bonjour ! Je suis votre assistant RAG. Posez-moi une question sur vos documents Solid pour commencer.'
        }
      ],
      loading: false,
      loadingStep: '',
      showFilters: false,
      settings: {
        relevance: 'extended',
        method: 'hybrid',
        limit: 10,
        author: '',
        uri: '',
        date: ''
      }
    }
  },
  computed: {
    ...mapGetters(['activeNeed', 'sharedNeeds', 'sharedNeedsUrl', 'user'])
  },
  mounted () {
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
      this.loadingStep = 'Recherche dans la collection…'

      try {
        // 1. Récupération des documents pertinents dans la collection du projet
        let documentContext = ''
        let needsContext = ''
        let sources = []
        try {
          const userMessages = this.messages.filter((message) => message.role === 'user')
          const currentQuestion = userMessages[userMessages.length - 1]?.content ||
            userMessage.content
          const previousQuestion = userMessages[userMessages.length - 2]?.content || ''
          const isFollowUp = currentQuestion.length < 30 ||
            /^(en|ou|et|pour|avec|dans|sur|au|aux)\b/i.test(currentQuestion)
          const baseQuery = isFollowUp && previousQuestion
            ? `${previousQuestion} ${currentQuestion}`
            : currentQuestion
          const searchQuery = this.activeNeed?.text
            ? `${this.activeNeed.text} ${baseQuery}`
            : baseQuery

          const searchOptions = {
            method: this.settings.method,
            limit: this.settings.limit
          }
          const metadataFilters = this.buildMetadataFilters()
          if (metadataFilters) {
            searchOptions.metadata_filters = metadataFilters
          }

          const searchResult = await searchAlbert(searchQuery, searchOptions)
          this.loadingStep = 'Analyse des documents…'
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
                title: frontmatter.name || 'Sans titre',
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
          sources = documents.map((document) => document.uri)

          documentContext = documents
            .map((document, index) => [
              `[Document ${index + 1}]`,
              `Type : ${document.type}`,
              `Titre : ${document.title}`,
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
        const needs = []
        if (this.activeNeed?.text) {
          needs.push({
            type: 'active',
            id: this.activeNeed.id,
            text: this.activeNeed.text,
            author: this.activeNeed.author || this.user?.webId || '',
            date: this.activeNeed.date || '',
            uri: this.activeNeed.shared && this.sharedNeedsUrl
              ? `${this.sharedNeedsUrl}#need-${this.activeNeed.id}`
              : ''
          })
        }
        for (const need of this.sharedNeeds) {
          if (!need.text || need.id === this.activeNeed?.id) continue
          needs.push({
            type: 'shared',
            id: need.id,
            text: need.text,
            author: need.author || '',
            date: need.date || '',
            uri: this.sharedNeedsUrl ? `${this.sharedNeedsUrl}#need-${need.id}` : ''
          })
        }

        needsContext = needs
          .map((need, index) => [
            `[Besoin ${index + 1}]`,
            `Type : ${need.type === 'active' ? 'besoin actif de l’utilisateur' : 'besoin partagé'}`,
            need.author ? `Auteur : ${getWebIdDisplayName(need.author)}` : '',
            need.author ? `Profil : ${getWebIdProfileUrl(need.author)}` : '',
            need.date ? `Date : ${need.date}` : '',
            need.uri ? `URI : ${need.uri}` : '',
            `Besoin : ${need.text}`
          ].filter(Boolean).join('\n'))
          .join('\n\n')

        const context = [documentContext, needsContext]
          .filter(Boolean)
          .join('\n\n---\n\n')

        if (needsContext && this.sharedNeedsUrl) {
          sources.push(this.sharedNeedsUrl)
        }

        this.loadingStep = 'Génération de la réponse…'

        // 2. Prompt constructif, limité aux documents et besoins fournis
        const relevanceInstructions = this.settings.relevance === 'direct'
          ? [
              '1. Ne retiens que les documents et besoins qui répondent directement à la question.',
              '2. Ignore les documents et besoins seulement connexes ou hors sujet.',
              '3. Termine par une synthèse répondant à la question.'
            ]
          : [
              '1. Identifie les documents et besoins qui ont un rapport avec la question, même indirect.',
              '2. Pour chaque élément pertinent, indique son titre ou son type, son lien et l\'information utile.',
              '3. Termine par une synthèse répondant à la question.'
            ]

        const relevanceConstraints = this.settings.relevance === 'direct'
          ? [
              '- Si aucun document ou besoin ne répond directement, réponds exactement : « Je ne trouve pas cette information dans les documents indexés. »',
              '- Ne mentionne pas les documents ou besoins qui ne répondent pas directement.'
            ]
          : [
              '- Ne commence pas par une phrase négative.',
              '- Ne dis pas « Je ne trouve pas cette information » s\'il existe au moins un document ou besoin en rapport avec la question.'
            ]

        const systemPrompt = context
          ? [
              'Tu es un assistant documentaire.',
              'Réponds à la question en utilisant uniquement les documents et besoins fournis.',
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
              '- Ne confonds pas un besoin avec un document : présente-le comme un besoin exprimé.',
              '- Ne recopie pas les en-têtes « Document » ou « Besoin » ni les URI dans le corps de la réponse.',
              '- Pour citer une source, utilise un libellé lisible (le titre du document ou « Besoins partagés »), pas « Document 1 ».',
              '- Cite les sources avec un lien Markdown.',
              '- N\'ajoute pas de connaissances externes, d\'anecdotes ou de propositions de services.',
              '',
              'Documents et besoins :',
              context
            ].join('\n')
          : [
              'Tu es un assistant documentaire.',
              'Aucun document ni besoin pertinent n\'a été trouvé.',
              'Réponds exactement : « Je ne trouve pas cette information dans les documents indexés. »'
            ].join('\n')

        const chatMessages = this.messages.map(m => ({
          role: m.role,
          content: m.content
        }))

        const data = await chatCompletion(
          [
            { role: 'system', content: systemPrompt },
            ...chatMessages
          ],
          { model: 'openweight-medium', temperature: 0 }
        )

        let assistantContent = data?.choices?.[0]?.message?.content || 'Aucune réponse.'

        // 3. Garantir un lien source si le modèle n'en a cité aucun
        const notFound = assistantContent.includes(
          'Je ne trouve pas cette information dans les documents indexés'
        )
        const hasCitedSource = sources.some((uri) => assistantContent.includes(uri))
        const mentionsActiveNeed = Boolean(
          this.activeNeed?.text && assistantContent.includes(this.activeNeed.text)
        )
        const fallbackSources = mentionsActiveNeed
          ? (this.activeNeed?.shared && this.sharedNeedsUrl
              ? [this.sharedNeedsUrl]
              : [])
          : sources

        if (!notFound && !hasCitedSource && fallbackSources.length > 0) {
          assistantContent += '\n\n**Sources :**\n' +
            fallbackSources.map((uri) => `- [${uri}](${uri})`).join('\n')
        }

        const assistantMessage = {
          id: Date.now() + 1,
          role: 'assistant',
          content: assistantContent
        }

        this.messages.push(assistantMessage)
      } catch (error) {
        const errorMessage = {
          id: Date.now() + 1,
          role: 'assistant',
          content: `Erreur lors du chat : ${error.message}`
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
</style>
