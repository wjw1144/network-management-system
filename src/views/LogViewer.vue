<!-- src/views/LogViewer.vue -->

<template>
  <RecycleScroller
    class="log-viewer"
    :items="lines"
    :item-size="20"
    key-field="index"
    page-mode
  >
    <template #default="{ item }">
      <div class="log-line">{{ item }}</div>
    </template>
  </RecycleScroller>
</template>

<script setup>
import { RecycleScroller } from "vue-virtual-scroller";

const props = defineProps({
  lines: {
    type: Array,
    default: () => [],
  },
});
</script>

<style scoped>
.log-viewer {
  background-color: #000;
  color: #ccc;
  font-family: monospace;
  overflow-y: auto;
  height: 100%;
  padding: 0;
}

.log-line {
  padding: 4px 12px;
  white-space: pre-wrap;
}
</style>
