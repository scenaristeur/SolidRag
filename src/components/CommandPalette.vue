<template>
  <Teleport to="body">
    <Transition name="palette">
      <div
        v-if="open"
        class="palette-overlay"
        @click.self="$emit('close')"
      >
        <section
          ref="dialog"
          class="command-palette"
          role="dialog"
          aria-modal="true"
          :aria-label="$t('actions.title')"
          tabindex="-1"
        >
          <h2 class="palette-title">{{ $t('actions.title') }}</h2>
          <input
            ref="search"
            v-model="query"
            type="search"
            class="palette-search"
            :aria-label="$t('actions.title')"
            :placeholder="$t('actions.title')"
          />
          <ul class="palette-actions">
            <li v-for="action in filteredActions" :key="action.id">
              <button
                type="button"
                class="palette-action"
                @click="$emit('select', action.id)"
              >
                <span class="palette-action-label">{{ action.label }}</span>
                <small class="palette-action-description">{{ action.description }}</small>
              </button>
            </li>
          </ul>
          <p v-if="filteredActions.length === 0" class="palette-empty">
            {{ $t('actions.errors.noResults') }}
          </p>
          <button type="button" class="palette-cancel" @click="$emit('close')">
            {{ $t('common.cancel') }}
          </button>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { IMPLEMENTED_ACTION_IDS } from '../actions'
import { actionLabelKey } from '../actions/routes'

export default {
  name: 'CommandPalette',
  props: {
    open: { type: Boolean, default: false }
  },
  emits: ['select', 'close'],
  data () {
    return { query: '' }
  },
  computed: {
    actions () {
      const translate = this.$t.bind(this)
      return IMPLEMENTED_ACTION_IDS.map((id) => ({
        id,
        label: translate(actionLabelKey(id)),
        description: translate(`actions.descriptions.${id}`)
      }))
    },
    filteredActions () {
      const needle = this.query.trim().toLocaleLowerCase()
      if (!needle) return this.actions
      return this.actions.filter((action) =>
        `${action.label} ${action.description}`.toLocaleLowerCase().includes(needle)
      )
    }
  },
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.query = ''
        this.$nextTick(() => this.$refs.search?.focus())
      }
    }
  },
  mounted () {
    document.addEventListener('keydown', this.handleKeydown)
  },
  beforeUnmount () {
    document.removeEventListener('keydown', this.handleKeydown)
  },
  methods: {
    handleKeydown (event) {
      if (!this.open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        this.$emit('close')
      } else if (event.key === 'Enter' && this.filteredActions.length > 0) {
        event.preventDefault()
        this.$emit('select', this.filteredActions[0].id)
      }
    }
  }
}
</script>

<style scoped>
.palette-overlay {
  position: fixed;
  inset: 0;
  z-index: 2400;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: clamp(1rem, 6vh, 4rem) 1rem 1rem;
  background: rgba(15, 23, 42, 0.55);
}

.command-palette {
  width: min(32rem, 100%);
  max-height: 85vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 16px;
  padding: 1rem;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.3);
  outline: none;
}

.palette-title {
  margin: 0 0 0.75rem;
  font-size: 1.15rem;
}

.palette-search {
  width: 100%;
  padding: 0.65rem 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 1rem;
}

.palette-actions {
  list-style: none;
  margin: 0.75rem 0 0;
  padding: 0;
}

.palette-actions li + li {
  margin-top: 0.35rem;
}

.palette-action {
  display: block;
  width: 100%;
  text-align: left;
  padding: 0.6rem 0.75rem;
  border: 1px solid transparent;
  border-radius: 10px;
  background: #f8fafc;
  cursor: pointer;
}

.palette-action:hover,
.palette-action:focus-visible {
  border-color: #6366f1;
  background: #eef2ff;
}

.palette-action-label {
  display: block;
  font-weight: 600;
}

.palette-action-description {
  display: block;
  color: #475569;
  margin-top: 0.15rem;
}

.palette-empty {
  color: #475569;
  margin: 0.75rem 0 0;
}

.palette-cancel {
  margin-top: 0.75rem;
  border: 0;
  background: transparent;
  color: #4338ca;
  cursor: pointer;
}

.palette-enter-active,
.palette-leave-active {
  transition: opacity 0.15s ease;
}

.palette-enter-from,
.palette-leave-to {
  opacity: 0;
}
</style>
