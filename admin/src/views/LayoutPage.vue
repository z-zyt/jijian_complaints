<template>
  <div class="layout">
    <!-- 移动端顶部栏 -->
    <div class="topbar" v-if="isMobile">
      <button class="menu-toggle" @click="drawerOpen = !drawerOpen" aria-label="菜单">☰</button>
      <span class="topbar-title">投诉、举报管理后台</span>
    </div>

    <!-- 遮罩（移动端抽屉打开时） -->
    <div class="drawer-mask" v-if="isMobile && drawerOpen" @click="drawerOpen = false"></div>

    <!-- 侧边栏 -->
    <aside class="sidebar" :class="{ open: drawerOpen }">
      <div class="sidebar-header">
        <h2>中江振鑫产业集团</h2>
        <p>投诉、举报管理后台</p>
      </div>

      <nav class="sidebar-nav">
        <router-link to="/" exact-active-class="active" @click="drawerOpen = false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
            <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
          </svg>
          数据概览
        </router-link>
        <router-link to="/complaints" active-class="active" @click="drawerOpen = false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
          投诉、举报管理
        </router-link>
        <router-link to="/accounts" active-class="active" @click="drawerOpen = false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          账号管理
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <div class="user-info">
          <div class="user-name">{{ user?.name || '管理员' }}</div>
          <div class="user-role">{{ user?.role === 'admin' ? '超级管理员' : '工作人员' }}</div>
        </div>
        <button class="pw-btn" @click="openPwd">修改密码</button>
        <button class="logout-btn" @click="doLogout">退出登录</button>
      </div>
    </aside>

    <!-- 主内容 -->
    <div class="main-content" :class="{ 'with-topbar': isMobile }">
      <router-view />
    </div>

    <!-- 修改密码弹窗（修改当前登录账号密码） -->
    <div class="modal-overlay" v-if="showPwd" @click.self="closePwd">
      <div class="modal">
        <h3>修改密码</h3>
        <div class="form-group">
          <label class="form-label">原密码</label>
          <input type="password" class="form-input" v-model="pwdForm.oldPassword" placeholder="请输入原密码" />
        </div>
        <div class="form-group">
          <label class="form-label">新密码</label>
          <input type="password" class="form-input" v-model="pwdForm.newPassword" placeholder="至少6位" />
        </div>
        <div class="form-group">
          <label class="form-label">确认新密码</label>
          <input type="password" class="form-input" v-model="pwdForm.confirmPassword" placeholder="再次输入新密码" />
        </div>
        <div v-if="pwdMsg" class="alert" :class="pwdOk ? 'alert-success' : 'alert-error'">{{ pwdMsg }}</div>
        <div class="modal-actions">
          <button class="btn btn-outline" @click="closePwd">取消</button>
          <button class="btn btn-primary" @click="changePwd" :disabled="pwdLoading">
            {{ pwdLoading ? '修改中...' : '确认修改' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { changePassword } from '../api'

const router = useRouter()
const user = ref(null)
const drawerOpen = ref(false)

const isMobile = ref(false)
function checkMobile() { isMobile.value = window.innerWidth <= 768 }
window.addEventListener('resize', checkMobile)

const showPwd = ref(false)
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const pwdLoading = ref(false)
const pwdMsg = ref('')
const pwdOk = ref(false)

onMounted(() => {
  const userStr = localStorage.getItem('admin_user')
  if (userStr) {
    try { user.value = JSON.parse(userStr) } catch {}
  }
  checkMobile()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', checkMobile)
})

function openPwd() {
  pwdMsg.value = ''
  pwdOk.value = false
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
  showPwd.value = true
}
function closePwd() { showPwd.value = false }

async function changePwd() {
  pwdMsg.value = ''
  if (!pwdForm.oldPassword || !pwdForm.newPassword) {
    pwdMsg.value = '请填写所有密码字段'; pwdOk.value = false; return
  }
  if (pwdForm.newPassword.length < 6) {
    pwdMsg.value = '新密码至少6位'; pwdOk.value = false; return
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    pwdMsg.value = '两次输入的新密码不一致'; pwdOk.value = false; return
  }
  pwdLoading.value = true
  try {
    await changePassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword })
    pwdMsg.value = '密码修改成功'; pwdOk.value = true
    pwdForm.oldPassword = ''; pwdForm.newPassword = ''; pwdForm.confirmPassword = ''
    setTimeout(() => { showPwd.value = false }, 1000)
  } catch (err) {
    pwdMsg.value = err.response?.data?.message || '修改失败'; pwdOk.value = false
  } finally {
    pwdLoading.value = false
  }
}

function doLogout() {
  localStorage.removeItem('admin_token')
  localStorage.removeItem('admin_user')
  router.push('/login')
}
</script>
