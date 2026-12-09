<template>
  <div class="auberges-view">
    <header class="auberges-header">
      <p class="auberges-kicker">{{ $t('auberges.kicker') }}</p>
      <h2>{{ $t('auberges.title') }}</h2>
      <p class="hint">{{ $t('auberges.intro') }}</p>

      <!-- Le manifeste : ce qu'est une auberge avant d'être un bâtiment. -->
      <section class="auberges-manifesto">
        <h3>{{ $t('auberges.manifestoTitle') }}</h3>
        <p>{{ $t('auberges.manifestoText') }}</p>
        <p class="auberges-guardrail">{{ $t('auberges.guardrail') }}</p>
      </section>
    </header>

    <div v-if="!isLoggedIn" class="login-notice">
      <p>{{ $t('auberges.loginNotice') }}</p>
      <router-link to="/pod" class="btn btn-primary">{{ $t('auberges.login') }}</router-link>
    </div>

    <template v-else>
      <p v-if="aubergesError" class="error">{{ aubergesError }}</p>
      <p v-if="aubergesLoading" class="hint">{{ $t('common.loading') }}</p>

      <!-- Les trois portes d'entrée de la campagne. -->
      <section class="auberges-entries" data-testid="auberges-entries">
        <h3>{{ $t('auberges.entries.title') }}</h3>
        <p class="hint">{{ $t('auberges.entries.intro') }}</p>
        <div class="entry-grid">
          <button
            type="button"
            class="entry-choice"
            data-entry="lieu"
            @click="selectKind('lieu')"
          >
            <span class="entry-choice-icon" aria-hidden="true">🏡</span>
            <strong>{{ $t('auberges.entries.place') }}</strong>
            <span>{{ $t('auberges.entries.placeHint') }}</span>
          </button>
          <button
            type="button"
            class="entry-choice"
            data-entry="organisation"
            @click="selectKind('organisation')"
          >
            <span class="entry-choice-icon" aria-hidden="true">🤝</span>
            <strong>{{ $t('auberges.entries.organisation') }}</strong>
            <span>{{ $t('auberges.entries.organisationHint') }}</span>
          </button>
          <button
            type="button"
            class="entry-choice"
            data-entry="participation"
            @click="selectKind('participation')"
          >
            <span class="entry-choice-icon" aria-hidden="true">✨</span>
            <strong>{{ $t('auberges.entries.participate') }}</strong>
            <span>{{ $t('auberges.entries.participateHint') }}</span>
          </button>
        </div>
      </section>

      <!-- Le formulaire universel : même pour un lieu, une idée ou une envie. -->
      <section ref="formSection" class="auberges-panel" data-testid="auberges-form">
        <h3>{{ $t('auberges.form.title') }}</h3>
        <p class="hint">{{ $t('auberges.form.intro') }}</p>
        <p class="public-notice">{{ $t('auberges.form.publicNotice') }}</p>

        <form @submit.prevent="addContribution">
          <div class="form-group">
            <label for="aubergeKind">{{ $t('auberges.form.kind') }}</label>
            <select id="aubergeKind" v-model="newAuberge.kind">
              <option value="lieu">{{ $t('auberges.kinds.lieu') }}</option>
              <option value="organisation">{{ $t('auberges.kinds.organisation') }}</option>
              <option value="competence">{{ $t('auberges.kinds.competence') }}</option>
              <option value="idee">{{ $t('auberges.kinds.idee') }}</option>
              <option value="participation">{{ $t('auberges.kinds.participation') }}</option>
            </select>
          </div>

          <div class="form-group">
            <label for="aubergeName">{{ $t('auberges.form.name') }}</label>
            <input
              id="aubergeName"
              v-model="newAuberge.name"
              type="text"
              required
              :placeholder="$t('auberges.form.namePlaceholder')"
            />
          </div>

          <div class="form-group">
            <label for="aubergeTerritory">{{ $t('auberges.form.territory') }}</label>
            <input
              id="aubergeTerritory"
              v-model="newAuberge.territory"
              type="text"
              :placeholder="$t('auberges.form.territoryPlaceholder')"
            />
          </div>

          <div class="form-group">
            <label for="aubergeThemes">{{ $t('auberges.form.themes') }}</label>
            <input
              id="aubergeThemes"
              v-model="newAuberge.themes"
              type="text"
              :placeholder="$t('auberges.form.themesPlaceholder')"
            />
          </div>

          <div class="form-group">
            <label for="aubergeDescription">{{ $t('auberges.form.description') }}</label>
            <textarea
              id="aubergeDescription"
              v-model="newAuberge.description"
              rows="4"
              required
              :placeholder="$t('auberges.form.descriptionPlaceholder')"
            ></textarea>
          </div>

          <div class="form-group">
            <label for="aubergeAvailability">{{ $t('auberges.form.availability') }}</label>
            <input
              id="aubergeAvailability"
              v-model="newAuberge.availability"
              type="text"
              :placeholder="$t('auberges.form.availabilityPlaceholder')"
            />
          </div>

          <div class="form-group">
            <label for="aubergeContact">{{ $t('auberges.form.contact') }}</label>
            <input
              id="aubergeContact"
              v-model="newAuberge.contact"
              type="text"
              :placeholder="$t('auberges.form.contactPlaceholder')"
            />
          </div>

          <label class="consent">
            <input v-model="consent" type="checkbox" required />
            <span>{{ $t('auberges.form.consent') }}</span>
          </label>

          <button
            type="submit"
            class="btn btn-primary"
            :disabled="addBusy || !canSubmit"
          >
            {{ addBusy ? $t('auberges.form.saving') : $t('auberges.form.submit') }}
          </button>
        </form>
      </section>

      <!-- L'annuaire agrégé : Pod courant + fichiers publics des amis. -->
      <section class="auberges-section" data-testid="auberges-directory">
        <h3>{{ $t('auberges.directory.title') }}</h3>
        <p class="hint">{{ $t('auberges.directory.intro') }}</p>

        <p v-if="aubergeDirectory.length === 0" class="empty-state">
          {{ $t('auberges.directory.empty') }}
        </p>
        <ul v-else class="card-list">
          <li
            v-for="entry in aubergeDirectory"
            :key="`auberge-${entry.sourceWebId || 'own'}-${entry.id}`"
            class="auberge-card"
          >
            <div class="auberge-card-head">
              <strong>{{ entry.name || entry.title }}</strong>
              <span class="kind-badge">{{ kindLabel(entry.kind) }}</span>
            </div>
            <p v-if="entry.territory" class="card-meta">
              {{ $t('auberges.directory.territory') }} : {{ entry.territory }}
            </p>
            <p v-if="entry.description" class="auberge-description">
              {{ entry.description }}
            </p>
            <p v-if="entry.themes.length" class="theme-list">
              <span
                v-for="theme in entry.themes"
                :key="`theme-${entry.id}-${theme}`"
                class="theme-chip"
              >{{ theme }}</span>
            </p>
            <p v-if="entry.availability" class="card-meta">
              {{ $t('auberges.directory.availability') }} : {{ entry.availability }}
            </p>
            <p v-if="entry.contact" class="card-meta">
              {{ $t('auberges.directory.contact') }} : {{ entry.contact }}
            </p>
            <p class="card-meta">
              <span v-if="entry.author">
                {{ $t('auberges.directory.by') }}
                <a
                  :href="authorProfileUrl(entry.author)"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ entry.authorName || authorName(entry.author) }}</a>
              </span>
              <a
                v-if="entry.sourceUrl"
                :href="entry.sourceUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="source-link"
              >{{ $t('auberges.directory.source') }}</a>
              <span v-else class="own-label">
                {{ $t('auberges.directory.own') }}
              </span>
            </p>
            <button
              v-if="isOwn(entry)"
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
import { notifyError, notifySuccess } from '../services/notifications'
import { getUserFacingError } from '../utils/errors'
import { getWebIdDisplayName, getWebIdProfileUrl } from '../utils/webid'

