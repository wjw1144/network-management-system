<!-- src/views/FileViewer.vue -->
<template>
  <div class="config-section">
    <!-- Header -->
    <div class="editor-header">
      <div class="header-title">
        <h3>配置编辑器</h3>
        <p v-if="filteredFiles.length === 1" class="sub-title">
          {{ filteredFiles[0].path.split("/").pop() }}
        </p>
      </div>
      <div class="header-actions">
        <el-button
          size="default"
          type="primary"
          @click="fetchAndLoadFiles({ forceCopy: true })"
          :loading="loading"
        >
          刷新配置
        </el-button>
      </div>
    </div>

    <!-- Skeleton -->
    <ElSkeleton
      v-if="loading"
      rows="4"
      animated
      :loading="loading"
      style="margin-bottom: 10px"
    >
      <template #template>
        <div class="file-cards">
          <div class="file-card" v-for="n in 4" :key="n"></div>
        </div>
      </template>
    </ElSkeleton>

    <!-- Error -->
    <div v-else-if="error" class="error-text">{{ error }}</div>

    <!-- File List -->
    <div v-else>
      <div v-if="filteredFiles.length === 0" class="empty-text">
        无可编辑的配置文件
      </div>

      <div class="file-cards">
        <div
          v-for="file in filteredFiles"
          :key="file.path"
          class="file-card"
          :class="{ active: file.expanded }"
        >
          <div class="file-header" @click="file.expanded = !file.expanded">
            <span class="file-name">{{ file.path.split("/").pop() }}</span>
            <el-button
              type="success"
              size="default"
              @click.stop="saveSingleFile(file)"
              :loading="file.saving"
            >
              保存修改
            </el-button>
          </div>

          <transition name="fade">
            <div v-show="file.expanded" class="file-content">
              <el-input
                class="file-input enhanced-input"
                type="textarea"
                v-model="file.content"
                :rows="20"
                resize="vertical"
                spellcheck="false"
              />
            </div>
          </transition>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, computed } from "vue";
import axios from "axios";
import { useRoute } from "vue-router";

const props = defineProps({
  protocol: {
    type: String,
    default: "gsm-r",
  },
});

const route = useRoute();
let groupId = route.query.groupid || "";

const error = ref("");
const loading = ref(false);

const editableFilesMap = {
  "gsm-r": ["osmo-bsc.cfg", "osmo-msc.cfg", "isdnrelay.cfg"],
  "5g-r": ["amf.yaml", "n1.yml"],
  sip: ["kamailio.cfg", "rtpengine.conf"],
  // 更多协议支持可以在此添加
};

const editableFiles = computed(() => {
  return editableFilesMap[props.protocol] || [];
});

const configFiles = ref([]);

const filteredFiles = computed(() =>
  configFiles.value.filter((f) =>
    editableFiles.value.includes(f.path.split("/").pop())
  )
);

const getCacheStatus = () => {
  if (!groupId) return { lastCopied: 0, paths: [] };
  const cacheKey = `config_cache_${groupId}`;
  const cache = localStorage.getItem(cacheKey);
  if (cache) {
    try {
      return JSON.parse(cache);
    } catch (e) {
      console.error("解析缓存失败", e);
    }
  }
  return { lastCopied: 0, paths: [] };
};

const updateCacheStatus = (status) => {
  if (!groupId) return;
  const cacheKey = `config_cache_${groupId}`;
  localStorage.setItem(cacheKey, JSON.stringify(status));
};

const shouldCopyFiles = (forceCopy = false) => {
  if (forceCopy) return true;
  const { lastCopied } = getCacheStatus();
  const now = Date.now();
  return !lastCopied || now - lastCopied > 30 * 60 * 1000;
};

