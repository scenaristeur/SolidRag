<template>
  <div class="home">
    <h2>Bienvenue sur Solid-Albert Bridge</h2>
    <p>
      Cette application combine les technologies Solid Protocol et Albert RAG 
      pour vous permettre de publier vos documents sur des Pods décentralisés 
      et de les interroger via une recherche sémantique.
    </p>
    
    <div class="features">
      <div class="feature-card">
        <h3>✨ Publier sur Solid</h3>
        <p>Stockez vos documents dans des Pods personnels décentralisés</p>
      </div>
      
      <div class="feature-card">
        <h3>🔍 Recherche Sémantique</h3>
        <p>Utilisez Albert RAG pour trouver des informations pertinentes</p>
      </div>
      
      <div class="feature-card">
        <h3>🗣️ Vos Besoins</h3>
        <p>Exprimez vos besoins en vos propres mots et partagez-les</p>
      </div>
    </div>
    
    <div class="cta-section">
      <router-link to="/pod" class="btn btn-primary">Accéder à mon Pod</router-link>
      <router-link to="/chat" class="btn btn-secondary">Commencer le chat RAG</router-link>
      <router-link to="/needs" class="btn btn-outline">Mes besoins</router-link>
    </div>
  </div>
</template>

<script>
export default {
  name: 'HomeView'
}
</script>

<style scoped>
.home {
  max-width: 800px;
  margin: 0 auto;
}

.features {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
  margin: 2rem 0;
}

.feature-card {
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 1.5rem;
  text-align: center;
}

.cta-section {
  text-align: center;
  margin: 2rem 0;
}

.btn {
  display: inline-block;
  padding: 0.75rem 1.5rem;
  margin: 0.5rem;
  border-radius: 4px;
  text-decoration: none;
  font-weight: bold;
  cursor: pointer;
}

.btn-primary {
  background-color: #1976D2;
  color: white;
  border: none;
}

.btn-secondary {
  background-color: #4CAF50;
  color: white;
  border: none;
}

.btn-outline {
  background-color: transparent;
  color: #1976D2;
  border: 1px solid #1976D2;
}
</style>