const ENTRY_KINDS = ['lieu', 'organisation', 'competence', 'idee', 'participation']

function emptyContribution () {
  return {
    kind: 'lieu',
    name: '',
    territory: '',
    themes: '',
    description: '',
    availability: '',
    contact: ''
  }
}

export default {
  name: 'AubergesView',
  data () {
    return {
      newAuberge: emptyContribution(),
      consent: false,
      addBusy: false
    }
  },
  computed: {
    ...mapGetters([
      'isLoggedIn',
      'user',
      'aubergeDirectory',
      'aubergesEntries',
      'aubergesError',
      'aubergesLoading'
    ]),
    canSubmit () {
      return this.consent &&
        this.newAuberge.name.trim().length > 0 &&
        this.newAuberge.description.trim().length > 0
    }
  },
  watch: {
    isLoggedIn (loggedIn) {
      if (loggedIn) this.loadAll()
    }
  },
  mounted () {
    this.applyEntryQuery()
    if (this.isLoggedIn) this.loadAll()
  },
  methods: {
    friendlyError (error) {
      return getUserFacingError(error, this.$t)
    },

    async loadAll () {
      await this.$store.dispatch('loadAuberges')
      await this.$store.dispatch('loadDiscovery')
    },

    applyEntryQuery () {
      const requested = String(this.$route?.query?.entree || '')
      if (ENTRY_KINDS.includes(requested)) {
        this.newAuberge.kind = requested
      }
    },

    selectKind (kind) {
      if (!ENTRY_KINDS.includes(kind)) return
      this.newAuberge.kind = kind
      const section = this.$refs.formSection
      if (section && typeof section.scrollIntoView === 'function') {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    },

    kindLabel (kind) {
      return this.$t(`auberges.kinds.${ENTRY_KINDS.includes(kind) ? kind : 'lieu'}`)
    },

    isOwn (entry) {
      // Seules les entrées normalisées depuis le Pod courant portent `own`.
      // On ne se fie pas à l'identifiant seul : deux Pods peuvent produire
      // des identifiants identiques sans que l'entrée soit modifiable ici.
      return Boolean(entry.own)
    },

    async addContribution () {
      if (!this.canSubmit || this.addBusy) return

      this.addBusy = true
      try {
        await this.$store.dispatch('addAubergeEntry', {
          kind: this.newAuberge.kind,
          name: this.newAuberge.name.trim(),
          territory: this.newAuberge.territory.trim(),
          themes: this.newAuberge.themes
            .split(',')
            .map((theme) => theme.trim())
            .filter(Boolean),
          description: this.newAuberge.description.trim(),
          availability: this.newAuberge.availability.trim(),
          contact: this.newAuberge.contact.trim()
        })
        this.newAuberge = emptyContribution()
        this.consent = false
        notifySuccess(this.$t('auberges.form.success'))
      } catch (error) {
        notifyError(this.$t('auberges.form.error', {
          error: this.friendlyError(error)
        }))
      } finally {
        this.addBusy = false
      }
    },

    async removeEntry (entry) {
      try {
        await this.$store.dispatch('removeAubergeEntry', entry.id)
      } catch (error) {
        notifyError(this.$t('auberges.form.error', {
          error: this.friendlyError(error)
        }))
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
.auberges-view {
  max-width: 900px;
  margin: 0 auto;
}

.auberges-header {
  margin-bottom: 1.5rem;
}

.auberges-kicker {
  margin-bottom: 0.35rem;
  color: var(--primary);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.auberges-manifesto {
  margin-top: 1.25rem;
  padding: clamp(1rem, 3vw, 1.5rem);
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 5px solid var(--primary);
  border-radius: 12px;
}

.auberges-manifesto h3 {
  margin-bottom: 0.5rem;
}

.auberges-guardrail {
  margin-top: 0.75rem;
  padding: 0.75rem 1rem;
  border-left: 4px solid var(--primary);
  border-radius: 8px;
  background: var(--surface-muted);
  color: var(--muted);
}

.auberges-entries {
  margin: 1.5rem 0;
}

.auberges-entries h3 {
  margin-bottom: 0.25rem;
}

.entry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
  margin-top: 0.75rem;
}

.entry-choice {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1rem;
  text-align: left;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
  font: inherit;
}

.entry-choice:hover,
.entry-choice:focus-visible {
  border-color: var(--primary);
  box-shadow: 0 6px 18px rgba(25, 118, 210, 0.16);
  outline: none;
}

.entry-choice strong {
  font-size: 1rem;
}

.entry-choice span:last-child {
  color: var(--muted);
  font-size: 0.85rem;
}

.entry-choice-icon {
  font-size: 1.5rem;
  line-height: 1;
}

.auberges-panel {
  margin: 1.5rem 0;
  padding: clamp(1rem, 3vw, 1.5rem);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
}

.auberges-panel h3 {
  margin-bottom: 0.5rem;
}

.public-notice {
  margin: 0.75rem 0 1rem;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  background: #fff8e1;
  color: #6d4c00;
  font-size: 0.9rem;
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

.consent {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin: 0.5rem 0 1rem;
  color: var(--muted);
  font-size: 0.9rem;
}

.consent input {
  margin-top: 0.2rem;
}

.auberges-section {
  margin: 2rem 0;
}

.auberges-section h3 {
  margin-bottom: 0.25rem;
}

.card-list {
  list-style: none;
  margin: 1rem 0 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.auberge-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 4px solid var(--primary);
  border-radius: 10px;
  padding: 0.9rem 1rem;
}

.auberge-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.kind-badge {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--muted);
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.auberge-description {
  margin-top: 0.5rem;
}

.theme-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.5rem;
}

.theme-chip {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: #e3f2fd;
  color: #0d47a1;
  font-size: 0.78rem;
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
  margin-left: 0.35rem;
}

.own-label {
  margin-left: 0.35rem;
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
  margin-top: 1rem;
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

[data-theme="dark"] .auberges-manifesto,
[data-theme="dark"] .auberge-card,
[data-theme="dark"] .entry-choice {
  background: #262626;
  border-color: #3a3a3a;
}

[data-theme="dark"] .public-notice {
  background: #3e3a1f;
  color: #ffe082;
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

[data-theme="dark"] .theme-chip {
  background: #0d2a45;
  color: #bbdefb;
}

[data-theme="dark"] .form-group input,
[data-theme="dark"] .form-group select,
[data-theme="dark"] .form-group textarea {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}
</style>
