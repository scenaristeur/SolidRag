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
          <p class="palette-intro">{{ $t('actions.intro') }}</p>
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
                <span class="palette-action-icon" aria-hidden="true">{{ action.icon }}</span>
                <span class="palette-action-text">
                  <span class="palette-action-label">{{ action.label }}</span>
                  <small class="palette-action-description">{{ action.description }}</small>
                </span>
                <span class="palette-action-arrow" aria-hidden="true">→</span>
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
import { actionItems, filterActionItems } from '../actions/presentation'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default {
  name: 'CommandPalette',
  props: {
    open: { type: Boolean, default: false }
  },
  emits: ['select', 'close'],
  data () {
    return { query: '', previousFocus: null }
  },
  computed: {
    actions () {
      return actionItems(this.$t.bind(this))
    },
    filteredActions () {
      return filterActionItems(this.actions, this.query)
    }
  },
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.previousFocus = document.activeElement
        this.query = ''
        this.$nextTick(() => this.$refs.search?.focus())
      } else {
        this.restoreFocus()
      }
    }
  },
  mounted () {
    document.addEventListener('keydown', this.handleKeydown)
  },
  beforeUnmount () {
    document.removeEventListener('keydown', this.handleKeydown)
    this.restoreFocus()
  },
  methods: {
    restoreFocus () {
      const target = this.previousFocus
      this.previousFocus = null
      if (target && typeof target.focus === 'function' && document.contains(target)) {
        this.$nextTick(() => target.focus())
      }
    },
    trapFocus (event) {
      const dialog = this.$refs.dialog
      if (!dialog) return
      const items = [...dialog.querySelectorAll(FOCUSABLE)]
        .filter((element) => element.offsetParent !== null || element === document.activeElement)
      if (items.length === 0) return

      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    },
    handleKeydown (event) {
      if (!this.open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        this.$emit('close')
      } else if (event.key === 'Tab') {
        this.trapFocus(event)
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
  margin: 0 0 0.35rem;
  font-size: 1.25rem;
}

.palette-intro {
  margin: 0 0 0.85rem;
  color: var(--muted);
  font-size: 0.9rem;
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
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  text-align: left;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-muted);
  color: var(--text);
  cursor: pointer;
}

.palette-action:hover,
.palette-action:focus-visible {
  border-color: var(--primary);
  background: var(--surface);
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.12);
}

.palette-action-icon {
  font-size: 1.35rem;
  line-height: 1;
}

.palette-action-text {
  flex: 1;
}

.palette-action-label {
  display: block;
  font-weight: 700;
}

.palette-action-description {
  display: block;
  color: var(--muted);
  margin-top: 0.1rem;
}

.palette-action-arrow {
  color: var(--primary);
  font-size: 1.1rem;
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
