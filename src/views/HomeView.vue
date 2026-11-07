<template>
  <div class="home">
    <h2>{{ $t('home.title') }}</h2>
    <p>{{ $t('home.intro') }}</p>

    <div class="features">
      <div class="feature-card">
        <h3>{{ $t('home.features.publishTitle') }}</h3>
        <p>{{ $t('home.features.publishText') }}</p>
      </div>

      <div class="feature-card">
        <h3>{{ $t('home.features.searchTitle') }}</h3>
        <p>{{ $t('home.features.searchText') }}</p>
      </div>

      <div class="feature-card">
        <h3>{{ $t('home.features.needsTitle') }}</h3>
        <p>{{ $t('home.features.needsText') }}</p>
      </div>
    </div>

    <div class="cta-section">
      <router-link to="/pod" class="btn btn-primary">{{ $t('home.cta.pod') }}</router-link>
      <router-link to="/chat" class="btn btn-secondary">{{ $t('home.cta.chat') }}</router-link>
      <router-link to="/needs" class="btn btn-outline">{{ $t('home.cta.needs') }}</router-link>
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
