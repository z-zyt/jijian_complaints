<template>
  <div class="submit">
    <h2 class="page-title">我要举报</h2>

    <div v-if="!submitted" class="form-box">
      <form @submit.prevent="submit">
        <div class="field">
          <label>举报类型 <span class="req">*</span></label>
          <select v-model="form.complaintType" required>
            <option value="" disabled>请选择举报类型</option>
            <option v-for="t in types" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </div>

        <div class="field">
          <label>举报标题 <span class="req">*</span></label>
          <input type="text" v-model="form.title" placeholder="请填写举报标题" required />
        </div>

        <div class="field">
          <label>举报内容 <span class="req">*</span></label>
          <textarea v-model="form.content" placeholder="请详细描述举报内容（时间、地点、人物、经过）" required></textarea>
        </div>

        <div class="field">
          <label>被举报人 / 部门</label>
          <input type="text" v-model="form.targetPerson" placeholder="如不确定可不填" />
        </div>

        <div class="field">
          <label>您的姓名</label>
          <input type="text" v-model="form.reporterName" placeholder="可匿名，不填即为匿名举报" />
        </div>

        <div class="field">
          <label>联系电话</label>
          <input type="text" v-model="form.reporterPhone" placeholder="选填" />
        </div>

        <div class="field">
          <label>证据材料（选填，最多3个）</label>
          <div class="upload-btns">
            <button type="button" class="upload-btn" @click="pickMedia">图片 / 视频</button>
            <button type="button" class="upload-btn" @click="pickFile">文件（压缩包/文档）</button>
          </div>
          <!-- 图片/视频：用纯扩展名，避免 image/*、video/* 被微信/X5 接管为 拍摄/相册，从而无法选本地文件 -->
          <input ref="mediaInput" type="file" accept=".jpg,.jpeg,.png,.gif,.webp,.bmp,.mp4,.mov,.avi,.mkv,.webm" multiple hidden @change="onMedia" />
          <!-- 文件：accept 为文档/压缩包扩展名 -->
          <input ref="fileInput" type="file" accept=".zip,.rar,.7z,.tar,.gz,.pdf,.doc,.docx,.xls,.xlsx,.txt" multiple hidden @change="onFile" />

          <!-- 选择/上传提示 -->
          <div class="upload-tip" v-if="tipMsg">{{ tipMsg }}</div>

          <!-- 已选文件列表 + 进度 -->
          <div class="previews" v-if="previews.length">
            <div v-for="(p, i) in previews" :key="i" class="prev-item">
              <img v-if="p.isImg" :src="p.url" class="prev" />
              <span v-else class="prev-file">📎 {{ p.name }}</span>
              <span class="prev-size">{{ formatSize(p.size) }}</span>
              <div class="progress" v-if="p.progress > 0 && p.progress < 100">
                <div class="progress-bar" :style="{ width: p.progress + '%' }"></div>
              </div>
              <span class="prev-pct" v-if="p.progress > 0 && p.progress < 100">{{ p.progress }}%</span>
              <button type="button" class="prev-del" @click="removeFile(i)" :disabled="p.progress > 0 && p.progress < 100">×</button>
            </div>
          </div>
        </div>

        <div v-if="errorMsg" class="err">{{ errorMsg }}</div>

        <button type="submit" class="submit-btn" :disabled="submitting">
          {{ submitting ? '提交中...' : '提交举报' }}
        </button>
      </form>
    </div>

    <div v-else class="result">
      <div class="ok-icon">✓</div>
      <h3>提交成功</h3>
      <p>请保存以下查询信息：</p>
      <div class="code-row"><span>查询编号</span><b>{{ result.queryCode }}</b></div>
      <div class="code-row"><span>查询密码</span><b>{{ result.queryPassword }}</b></div>
      <router-link to="/query" class="submit-btn inline">去查询进度</router-link>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onBeforeUnmount } from 'vue'
import { submitComplaint as apiSubmit, uploadFile } from '../api'

const types = [
  { value: 'corruption', label: '贪污腐败' },
  { value: 'fraud', label: '违规操作' },
  { value: 'abuse', label: '滥用职权' },
  { value: 'other', label: '其他问题' }
]

const form = reactive({
  complaintType: '',
  title: '',
  content: '',
  targetPerson: '',
  reporterName: '',
  reporterPhone: ''
})

const files = ref([])
const previews = ref([])
const mediaInput = ref(null)
const fileInput = ref(null)
const submitting = ref(false)
const submitted = ref(false)
const errorMsg = ref('')
const tipMsg = ref('')
const result = reactive({ queryCode: '', queryPassword: '' })

const MAX_FILES = 3
const MAX_SIZE = 100 * 1024 * 1024 // 100MB，与后端一致

// 合法扩展名（与后端 allowedExts 对齐，去掉视频以区分两个按钮）
const MEDIA_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.mp4', '.mov', '.avi', '.mkv', '.webm']
const FILE_EXTS = ['.zip', '.rar', '.7z', '.tar', '.gz', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt']

function extOf(name) {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}

function pickMedia() {
  if (!mediaInput.value) return
  tipMsg.value = ''
  mediaInput.value.click()
}
function pickFile() {
  if (!fileInput.value) return
  tipMsg.value = ''
  fileInput.value.click()
}

// 校验：格式 + 大小，返回通过的文件数组，非法项弹出提示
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
      url: URL.createObjectURL(f),
      name: f.name,
      size: f.size,
      isImg: /^image\//.test(f.type),
      progress: 0,
      uploaded: false
    })
    files.value.push(item)
    previews.value.push(item)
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
    // 上传失败则移除该文件
    const idx = previews.value.indexOf(item)
    if (idx >= 0) removeFile(idx)
  }
}

function removeFile(i) {
  const item = previews.value[i]
  if (item && item.url && item.url.startsWith('blob:')) URL.revokeObjectURL(item.url)
  previews.value.splice(i, 1)
  files.value.splice(i, 1)
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}

async function submit() {
  errorMsg.value = ''
  // 等待所有附件上传完成
  if (files.value.some(f => !f.uploaded)) {
    errorMsg.value = '附件仍在上传中，请稍候...'
    return
  }
  submitting.value = true
  try {
    const attachments = files.value.map(f => f.url)
    const res = await apiSubmit({ ...form, attachments })
    result.queryCode = res.data.queryCode
    result.queryPassword = res.data.queryPassword
    submitted.value = true
  } catch (err) {
    errorMsg.value = err.response?.data?.message || '提交失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

onBeforeUnmount(() => previews.value.forEach(p => { if (p.url && p.url.startsWith('blob:')) URL.revokeObjectURL(p.url) }))
</script>
