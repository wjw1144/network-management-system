<template>
  <div v-if="currentNode">
    <h2>当前选中：{{ currentNode.label }}</h2>
    <p>节点 ID：{{ currentNode.id }}</p>
    <!-- 根据节点类型或 ID 展示不同的内容 -->
    <div v-if="currentNode.id === '1-1-1'">
      <p>这是三级目录 1-1-1 的内容。</p>
    </div>
    <div v-else-if="currentNode.id === '1-2-1'">
      <p>这是三级目录 1-2-1 的内容。</p>
    </div>
    <!-- 添加更多条件以展示其他节点的内容 -->
    <div v-else>
      <p>这是其他节点的默认内容。</p>
    </div>
  </div>
  <div v-else>
    <p>请从左侧导航中选择一个节点。</p>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useStore } from "vuex";

const store = useStore();
const currentNode = computed(() => store.state.currentNode);
</script>
