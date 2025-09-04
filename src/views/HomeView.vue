<template>
  <div class="home">
    <div class="welcome-container">
      <img alt="Logo" src="../assets/logo.png" class="logo" />
      <h1 class="title">欢迎进入仿真网络管理系统</h1>
      <p class="subtitle">欢迎使用本系统进行网络拓扑、监控与管理。</p>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";

export default defineComponent({
  name: "HomeView",
});
</script>

<style scoped>
.home {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  background: linear-gradient(135deg, #f0f4f8, #d9e2ec);
}

.welcome-container {
  text-align: center;
  padding: 2rem;
  border-radius: 12px;
  background: white;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.logo {
  height: 100px;
  margin-bottom: 1rem;
}

.title {
  font-size: 1.8rem;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.subtitle {
  font-size: 1rem;
  color: #555;
}
</style>
