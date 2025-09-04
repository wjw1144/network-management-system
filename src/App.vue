<!-- src/App.vue -->
<template>
  <div id="app" style="display: flex">
    <aside style="width: 250px; border-right: 1px solid #ddd; padding: 1rem">
      <NavTree />
    </aside>
    <main style="flex: 1; padding: 1rem">
      <!-- 路由视图会根据当前路由渲染对应的组件 -->
      <router-view />
    </main>
  </div>
</template>

<script setup>
import NavTree from "./components/NavTree.vue";
</script>
