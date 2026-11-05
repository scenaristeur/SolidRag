<template>
  <div class="needs-view">
    <h2>Mes Besoins Utilisateurs</h2>
    
    <div class="needs-intro">
      <p>
        Exprimez vos besoins en vos propres mots et partagez-les avec la communauté.
        Ces besoins peuvent être utilisés pour améliorer les résultats de recherche
        et personnaliser votre expérience.
      </p>
    </div>
    
    <div class="needs-form">
      <h3>Ajouter un nouveau besoin</h3>
      <form @submit.prevent="addNeed">
        <div class="form-group">
          <label for="needText">Décrivez votre besoin :</label>
          <textarea 
            id="needText" 
            v-model="newNeed.text" 
            rows="4" 
            required 
            placeholder="Exemple : Trouver des informations sur les protocoles décentralisés..."
          ></textarea>
        </div>
        
        <div class="form-group">
          <label>
            <input 
              type="checkbox" 
              v-model="newNeed.shared" 
            /> 
            Partager ce besoin avec la communauté
          </label>
        </div>
        
        <button type="submit" class="btn btn-primary">Ajouter le besoin</button>
      </form>
    </div>
    
    <div class="needs-list">
      <h3>Mes besoins personnels</h3>
      
      <div v-if="userNeeds.length === 0" class="empty-state">
        <p>Aucun besoin enregistré. Commencez par en ajouter un !</p>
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
              Partager
            </button>
            <button 
              v-if="need.shared" 
              @click="toggleShare(need)" 
              class="btn btn-sm btn-secondary"
            >
              Partagé
            </button>
            <button 
              @click="deleteNeed(need.id)" 
              class="btn btn-sm btn-danger"
            >
              Supprimer
            </button>
          </div>
        </div>
      </div>
      
      <h3>Besoins partagés par la communauté</h3>
      
      <div v-if="sharedNeeds.length === 0" class="empty-state">
        <p>Aucun besoin partagé par la communauté pour le moment.</p>
      </div>
      
      <div v-else class="needs-grid">
        <div 
          class="need-card shared" 
          v-for="need in sharedNeeds" 
          :key="need.id"
        >
          <div class="need-content">
            <p>{{ need.text }}</p>
            <small class="need-date">Par {{ need.author || 'Anonyme' }} - {{ formatDate(need.date) }}</small>
          </div>
          <div class="need-actions">
            <button @click="useNeed(need)" class="btn btn-sm btn-primary">
              Utiliser ce besoin
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapActions } from 'vuex'

export default {
  name: 'NeedsView',
  data() {
    return {
      newNeed: {
        text: '',
        shared: false
      }
    }
  },
  computed: {
    ...mapGetters(['userNeeds', 'sharedNeeds'])
  },
  mounted() {
    this.loadNeeds()
  },
  methods: {
    ...mapActions(['loadNeeds', 'addNeed', 'deleteNeed', 'toggleShare']),
    
    async addNeed() {
      if (!this.newNeed.text.trim()) return
      
      try {
        await this.$store.dispatch('addNeed', {
          ...this.newNeed,
          id: Date.now(),
          date: new Date().toISOString().split('T')[0]
        })
        this.newNeed = { text: '', shared: false }
      } catch (error) {
        console.error('Erreur lors de l\'ajout du besoin:', error)
      }
    },
    
    formatDate(dateString) {
      const options = { year: 'numeric', month: 'long', day: 'numeric' }
      return new Date(dateString).toLocaleDateString('fr-FR', options)
    },
    
    useNeed(need) {
      // Dans une implémentation réelle, cela pourrait pré-remplir un champ de recherche
      alert(`Besoin sélectionné : "${need.text}"`)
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
</style>