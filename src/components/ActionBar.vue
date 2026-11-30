<template>
  <div class="action-bar" role="group" :aria-label="$t('actions.title')" data-testid="action-bar">
    <button
      v-for="action in actions"
      :key="action.id"
      type="button"
      class="action-bar-button"
      :data-action="action.id"
      :title="action.description"
      @click="$emit('select', action.id)"
    >
      {{ action.label }}
    </button>
  </div>
</template>

<script>
import { ACTIONS, availableActionIds } from '../actions/registry'
import { actionLabelKey } from '../actions/routes'

export default {
  name: 'ActionBar',
  props: {
    context: { type: Object, default: () => ({}) },
    /** Limite les verbes proposés (ex. pas de publication depuis le visualiseur). */
    allowed: { type: Array, default: null }
  },
  emits: ['select'],
  computed: {
    actions () {
      const translate = this.$t.bind(this)
      const ids = availableActionIds(this.context)
      const visible = this.allowed ? ids.filter((id) => this.allowed.includes(id)) : ids
      return visible.map((id) => ({
        id,
        label: translate(actionLabelKey(id)),
        description: translate(ACTIONS[id].descriptionKey)
      }))
    }
  }
}
</script>

<style scoped>
.action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}

.action-bar-button {
  padding: 0.4rem 0.7rem;
  border: 1px solid #c7d2fe;
  border-radius: 999px;
  background: #eef2ff;
  color: #312e81;
  font-size: 0.85rem;
  cursor: pointer;
}

.action-bar-button:hover,
.action-bar-button:focus-visible {
  background: #e0e7ff;
  border-color: #6366f1;
}
</style>
