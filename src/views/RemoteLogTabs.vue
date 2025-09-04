<!-- src/views/RemoteLogTabs.vue如果向上翻页之后，滚轮再次回到最底下，就要刷新页面，将以往的全部消除，只展示最新拉去的东西。 -->
<template>
  <div v-if="Object.keys(logFiles).length" class="log-tabs-wrapper">
    <el-tabs v-model="activeFile" type="card" style="height: 100%">
      <el-tab-pane
        v-for="(content, key) in logFiles"
        :key="key"
        :label="getTabLabel(key)"
        :name="key"
        style="height: 100%"
      >
        <div
          v-if="activeFile === key"
          class="load-older-icon"
          @click="loadOlderLogs(key)"
          title="加载旧日志"
        >
          🔼
        </div>
        <UnifiedLogPanel
          :ref="(el) => setLogPanelRef(el, key)"
          :logs="logFiles[key]"
          :loadOlder="() => loadOlderLogs(key)"
          @reachBottom="onReachBottom"
          class="log-panel"
          :data-key="key"
          :active="activeFile === key"
        />
      </el-tab-pane>
    </el-tabs>
  </div>
  <div v-else class="empty-msg">暂无日志数据</div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from "vue";
import axios from "axios";
import UnifiedLogPanel from "./UnifiedLogPanel.vue";

const props = defineProps({ groupid: String });
const MAX_LOG_LINES = 80;

const logFiles = ref({});
const activeFile = ref("");
const fileLoadingStatus = ref({});
const filenameCountMap = {};
const pathMap = {};
const skippedAppendMap = ref({}); // 记录哪些文件因为非底部跳过过追加

// key -> 组件实例
const logPanelsRefs = ref({});
const startOffsetMap = ref({});

const residualLinesMap = ref({});

const setLogPanelRef = (el, key) => {
  if (!el) {
    console.warn(`[DEBUG] setLogPanelRef: el 为 null，key=${key}`);
    return;
  }
  console.log(`[DEBUG] setLogPanelRef: key=${key}, el=`, el);
  logPanelsRefs.value[key] = el;
};

const getFilename = (key) => key.split("/").pop();
const getTabLabel = (key) => {
  const filename = getFilename(key);
  return filenameCountMap[filename] > 1
    ? `${filename} (${pathMap[key]})`
    : filename;
};

const updateFilenameCountMap = () => {
  Object.keys(filenameCountMap).forEach((k) => delete filenameCountMap[k]);
  Object.keys(logFiles.value).forEach((key) => {
    const filename = getFilename(key);
    filenameCountMap[filename] = (filenameCountMap[filename] || 0) + 1;
  });
};

const isActivePanelAtBottom = () => {
  const activeKey = activeFile.value;
  if (!activeKey) return false;
  const panel = logPanelsRefs.value[activeKey];
  if (!panel || !panel.logContainer) return false;

  const el = panel.logContainer;
  // 如果是 Vue ref 对象，要取 .value
  const container = el.value || el;
  if (!container) return false;

  // 判断是否处于底部，阈值保持和UnifiedLogPanel中一样
  return (
    container.scrollTop + container.clientHeight >= container.scrollHeight - 20
  );
};

