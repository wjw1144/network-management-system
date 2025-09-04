<!-- src/components/NavTree.vue -->
<template>
  <div class="nav-tree-container">
    <el-tree
      :data="treeData"
      :props="defaultProps"
      node-key="id"
      accordion
      :render-content="renderTreeNode"
      @node-click="handleNodeClick"
      highlight-current
      class="custom-tree"
    />

    <!-- 告警抽屉 -->
    <el-drawer
      v-model="showAlertDrawer"
      direction="rtl"
      size="35%"
      title="告警详情"
      :destroy-on-close="false"
      :with-header="true"
      class="alert-drawer"
    >
      <div v-if="currentAlerts.length">
        <el-table :data="currentAlerts" style="width: 100%" height="400" stripe>
          <el-table-column prop="time" label="时间" width="180" />
          <el-table-column prop="description" label="信息" />
          <el-table-column prop="severity" label="级别" width="100" />
        </el-table>
      </div>
      <div v-else class="no-alerts">
        <el-empty description="暂无告警" />
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, computed, nextTick } from "vue";
import { useRouter } from "vue-router";
import axios from "axios";
import { ElBadge, ElIcon, ElMessage } from "element-plus";
import { Connection } from "@element-plus/icons-vue"; // 使用Connection图标

const router = useRouter();

// 树形菜单数据示例
const treeData = ref([
  {
    id: "1",
    label: "GSM-R",
    route: "/mainlayout_gsm-r",
    hostgroupid: "null",
    protocol: "gsm-r",
    children: [
      {
        id: "1-1",
        label: "second",
        route: "/component-b",
        hostgroupid: null,
        children: [
          {
            id: "1-1-1",
            label: "third",
            route: "/component-c",
            hostgroupid: null,
          },
        ],
      },
    ],
  },

  {
    id: "2",
    label: "5G-R",
    route: "/mainlayout_5g-r",
    hostgroupid: "null",
    protocol: "5g-r",
    children: [
      {
        id: "2-1",
        label: "second",
        route: "/component-b",
        hostgroupid: null,
        children: [
          {
            id: "2-1-1",
            label: "third",
            route: "/component-c",
            hostgroupid: null,
          },
        ],
      },
    ],
  },

  {
    id: "3",
    label: "测试系统",
    route: "/mainlayout_test",
    hostgroupid: "null",
    protocol: "test-r",
    children: [
      {
        id: "3-1",
        label: "测试二级",
        route: "/component-b",
        hostgroupid: null,
        children: [
          {
            id: "3-1-1",
            label: "测试三级",
            route: "/component-c",
            hostgroupid: null,
          },
        ],
      },
    ],
  },
]);

const defaultProps = { children: "children", label: "label" };

// 告警数据
const alerts = ref([]);
const alertIds = ref([]);

// 抽屉控制
const showAlertDrawer = ref(false);
const currentAlerts = ref([]);

let timerId = null;

async function createHostGroup(name, id) {
  try {
    const res = await axios.post("http://localhost:8000/api/hostgroups", {
      name,
      id,
    });
    // 可能 status: exists 或 success，都能拿到 hostgroupid
    return res.data.hostgroupid;
  } catch (err) {
    console.error("创建主机组失败", err);
    throw err;
  }
}

async function fetchAlerts() {
  try {
    const groupIds = treeData.value.flatMap(getGroupIds);
    const results = await Promise.allSettled(
      groupIds.map((id) =>
        axios.post("http://localhost:8000/api/alerts", { groupid: id })
      )
    );
    const ids = [];
    const all = [];
    results.forEach((res) => {
      if (res.status === "fulfilled") {
        const data = res.value.data;
        if (data.hasAlert && Array.isArray(data.alerts)) {
          ids.push(data.groupid);
          data.alerts.forEach((a) =>
            all.push({ ...a, groupid: data.groupid, time: a.timestamp })
          );
        }
      }
    });
    alertIds.value = ids;
    alerts.value = all;
  } catch (error) {
    console.error("告警拉取失败", error);
  }
}

function getGroupIds(node) {
  let ids = [];
  if (node.hostgroupid) ids.push(node.hostgroupid);
  if (node.children)
    node.children.forEach((child) => (ids = ids.concat(getGroupIds(child))));
  return ids;
}

