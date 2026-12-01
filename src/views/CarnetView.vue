<template>
  <div class="carnet-view">
    <header class="carnet-header">
      <p class="carnet-kicker">{{ $t('carnet.kicker') }}</p>
      <h2>{{ $t('carnet.title') }}</h2>
      <p class="hint">{{ $t('carnet.intro') }}</p>
      <p class="carnet-guardrail">{{ $t('carnet.guardrail') }}</p>
    </header>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('carnet.loginNotice') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('carnet.login') }}</router-link>
    </div>

    <template v-else>
      <p v-if="carnetError" class="error">{{ carnetError }}</p>
      <p v-if="carnetLoading" class="hint">{{ $t('common.loading') }}</p>

      <!-- Le verbe « révéler » : un sujet, et ce qui existe déjà. -->
      <section class="carnet-panel" data-testid="carnet-reveal">
        <h3>{{ $t('carnet.reveal.title') }}</h3>
        <p class="hint">{{ $t('carnet.reveal.intro') }}</p>
        <form class="inline-form" @submit.prevent="runReveal">
          <input
            v-model="revealTopic"
            type="search"
            :placeholder="$t('carnet.reveal.placeholder')"
            :aria-label="$t('carnet.reveal.topic')"
            :disabled="revealBusy"
          />
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="revealBusy || !revealTopic.trim()"
          >
            {{ revealBusy ? $t('carnet.reveal.submitting') : $t('carnet.reveal.submit') }}
          </button>
        </form>

        <p v-if="revealError" class="error">
          {{ $t('carnet.reveal.error', { error: revealError }) }}
        </p>

        <template v-if="revealResult">
          <h4>{{ $t('carnet.reveal.results', { topic: revealResult.topic }) }}</h4>
          <p v-if="isRevealEmpty" class="empty-state">
            {{ $t('carnet.reveal.empty') }}
          </p>
          <div v-else class="reveal-grid">
            <div v-if="revealResult.resources.length" class="reveal-column">
              <h5>{{ $t('carnet.reveal.resources') }}</h5>
              <ul class="card-list">
                <li
                  v-for="resource in revealResult.resources"
                  :key="`reveal-resource-${resource.uri}`"
                  class="suggestion-card"
                >
                  <strong>{{ resource.title }}</strong>
                  <span v-if="resource.author" class="card-meta">
                    {{ $t('carnet.by') }}
                    <a
                      :href="authorProfileUrl(resource.author)"
                      target="_blank"
                      rel="noopener noreferrer"
                    >{{ authorName(resource.author) }}</a>
                  </span>
                </li>
              </ul>
            </div>

            <div v-if="revealResult.people.length" class="reveal-column">
              <h5>{{ $t('carnet.reveal.people') }}</h5>
              <ul class="card-list">
                <li
                  v-for="person in revealResult.people"
                  :key="`reveal-person-${person.webId}`"
                  class="suggestion-card suggested-friend"
                >
                  <strong>{{ person.name || authorName(person.webId) }}</strong>
                  <a
                    :href="person.profileUrl || authorProfileUrl(person.webId)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >{{ person.webId }}</a>
                  <span
                    v-if="person.matchedSkills && person.matchedSkills.length"
                    class="hint"
                  >{{ person.matchedSkills.join(', ') }}</span>
                </li>
              </ul>
            </div>

            <div v-if="revealResult.possibilities.length" class="reveal-column">
              <h5>{{ $t('carnet.reveal.possibilities') }}</h5>
              <ul class="card-list">
                <li
                  v-for="possibility in revealResult.possibilities"
                  :key="`reveal-possibility-${possibility.id}`"
                  class="suggestion-card"
                >
                  <strong>{{ possibility.title || possibility.text }}</strong>
                  <span class="hint">{{ kindLabel(possibility.kind) }}</span>
                  <span v-if="possibility.availability" class="card-meta">
                    {{ $t('carnet.availability') }} : {{ possibility.availability }}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </template>
      </section>

      <!-- Ajout d'un possible qui n'a pas encore d'autre foyer sur le Pod. -->
      <section class="carnet-panel" data-testid="carnet-add">
        <h3>{{ $t('carnet.add.title') }}</h3>
        <p class="hint">{{ $t('carnet.add.intro') }}</p>
        <form @submit.prevent="addPossibility">
          <div class="form-group">
            <label for="carnetKind">{{ $t('carnet.add.kind') }}</label>
            <select id="carnetKind" v-model="newPossible.kind">
              <option value="envie">{{ $t('carnet.add.kindEnvie') }}</option>
              <option value="capacite">{{ $t('carnet.add.kindCapacite') }}</option>
              <option value="realisation">{{ $t('carnet.add.kindRealisation') }}</option>
              <option value="disponibilite">{{ $t('carnet.add.kindDisponibilite') }}</option>
            </select>
          </div>

          <div class="form-group">
            <label for="carnetText">{{ $t('carnet.add.text') }}</label>
            <textarea
              id="carnetText"
              v-model="newPossible.text"
              rows="3"
              required
              :placeholder="$t('carnet.add.placeholder')"
            ></textarea>
          </div>

          <div class="form-group">
            <label for="carnetAvailability">{{ $t('carnet.add.availability') }}</label>
            <input
              id="carnetAvailability"
              v-model="newPossible.availability"
              type="text"
              :placeholder="$t('carnet.add.availabilityPlaceholder')"
            />
          </div>

          <button
            type="submit"
            class="btn btn-primary"
            :disabled="addBusy || !newPossible.text.trim()"
          >
            {{ addBusy ? $t('carnet.add.saving') : $t('carnet.add.submit') }}
          </button>
        </form>
      </section>

      <!-- Documenter une réalisation : ce qu'elle a rendu possible. -->
      <section class="carnet-panel" data-testid="carnet-experience">
        <h3>{{ $t('carnet.experience.title') }}</h3>
        <p class="hint">{{ $t('carnet.experience.intro') }}</p>
        <form @submit.prevent="publishExperience">
          <div class="form-group">
            <label for="experienceQuestion">{{ $t('carnet.experience.question') }}</label>
            <input
              id="experienceQuestion"
              v-model="experience.question"
              type="text"
              :placeholder="$t('carnet.reveal.placeholder')"
            />
          </div>

          <div class="form-group">
            <label for="experiencePlace">{{ $t('carnet.experience.place') }}</label>
            <input id="experiencePlace" v-model="experience.place" type="text" />
          </div>

          <div class="form-group">
            <label for="experienceResources">{{ $t('carnet.experience.resources') }}</label>
            <textarea
              id="experienceResources"
              v-model="experience.resources"
              rows="2"
            ></textarea>
          </div>

          <div class="form-group">
            <label for="experienceHappened">{{ $t('carnet.experience.happened') }}</label>
            <textarea
              id="experienceHappened"
              v-model="experience.happened"
              rows="3"
              required
            ></textarea>
          </div>

          <div class="form-group">
            <label for="experienceLearned">{{ $t('carnet.experience.learned') }}</label>
            <textarea
              id="experienceLearned"
              v-model="experience.learned"
              rows="3"
            ></textarea>
          </div>

          <button
            type="submit"
            class="btn btn-primary"
            :disabled="experienceBusy || !experience.happened.trim()"
          >
            {{ experienceBusy ? $t('common.loading') : $t('carnet.experience.submit') }}
          </button>
        </form>

        <p v-if="experienceUrl" class="experience-success">
          {{ $t('carnet.experience.success') }}
          <a
            :href="experienceUrl"
            target="_blank"
            rel="noopener noreferrer"
          >{{ $t('carnet.experience.open') }}</a>
        </p>
      </section>

      <!-- Vue agrégée : les sources restent chez leurs détenteurs. -->
      <section class="carnet-section">
        <h3>{{ $t('carnet.sections.desires') }}</h3>
        <p v-if="carnetView.desires.length === 0" class="empty-state">
          {{ $t('carnet.empty.desires') }}
        </p>
        <ul v-else class="card-list">
          <li
            v-for="entry in carnetView.desires"
            :key="`desire-${entry.id}`"
            class="carnet-card"
          >
            <p>{{ entry.text }}</p>
            <p class="card-meta">
              <span v-if="entry.author">
                {{ $t('carnet.by') }}
                <a
                  :href="authorProfileUrl(entry.author)"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ entry.authorName || authorName(entry.author) }}</a>
              </span>
              <span v-if="entry.availability"> · {{ $t('carnet.availability') }} : {{ entry.availability }}</span>
            </p>
            <button
              v-if="isRemovable(entry)"
              type="button"
              class="btn btn-sm btn-outline"
              @click="removeEntry(entry)"
            >{{ $t('common.delete') }}</button>
          </li>
        </ul>
      </section>

      <section class="carnet-section">
        <h3>{{ $t('carnet.sections.capacities') }}</h3>
        <p v-if="carnetView.capacities.length === 0" class="empty-state">
          {{ $t('carnet.empty.capacities') }}
        </p>
        <ul v-else class="card-list">
          <li
            v-for="entry in carnetView.capacities"
            :key="`capacity-${entry.id}`"
            class="carnet-card"
          >
            <p>{{ entry.text || entry.title }}</p>
            <p v-if="entry.author" class="card-meta">
              {{ $t('carnet.by') }}
              <a
                :href="authorProfileUrl(entry.author)"
                target="_blank"
                rel="noopener noreferrer"
              >{{ entry.authorName || authorName(entry.author) }}</a>
            </p>
            <button
              v-if="isRemovable(entry)"
              type="button"
              class="btn btn-sm btn-outline"
              @click="removeEntry(entry)"
            >{{ $t('common.delete') }}</button>
          </li>
        </ul>
      </section>

      <section class="carnet-section">
        <h3>{{ $t('carnet.sections.realisations') }}</h3>
        <p v-if="carnetView.realisations.length === 0" class="empty-state">
          {{ $t('carnet.empty.realisations') }}
        </p>
        <ul v-else class="card-list">
          <li
            v-for="entry in carnetView.realisations"
            :key="`realisation-${entry.id}`"
            class="carnet-card"
          >
            <p><strong>{{ entry.title || entry.text }}</strong></p>
            <p v-if="entry.text && entry.text !== entry.title">{{ entry.text }}</p>
            <p class="card-meta">
              <span v-if="entry.author">
                {{ $t('carnet.by') }}
                <a
                  :href="authorProfileUrl(entry.author)"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ entry.authorName || authorName(entry.author) }}</a>
              </span>
              <a
                v-if="entry.url"
                :href="entry.url"
                target="_blank"
                rel="noopener noreferrer"
                class="source-link"
              >{{ $t('carnet.source') }}</a>
            </p>
            <button
              v-if="isRemovable(entry)"
              type="button"
              class="btn btn-sm btn-outline"
              @click="removeEntry(entry)"
            >{{ $t('common.delete') }}</button>
          </li>
        </ul>
      </section>

      <section class="carnet-section">
        <h3>{{ $t('carnet.sections.availabilities') }}</h3>
        <p v-if="carnetView.availabilities.length === 0" class="empty-state">
          {{ $t('carnet.empty.availabilities') }}
        </p>
        <ul v-else class="card-list">
          <li
            v-for="entry in carnetView.availabilities"
            :key="`availability-${entry.id}`"
            class="carnet-card"
          >
            <p><strong>{{ entry.title || entry.text }}</strong></p>
            <p v-if="entry.availability" class="card-meta">
              {{ $t('carnet.availability') }} : {{ entry.availability }}
            </p>
            <p v-if="entry.author" class="card-meta">
              {{ $t('carnet.by') }}
              <a
                :href="authorProfileUrl(entry.author)"
                target="_blank"
                rel="noopener noreferrer"
              >{{ entry.authorName || authorName(entry.author) }}</a>
            </p>
            <button
              v-if="isRemovable(entry)"
              type="button"
              class="btn btn-sm btn-outline"
              @click="removeEntry(entry)"
            >{{ $t('common.delete') }}</button>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { ensureContainer, getPodRoot } from '../services/solid'