const mergeLogs = (logData) => {
  Object.entries(logData || {}).forEach(([ipPath, files]) => {
    Object.entries(files).forEach(([filename, metaOrContent]) => {
      const key = `${ipPath}/${filename}`;
      pathMap[key] = ipPath;

      let content = "";
      let startOffset = null;

      const isActiveAndAtBottom =
        key === activeFile.value && isActivePanelAtBottom();
      if (
        typeof metaOrContent === "object" &&
        metaOrContent !== null &&
        "content" in metaOrContent
      ) {
        content = metaOrContent.content || "";
        if (isActiveAndAtBottom) {
          if ("start_offset" in metaOrContent) {
            startOffset = metaOrContent.start_offset;
            console.log(
              `[📘DEBUG] 接收到 start_offset: ${key} -> ${startOffset}`
            );
          }
        }

        if ("residual_lines" in metaOrContent) {
          residualLinesMap.value[key] = metaOrContent.residual_lines;
          console.log(
            `[📗DEBUG] 接收到 residual_lines: ${key} -> ${metaOrContent.residual_lines}`
          );
        }
      } else if (typeof metaOrContent === "string") {
        content = metaOrContent;
      }

      if (logFiles.value[key]) {
        if (isActiveAndAtBottom) {
          if (metaOrContent.is_end === true) {
            logFiles.value[key] = content;
            console.log(`[🔁DEBUG] ${key} 收到 is_end=true，重新渲染日志内容`);
          } else {
            if (skippedAppendMap.value[key]) {
              logFiles.value[key] = content;
              delete skippedAppendMap.value[key];
              console.log(`[🔄DEBUG] ${key} 重新到底部，覆盖旧日志`);
            } else {
              logFiles.value[key] += content;

              const lines = logFiles.value[key].split("\n");
              const residual = residualLinesMap.value[key] || 0;
              const limit = Math.floor(residual + MAX_LOG_LINES / 2);

              if (lines.length > limit) {
                logFiles.value[key] = lines.slice(-limit).join("\n");
                console.log(
                  `[📕DEBUG] ${key} 行数超限，裁剪到最后 ${limit} 行 (residual_lines=${residual})`
                );
              } else {
                console.log(
                  `[📗DEBUG] ${key} 追加日志成功，当前行数: ${lines.length}`
                );
              }
            }
          }
        } else {
          // 非激活或非底部，不追加日志，保持旧内容
          skippedAppendMap.value[key] = true;
          console.log(`[📙DEBUG] ${key} 未在底部，跳过追加日志`);
        }
      } else {
        logFiles.value[key] = content;
        console.log(`[📒DEBUG] ${key} 初始化日志内容`);
      }

      if (!fileLoadingStatus.value[key]) {
        fileLoadingStatus.value[key] = { loading: false };
        console.log(`[📝DEBUG] 初始化 fileLoadingStatus: ${key}`);
      }

      if (startOffset !== null) {
        startOffsetMap.value[key] = startOffset;
        console.log(`[📘DEBUG] 更新 startOffsetMap: ${key} -> ${startOffset}`);
      }
    });
  });

  updateFilenameCountMap();
};

const loadFullLogs = async () => {
  console.log("[RemoteLogTabs] 开始加载全量日志 groupid=", props.groupid);
  try {
    const { data } = await axios.post(
      "http://localhost:8000/api/full_group_logs",
      {
        group_id: props.groupid,
      }
    );
    console.log("[RemoteLogTabs] 全量日志接口返回数据:", data);
    if (data && Object.keys(data).length > 0) {
      mergeLogs(data.logs);
      const keys = Object.keys(logFiles.value);
      if (!activeFile.value && keys.length > 0) activeFile.value = keys[0];
    }

    await nextTick(); // 等待DOM更新

    // 等待子组件日志内容渲染完成，再滚动到底部
    const panel = logPanelsRefs.value[activeFile.value];
    if (panel && panel.scrollToBottom) {
      await nextTick();
      console.log(
        "[RemoteLogTabs] 全量日志加载完毕，滚动到底部",
        activeFile.value
      );
      panel.scrollToBottom();
    } else {
      console.warn(
        "[RemoteLogTabs] 无法滚动到底部，panel不存在或无scrollToBottom"
      );
    }
  } catch (e) {
    console.error("[RemoteLogTabs] 加载全量日志失败", e);
  }
};

