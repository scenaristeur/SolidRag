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
          <div class="message-content">
            {{ message.content }}
          </div>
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

export default {
  name: 'ChatView',
  data() {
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
  mounted() {
    // Scroll vers le bas quand les messages changent
    this.$nextTick(() => {
      this.scrollToBottom()
    })
  },
  updated() {
    this.scrollToBottom()
  },
  methods: {
    scrollToBottom() {
      const container = this.$refs.messagesContainer
      if (container) {
        container.scrollTop = container.scrollHeight
      }
    },
    
    async sendMessage() {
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
        // 1. Récupération des extraits pertinents dans le corpus (RAG)
        let context = ''
        try {
          const searchResult = await searchAlbert(userMessage.content)
          const chunks = searchResult?.data ?? []
          if (chunks.length > 0) {
            context = chunks.map(c => c.chunk?.content ?? '').filter(Boolean).join('\n\n')
          }
        } catch (searchError) {
          console.warn('Recherche RAG indisponible, poursuite sans contexte :', searchError.message)
        }
        
        // 2. Appel au proxy pour la génération avec le contexte
        const systemPrompt = context
          ? `Tu es un assistant. Réponds en te basant uniquement sur ce contexte :\n\n${context}`
          : 'Tu es un assistant. Tu réponds de manière concise et précise.'

        const chatMessages = this.messages.map(m => ({
          role: m.role,
          content: m.content
        }))

        const data = await chatCompletion(
          [
            { role: 'system', content: systemPrompt },
            ...chatMessages
          ],
          { model: 'openweight-medium' }
        )
        
        const assistantContent = data?.choices?.[0]?.message?.content || 'Aucune réponse.'
        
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