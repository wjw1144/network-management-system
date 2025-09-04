<!-- src/views/StartStopControl.vue -->
<template>
  <div class="control-container">
    <div class="card">
      <div class="status-bar">
        <span class="status-text">服务控制</span>
        <div class="button-group">
          <el-button
            type="success"
            plain
            :loading="loadingStart"
            @click="handleStart"
          >
            <el-icon><CaretRight /></el-icon>
            启动
          </el-button>
          <el-button
            type="danger"
            plain
            :loading="loadingStop"
            @click="handleStop"
          >
            <el-icon><SwitchButton /></el-icon>
            停止
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import axios from "axios";
import { ElMessage } from "element-plus";
import { CaretRight, SwitchButton } from "@element-plus/icons-vue";

const props = defineProps({
  groupid: {
    type: String,
    required: true,
  },
});
const emit = defineEmits(["log"]);

const loadingStart = ref(false);
const loadingStop = ref(false);
const apiUrl = "http://localhost:8000/api/start_or_stop";

function logDetailMessages(detail) {
  if (!detail) return;
  console.log("[StartStopControl] 收到 detail:", detail);
  for (const [ip, info] of Object.entries(detail)) {
    if (info.stdout) {
      console.log(`[StartStopControl] 发出日志: [${ip} stdout] ${info.stdout}`);
      emit("log", `[${ip} stdout] ${info.stdout}`);
    }
    if (info.stderr) {
      console.log(`[StartStopControl] 发出日志: [${ip} stderr] ${info.stderr}`);
      emit("log", `[${ip} stderr] ${info.stderr}`);
    }
  }
}

async function handleStart() {
  emit("log", "发送启动请求...");
  loadingStart.value = true;
  try {
    const res = await axios.post(apiUrl, {
      group_id: props.groupid,
      action: "start",
    });
    if (res.data.status === "success") {
      emit("log", res.data.message || "启动成功");
      ElMessage.success("启动成功");
      logDetailMessages(res.data.results);
    } else {
      emit("log", res.data.message || "启动失败");
      ElMessage.error("启动失败");
    }
  } catch (error) {
    emit("log", "启动请求失败: " + error.message);
    ElMessage.error("启动请求失败");
  } finally {
    loadingStart.value = false;
  }
}

async function handleStop() {
  emit("log", "发送停止请求...");
  loadingStop.value = true;
  try {
    const res = await axios.post(apiUrl, {
      group_id: props.groupid,
      action: "stop",
    });
    if (res.data.status === "success") {
      emit("log", res.data.message || "停止成功");
      ElMessage.success("已停止服务");
      logDetailMessages(res.data.results);
    } else {
      emit("log", res.data.message || "停止失败");
      ElMessage.error("停止失败");
    }
  } catch (error) {
    emit("log", "停止请求失败: " + error.message);
    ElMessage.error("停止请求失败");
  } finally {
    loadingStop.value = false;
  }
}
</script>

<style scoped>
.control-container {
  display: flex;
  justify-content: flex-start; /* 可以改成 flex-start */
  margin: 40px 0;
  margin-left: 10px; /* 这里调整偏移距离，数值可调 */
}

.card {
  background-color: #f9f9f9;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  padding: 30px 40px;
  min-width: 400px;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.status-text {
  font-weight: bold;
  font-size: 16px;
  color: #333;
}

.button-group {
  display: flex;
  gap: 20px;
}

.el-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transition: all 0.2s ease;
}
</style>
