<!-- src/views/LogManager.vue -->
<template>
  <div class="log-manager-wrapper">
    <el-select
      v-model="activeSystem"
      placeholder="选择系统"
      style="width: 180px; margin-bottom: 12px"
    >
      <el-option
        v-for="item in systems"
        :key="item.key"
        :label="item.label"
        :value="item.key"
      />
    </el-select>

    <keep-alive>
      <RemoteLogTabs
        v-for="item in systems"
        :key="item.key"
        :groupid="item.groupid"
        v-show="activeSystem === item.key"
        class="remote-log-tabs"
      />
    </keep-alive>
  </div>
</template>

<script setup>
import { ref, watch } from "vue";
import RemoteLogTabs from "./RemoteLogTabs.vue";
import { useRoute } from "vue-router";

const systems = ref([
  {
    key: "gsm-r",
    label: "GSM-R",
    groupid: localStorage.getItem("hostgroupid_GSM-R") || "",
  },
  {
    key: "5g-r",
    label: "5G-R",
    groupid: localStorage.getItem("hostgroupid_5G-R") || "",
  },
  {
    key: "test-r",
    label: "测试系统",
    groupid: localStorage.getItem("hostgroupid_测试系统") || "",
  },
]);

const route = useRoute();
const activeSystem = ref(systems.value[0].key);

watch(
  () => route.query.protocol,
  (newVal) => {
    if (newVal && systems.value.some((s) => s.key === newVal)) {
      activeSystem.value = newVal;
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.log-manager-wrapper {
  height: 100%; /* 整个页面高度 */
  display: flex;
  flex-direction: column;
}

.el-select {
  flex: 0 0 auto; /* 固定高度，防止被拉伸 */
  margin-bottom: 12px;
}

/* 让 RemoteLogTabs 撑满剩余空间 */
.remote-log-tabs {
  flex: 1 1 auto;
  overflow: hidden; /* 防止内容溢出 */
  display: flex;
  flex-direction: column;
}
</style>
