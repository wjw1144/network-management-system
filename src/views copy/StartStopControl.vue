<!-- src/views/StartStopControl.vue -->
<template>
  <div class="control-container">
    <div class="card">
      <div class="status-bar">
        <div class="status-text">{{ protocol }}</div>
        <div class="button-group">
          <el-button
            type="success"
            plain
            :loading="loadingStart"
            @click="handleStart"
            :disabled="isStartingOrStopping"
          >
            <el-icon><CaretRight /></el-icon>
            启动
          </el-button>
          <el-button
            type="danger"
            plain
            :loading="loadingStop"
            @click="handleStop"
            :disabled="isStartingOrStopping"
          >
            <el-icon><SwitchButton /></el-icon>
            停止
          </el-button>

          <!-- 5G-R专用的显示状态按钮 -->
          <el-button
            v-if="protocol === '5g-r'"
            type="info"
            plain
            :loading="loadingStatus"
            @click="handleStatus"
          >
            查询状态
          </el-button>
        </div>
      </div>

      <!-- 5G-R专用的输入命令框 -->
      <div v-if="protocol === '5g-r'" class="command-input">
        <el-input
          v-model="command"
          placeholder="输入命令"
          clearable
          @keyup.enter="handleSendCommand"
        />
        <el-button
          type="primary"
          @click="handleSendCommand"
          :loading="loadingCommand"
          style="margin-left: 8px"
        >
          发送命令
        </el-button>
      </div>

      <!-- 5G-R专用的ping检测状态显示 -->
      <div
        v-if="protocol === '5g-r'"
        class="ping-status"
        style="margin-top: 20px"
      >
        <el-tag :type="pingStatus === 'up' ? 'success' : 'danger'">
          Ping {{ targetIp }} 状态: {{ pingStatus === "up" ? "正常" : "异常" }}
        </el-tag>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import axios from "axios";
import { ElMessage } from "element-plus";
import { CaretRight, SwitchButton } from "@element-plus/icons-vue";

const props = defineProps({
  groupid: {
    type: String,
    required: true,
  },
  protocol: {
    type: String,
    default: "gsm-r",
  },
  targetIp: {
    // 5G-R 专用 ping 检测目标IP
    type: String,
    default: "192.168.179.132",
  },
});
const emit = defineEmits(["log"]);

const loadingStart = ref(false);
const loadingStop = ref(false);
const loadingStatus = ref(false);
const loadingCommand = ref(false);

const command = ref("");
const apiUrl = "http://localhost:8000/api/start_or_stop"; // 启动/停止接口
const statusApiUrl = "http://localhost:8000/api/check_status"; // 查询状态接口
const commandApiUrl = "http://localhost:8000/api/send_command"; // 发送命令接口
const pingApiUrl = "http://localhost:8000/api/ping_host"; // ping检测接口

const pingStatus = ref("up"); // 初始默认up
const lastPingStatus = ref("up");

const isStarted = ref(false); // 是否启动状态

// 是否正在启动或停止（禁用按钮防止多次点击）
const isStartingOrStopping = ref(false);

function logDetailMessages(detail, protocol = "") {
  if (!detail) return;

  function emitMultiLineLog(prefix, text) {
    if (!text) return;
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) {
        emit("log", `${prefix} ${line.trim()}`);
      }
    }
  }

  for (const [ip, info] of Object.entries(detail)) {
    const prefix = protocol ? `[${protocol}]` : `[${ip}]`;
    if (info.stdout) {
      emitMultiLineLog(prefix, info.stdout);
    }
    if (info.stderr) {
      emitMultiLineLog(prefix, info.stderr);
    }
  }
}

async function handleStart() {
  emit("log", "发送启动请求...");
  loadingStart.value = true;
  isStartingOrStopping.value = true;
  try {
    const res = await axios.post(apiUrl, {
      group_id: props.groupid,
      action: "start",
    });
    if (res.data.status === "success") {
      emit("log", res.data.message || "启动成功");
      ElMessage.success("启动成功");
      logDetailMessages(res.data.results, props.protocol);
      isStarted.value = true;
    } else {
      emit("log", res.data.message || "启动失败");
      ElMessage.error("启动失败");
    }
  } catch (error) {
    emit("log", "启动请求失败: " + error.message);
    ElMessage.error("启动请求失败");
  } finally {
    loadingStart.value = false;
    isStartingOrStopping.value = false;
  }
}

