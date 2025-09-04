<!-- src/views/UnifiedLogPanel.vue -->
<template>
  <div class="log-container" ref="logContainer" @scroll="onScroll">
    <div v-if="logLines.length" class="log-view">
      <div v-for="item in logLines" :key="item.id" class="log-line">
        {{ item.text }}
      </div>
    </div>
    <div v-else class="empty-msg">暂无日志数据</div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, defineExpose, onUpdated } from "vue";

const props = defineProps({
  logs: {
    type: [Array, String],
    default: () => [],
  },
  loadOlder: {
    type: Function,
    default: null,
  },
  active: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(["reachBottom", "middleScroll"]);

const logContainer = ref(null);
const logLines = ref([]);

const formatLogs = (logs) => {
  if (typeof logs === "string") {
    const lines = logs.split("\n").filter(Boolean);
    return lines;
  } else if (Array.isArray(logs)) {
    return logs;
  }
  return [];
};

const setLogs = () => {
  const lines = formatLogs(props.logs);
  console.log("[UnifiedLogPanel] 格式化后日志行:", lines);
  logLines.value = lines.map((text, idx) => ({
    id: idx,
    text,
  }));
};

const scrollToBottom = () => {
  if (!logContainer.value) return;
  const el = logContainer.value;

  if (el.scrollHeight < 10) {
    console.warn("[UnifiedLogPanel] scrollHeight 太小，跳过滚动");
    return;
  }

  el.scrollTop = el.scrollHeight;
  console.log(
    "[UnifiedLogPanel] 滚动条已滚动到底部，scrollHeight=",
    el.scrollHeight
  );
};

const isAtBottom = () => {
  const el = logContainer.value;
  if (!el) return true;
  return el.scrollTop + el.clientHeight >= el.scrollHeight - 20;
};

let lastScrollTime = 0;
const THROTTLE_DELAY = 200;

const onScroll = (e) => {
  const el = e.target;
  const scrollTop = el.scrollTop;
  const scrollHeight = el.scrollHeight;
  const clientHeight = el.clientHeight;

  const canScroll = scrollHeight > clientHeight;

  if (props.loadOlder && el.scrollTop <= 5 && canScroll) {
    const now = Date.now();
    if (now - lastScrollTime >= THROTTLE_DELAY) {
      lastScrollTime = now;
      props.loadOlder && props.loadOlder();
    }
  }

  if (el.scrollHeight - (el.scrollTop + el.clientHeight) <= 20) {
    emit("reachBottom");
  } else if (scrollTop > 5 && scrollHeight - (scrollTop + clientHeight) > 20) {
    // 滚动条既不在顶部也不在底部，处于中间位置
    emit("middleScroll");
  }
};

watch(
  () => props.logs,
  async (newVal) => {
    console.log("[UnifiedLogPanel] props.logs 更新:", newVal);
    const wasAtBottom = isAtBottom();
    setLogs();
    await nextTick();
    if (wasAtBottom) scrollToBottom();
  },
  {
    immediate: true,
    deep: true, // ← 添加这个！
  }
);

watch(
  () => props.active,
  (isActive) => {
    if (isActive) {
      // 等 DOM 重新显示后再滚动
      requestAnimationFrame(() => {
        scrollToBottom();
      });
    }
  },
  { immediate: true }
);

onMounted(() => {
  scrollToBottom();
});

watch(logContainer, (newVal) => {
  console.log("[UnifiedLogPanel] logContainer ref changed:", newVal);
});

onMounted(() => {
  console.log("[UnifiedLogPanel] mounted, logContainer:", logContainer.value);
});

onUpdated(() => {
  console.log("[UnifiedLogPanel] updated, logContainer:", logContainer.value);
});

defineExpose({
  scrollToBottom,
  logContainer,
});
</script>

<style scoped>
.log-container {
  height: 100%;
  overflow-y: auto;
  background: #000;
  color: #ccc;
  font-family: monospace;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
}

.log-view {
  padding-bottom: 12px; /* ✅ 给底部多一点空间，避免遮挡 */
}

.log-line {
  white-space: pre;
  line-height: 20px;
}
.empty-msg {
  color: #999;
  text-align: center;
  padding: 20px;
  flex: 1;
}
</style>
