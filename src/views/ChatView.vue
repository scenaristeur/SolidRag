<template>
  <div class="chat-view">
    <h2>Chat RAG avec Albert</h2>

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
          <div class="message-content">
            <span class="typing-indicator">Tapez...</span>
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
import { searchAlbert, chatCompletion } from '../services/albert'
import { renderMarkdown } from '../utils/markdown'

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
      loading: false
    }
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

      try {
        // 1. Récupération des extraits pertinents dans la collection du projet
        let context = ''
        let sources = []
        try {
          const searchResult = await searchAlbert(userMessage.content)
          const results = searchResult?.data ?? []
          const chunks = results
            .map((result) => result.chunk || result)
            .filter((chunk) => chunk && chunk.content)

          sources = [...new Set(
            chunks
              .map((chunk) => chunk.metadata?.uri)
              .filter(Boolean)
          )]

          context = chunks
            .map((chunk, index) => {
              const uri = chunk.metadata?.uri || 'URI inconnue'
              return `[Extrait ${index + 1} — source : ${uri}]\n${chunk.content}`
            })
            .join('\n\n---\n\n')
        } catch (searchError) {
          console.warn('Recherche RAG indisponible, poursuite sans contexte :', searchError.message)
        }

        // 2. Prompt strictement limité aux extraits de la collection
        const systemPrompt = context
          ? [
              'Tu es un assistant documentaire strict.',
              'Réponds uniquement à partir des extraits fournis ci-dessous.',
              'N\'utilise aucune connaissance externe et n\'élargis pas le sujet.',
              'Si les extraits mentionnent le sujet mais ne répondent que partiellement, cite la phrase exacte pertinente et indique que les détails demandés ne sont pas présents.',
              'Formule une réponse concise mais complète, en citant la phrase exacte pertinente.',
              'Si les extraits ne contiennent aucune information pertinente, réponds exactement :',
              '« Je ne trouve pas cette information dans les documents indexés. »',
              'N\'ajoute pas d\'informations générales, d\'anecdotes, de contexte historique, de compléments ou de propositions de services.',
              'Ne recopie pas les en-têtes « Extrait » ni les URI dans le corps de la réponse.',
              'Lorsque tu cites un document, termine par un lien Markdown vers son URI de source.',
              '',
              'Extraits :',
              context
            ].join('\n')
          : [
              'Tu es un assistant documentaire strict.',
              'Aucun extrait pertinent n\'a été trouvé dans les documents indexés.',
              'Réponds exactement : « Je ne trouve pas cette information dans les documents indexés. »',
              'N\'utilise aucune connaissance externe et ne propose pas d\'informations générales.'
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

        if (!notFound && !hasCitedSource && sources.length > 0) {
          assistantContent += '\n\n**Sources :**\n' +
            sources.map((uri) => `- [${uri}](${uri})`).join('\n')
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
