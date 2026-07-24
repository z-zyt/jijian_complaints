<template>
  <div>
    <!-- 标题栏：左侧标题，右上角添加账号 -->
    <div class="page-title-bar">
      <h1 class="page-title">账号管理</h1>
      <button class="btn btn-primary add-btn" @click="showAddModal = true" v-if="userRole === 'admin'">+ 添加账号</button>
    </div>

    <!-- 无权限提示（非超级管理员） -->
    <div class="card no-permission" v-if="denied">
      <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
      </svg>
      <p class="no-perm-title">无权限访问</p>
      <p class="no-perm-tip">账号管理仅限超级管理员操作，如需管理账号请联系系统管理员。</p>
    </div>

    <!-- 账号表格卡片 -->
    <div class="card" v-else>
      <div class="table-container">
        <table class="accounts-table">
          <thead>
            <tr>
              <th>用户名</th>
              <th>角色</th>
              <th>创建时间</th>
              <th class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="admins.length === 0">
              <td colspan="4" class="empty-cell">暂无账号数据</td>
            </tr>
            <tr v-for="admin in admins" :key="admin._id">
              <td>{{ admin.username }}</td>
              <td>
                <span class="role-tag" :class="admin.role === 'admin' ? 'role-admin' : 'role-staff'">
                  {{ admin.role === 'admin' ? '超级管理员' : '工作人员' }}
                </span>
              </td>
              <td class="cell-muted">{{ formatDate(admin.createdAt) }}</td>
              <td class="col-actions">
                <div class="action-group">
                  <!-- 本人可修改自己的密码 -->
                  <button class="btn-action outline" @click="openSelfPwd(admin)" v-if="admin._id === currentUserId">修改密码</button>
                  <!-- 管理员可修改任意账号密码 -->
                  <button class="btn-action outline" @click="openAdminPwd(admin)" v-if="userRole === 'admin' && admin._id !== currentUserId">修改密码</button>
                  <span v-if="admin._id === currentUserId" class="current-hint">当前账号</span>
                  <!-- 删除：管理员可删任意账号，当前登录超级管理员行隐藏 -->
                  <button class="btn-action danger" @click="doDelete(admin._id)"
                          v-if="userRole === 'admin' && admin._id !== currentUserId">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页 -->
      <div class="pagination" v-if="total > 0">
        <div class="page-size">
          每页
          <select class="form-select" v-model.number="limit" @change="onPageSizeChange">
            <option :value="10">10</option>
            <option :value="20">20</option>
            <option :value="50">50</option>
            <option :value="100">100</option>
          </select>
          条
        </div>
        <div class="page-nav">
          <button :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
          <button v-for="p in pageButtons" :key="p"
                  class="page-num" :class="{ active: p === page }"
                  @click="goPage(p)">{{ p }}</button>
          <button :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
        </div>
        <span class="page-info">第 {{ page }} / {{ totalPages }} 页，共 {{ total }} 条</span>
      </div>
    </div>

    <!-- 添加账号弹窗 -->
    <div class="modal-overlay" v-if="showAddModal" @click.self="showAddModal = false">
      <div class="modal">
        <h3>添加管理账号</h3>
        <div class="form-group">
          <label class="form-label"><span class="required">*</span> 用户名</label>
          <input type="text" class="form-input" v-model="addForm.username" placeholder="登录用户名" />
        </div>
        <div class="form-group">
          <label class="form-label"><span class="required">*</span> 密码</label>
          <input type="password" class="form-input" v-model="addForm.password" placeholder="至少6位" />
        </div>
        <div class="form-group">
          <label class="form-label">角色</label>
          <select class="form-select" v-model="addForm.role">
            <option value="staff">工作人员</option>
            <option value="admin">超级管理员</option>
          </select>
        </div>
        <div v-if="addError" class="alert alert-error">{{ addError }}</div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="showAddModal = false">取消</button>
          <button class="btn btn-primary" @click="doAdd" :disabled="adding">
            {{ adding ? '创建中...' : '创建账号' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 本人修改密码弹窗（需原密码） -->
    <div class="modal-overlay" v-if="showSelfPwd" @click.self="closeSelfPwd">
      <div class="modal">
        <h3>修改我的密码</h3>
        <div class="form-group">
          <label class="form-label">原密码</label>
          <input type="password" class="form-input" v-model="selfForm.oldPassword" placeholder="请输入原密码" />
        </div>
        <div class="form-group">
          <label class="form-label">新密码</label>
          <input type="password" class="form-input" v-model="selfForm.newPassword" placeholder="至少6位" />
        </div>
        <div class="form-group">
          <label class="form-label">确认新密码</label>
          <input type="password" class="form-input" v-model="selfForm.confirmPassword" placeholder="再次输入新密码" />
        </div>
        <div v-if="selfMsg" class="alert" :class="selfOk ? 'alert-success' : 'alert-error'">{{ selfMsg }}</div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="closeSelfPwd">取消</button>
          <button class="btn btn-primary" @click="submitSelfPwd" :disabled="selfLoading">
            {{ selfLoading ? '修改中...' : '确认修改' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 管理员修改他人密码弹窗（仅需新密码） -->
    <div class="modal-overlay" v-if="showAdminPwd" @click.self="closeAdminPwd">
      <div class="modal">
        <h3>修改账号密码：{{ targetAdmin?.username }}</h3>
        <div class="form-group">
          <label class="form-label">新密码</label>
          <input type="password" class="form-input" v-model="adminForm.newPassword" placeholder="至少6位" />
        </div>
        <div class="form-group">
          <label class="form-label">确认新密码</label>
          <input type="password" class="form-input" v-model="adminForm.confirmPassword" placeholder="再次输入新密码" />
        </div>
        <div v-if="adminMsg" class="alert" :class="adminOk ? 'alert-success' : 'alert-error'">{{ adminMsg }}</div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="closeAdminPwd">取消</button>
          <button class="btn btn-primary" @click="submitAdminPwd" :disabled="adminLoading">
            {{ adminLoading ? '修改中...' : '确认修改' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { getAdmins, createAdmin, deleteAdmin, changePassword, changePasswordById } from '../api'

const admins = ref([])
const showAddModal = ref(false)
const adding = ref(false)
const addError = ref('')
const userRole = ref('')
const currentUserId = ref('')

const total = ref(0)
const page = ref(1)
const limit = ref(20)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const pageButtons = computed(() => {
  const tp = totalPages.value
  const cur = page.value
  const span = 2
  let start = Math.max(1, cur - span)
  let end = Math.min(tp, cur + span)
  if (end - start < span * 2) {
    if (start === 1) end = Math.min(tp, start + span * 2)
    if (end === tp) start = Math.max(1, end - span * 2)
  }
  const arr = []
  for (let i = start; i <= end; i++) arr.push(i)
  return arr
})

const addForm = reactive({ username: '', password: '', role: 'staff' })

// 是否无权限访问账号管理（非超级管理员）
const denied = ref(false)

// 本人修改密码
const showSelfPwd = ref(false)
const selfLoading = ref(false)
const selfMsg = ref('')
const selfOk = ref(false)
const selfForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })

// 管理员修改他人密码
const showAdminPwd = ref(false)
const adminLoading = ref(false)
const adminMsg = ref('')
const adminOk = ref(false)
const targetAdmin = ref(null)
const adminForm = reactive({ newPassword: '', confirmPassword: '' })

function formatDate(d) { return d ? new Date(d).toLocaleString('zh-CN') : '' }

function goPage(p) {
  if (p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
  loadAdmins()
}
function onPageSizeChange() {
  page.value = 1
  loadAdmins()
}

onMounted(() => {
  const userStr = localStorage.getItem('admin_user')
  if (userStr) {
    try {
      const u = JSON.parse(userStr)
      userRole.value = u.role
      currentUserId.value = u.id
    } catch {}
  }
  if (userRole.value !== 'admin') {
    denied.value = true
    return
  }
  loadAdmins()
})

async function loadAdmins() {
  try {
    const res = await getAdmins({ page: page.value, limit: limit.value })
    admins.value = res.data.list
    total.value = res.data.total
  } catch (err) {
    if (err.response?.status === 403) denied.value = true
    else console.error('获取管理员列表失败', err)
  }
}

async function doAdd() {
  addError.value = ''
  if (!addForm.username || !addForm.password) {
    addError.value = '请填写所有必填项'
    return
  }
  if (addForm.password.length < 6) {
    addError.value = '密码至少6位'
    return
  }

  adding.value = true
  try {
    await createAdmin({ username: addForm.username, password: addForm.password, role: addForm.role })
    showAddModal.value = false
    addForm.username = ''
    addForm.password = ''
    addForm.role = 'staff'
    loadAdmins()
  } catch (err) {
    addError.value = err.response?.data?.message || '创建失败'
  } finally {
    adding.value = false
  }
}

async function doDelete(id) {
  if (!confirm('确定要删除此账号吗？')) return
  try {
    await deleteAdmin(id)
    loadAdmins()
  } catch (err) {
    alert('删除失败: ' + (err.response?.data?.message || err.message))
  }
}

// ---- 本人改密 ----
function openSelfPwd() {
  selfMsg.value = ''
  selfOk.value = false
  selfForm.oldPassword = ''
  selfForm.newPassword = ''
  selfForm.confirmPassword = ''
  showSelfPwd.value = true
}
function closeSelfPwd() { showSelfPwd.value = false }
async function submitSelfPwd() {
  selfMsg.value = ''
  if (!selfForm.oldPassword || !selfForm.newPassword) {
    selfMsg.value = '请填写所有密码字段'; selfOk.value = false; return
  }
  if (selfForm.newPassword.length < 6) {
    selfMsg.value = '新密码至少6位'; selfOk.value = false; return
  }
  if (selfForm.newPassword !== selfForm.confirmPassword) {
    selfMsg.value = '两次输入的新密码不一致'; selfOk.value = false; return
  }
  selfLoading.value = true
  try {
    await changePassword({ oldPassword: selfForm.oldPassword, newPassword: selfForm.newPassword })
    selfMsg.value = '密码修改成功'; selfOk.value = true
    setTimeout(() => { showSelfPwd.value = false }, 1000)
  } catch (err) {
    selfMsg.value = err.response?.data?.message || '修改失败'; selfOk.value = false
  } finally {
    selfLoading.value = false
  }
}

// ---- 管理员改他人密码 ----
function openAdminPwd(admin) {
  targetAdmin.value = admin
  adminMsg.value = ''
  adminOk.value = false
  adminForm.newPassword = ''
  adminForm.confirmPassword = ''
  showAdminPwd.value = true
}
function closeAdminPwd() { showAdminPwd.value = false }
async function submitAdminPwd() {
  adminMsg.value = ''
  if (!adminForm.newPassword) {
    adminMsg.value = '请输入新密码'; adminOk.value = false; return
  }
  if (adminForm.newPassword.length < 6) {
    adminMsg.value = '新密码至少6位'; adminOk.value = false; return
  }
  if (adminForm.newPassword !== adminForm.confirmPassword) {
    adminMsg.value = '两次输入的新密码不一致'; adminOk.value = false; return
  }
  adminLoading.value = true
  try {
    await changePasswordById(targetAdmin.value._id, adminForm.newPassword)
    adminMsg.value = '密码修改成功'; adminOk.value = true
    setTimeout(() => { showAdminPwd.value = false }, 1000)
  } catch (err) {
    adminMsg.value = err.response?.data?.message || '修改失败'; adminOk.value = false
  } finally {
    adminLoading.value = false
  }
}
</script>