async function handleStop() {
  emit("log", "发送停止请求...");
  loadingStop.value = true;
  isStartingOrStopping.value = true;
  try {
    const res = await axios.post(apiUrl, {
      group_id: props.groupid,
      action: "stop",
    });
    if (res.data.status === "success") {
      emit("log", res.data.message || "停止成功");
      ElMessage.success("已停止服务");
      logDetailMessages(res.data.results, props.protocol);
      isStarted.value = false;
      pingStatus.value = "up"; // 停止时重置ping状态，停止检测
    } else {
      emit("log", res.data.message || "停止失败");
      ElMessage.error("停止失败");
    }
  } catch (error) {
    emit("log", "停止请求失败: " + error.message);
    ElMessage.error("停止请求失败");
  } finally {
    loadingStop.value = false;
    isStartingOrStopping.value = false;
  }
}

async function handleStatus() {
  emit("log", "发送查询状态请求...");
  loadingStatus.value = true;
  try {
    const res = await axios.post(statusApiUrl, {
      group_id: props.groupid,
    });
    if (res.data.status === "success") {
      emit("log", "状态查询成功:");
      logDetailMessages(res.data.results, props.protocol);
      ElMessage.success("状态查询成功");
    } else {
      emit("log", res.data.message || "状态查询失败");
      ElMessage.error("状态查询失败");
    }
  } catch (error) {
    emit("log", "状态查询请求失败: " + error.message);
    ElMessage.error("状态查询请求失败");
  } finally {
    loadingStatus.value = false;
  }
}

async function handleSendCommand() {
  if (!command.value.trim()) {
    ElMessage.warning("请输入命令");
    return;
  }
  emit("log", `发送命令: ${command.value}`);
  loadingCommand.value = true;
  try {
    const res = await axios.post(commandApiUrl, {
      group_id: props.groupid,
      command: command.value.trim(),
    });
    if (res.data.status === "success") {
      emit("log", "命令执行成功: ");
      logDetailMessages(res.data.results, props.protocol);
      ElMessage.success("命令执行成功");
    } else {
      emit("log", res.data.message || "命令执行失败");
      ElMessage.error("命令执行失败");
    }
  } catch (error) {
    emit("log", "命令请求失败: " + error.message);
    ElMessage.error("命令请求失败");
  } finally {
    loadingCommand.value = false;
    command.value = "";
  }
}

// 自动ping检测逻辑 (5G-R专用)
let pingTimer = null;

async function pingCheck() {
  if (props.protocol !== "5g-r") return; // 只5G-R检测
  if (!isStarted.value) {
    // 未启动时，不检测
    pingStatus.value = "up"; // 停止时默认正常，防止误报警
    lastPingStatus.value = "up";
    return;
  }

  try {
    const res = await axios.post(pingApiUrl, {
      group_id: props.groupid,
      target_ip: props.targetIp,
    });

    if (res.data.status === "success") {
      // 检查所有返回结果，只要有一个down就算down
      const results = Object.values(res.data.results || {});
      const anyDown = results.some((r) => r.reachable === false);
      pingStatus.value = anyDown ? "down" : "up";

      // 触发状态变化逻辑
      if (
        lastPingStatus.value === "down" &&
        pingStatus.value === "up" &&
        isStarted.value
      ) {
        emit("log", "网络恢复，触发自动重启...");
        ElMessage.info("检测到网络恢复，自动重启服务");
        await autoRestart();
      } else if (pingStatus.value === "down" && isStarted.value) {
        // 网络异常告警
        ElMessage.error("检测到网络异常，无法ping通目标");
        emit("log", "网络异常，ping检测失败");
      }
      lastPingStatus.value = pingStatus.value;
    } else {
      emit("log", "ping接口返回异常: " + res.data.message);
    }
  } catch (error) {
    emit("log", "ping请求失败: " + error.message);
  }
}

async function autoRestart() {
  // 先停止再启动，保证服务恢复
  await handleStop();
  // 等待1秒再启动
  await new Promise((r) => setTimeout(r, 1000));
  await handleStart();
}

onMounted(() => {
  // 5G-R启动时，每3秒ping检测一次
  pingTimer = setInterval(pingCheck, 3000);
});

onBeforeUnmount(() => {
  if (pingTimer) clearInterval(pingTimer);
});
</script>

<style scoped>
.control-container {
  display: flex;
  justify-content: flex-start;
  margin: 40px 0;
  margin-left: 10px;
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

.command-input {
  margin-top: 20px;
  display: flex;
  align-items: center;
}

.el-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transition: all 0.2s ease;
}

.ping-status {
  font-weight: bold;
  font-size: 14px;
}
</style>