watch(activeFile, async (newKey, oldKey) => {
  if (!newKey) return;

  // 重置除newKey外的loadingSingleLog状态（可保留或删去，视需求）
  Object.keys(fileLoadingStatus.value).forEach((k) => {
    if (k !== newKey && fileLoadingStatus.value[k]) {
      fileLoadingStatus.value[k].loadingSingleLog = false;
    }
  });

  // 不再判断是否loading或loadingSingleLog，直接加载

  if (!fileLoadingStatus.value[newKey]) {
    fileLoadingStatus.value[newKey] = {
      loading: false,
      loadingSingleLog: false,
    };
  }

  fileLoadingStatus.value[newKey].loadingSingleLog = true;

  const lastSlashIndex = newKey.lastIndexOf("/");
  const ipAndLogDir = newKey.substring(0, lastSlashIndex);
  const filename = newKey.substring(lastSlashIndex + 1);

  const ip = ipAndLogDir.split(":")[0];
  const log_dir = ipAndLogDir.split(":").slice(1).join(":");

  try {
    console.log(`[watch activeFile] 切换标签，加载单个日志: ${newKey}`);

    const { data } = await axios.post("http://localhost:8000/api/single_log", {
      group_id: props.groupid,
      host_ip: ip,
      log_dir,
      log_file: filename,
    });

    if (data.errors && data.errors.length > 0) {
      console.warn(`[watch activeFile] 加载日志返回错误`, data.errors);
    }

    const logData = data.logs || {};

    // 从返回的日志结构中提取content和start_offset
    // 这里logData结构示例: { "ipPath": { "filename": {content: "...", start_offset: ... } } }

    Object.entries(logData).forEach(([ipPath, files]) => {
      Object.entries(files).forEach(([filename, metaOrContent]) => {
        const fullKey = `${ipPath}/${filename}`;
        if (fullKey === newKey) {
          if (typeof metaOrContent === "object" && metaOrContent !== null) {
            logFiles.value[fullKey] = metaOrContent.content || "";
            if ("start_offset" in metaOrContent) {
              startOffsetMap.value[fullKey] = metaOrContent.start_offset;
              console.log(
                `[DEBUG] 切换标签更新 startOffsetMap: ${fullKey} -> ${metaOrContent.start_offset}`
              );
            }
          } else if (typeof metaOrContent === "string") {
            logFiles.value[fullKey] = metaOrContent;
          }
        }
      });
    });

    await nextTick();

    const panel = logPanelsRefs.value[newKey];
    if (panel?.scrollToBottom) {
      panel.scrollToBottom();
    }
  } catch (e) {
    console.error(`[watch activeFile] 加载单个日志失败: ${newKey}`, e);
  } finally {
    fileLoadingStatus.value[newKey].loadingSingleLog = false;
  }
});

const waitForMounted = async (checkFn, timeout = 1000) => {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      if (checkFn()) {
        resolve();
      } else if (Date.now() - start > timeout) {
        reject(new Error("Timeout waiting for component to mount"));
      } else {
        requestAnimationFrame(check);
      }
    };
    check();
  });
};

// loadOlderLogs 加入 offset 参数
const loadOlderLogs = async (key) => {
  console.warn(`[DEBUG] loadOlderLogs......`);
  if (key !== activeFile.value) {
    console.warn(
      `[DEBUG] loadOlderLogs: key=${key} 不是当前激活标签 ${activeFile.value}，跳过加载`
    );
    return;
  }
  const status = fileLoadingStatus.value[key];

  if (!status) {
    console.log(`[loadOlderLogs] 跳过：status 不存在 key=${key}`);
    return;
  }

  if (status.loading) {
    console.log(`[loadOlderLogs] 跳过：loading中，防止并发 key=${key}`);
    return;
  }

  console.log(`[loadOlderLogs] 开始加载旧日志 key=${key}`);

  status.loading = true;

  try {
    const filename = getFilename(key);
    const lastSlashIndex = key.lastIndexOf("/");
    const ipAndLogDir = key.substring(0, lastSlashIndex);
    const ip = ipAndLogDir.split(":")[0];
    const log_dir = ipAndLogDir.split(":").slice(1).join(":");

    const offset = startOffsetMap.value[key] || 0;

    const panel = logPanelsRefs.value[key];

    console.log(`[DEBUG] 获取 panel 实例: key=${key}`, panel);

    console.log("panel.logContainer:", panel.logContainer);
    console.log("typeof panel.logContainer:", typeof panel.logContainer);
    console.log(
      "panel.logContainer instanceof HTMLElement:",
      panel.logContainer instanceof HTMLElement
    );
    console.log("panel.logContainer?.value:", panel.logContainer?.value);

    await nextTick();
    await waitForMounted(() => !!panel?.logContainer);

    const container = panel.logContainer;

    let prevScrollHeight = 0;
    let prevScrollTop = 0;

    if (container) {
      prevScrollHeight = container.scrollHeight;
      prevScrollTop = container.scrollTop;

      console.log(
        `[DEBUG] 旧日志加载前 scrollHeight=${prevScrollHeight}, scrollTop=${prevScrollTop}`
      );
    }

    const res = await axios.post("http://localhost:8000/api/load_older_logs", {
      group_id: props.groupid,
      filename,
      host_ip: ip,
      log_dir,
      offset,
    });

    const logs = res.data.logs || {};
    let newContentAdded = false;

    Object.entries(logs).forEach(([ipPath, files]) => {
      Object.entries(files).forEach(([file, metaOrContent]) => {
        const fullKey = `${ipPath}/${file}`;

        let content = "";
        let newStartOffset = null;

        if (
          typeof metaOrContent === "object" &&
          metaOrContent !== null &&
          "content" in metaOrContent
        ) {
          content = metaOrContent.content || "";
          if ("start_offset" in metaOrContent) {
            newStartOffset = metaOrContent.start_offset;
            console.log(
              `[DEBUG] 新的 start_offset: ${fullKey} -> ${newStartOffset}`
            );
          }
        } else if (typeof metaOrContent === "string") {
          content = metaOrContent;
        }

        if (content) {
          logFiles.value[fullKey] =
            content.trimEnd() + "\n" + (logFiles.value[fullKey] || "");
          newContentAdded = true;
        }

        if (newStartOffset !== null) {
          startOffsetMap.value[fullKey] = newStartOffset;
        }
      });
    });

    await nextTick();

    if (container && newContentAdded) {
      const newScrollHeight = container.scrollHeight;
      const scrollDelta = newScrollHeight - prevScrollHeight;
      container.scrollTop = prevScrollTop + scrollDelta;

      console.log(
        `[DEBUG] 旧日志加载后 scrollHeight=${newScrollHeight}, scrollTop=${container.scrollTop} (delta=${scrollDelta})`
      );
    }
  } catch (e) {
    console.error("加载旧日志失败", e);
  } finally {
    status.loading = false;
  }
};

