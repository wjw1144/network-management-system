<!-- src/views/MainLayout.vue -->
<template>
  <PanelGroup direction="vertical" style="height: 100vh">
    <Panel :defaultSize="70" :minSize="10">
      <div class="top-section">
        <el-tabs v-model="activeTab" class="top-tabs">
          <el-tab-pane label="主机" name="hosts">
            <CreateHost v-if="activeTab === 'hosts'" :key="groupidKey" />
          </el-tab-pane>
          <el-tab-pane label="参数配置" name="files">
            <FileViewer
              v-if="activeTab === 'files'"
              :key="groupidKey + protocol"
              :protocol="protocol"
            />
          </el-tab-pane>

          <el-tab-pane label="启停控制" name="startstop">
            <StartStopControl
              v-if="activeTab === 'startstop'"
              :groupid="groupidKey"
              :protocol="protocol"
              @log="addOperationLog"
            />
          </el-tab-pane>
          <el-tab-pane label="用户管理" name="usermgr">
            <UserManagerPanel
              v-show="activeTab === 'usermgr'"
              :groupid="groupidKey"
              :protocol="protocol"
            />
          </el-tab-pane>
          <el-tab-pane label="其他" name="others" />
        </el-tabs>
      </div>
    </Panel>

    <PanelResizeHandle class="resize-handle" />

    <Panel :defaultSize="30" :minSize="15">
      <div class="log-panel">
        <el-tabs
          v-model="activeLogTab"
          class="bottom-logs"
          type="border-card"
          style="height: 100%; overflow-y: auto"
        >
          <el-tab-pane label="系统日志" name="system" style="height: 100%">
            <UnifiedLogPanel type="system" />
          </el-tab-pane>
          <el-tab-pane label="监控日志" name="monitor" style="height: 100%">
            <LogManager />
          </el-tab-pane>
          <el-tab-pane label="操作日志" name="operation" style="height: 100%">
            <UnifiedLogPanel :logs="operationLogs" />
          </el-tab-pane>
        </el-tabs>
      </div>
    </Panel>
  </PanelGroup>
</template>

<script setup>
import { ref, computed, watch, nextTick } from "vue";
import { useRoute } from "vue-router";
import { PanelGroup, Panel, PanelResizeHandle } from "vue-resizable-panels";

import CreateHost from "./CreateHost.vue";
import FileViewer from "./FileViewer.vue";
import UnifiedLogPanel from "./UnifiedLogPanel.vue";
import StartStopControl from "./StartStopControl.vue";
import UserManagerPanel from "./UserManagerPanel.vue";
import LogManager from "./LogManager.vue";
const route = useRoute();
const activeTab = ref("hosts");
const activeLogTab = ref("system");
const groupidKey = computed(() => route.query.groupid || "default");
const protocol = computed(() => route.query.protocol || "gsm-r");

const userTabOpened = ref(false);

watch(activeTab, (newVal) => {
  console.log("activeTab changed to:", newVal);
  if (
    newVal === "usermgr" &&
    protocol.value === "5g-r" &&
    !userTabOpened.value
  ) {
    console.log("Opening external user manager page...");
    userTabOpened.value = true;
    window.open("http://192.168.196.221:9999", "_blank");
  } else {
    userTabOpened.value = false;
    console.log("Opening external my page...");
  }
});

const operationLogs = ref([]);
function addOperationLog(msg) {
  const timestamp = new Date().toLocaleTimeString();
  const logMsg = `[${timestamp}] ${msg}`;
  console.log("[MainLayout] 添加操作日志：", logMsg);
  operationLogs.value.push(logMsg);
}

const remoteLogTabsRef = ref(null);

watch(activeLogTab, async (newVal) => {
  if (newVal === "monitor") {
    await nextTick();
    remoteLogTabsRef.value?.scrollToBottom?.();
  }
});
</script>

<style scoped>
* {
  box-sizing: border-box;
}

.top-section {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(135deg, #ffffff, #f5f7fa);
  padding: 16px;
  border-bottom: 1px solid #dcdfe6;
  border-radius: 8px 8px 0 0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.top-tabs {
  flex: 1;
  height: 100%;
  overflow-y: auto; /* 如果需要滚动 */
}

.el-tab-pane {
  height: 100%;
}

.top-tabs .el-tabs__item {
  transition: background-color 0.3s, color 0.3s;
  color: #333;
}
.top-tabs .el-tabs__item.is-active {
  color: #fff;
  background-color: #409eff;
}
.top-tabs .el-tabs__item:hover {
  color: #fff;
  background-color: #66b1ff;
}

.content-area {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
}

.resize-handle {
  height: 6px;
  background-color: #888;
  cursor: row-resize;
  transition: background-color 0.3s, box-shadow 0.3s;
}
.resize-handle:hover {
  background-color: #409eff;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}
.resize-handle:active {
  background-color: #66b1ff;
}

.log-panel {
  background-color: #fff;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.bottom-logs {
  flex: 1;
  overflow-y: auto;
}

.bottom-logs .el-tabs__item {
  transition: background-color 0.3s, color 0.3s;
  color: #333;
}
.bottom-logs .el-tabs__item.is-active {
  color: #fff;
  background-color: #409eff;
}
.bottom-logs .el-tabs__item:hover {
  color: #fff;
  background-color: #66b1ff;
}
</style>
