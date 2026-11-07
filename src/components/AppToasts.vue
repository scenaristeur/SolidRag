<template>
  <Teleport to="body">
    <div class="toast-region" aria-live="polite" aria-atomic="false">
      <TransitionGroup name="toast">
        <div
          v-for="toast in notifications"
          :key="toast.id"
          class="toast"
          :class="`toast-${toast.type}`"
          :role="toast.type === 'error' ? 'alert' : 'status'"
        >
          <div class="toast-body">
            <strong v-if="toast.title" class="toast-title">{{ toast.title }}</strong>
            <p class="toast-message">{{ toast.message }}</p>
          </div>
          <button
            type="button"
            class="toast-close"
            :aria-label="$t('toasts.close', { message: toast.message })"
            @click="dismissNotification(toast.id)"
          >
            ×
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script>
import { notifications, dismissNotification } from '../services/notifications'

export default {
  name: 'AppToasts',
  computed: {
    notifications () {
      return notifications
    }
  },
  methods: {
    dismissNotification
  }
}
</script>

<style scoped>
.toast-region {
  position: fixed;
  top: 1rem;
  right: 1rem;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: min(24rem, calc(100vw - 2rem));
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  border-radius: 8px;
  border-left: 5px solid #1976D2;
  background: #ffffff;
  color: #263238;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.18);
  pointer-events: auto;
}

.toast-body {
  flex: 1;
  min-width: 0;
}

.toast-title {
  display: block;
  margin-bottom: 0.15rem;
}

.toast-message {
  margin: 0;
  font-size: 0.925rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.toast-close {
  flex: none;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 1.35rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0.15rem;
  opacity: 0.65;
}

.toast-close:hover,
.toast-close:focus-visible {
  opacity: 1;
}

.toast-success {
  border-left-color: #2e7d32;
}

.toast-error {
  border-left-color: #c62828;
}

.toast-warning {
  border-left-color: #ef6c00;
}

.toast-info {
  border-left-color: #1976D2;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(1rem);
}

@media (max-width: 480px) {
  .toast-region {
    left: 1rem;
    right: 1rem;
    width: auto;
  }
}
</style>