const loadIncrementalLogs = async () => {
  try {
    console.log("[RemoteLogTabs] 开始加载增量日志 groupid=", props.groupid);
    const postData = {
      group_id: props.groupid,
    };

    const activeKey = activeFile.value;
    if (activeKey && skippedAppendMap.value[activeKey]) {
      postData.fetch_prev_page = 1;
      console.log("[DEBUG] skippedAppendMap 为 true，发送 fetch_prev_page: 1");
    }
    const { data } = await axios.post(
      "http://localhost:8000/api/log_manager",
      postData
    );
    console.log("[RemoteLogTabs] 增量日志返回:", data);
    mergeLogs(data.logs);
  } catch (e) {
    console.error("[RemoteLogTabs] 增量日志加载失败", e);
  }
};

let intervalId = null;
const startPolling = () => {
  stopPolling();
  intervalId = setInterval(loadIncrementalLogs, 3000);
};
const stopPolling = () => {
  if (intervalId) clearInterval(intervalId);
};

const onReachBottom = () => {
  const key = activeFile.value;
  if (key && logFiles.value[key]) {
    const lines = logFiles.value[key].split("\n");
    if (lines.length > MAX_LOG_LINES) {
      logFiles.value[key] = lines.slice(-MAX_LOG_LINES).join("\n");
    }
  }
};

watch(
  () => props.groupid,
  async (val, oldVal) => {
    if (val !== oldVal) {
      stopPolling();
      logFiles.value = {};
      activeFile.value = "";
      fileLoadingStatus.value = {};
      await loadFullLogs();
      startPolling();
    }
  },
  { immediate: true }
);

onMounted(async () => {
  await loadFullLogs();
  startPolling();
});
onUnmounted(stopPolling);

defineExpose({
  scrollToBottom() {
    if (activeFile.value && logPanelsRefs.value[activeFile.value]) {
      logPanelsRefs.value[activeFile.value]?.scrollToBottom?.();
    }
  },
});
</script>

<style scoped>
.log-tabs-wrapper {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.empty-msg {
  padding: 20px;
  text-align: center;
  color: #999;
}
.log-tabs {
  flex: 1 1 auto; /* 让 tabs 撑满容器 */
  display: flex;
  flex-direction: column;
}

/* el-tab-pane 需要撑满剩余空间，保证子组件容器有高度 */
.log-tab-pane {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  overflow: hidden; /* 防止溢出 */
}

.load-older-icon {
  position: absolute;
  top: 0px;
  right: 0px;
  font-size: 12px;
  opacity: 0.8; /* 半透明 */
  cursor: pointer;
  z-index: 10;
  background: transparent;
  border-radius: 0;
  padding: 0;
  border: none;
  transition: background 0.2s;
}

.load-older-icon:hover {
  background: #e0e0e0;
}
</style>