async function copyFilesFromRemote() {
  try {
    const response = await axios.post("http://localhost:8000/api/files", {
      group_id: groupId,
    });

    if (response.data.status !== "success") {
      throw new Error(response.data.message || "复制文件失败");
    }

    const copied = response.data.copied || [];

    updateCacheStatus({
      lastCopied: Date.now(),
      paths: copied,
    });

    return copied;
  } catch (err) {
    error.value = "复制失败：" + err.message;
    console.error(err);
    return [];
  }
}

async function loadCfg(path) {
  try {
    const response = await axios.get(
      `http://localhost:8000/files/${encodeURIComponent(path)}`,
      { responseType: "text" }
    );
    return response.data;
  } catch (err) {
    console.error("获取配置失败", err);
    throw new Error(`无法读取文件 ${path}`);
  }
}

async function fetchAndLoadFiles(options = { forceCopy: false }) {
  if (!groupId) {
    error.value = "未指定主机组 ID";
    return;
  }

  loading.value = true;
  error.value = "";
  configFiles.value = [];

  try {
    let paths = getCacheStatus().paths || [];

    if (shouldCopyFiles(options.forceCopy)) {
      const copiedPaths = await copyFilesFromRemote();
      if (!copiedPaths.length) throw new Error("文件复制失败");
      paths = copiedPaths;
    }

    for (const path of paths) {
      if (!editableFiles.value.includes(path.split("/").pop())) continue;
      const content = await loadCfg(path);
      configFiles.value.push({
        path,
        content,
        expanded: false,
        saving: false,
      });
    }
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

const saveSingleFile = async (file) => {
  file.saving = true;
  error.value = "";

  try {
    const res = await axios.post("http://localhost:8000/api/update_file_full", {
      files: [{ path: file.path, content: file.content }],
    });

    if (res.data.status === "success") {
      const refreshedContent = await loadCfg(file.path);
      file.content = refreshedContent;

      alert(`保存成功：${file.path.split("/").pop()}`);
    } else {
      throw new Error(res.data.message || "保存失败");
    }
  } catch (err) {
    error.value = "保存失败：" + err.message;
  } finally {
    file.saving = false;
  }
};

onMounted(() => {
  if (groupId) {
    fetchAndLoadFiles();
  }
});

watch(
  () => route.query.groupid,
  (newGroupId) => {
    if (newGroupId && newGroupId !== groupId) {
      groupId = newGroupId;
      fetchAndLoadFiles();
    }
  }
);
</script>

<style scoped>
/* Layout */
.config-section {
  height: calc(100vh - 180px);
  overflow-y: auto;
  padding: 12px 16px;
  box-sizing: border-box;
}

/* Header Area */
.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
}
.header-title h3 {
  margin: 0;
  font-size: 18px;
  color: #303133;
}
.sub-title {
  font-size: 13px;
  color: #909399;
  margin-top: 4px;
}
.header-actions {
  display: flex;
  gap: 10px;
}

/* File Cards */
.file-cards {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
.file-card {
  background-color: #fafafa;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.05);
  padding: 10px 14px;
  transition: box-shadow 0.3s ease;
  overflow: visible;
}
.file-card.active {
  box-shadow: 0 4px 12px rgb(64 158 255 / 0.4);
  border-color: #409eff;
  background-color: #f0f5ff;
}
.file-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  margin-bottom: 6px;
  color: #303133;
}
.file-name {
  user-select: none;
}
.file-content {
  margin-top: 6px;
  overflow: visible;
}

/* Enhanced Input */
.enhanced-input {
  width: 100%;
  box-sizing: border-box;
  min-height: 500px;
  padding: 12px;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  resize: vertical;
}
.enhanced-input::-webkit-scrollbar {
  width: 8px;
}
.enhanced-input::-webkit-scrollbar-thumb {
  background: #c0c4cc;
  border-radius: 4px;
}
.enhanced-input::-webkit-scrollbar-track {
  background: transparent;
}

/* Feedback Text */
.error-text {
  color: #f56c6c;
  margin: 10px 0;
  font-weight: 600;
}
.empty-text {
  margin-top: 10px;
  color: #909399;
  font-style: italic;
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: all 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