onMounted(async () => {
  console.log("[NavTree] 开始初始化主机组...");

  // 等待所有一级节点初始化完成
  const initTasks = treeData.value.map(async (node) => {
    if (!node.hostgroupid || node.hostgroupid === "null") {
      const storageKey = `hostgroupid_${node.label}`;
      const cachedId = localStorage.getItem(storageKey);

      if (cachedId) {
        node.hostgroupid = cachedId;
        console.log(
          `[NavTree] 读取本地缓存的 hostgroupid: ${node.label} => ${cachedId}`
        );
      } else {
        try {
          const id = await createHostGroup(node.label, node.id);
          node.hostgroupid = id;
          localStorage.setItem(storageKey, id);
          console.log(`[NavTree] 创建主机组成功: ${node.label} => ${id}`);
        } catch (e) {
          console.error(`[NavTree] 初始化 ${node.label} 主机组失败`, e);
        }
      }
    } else {
      console.log(
        `[NavTree] 已存在 hostgroupid: ${node.label} => ${node.hostgroupid}`
      );
    }
  });

  await Promise.all(initTasks);
  console.log("[NavTree] 所有主机组初始化完成");

  // 拉取一次告警
  console.log("[NavTree] 开始初次拉取告警...");
  await fetchAlerts();
  console.log(
    "[NavTree] 初次告警拉取完成，共获取告警数量：",
    alerts.value.length
  );

  // 启动定时器
  timerId = setInterval(() => {
    console.log("[NavTree] 开始定时拉取告警...");
    fetchAlerts();
  }, 30000);
});

onBeforeUnmount(() => clearInterval(timerId));

const alertMap = computed(() => {
  const map = {};
  alertIds.value.forEach((id) => (map[id] = true));
  return map;
});

function openAlertDrawer(groupid) {
  currentAlerts.value = alerts.value.filter((a) => a.groupid === groupid);
  nextTick(() => {
    showAlertDrawer.value = true;
  });
}

// 自定义节点渲染: 使用网络图标和红色感叹号徽章
function renderTreeNode(h, { data }) {
  const children = [];

  // 使用网络连接图标
  children.push(
    h(ElIcon, { class: "tree-node-icon" }, { default: () => h(Connection) })
  );

  // 添加节点标签
  children.push(h("span", { class: "tree-node-label" }, data.label || ""));

  // 添加告警徽章
  if (data.hostgroupid && alertMap.value[data.hostgroupid]) {
    children.push(
      h(
        "span",
        {
          class: "alert-badge-wrapper",
          onClick: (e) => {
            e.stopPropagation();
            openAlertDrawer(data.hostgroupid);
          },
        },
        [
          h(
            ElBadge,
            {
              value: "!",
              class: "alert-badge-exclam",
              type: "danger",
            },
            { default: () => null }
          ),
        ]
      )
    );
  }

  return h("div", { class: "custom-tree-node" }, children);
}

async function handleNodeClick(data, node) {
  if (node.level === 1) {
    try {
      // 1. 查询或创建最新的主机组 ID
      const latestId = await createHostGroup(data.label, data.id);
      // 2. 更新节点数据（el-tree 响应式会自动生效）
      data.hostgroupid = latestId;
      // 3. 刷新告警数据（可选）
      fetchAlerts();
      // 4. 跳转并带上 groupid
      router.push({
        path: data.route,
        query: {
          label: data.label,
          groupid: latestId,
          protocol: data.protocol || "gsm-r",
        },
      });
    } catch (e) {
      ElMessage.error("获取主机组 ID 失败，请稍后重试");
    }
  } else {
    // 非一级节点：nothing
  }
}
</script>

<style scoped>
/* 树节点容器 */
.nav-tree-container {
  padding: 20px;
  background: linear-gradient(135deg, #f5f7fa, #ffffff);
  border-radius: 10px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
}

/* 树节点 */
.custom-tree-node {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-radius: 8px;
  transition: background-color 0.3s, transform 0.3s ease;
}

.custom-tree-node:hover {
  background-color: #d1ecf1;
  transform: translateX(5px);
}

/* 图标样式 */
.tree-node-icon {
  margin-right: 12px;
  color: #409eff;
  font-size: 18px;
}

/* 标签样式 */
.tree-node-label {
  font-weight: 600;
  color: #303133;
  font-size: 14px;
  transition: color 0.3s;
}

.tree-node-label:hover {
  color: #1890ff;
}

/* 告警徽章 */
.alert-badge-wrapper {
  margin-left: 12px;
  cursor: pointer;
  position: relative;
}

/* 美化后的感叹号徽章 */
.alert-badge-exclam .el-badge__content {
  background: linear-gradient(45deg, #f56c6c, #ff7875);
  color: white;
  font-size: 16px;
  width: 24px;
  height: 24px;
  line-height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  animation: pulse 1.5s infinite; /* 添加闪烁效果 */
}

/* 闪烁动画效果 */
@keyframes pulse {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.2);
    opacity: 0.8;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

/* 告警抽屉 */
.alert-drawer {
  padding: 20px;
  background-color: #f0f2f5;
  border-radius: 8px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
}

.no-alerts {
  text-align: center;
  color: #999;
  padding: 20px 0;
}

.el-table {
  border-radius: 8px;
}

.el-table th,
.el-table td {
  font-size: 14px;
}

.el-table .el-table__body {
  background-color: #ffffff;
  border-radius: 8px;
}

.el-table .el-table__row:hover {
  background-color: #f5f5f5;
}

.el-empty {
  margin-top: 50px;
}
</style>
