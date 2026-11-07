<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="modal-overlay" @click.self="$emit('close')">
        <div
          ref="panel"
          class="modal-sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
        >
          <header class="modal-header">
            <h2 class="modal-title">{{ title }}</h2>
            <button
              type="button"
              class="modal-close"
              :aria-label="$t('common.close')"
              @click="$emit('close')"
            >
              ×
            </button>
          </header>

          <div class="modal-body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
export default {
  name: 'ModalSheet',
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, default: '' }
  },
  emits: ['close'],
  watch: {
    open (isOpen) {
      if (isOpen) {
        this.$nextTick(() => {
          const first = this.$refs.panel?.querySelector(
            'input, textarea, select, button'
          )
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
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 2100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
  background: rgba(15, 23, 42, 0.55);
}

.modal-sheet {
  width: 100%;
  max-height: 92vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.28);
  outline: none;
}

.modal-header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  background: inherit;
  border-bottom: 1px solid #e0e0e0;
}

.modal-title {
  margin: 0;
  font-size: 1.1rem;
  color: #1a237e;
  overflow-wrap: anywhere;
}

.modal-close {
  flex: none;
  border: none;
  background: transparent;
  color: #546e7a;
  font-size: 1.75rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0.25rem;
}

.modal-close:hover,
.modal-close:focus-visible {
  color: #1a237e;
}

.modal-body {
  padding: 1.25rem;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.2s ease;
}

.sheet-enter-active .modal-sheet,
.sheet-leave-active .modal-sheet {
  transition: transform 0.2s ease;
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .modal-sheet,
.sheet-leave-to .modal-sheet {
  transform: translateY(100%);
}

@media (min-width: 720px) {
  .modal-overlay {
    align-items: center;
    padding: 1rem;
  }

  .modal-sheet {
    width: min(42rem, 100%);
    border-radius: 14px;
  }
}

[data-theme="dark"] .modal-sheet {
  background: #1e1e1e;
  color: #e6e6e6;
}

[data-theme="dark"] .modal-header {
  border-color: #3a3a3a;
}

[data-theme="dark"] .modal-title {
  color: #90caf9;
}

[data-theme="dark"] .modal-close {
  color: #b0bec5;
}
</style>
