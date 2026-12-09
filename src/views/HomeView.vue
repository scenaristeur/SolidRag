<template>
  <div class="home">
    <p class="home-kicker">{{ $t('home.kicker') }}</p>
    <h2>{{ $t('home.title') }}</h2>
    <p>{{ $t('home.intro') }}</p>

    <!-- Le cœur du système : les verbes sont visibles dès l'accueil, sans
         avoir à ouvrir la palette. La liste vient du même registre d'actions. -->
    <section
      class="action-hero"
      aria-labelledby="home-actions-title"
      data-testid="home-actions"
    >
      <div class="action-hero-header">
        <h3 id="home-actions-title">{{ $t('actions.title') }}</h3>
        <p>{{ $t('actions.intro') }}</p>
      </div>

      <div class="action-grid">
        <router-link
          v-for="action in actions"
          :key="action.id"
          :to="action.route"
          class="action-card"
          :data-action="action.id"
        >
          <span class="action-card-icon" aria-hidden="true">{{ action.icon }}</span>
          <span class="action-card-body">
            <strong class="action-card-label">{{ action.label }}</strong>
            <span class="action-card-description">{{ action.description }}</span>
          </span>
          <span class="action-card-arrow" aria-hidden="true">→</span>
        </router-link>
      </div>
    </section>

    <!-- Première brique du plan territorial : les Auberges de l'Autre Monde.
         Trois portes d'entrée, un formulaire universel, un annuaire Pod-first. -->
    <section class="territory-hero" data-testid="home-territory">
      <p class="territory-kicker">{{ $t('home.territory.kicker') }}</p>
      <h3>{{ $t('home.territory.title') }}</h3>
      <p>{{ $t('home.territory.intro') }}</p>
      <div class="territory-entries">
        <router-link
          :to="{ path: '/auberges', query: { entree: 'lieu' } }"
          class="territory-entry"
        >
          <span aria-hidden="true">🏡</span>
          <strong>{{ $t('home.territory.havePlace') }}</strong>
        </router-link>
        <router-link
          :to="{ path: '/auberges', query: { entree: 'organisation' } }"
          class="territory-entry"
        >
          <span aria-hidden="true">🤝</span>
          <strong>{{ $t('home.territory.organisation') }}</strong>
        </router-link>
        <router-link
          :to="{ path: '/auberges', query: { entree: 'participation' } }"
          class="territory-entry"
        >
          <span aria-hidden="true">✨</span>
          <strong>{{ $t('home.territory.participate') }}</strong>
        </router-link>
      </div>
      <router-link to="/auberges" class="btn btn-outline territory-cta">
        {{ $t('home.territory.cta') }}
      </router-link>
    </section>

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
      <router-link to="/carnet" class="btn btn-outline">{{ $t('home.cta.experience') }}</router-link>
    </div>
  </div>
</template>

<script>
import { actionItems } from '../actions/presentation'

export default {
  name: 'HomeView',
  computed: {
    actions () {
      return actionItems(this.$t.bind(this))
    }
  }
}
</script>

<style scoped>
.home {
  max-width: 900px;
  margin: 0 auto;
}

.home-kicker {
  margin-bottom: 0.35rem;
  color: var(--primary);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.action-hero {
  margin: 2rem 0;
  padding: clamp(1rem, 3vw, 2rem);
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 5px solid var(--primary);
  border-radius: 14px;
  box-shadow: 0 6px 24px rgba(25, 118, 210, 0.08);
}

.action-hero-header {
  margin-bottom: 1.25rem;
}

.action-hero-header h3 {
  font-size: clamp(1.35rem, 3vw, 1.8rem);
  color: var(--primary);
}

.action-hero-header p {
  color: var(--muted);
  margin-top: 0.25rem;
}

.action-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 0.75rem;
}

.action-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 5rem;
  padding: 0.9rem 1rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-muted);
  color: var(--text);
  text-decoration: none;
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.action-card:hover,
.action-card:focus-visible {
  transform: translateY(-2px);
  border-color: var(--primary);
  box-shadow: 0 6px 18px rgba(25, 118, 210, 0.16);
  outline: none;
}

.action-card-icon {
  font-size: 1.6rem;
  line-height: 1;
}

.action-card-body {
  flex: 1;
}

.action-card-label {
  display: block;
  font-size: 1rem;
}

.action-card-description {
  display: block;
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: normal;
  line-height: 1.35;
  margin-top: 0.2rem;
}

.action-card-arrow {
  color: var(--primary);
  font-size: 1.2rem;
}

.territory-hero {
  margin: 2rem 0;
  padding: clamp(1rem, 3vw, 2rem);
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 5px solid #2e7d32;
  border-radius: 14px;
  box-shadow: 0 6px 24px rgba(46, 125, 50, 0.08);
}

.territory-kicker {
  margin-bottom: 0.35rem;
  color: #2e7d32;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.territory-hero h3 {
  font-size: clamp(1.25rem, 2.6vw, 1.6rem);
  margin-bottom: 0.5rem;
}

.territory-entries {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0.75rem;
  margin: 1rem 0;
}

.territory-entry {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.8rem 1rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-muted);
  color: var(--text);
  text-decoration: none;
}

.territory-entry:hover,
.territory-entry:focus-visible {
  border-color: #2e7d32;
  outline: none;
}

.territory-cta {
  margin: 0;
}

[data-theme="dark"] .territory-entry {
  background: #262626;
  border-color: #3a3a3a;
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
