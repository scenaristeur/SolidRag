<template>
  <Teleport to="body">
    <Transition name="dialog">
      <div
        v-if="confirmState.open"
        class="dialog-overlay"
        @click.self="cancel"
      >
        <div
          ref="dialog"
          class="dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-message"
          tabindex="-1"
        >
          <h2 id="confirm-dialog-title" class="dialog-title">{{ confirmState.title }}</h2>
          <p id="confirm-dialog-message" class="dialog-message">{{ confirmState.message }}</p>
          <div class="dialog-actions">
            <button
              ref="cancelButton"
              type="button"
              class="btn btn-outline"
              @click="cancel"
            >
              {{ confirmState.cancelLabel }}
            </button>
            <button
              ref="confirmButton"
              type="button"
              class="btn"
              :class="confirmState.danger ? 'btn-danger' : 'btn-primary'"
              @click="accept"
            >
              {{ confirmState.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { confirmState, resolveConfirm } from '../services/confirm'

export default {
  name: 'ConfirmDialog',
  computed: {
    confirmState () {
      return confirmState
    }
  },
  watch: {
    'confirmState.open' (isOpen) {
      if (isOpen) {
        this.$nextTick(() => {
          // Le bouton d'annulation est prioritaire pour éviter les
          // confirmations destructives par simple appui sur Entrée.
          this.$refs.cancelButton?.focus()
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
      if (this.confirmState.open && event.key === 'Escape') {
        event.preventDefault()
        this.cancel()
      }
    },
    accept () {
      resolveConfirm(true)
    },
    cancel () {
      resolveConfirm(false)
    }
  }
}
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 2100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(15, 23, 42, 0.55);
}

.dialog {
  width: min(30rem, 100%);
  background: #ffffff;
  border-radius: 10px;
  padding: 1.5rem;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
  outline: none;
}

.dialog-title {
  margin: 0 0 0.75rem;
  font-size: 1.2rem;
  color: #1a237e;
}

.dialog-message {
  margin: 0 0 1.25rem;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.btn {
  padding: 0.5rem 1rem;
  border-radius: 4px;
  border: none;
  cursor: pointer;
  font-weight: bold;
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

.btn-danger {
  background-color: #c62828;
  color: white;
}

.dialog-enter-active,
.dialog-leave-active {
  transition: opacity 0.15s ease;
}

.dialog-enter-from,
.dialog-leave-to {
  opacity: 0;
}
</style>
