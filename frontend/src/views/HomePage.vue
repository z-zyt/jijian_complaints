<template>
  <div class="report">
    <header class="report-company">中江振鑫产业集团</header>
    <header class="report-header">投诉举报</header>

    <div class="report-body">
    <form class="report-form" @submit.prevent="submit">
      <div class="notice-bar">
        <div class="notice-title">投诉须知</div>
        <ul class="notice-list">
          <li>请如实填写投诉、举报信息，确保内容真实有效，对虚假举报将承担相应责任。</li>
          <li>请留下有效的联系方式，以便工作人员与您核实情况并反馈处理结果。</li>
          <li>涉及个人隐私及商业秘密的内容将依法予以保密，请勿重复提交相同事项。</li>
        </ul>
      </div>

      <section class="group">
        <div class="group-title">投诉举报对象</div>
        <div class="field">
          <label class="required">投诉、举报对象</label>
          <input v-model.trim="form.target" type="text" placeholder="请录入投诉、举报对象" required />
        </div>
      </section>

      <section class="group">
        <div class="group-title">投诉举报人信息</div>
        <div class="field">
          <label class="required">姓名</label>
          <input v-model.trim="form.name" type="text" placeholder="请输入姓名" required />
        </div>
        <div class="field">
          <label class="required">联系方式</label>
          <input v-model.trim="form.phone" type="tel" maxlength="11" placeholder="请输入手机号" required />
          <div v-if="phoneError" class="field-error">{{ phoneError }}</div>
        </div>
        <div class="field code-field">
          <label class="required">图形验证码</label>
          <div class="code-input">
            <input v-model.trim="form.captcha" type="text" maxlength="4" placeholder="请输入右侧验证码" required />
            <canvas ref="captchaCanvas" class="captcha-img" width="120" height="44" :title="'点击刷新'" @click="refreshCaptcha"></canvas>
          </div>
        </div>
      </section>

      <section class="group">
        <div class="group-title">投诉举报内容</div>
        <div class="field">
          <label class="required">投诉举报内容</label>
          <textarea v-model.trim="form.content" rows="6" placeholder="请告知具体情况，以便我们尽快处理" required></textarea>
        </div>
      </section>

      <section class="group">
        <div class="group-title">附件上传</div>
        <div class="field">
          <div class="upload-btns">
            <button type="button" class="file-btn" @click="pickMedia">图片 / 视频</button>
            <button type="button" class="file-btn" @click="pickFile">文件（压缩包/文档）</button>
          </div>
          <!-- 图片/视频：用纯扩展名，避免 image/*、video/* 被微信/X5 接管为 拍摄/相册 -->
          <input ref="mediaInput" type="file" accept=".jpg,.jpeg,.png,.gif,.webp,.bmp,.mp4,.mov,.avi,.mkv,.webm" multiple hidden @change="onMedia" />
          <!-- 文件：accept 为文档/压缩包扩展名 -->
          <input ref="fileInput" type="file" accept=".zip,.rar,.7z,.tar,.gz,.pdf,.doc,.docx,.xls,.xlsx,.txt" multiple hidden @change="onFile" />

          <div class="upload-tip" v-if="tipMsg">{{ tipMsg }}</div>

          <ul class="file-list" v-if="files.length">
            <li v-for="(f, i) in files" :key="i">
              <span class="file-name">{{ f.name }}</span>
              <span class="file-size">{{ formatSize(f.size) }}</span>
              <div class="progress" v-if="f.progress > 0 && f.progress < 100">
                <div class="progress-bar" :style="{ width: f.progress + '%' }"></div>
              </div>
              <span class="file-pct" v-if="f.progress > 0 && f.progress < 100">{{ f.progress }}%</span>
              <button type="button" class="file-del" @click="removeFile(i)" :disabled="f.progress > 0 && f.progress < 100">×</button>
            </li>
          </ul>
          <div class="field-tip">支持图片、视频、压缩包（zip/rar/7z）等，单个最大 100MB</div>
        </div>
      </section>

      <div v-if="errorMsg" class="error">{{ errorMsg }}</div>

      <button type="submit" class="submit-btn" :disabled="submitting">{{ submitting ? '提交中...' : '提交' }}</button>
    </form>
    </div>

    <div v-if="submitted" class="mask" @click.self="closeResult">
      <div class="result">
        <div class="ok">✓</div>
        <h3>提交成功</h3>
        <p>我们已收到您的投诉、举报信息，<br/>后续将有专人尽快与您联系处理。</p>
        <button class="submit-btn" @click="closeResult">我知道了</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { submitComplaint as apiSubmit, uploadFile } from '../api'

const form = reactive({
  target: '',
  name: '',
  phone: '',
  captcha: '',
  content: ''
})

const phoneError = ref('')
const files = ref([])
const mediaInput = ref(null)
const fileInput = ref(null)
const captchaCanvas = ref(null)
const captchaText = ref('')
const submitting = ref(false)
const submitted = ref(false)
const errorMsg = ref('')
const tipMsg = ref('')

const MAX_FILES = 3
const MAX_SIZE = 100 * 1024 * 1024 // 100MB，与后端一致

const MEDIA_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.mp4', '.mov', '.avi', '.mkv', '.webm']
const FILE_EXTS = ['.zip', '.rar', '.7z', '.tar', '.gz', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt']

function extOf(name) {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

// ===== 随机图形验证码 =====
function genCaptchaText() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return s
}
function drawCaptcha() {
  const text = genCaptchaText()
  captchaText.value = text
  const canvas = captchaCanvas.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const w = canvas.width, h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#f2f4f8'
  ctx.fillRect(0, 0, w, h)
  // 干扰线
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = `rgba(${rand(100,200)},${rand(100,200)},${rand(100,200)},0.6)`
    ctx.beginPath()
    ctx.moveTo(rand(0, w), rand(0, h))
    ctx.lineTo(rand(0, w), rand(0, h))
    ctx.stroke()
  }
  // 字符（字母稍大一点）
  for (let i = 0; i < text.length; i++) {
    ctx.fillStyle = `rgb(${rand(20,120)},${rand(20,120)},${rand(120,220)})`
    ctx.font = `bold ${rand(30, 36)}px Arial`
    ctx.textBaseline = 'middle'
    const x = 12 + i * 24 + rand(-2, 2)
    const y = h / 2 + rand(-3, 3)
    ctx.fillText(text[i], x, y)
  }
}
function rand(min, max) { return Math.floor(Math.random() * (max - min) + min) }
function refreshCaptcha() { drawCaptcha() }

function pickMedia() {
  tipMsg.value = ''
  mediaInput.value?.click()
}
function pickFile() {
  tipMsg.value = ''
  fileInput.value?.click()
}
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}
function validate(list, exts) {
  const ok = []
  for (const f of list) {
    if (!exts.includes(extOf(f.name))) {
      tipMsg.value = `「${f.name}」格式不支持，仅允许：${exts.join(' ')}`
      continue
    }
    if (f.size > MAX_SIZE) {
      tipMsg.value = `「${f.name}」超过 ${formatSize(MAX_SIZE)}，无法上传`
      continue
    }
    ok.push(f)
  }
  return ok
}
function onMedia(e) {
  handleSelected(Array.from(e.target.files), MEDIA_EXTS)
  e.target.value = ''
}
function onFile(e) {
  handleSelected(Array.from(e.target.files), FILE_EXTS)
  e.target.value = ''
}
function handleSelected(list, exts) {
  const ok = validate(list, exts)
  const room = MAX_FILES - files.value.length
  if (room <= 0) {
    tipMsg.value = `最多上传 ${MAX_FILES} 个文件`
    return
  }
  const picked = ok.slice(0, room)
  if (ok.length > room) tipMsg.value = `最多上传 ${MAX_FILES} 个文件，已忽略多余文件`
  if (picked.length) tipMsg.value = ''
  for (const f of picked) {
    const item = reactive({
      file: f,
      name: f.name,
      size: f.size,
      progress: 0,
      uploaded: false
    })
    files.value.push(item)
    uploadOne(item)
  }
}
async function uploadOne(item) {
  try {
    const res = await uploadFile(item.file, (p) => { item.progress = p })
    item.progress = 100
    item.uploaded = true
    item.url = res.data.file.url
  } catch (err) {
    tipMsg.value = err.response?.data?.message || `「${item.name}」上传失败`
    const idx = files.value.indexOf(item)
    if (idx >= 0) removeFile(idx)
  }
}
function removeFile(i) {
  files.value.splice(i, 1)
}

function validatePhone() {
  if (!form.phone) { phoneError.value = '请输入联系方式'; return false }
  if (!/^1[3-9]\d{9}$/.test(form.phone)) { phoneError.value = '请输入正确的手机号'; return false }
  phoneError.value = ''
  return true
}

async function submit() {
  errorMsg.value = ''
  if (!validatePhone()) return
  if (form.captcha.toUpperCase() !== captchaText.value) {
    errorMsg.value = '图形验证码错误，请重新输入'
    refreshCaptcha()
    form.captcha = ''
    return
  }
  submitting.value = true
  try {
    if (files.value.some(f => !f.uploaded)) {
      errorMsg.value = '附件仍在上传中，请稍候...'
      submitting.value = false
      return
    }
    const attachments = files.value.map(f => f.url)
    await apiSubmit({
      target: form.target,
      name: form.name,
      phone: form.phone,
      captcha: form.captcha,
      content: form.content,
      attachments
    })
    submitted.value = true
    form.target = ''
    form.name = ''
    form.phone = ''
    form.captcha = ''
    form.content = ''
    files.value = []
  } catch (err) {
    errorMsg.value = err.response?.data?.message || '提交失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

function closeResult() {
  submitted.value = false
  refreshCaptcha()
}

onMounted(() => { drawCaptcha() })
onBeforeUnmount(() => {})
</script>
