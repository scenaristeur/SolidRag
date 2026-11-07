<template>
  <nav v-if="items.length > 0" class="breadcrumbs" :aria-label="$t('pod.breadcrumbs.label')">
    <ol>
      <li v-for="(item, index) in items" :key="item.url">
        <button
          type="button"
          class="crumb"
          :class="{ current: index === items.length - 1 }"
          :aria-current="index === items.length - 1 ? 'page' : undefined"
          :disabled="index === items.length - 1"
          @click="$emit('navigate', item.url)"
        >
          {{ item.name }}
        </button>
        <span v-if="index < items.length - 1" class="separator" aria-hidden="true">/</span>
      </li>
    </ol>
  </nav>
</template>

<script>
export default {
  name: 'PodBreadcrumbs',
  props: {
    items: {
      type: Array,
      default: () => []
    }
  },
  emits: ['navigate']
}
</script>

<style scoped>
.breadcrumbs {
  background: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 8px;
  padding: 0.6rem 0.9rem;
  margin-bottom: 1rem;
  overflow-x: auto;
}

.breadcrumbs ol {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.25rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.breadcrumbs li {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.crumb {
  border: none;
  background: transparent;
  color: #1976D2;
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
  padding: 0.15rem 0.25rem;
  border-radius: 4px;
  max-width: 18rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.crumb:hover:not(:disabled),
.crumb:focus-visible {
  background: #e3f2fd;
  text-decoration: underline;
}

.crumb.current {
  color: #37474f;
  font-weight: bold;
  cursor: default;
}

.separator {
  color: #90a4ae;
}
</style>
