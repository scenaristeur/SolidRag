<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="sheet-overlay" @click.self="$emit('close')">
        <div
          ref="sheet"
          class="action-sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
        >
          <div class="sheet-handle" aria-hidden="true"></div>
          <h2 v-if="title" class="sheet-title">{{ title }}</h2>

          <ul class="sheet-actions">
            <li v-for="action in actions" :key="action.id">
              <button
                type="button"
                class="sheet-action"
                :class="{ danger: action.danger }"
                :disabled="action.disabled"
                @click="$emit('select', action.id)"
              >
                <span class="action-icon" aria-hidden="true">{{ action.icon }}</span>
                <span class="action-label">
                  {{ action.label }}
                  <small v-if="action.hint">{{ action.hint }}</small>
                </span>
              </button>
            </li>
          </ul>

          <button type="button" class="sheet-cancel" @click="$emit('close')">
            {{ $t('common.cancel') }}
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
export default {
  name: 'ActionSheet',
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, default: '' },
    actions: { type: Array, default: () => [] }
  },
  emits: ['select', 'close'],
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.$nextTick(() => {
          const first = this.$refs.sheet?.querySelector('.sheet-action:not(:disabled)')
          first?.focus()
        })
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
      if (this.open && event.key === 'Escape') {
        event.preventDefault()
        this.$emit('close')
      }
    }
  }
}
</script>

<style scoped>
.sheet-overlay {
  position: fixed;
  inset: 0;
  z-index: 2200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
  background: rgba(15, 23, 42, 0.55);
}

.action-sheet {
  width: 100%;
  max-height: 85vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 16px 16px 0 0;
  padding: 0.5rem 1rem calc(1rem + env(safe-area-inset-bottom));
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.28);
  outline: none;
}

.sheet-handle {
  width: 2.5rem;
  height: 0.3rem;
  border-radius: 999px;
  background: #cfd8dc;
  margin: 0.25rem auto 0.75rem;
}

.sheet-title {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
  color: #1a237e;
  overflow-wrap: anywhere;
}

.sheet-actions {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.25rem;
}

.sheet-action {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3rem;
  padding: 0.6rem 0.75rem;
  border: none;
  border-radius: 10px;
  background: #f8f9fa;
  color: #263238;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.sheet-action:hover:not(:disabled),
.sheet-action:focus-visible {
  background: #e3f2fd;
}

.sheet-action.danger {
  color: #c62828;
}

.sheet-action.danger:hover:not(:disabled),
.sheet-action.danger:focus-visible {
  background: #ffebee;
}

.sheet-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.action-icon {
  flex: none;
  width: 1.5rem;
  text-align: center;
  font-size: 1.15rem;
}

.action-label {
  flex: 1;
  min-width: 0;
  font-weight: 600;
}

.action-label small {
  display: block;
  font-weight: normal;
  color: #6c757d;
  font-size: 0.8rem;
}

.sheet-cancel {
  width: 100%;
  min-height: 3rem;
  margin-top: 0.75rem;
  border: 1px solid #cfd8dc;
  border-radius: 10px;
  background: #ffffff;
  color: #455a64;
  font: inherit;
  font-weight: bold;
  cursor: pointer;
}

.sheet-cancel:hover,
.sheet-cancel:focus-visible {
  background: #f5f5f5;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.2s ease;
}

.sheet-enter-active .action-sheet,
.sheet-leave-active .action-sheet {
  transition: transform 0.2s ease;
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .action-sheet,
.sheet-leave-to .action-sheet {
  transform: translateY(100%);
}

@media (min-width: 720px) {
  .sheet-overlay {
    align-items: center;
    padding: 1rem;
  }

  .action-sheet {
    width: min(28rem, 100%);
    border-radius: 14px;
    padding-bottom: 1rem;
  }
}

[data-theme="dark"] .action-sheet {
  background: #1e1e1e;
  color: #e6e6e6;
}

[data-theme="dark"] .sheet-title {
  color: #90caf9;
}

[data-theme="dark"] .sheet-action {
  background: #262626;
  color: #e6e6e6;
}

[data-theme="dark"] .sheet-action:hover:not(:disabled),
[data-theme="dark"] .sheet-action:focus-visible {
  background: #2f3b45;
}

[data-theme="dark"] .sheet-action.danger {
  color: #ef9a9a;
}

[data-theme="dark"] .sheet-cancel {
  background: #262626;
  color: #e6e6e6;
  border-color: #3a3a3a;
}
</style>
