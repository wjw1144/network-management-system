<!-- src/views/CreateHost.vue -->
<template>
  <div>
    <div class="header">
      <h2>一级目录界面 - {{ groupLabel }}</h2>
      <el-button type="primary" @click="openDialog" class="create-button">
        创建主机
      </el-button>
    </div>

    <!-- 创建主机对话框 -->
    <el-dialog
      title="创建主机"
      v-model="showDialog"
      width="500px"
      @close="resetForm"
    >
      <el-form :model="form" label-width="120px">
        <el-form-item label="主机名称">
          <el-input v-model="form.host" placeholder="请输入主机名称" />
        </el-form-item>
        <el-form-item label="IP 地址">
          <el-input v-model="form.ip" placeholder="请输入 IP 地址" />
        </el-form-item>
        <el-form-item label="端口">
          <el-input v-model="form.port" placeholder="请输入端口号" />
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="form.ssh_user" placeholder="请输入 SSH 用户名" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="form.ssh_password"
            type="password"
            placeholder="请输入 SSH 密码"
          />
        </el-form-item>
        <el-form-item label="监控选项">
          <el-select
            v-model="form.monitoringOption"
            placeholder="请选择监控选项"
          >
            <el-option label="选项 1" value="1" />
            <el-option label="选项 2" value="2" />
            <el-option label="选项 3" value="3" />
            <el-option label="未设置" value="未设置" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="submitHost">提交</el-button>
          <el-button @click="closeDialog">取消</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>

    <!-- 更新/删除主机对话框 -->
    <el-dialog
      title="主机信息"
      v-model="showUpdateDialog"
      width="400px"
      @close="resetUpdateForm"
    >
      <el-form :model="updateForm" label-width="120px">
        <el-form-item label="主机名称">
          <el-input v-model="updateForm.host" placeholder="请输入主机名称" />
        </el-form-item>
        <el-form-item label="IP 地址">
          <el-input v-model="updateForm.ip" placeholder="请输入 IP 地址" />
        </el-form-item>
        <el-form-item label="端口">
          <el-input v-model="updateForm.port" placeholder="请输入端口号" />
        </el-form-item>
        <el-form-item label="监控选项">
          <el-select
            v-model="updateForm.monitoringOption"
            placeholder="请选择监控选项"
          >
            <el-option label="选项 1" value="1" />
            <el-option label="选项 2" value="2" />
            <el-option label="选项 3" value="3" />
            <el-option label="未设置" value="未设置" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="updateHost">更新</el-button>
          <el-button type="danger" @click="deleteHost">删除</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>

    <!-- 主机信息列表 -->
    <div v-if="hosts.length" class="host-list">
      <h3>已创建主机</h3>
      <el-table :data="hosts" style="width: 100%">
        <el-table-column prop="hostid" label="主机 ID" width="120">
          <template #default="scope">
            <el-button type="text" @click="editHost(scope.row)">
              {{ scope.row.hostid }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column prop="host" label="主机名称" width="200" />
        <el-table-column prop="interfaces[0].ip" label="IP 地址" width="180" />
        <el-table-column prop="interfaces[0].port" label="端口" width="100" />
        <el-table-column label="监控选项" width="150">
          <template #default="scope">
            <el-tag>{{ scope.row.monitoring_option }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="150">
          <template #default="scope">
            <template
              v-if="scope.row.interfaces && scope.row.interfaces.length"
            >
              <template
                v-for="(iface, index) in scope.row.interfaces"
                :key="index"
              >
                <el-tooltip
                  v-if="iface.available === '2'"
                  class="item"
                  effect="dark"
                  content="点击查看错误信息"
                  placement="top"
                >
                  <el-tag
                    type="danger"
                    @click="showErrorMessage(iface.error)"
                    style="margin-right: 5px"
                  >
                    不可用
                  </el-tag>
                </el-tooltip>
                <el-tag
                  v-else
                  :type="getStatusType(iface.available)"
                  style="margin-right: 5px"
                >
                  {{ getStatusLabel(iface.available) }}
                </el-tag>
              </template>
            </template>
            <template v-else>
              <el-tag type="info">无接口</el-tag>
            </template>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div v-else>
      <p>暂无主机，请点击“创建主机”进行添加。</p>
    </div>

    <!-- 错误信息弹窗 -->
    <el-dialog
      title="错误信息"
      v-model="showErrorDialog"
      width="400px"
      @close="closeErrorDialog"
    >
      <p>{{ errorMessage }}</p>
      <el-button type="primary" @click="closeErrorDialog">关闭</el-button>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import axios from "axios";

const route = useRoute();
const groupId = route.query.groupid;
const groupLabel = route.query.label || "未定义目录";

const showDialog = ref(false);
const showUpdateDialog = ref(false);
const showErrorDialog = ref(false); // 控制错误弹窗显示
const errorMessage = ref("");
const form = ref({
  host: "",
  ip: "",
  port: "10050",
  ssh_user: "",
  ssh_password: "",
  monitoringOption: "未设置",
});
const updateForm = ref({
  hostid: "",
  host: "",
  ip: "",
  port: "10050",
  monitoringOption: "未设置",
  interfaceid: "",
});
const hosts = ref([]);
const intervalId = ref(null);

// 获取主机信息
async function fetchHosts() {
  try {
    const response = await axios.post("http://localhost:8000/api/gethost", {
      groupid: groupId,
    });
    hosts.value = response.data.hosts;
  } catch (err) {
    errorMessage.value =
      "获取主机信息失败：" + (err.response?.data?.message || err.message);
  }
}

onMounted(() => {
  fetchHosts();
  intervalId.value = setInterval(fetchHosts, 30000); // 每 10 秒刷新主机列表
});

onUnmounted(() => {
  if (intervalId.value) {
    clearInterval(intervalId.value); // 组件销毁时清除定时器
  }
});

// 打开/关闭创建对话框
function openDialog() {
  showDialog.value = true;
}
function closeDialog() {
  showDialog.value = false;
  resetForm();
}

// 创建主机
async function submitHost() {
  try {
    const payload = {
      host: form.value.host,
      groups: [groupId],
      interfaces: [
        {
          type: 1,
          main: 1,
          useip: 1,
          ip: form.value.ip,
          dns: "",
          port: form.value.port,
        },
      ],
      inventory: { monitoring_option: form.value.monitoringOption },
      ssh_user: form.value.ssh_user,
      ssh_password: form.value.ssh_password,
    };
    const response = await axios.post(
      "http://localhost:8000/api/hosts",
      payload
    );
    hosts.value.push({
      hostid: response.data.hostid,
      host: form.value.host,
      interfaces: [
        {
          interfaceid: response.data.interfaceid || "",
          ip: form.value.ip,
          port: form.value.port,
        },
      ],
      ssh_user: form.value.ssh_user,
      monitoring_option: form.value.monitoringOption,
    });
    closeDialog();
  } catch (err) {
    errorMessage.value =
      "主机创建失败：" + (err.response?.data?.message || err.message);
  }
}

// 编辑主机 - 填充表单
function editHost(host) {
  const iface = host.interfaces[0] || {};
  updateForm.value = {
    hostid: host.hostid,
    host: host.host,
    ip: iface.ip || "",
    port: iface.port || "10050",
    monitoringOption: host.monitoring_option || "未设置", // 显示监控选项
    interfaceid: iface.interfaceid || "",
  };
  showUpdateDialog.value = true;
}

// 更新主机信息
async function updateHost() {
  try {
    const payload = {};
    if (updateForm.value.host) payload.host = updateForm.value.host;
    if (updateForm.value.ip || updateForm.value.port) {
      payload.interfaces = [
        {
          interfaceid: updateForm.value.interfaceid,
          type: 1,
          main: 1,
          useip: 1,
          ip: updateForm.value.ip,
          dns: "",
          port: updateForm.value.port,
        },
      ];
    }
    payload.inventory = {
      monitoring_option: updateForm.value.monitoringOption,
    }; // 更新监控选项
    await axios.put(
      `http://localhost:8000/api/hosts/${updateForm.value.hostid}`,
      payload
    );
    fetchHosts();
    showUpdateDialog.value = false;
  } catch (err) {
    errorMessage.value =
      "更新主机失败：" + (err.response?.data?.message || err.message);
  }
}

// 删除主机
async function deleteHost() {
  try {
    await axios.delete("http://localhost:8000/api/hosts", {
      data: { hostids: [updateForm.value.hostid] },
    });
    fetchHosts();
    showUpdateDialog.value = false;
  } catch (err) {
    errorMessage.value =
      "删除主机失败：" + (err.response?.data?.message || err.message);
  }
}

// 重置表单
function resetForm() {
  form.value = { host: "", ip: "", port: "10050", monitoringOption: "未设置" };
}
function resetUpdateForm() {
  updateForm.value = {
    hostid: "",
    host: "",
    ip: "",
    port: "10050",
    monitoringOption: "未设置",
    interfaceid: "",
  };
}

// 获取状态标签类型
function getStatusType(available) {
  switch (available) {
    case "1":
      return "success"; // 绿色
    case "2":
      return "danger"; // 红色
    default:
      return "info"; // 灰色
  }
}

// 获取状态标签文本
function getStatusLabel(available) {
  switch (available) {
    case "1":
      return "可用";
    case "2":
      return "不可用";
    default:
      return "未知";
  }
}

// 显示错误信息
function showErrorMessage(error) {
  errorMessage.value = error;
  showErrorDialog.value = true; // 显示弹窗
}

// 关闭错误信息弹窗
function closeErrorDialog() {
  showErrorDialog.value = false;
}
</script>

<style scoped>
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.create-button {
  margin-left: 20px;
}
.host-list {
  margin-top: 20px;
}
.error {
  color: red;
  margin-top: 10px;
}
</style>