import { buildExperienceBody } from '../services/document'
import { publishResource } from '../actions/publish'
import { revealPossibilities } from '../actions/reveal'
import { notifyError, notifySuccess } from '../services/notifications'
import { getUserFacingError } from '../utils/errors'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'

export default {
  name: 'CarnetView',
  data () {
    return {
      revealTopic: '',
      revealBusy: false,
      revealError: '',
      revealResult: null,
      newPossible: {
        kind: 'envie',
        text: '',
        availability: ''
      },
      addBusy: false,
      experience: {
        question: '',
        place: '',
        resources: '',
        happened: '',
        learned: ''
      },
      experienceBusy: false,
      experienceUrl: ''
    }
  },
  computed: {
    ...mapGetters([
      'isLoggedIn',
      'user',
      'friends',
      'carnetEntries',
      'carnetView',
      'carnetError',
      'carnetLoading'
    ]),
    isRevealEmpty () {
      return !this.revealResult ||
        (this.revealResult.resources.length === 0 &&
          this.revealResult.people.length === 0 &&
          this.revealResult.possibilities.length === 0)
    }
  },
  watch: {
    isLoggedIn (loggedIn) {
      if (loggedIn) this.loadAll()
    }
  },
  mounted () {
    if (this.isLoggedIn) this.loadAll()
  },
  methods: {
    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },

    async loadAll () {
      await this.$store.dispatch('loadCarnet')
      await this.$store.dispatch('loadNeeds')
      await this.$store.dispatch('loadDiscovery')
    },

    kindLabel (kind) {
      const labels = {
        envie: 'carnet.add.kindEnvie',
        capacite: 'carnet.add.kindCapacite',
        realisation: 'carnet.add.kindRealisation',
        disponibilite: 'carnet.add.kindDisponibilite'
      }
      return this.$t(labels[kind] || 'carnet.add.kindEnvie')
    },

    isRemovable (entry) {
      return this.carnetEntries.some(
        (item) => String(item.id) === String(entry.id)
      )
    },

    async runReveal () {
      const topic = this.revealTopic.trim()
      if (!topic || this.revealBusy) return

      this.revealBusy = true
      this.revealError = ''
      try {
        this.revealResult = await revealPossibilities({
          topic,
          friends: this.friends,
          carnetEntries: this.carnetEntries
        })
      } catch (error) {
        this.revealError = this.friendlyError(error)
      } finally {
        this.revealBusy = false
      }
    },

    async addPossibility () {
      if (!this.newPossible.text.trim() || this.addBusy) return

      this.addBusy = true
      try {
        await this.$store.dispatch('addCarnetEntry', {
          kind: this.newPossible.kind,
          text: this.newPossible.text.trim(),
          availability: this.newPossible.availability.trim()
        })
        this.newPossible = { kind: 'envie', text: '', availability: '' }
        notifySuccess(this.$t('carnet.add.success'))
      } catch (error) {
        notifyError(this.$t('carnet.add.error', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.addBusy = false
      }
    },

    async removeEntry (entry) {
      try {
        await this.$store.dispatch('removeCarnetEntry', entry.id)
      } catch (error) {
        notifyError(this.$t('carnet.add.error', {
          error: this.friendlyError(error)
        }))
      }
    },

    async experienceContainerUrl () {
      const root = await getPodRoot()
      const base = root.endsWith('/') ? root : `${root}/`
      const containerUrl = `${base}public/experiences/`
      await ensureContainer(containerUrl)
      return containerUrl
    },

    experienceTitle () {
      const question = this.experience.question.trim()
      if (question) return question
      const happened = this.experience.happened.trim()
      return happened.split(/\r?\n/)[0].slice(0, 80) || 'Réalisation'
    },

    async publishExperience () {
      if (!this.experience.happened.trim() || this.experienceBusy) return

      this.experienceBusy = true
      this.experienceUrl = ''
      try {
        const title = this.experienceTitle()
        const body = buildExperienceBody(this.experience)
        const containerUrl = await this.experienceContainerUrl()
        const result = await publishResource({
          containerUrl,
          title,
          body,
          author: this.user.webId,
          type: 'Realisation'
        })

        await this.$store.dispatch('addCarnetEntry', {
          kind: 'realisation',
          title,
          text: this.experience.learned.trim() || this.experience.happened.trim(),
          availability: '',
          url: result.url,
          uri: result.uri
        })

        this.experienceUrl = result.url
        this.experience = {
          question: '',
          place: '',
          resources: '',
          happened: '',
          learned: ''
        }
        notifySuccess(this.$t('carnet.experience.success'))
      } catch (error) {
        notifyError(this.$t('carnet.experience.error', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.experienceBusy = false
      }
    },

    authorName (webId) {
      return getWebIdDisplayName(webId)
    },

    authorProfileUrl (webId) {
      return getWebIdProfileUrl(webId)
    }
  }
}
</script>

<style scoped>
.carnet-view {
  max-width: 900px;
  margin: 0 auto;
}

.carnet-header {
  margin-bottom: 1.5rem;
}

.carnet-kicker {
  margin-bottom: 0.35rem;
  color: var(--primary);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.carnet-guardrail {
  margin-top: 0.75rem;
  padding: 0.75rem 1rem;
  border-left: 4px solid var(--primary);
  border-radius: 8px;
  background: var(--surface-muted);
  color: var(--muted);
}

.carnet-panel {
  margin: 1.5rem 0;
  padding: clamp(1rem, 3vw, 1.5rem);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
}

.carnet-panel h3 {
  margin-bottom: 0.5rem;
}

.carnet-panel h4 {
  margin: 1rem 0 0.5rem;
}

.reveal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
}

.reveal-column h5 {
  margin-bottom: 0.5rem;
  color: var(--muted);
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.carnet-section {
  margin: 2rem 0;
}

.carnet-section h3 {
  margin-bottom: 0.75rem;
}

.inline-form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.inline-form input {
  flex: 1;
  min-width: 12rem;
  min-height: 2.5rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  font: inherit;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: bold;
}

.form-group input,
.form-group select,
.form-group textarea {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  font: inherit;
  resize: vertical;
}

.card-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.carnet-card,
.suggestion-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0.9rem 1rem;
}

.carnet-card {
  border-left: 4px solid var(--primary);
}

.suggested-friend {
  border-left: 4px solid #2e7d32;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.suggestion-card a {
  color: var(--primary);
  overflow-wrap: anywhere;
}

.card-meta {
  margin: 0.35rem 0 0;
  color: var(--muted);
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

.card-meta a,
.source-link {
  color: var(--primary);
}

.hint {
  color: var(--muted);
  font-size: 0.9rem;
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

.empty-state {
  text-align: center;
  padding: 1.5rem;
  color: var(--muted);
  background: var(--surface-muted);
  border-radius: 8px;
}

.experience-success {
  margin-top: 1rem;
  padding: 0.75rem;
  border-radius: 8px;
  background: #e8f5e9;
  color: #1b5e20;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 6px;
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

.btn-outline {
  background-color: transparent;
  color: #1976D2;
  border: 1px solid #1976D2;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.85rem;
  margin-top: 0.5rem;
}

[data-theme="dark"] .carnet-card,
[data-theme="dark"] .suggestion-card {
  background: #262626;
  border-color: #3a3a3a;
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

[data-theme="dark"] .experience-success {
  background: #1b3a1f;
  color: #c8e6c9;
}

[data-theme="dark"] .form-group input,
[data-theme="dark"] .form-group select,
[data-theme="dark"] .form-group textarea,
[data-theme="dark"] .inline-form input {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}
</style>
