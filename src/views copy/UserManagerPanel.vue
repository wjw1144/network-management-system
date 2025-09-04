<!-- src/views/UserManagerPanel.vue -->
<template>
  <div class="user-manager">
    <!-- 如果是5g-r，加载远程UI -->
    <iframe
      v-if="protocol === '5g-r'"
      :src="externalUrl"
      frameborder="0"
      class="external-ui"
    ></iframe>

    <!-- 否则显示本地用户管理界面 -->
    <template v-else>
      <div class="controls">
        <el-button type="primary" @click="openAddUserDialog"
          >添加单个用户</el-button
        >
        <el-button type="success" @click="openBatchAddDialog"
          >批量添加用户</el-button
        >
      </div>

      <div class="user-list-wrapper">
        <el-table
          :data="users"
          style="width: 100%"
          max-height="400"
          height="400"
          :row-key="(row) => row.imsi"
        >
          <el-table-column prop="imsi" label="IMSI" width="180" />
          <el-table-column prop="msisdn" label="MSISDN" width="180" />
          <el-table-column prop="msc_number" label="MSC Number" />
          <el-table-column label="操作" width="220">
            <template #default="{ row }">
              <el-button size="small" @click="editUser(row)">编辑</el-button>
              <el-button
                size="small"
                type="danger"
                @click="deleteUser(row.imsi)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 单个添加/编辑用户对话框 -->
      <el-dialog
        v-model="dialogVisible"
        :title="isEditing ? '编辑用户' : '添加用户'"
      >
        <el-form :model="form">
          <el-form-item label="IMSI">
            <el-input v-model="form.imsi" :disabled="isEditing" />
          </el-form-item>
          <el-form-item label="MSISDN">
            <el-input v-model="form.msisdn" />
          </el-form-item>
          <el-form-item label="MSC Number">
            <el-input v-model="form.msc_number" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" @click="submitForm">确认</el-button>
        </template>
      </el-dialog>

      <!-- 批量添加用户对话框 -->
      <el-dialog v-model="batchDialogVisible" title="批量添加用户">
        <el-form>
          <div
            v-for="(entry, index) in batchUsers"
            :key="index"
            style="margin-bottom: 10px"
          >
            <el-form-item label="IMSI">
              <el-input v-model="entry.imsi" />
            </el-form-item>
            <el-form-item label="MSISDN">
              <el-input v-model="entry.msisdn" />
            </el-form-item>
            <el-form-item label="MSC Number">
              <el-input v-model="entry.msc_number" />
            </el-form-item>
            <el-button
              type="danger"
              size="small"
              @click="removeBatchUser(index)"
              >删除</el-button
            >
            <el-divider />
          </div>
          <el-button type="primary" @click="addBatchUser">添加一行</el-button>
        </el-form>
        <template #footer>
          <el-button @click="batchDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="submitBatch">批量添加</el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from "vue";
import axios from "axios";
import { useRoute } from "vue-router";

const route = useRoute();
const groupid = ref(route.query.groupid || "default");

defineProps({
  groupid: String,
  protocol: {
    type: String,
    default: "gsm-r",
  },
});

const externalUrl = "http://5gr-ui.example.com"; // 替换成真实地址

const users = ref([]);
const dialogVisible = ref(false);
const batchDialogVisible = ref(false);
const isEditing = ref(false);
const form = ref({ imsi: "", msisdn: "", msc_number: "" });
const batchUsers = ref([{ imsi: "", msisdn: "", msc_number: "" }]);

// 简单防抖函数
function debounce(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

async function _loadUsers() {
  users.value = [];
  try {
    const res = await axios.get("http://localhost:8000/api/users", {
      params: { group_id: groupid.value },
    });
    users.value = res.data.users || [];
  } catch (error) {
    console.error("加载用户失败:", error);
  }
}
const loadUsers = debounce(_loadUsers, 300);

watch(
  () => route.query.groupid,
  (newId) => {
    groupid.value = newId || "default";
    loadUsers();
  }
);

onMounted(() => {
  loadUsers();
});

function openAddUserDialog() {
  isEditing.value = false;
  form.value = { imsi: "", msisdn: "", msc_number: "" };
  dialogVisible.value = true;
}

function editUser(user) {
  isEditing.value = true;
  form.value = { ...user };
  dialogVisible.value = true;
}

async function deleteUser(imsi) {
  try {
    await axios.delete(`http://localhost:8000/api/users/${imsi}`, {
      headers: { "Content-Type": "application/json" },
      data: { group_id: groupid.value },
    });
    loadUsers();
  } catch (error) {
    console.error("删除失败:", error);
  }
}

async function submitForm() {
  try {
    if (isEditing.value) {
      await axios.put(
        `http://localhost:8000/api/users/${form.value.imsi}`,
        { ...form.value, group_id: groupid.value },
        { headers: { "Content-Type": "application/json" } }
      );
    } else {
      await axios.post(
        "http://localhost:8000/api/users",
        { ...form.value, group_id: groupid.value },
        { headers: { "Content-Type": "application/json" } }
      );
    }
    dialogVisible.value = false;
    loadUsers();
  } catch (error) {
    console.error("提交失败:", error);
  }
}

function openBatchAddDialog() {
  batchUsers.value = [{ imsi: "", msisdn: "", msc_number: "" }];
  batchDialogVisible.value = true;
}

function addBatchUser() {
  batchUsers.value.push({ imsi: "", msisdn: "", msc_number: "" });
}

function removeBatchUser(index) {
  batchUsers.value.splice(index, 1);
}

async function submitBatch() {
  const validUsers = batchUsers.value.filter(
    (u) => u.imsi && u.msisdn && u.msc_number
  );

  if (validUsers.length === 0) {
    console.warn("没有有效用户");
    return;
  }

  try {
    await axios.post(
      "http://localhost:8000/api/users/batch",
      { group_id: groupid.value, users: validUsers },
      { headers: { "Content-Type": "application/json" } }
    );
    batchDialogVisible.value = false;
    loadUsers();
  } catch (error) {
    console.error("批量添加失败:", error);
  }
}
</script>

<style scoped>
.user-manager {
  padding: 16px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow-anchor: none;
}

.controls {
  margin-bottom: 16px;
  display: flex;
  gap: 10px;
}

.user-list-wrapper {
  flex: 1;
  overflow-y: auto;
  max-height: 400px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  padding: 8px;
  background-color: #fafafa;
}

/* Element UI 表格固定高度，避免 ResizeObserver loop */
.el-table {
  max-height: 400px !important;
  overflow-y: auto !important;
}

.external-ui {
  width: 100%;
  height: 100%;
  border: none;
}
</style>
