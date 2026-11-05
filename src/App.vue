<template>
  <div id="app">
    <header class="app-header">
      <h1>Solid-Albert Bridge</h1>
      <nav>
        <router-link to="/">Accueil</router-link>
        <router-link to="/pod">Mon Pod</router-link>
        <router-link to="/chat">Chat RAG</router-link>
        <router-link to="/needs">Mes Besoins</router-link>
      </nav>
    </header>
    
    <main class="app-main">
      <router-view />
    </main>
    
    <footer class="app-footer">
      <p>Application combinant Solid Protocol et Albert RAG</p>
    </footer>
  </div>
</template>

<script>
export default {
  name: 'App'
}
</script>

<style scoped>
.app-header {
  background-color: #1976D2;
  color: white;
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.app-header h1 {
  margin: 0;
}

.app-header nav a {
  color: white;
  margin-left: 1rem;
  text-decoration: none;
}

.app-header nav a:hover {
  text-decoration: underline;
}

.app-main {
  min-height: calc(100vh - 120px);
  padding: 2rem;
}

.app-footer {
  background-color: #f5f5f5;
  text-align: center;
  padding: 1rem;
  border-top: 1px solid #ddd;
}
</style>