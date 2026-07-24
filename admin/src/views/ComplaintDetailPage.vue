<template>
  <div>
    <div class="page-header">
      <h1>投诉、举报详情</h1>
      <button class="btn btn-outline" @click="$router.back()">← 返回列表</button>
    </div>

    <div v-if="loading" style="text-align:center; padding:60px;">
      <div class="spinner" style="display:inline-block;"></div>
      <p style="color:var(--text-secondary); margin-top:12px;">加载中...</p>
    </div>

    <div v-else-if="!detail" style="text-align:center; padding:60px; color:var(--text-secondary);">
      投诉、举报不存在或已被删除
    </div>

    <template v-else>
      <!-- 基本信息 -->
      <div class="card">
        <div class="detail-section">
          <h3>基本信息</h3>
          <div class="info-row">
            <span class="info-label">投诉、举报对象</span>
            <span class="info-value" style="font-weight:500;">{{ detail.target }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">举报人姓名</span>
            <span class="info-value">{{ detail.name }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">联系方式</span>
            <span class="info-value">{{ detail.phone }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">投诉、举报内容</span>
            <span class="info-value" style="white-space:pre-wrap;">{{ detail.content }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">提交时间</span>
            <span class="info-value">{{ formatDate(detail.createdAt) }}</span>
          </div>
          <div class="info-row" v-if="detail.attachments && detail.attachments.length">
            <span class="info-label">附件</span>
            <span class="info-value">
              <div class="attachment-list">
                <a v-for="(att, idx) in detail.attachments" :key="idx" :href="att" target="_blank"
                   class="attachment-item" style="display:flex; align-items:center; gap:6px; text-decoration:none; color:var(--primary);">
                  <img v-if="isImage(att)" :src="att" alt="attachment" style="max-width:120px; max-height:120px; border-radius:6px; border:1px solid var(--border);" />
                  <span v-else style="font-size:0.85rem;">📎 {{ fileName(att) }}</span>
                </a>
              </div>
            </span>
          </div>
        </div>
      </div>

      <!-- 处理操作 -->
      <div class="card">
        <div class="detail-section">
          <h3>处理操作</h3>
          <div class="info-row">
            <span class="info-label">当前状态</span>
            <span class="info-value">
              <span class="status-badge" :class="'status-' + detail.status">{{ detail.statusLabel }}</span>
            </span>
          </div>
          <div class="info-row" v-if="detail.handlerName">
            <span class="info-label">处理人</span>
            <span class="info-value">{{ detail.handlerName }}</span>
          </div>

          <!-- 待处理：受理 -->
          <div v-if="detail.status === 'pending'" style="margin-top:18px;">
            <button class="btn btn-primary" @click="accept" :disabled="handling">
              {{ handling ? '受理中...' : '受理' }}
            </button>
          </div>

          <!-- 处理中：填写处理意见 + 佐证材料（选填） -->
          <div v-else-if="detail.status === 'processing'">
            <div class="form-group" style="margin-top:18px;">
              <label class="form-label">处理意见</label>
              <textarea class="form-textarea" rows="5" v-model="handleForm.handlerNotes"
                        placeholder="填写处理意见和反馈信息..."></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">佐证材料（选填，可不上传）</label>
              <button type="button" class="btn btn-outline btn-sm" @click="pickEvidence">选择文件</button>
              <input ref="evidenceInput" type="file" accept="image/*,video/*,.zip,.rar,.7z,.pdf,.doc,.docx" multiple hidden @change="onEvidence" />
              <ul class="file-list" v-if="evidenceFiles.length" style="margin-top:10px;">
                <li v-for="(f, i) in evidenceFiles" :key="i">
                  <span class="file-name">{{ f.name }}</span>
                  <span class="file-size">{{ formatSize(f.size) }}</span>
                  <button type="button" class="file-del" @click="removeEvidence(i)">×</button>
                </li>
              </ul>
              <div class="field-tip">支持图片、视频、压缩包等，单个最大 100MB</div>
            </div>

            <div style="display:flex; gap:10px; margin-top:18px;">
              <button class="btn btn-success" @click="markResolved" :disabled="handling || evidenceUploading">
                {{ handling ? '处理中...' : (evidenceUploading ? '上传中...' : '确认处理') }}
              </button>
            </div>
          </div>

          <!-- 已处理：展示处理备注与佐证材料 -->
          <div v-else-if="detail.status === 'resolved'">
            <div class="form-group" style="margin-top:18px;" v-if="detail.handlerNotes">
              <label class="form-label">处理意见</label>
              <div style="font-size:0.9rem; color:var(--text); white-space:pre-wrap;">{{ detail.handlerNotes }}</div>
            </div>
            <div class="form-group" v-if="detail.evidence && detail.evidence.length > 0">
              <label class="form-label">佐证材料</label>
              <div class="attachment-list">
                <a v-for="(ev, idx) in detail.evidence" :key="idx" :href="ev" target="_blank"
                   class="attachment-item" style="display:flex; align-items:center; gap:6px; text-decoration:none; color:var(--primary);">
                  <img v-if="isImage(ev)" :src="ev" alt="evidence" style="max-width:120px; max-height:120px; border-radius:6px; border:1px solid var(--border);" />
                  <span v-else style="font-size:0.85rem;">📎 {{ fileName(ev) }}</span>
                </a>
              </div>
            </div>
          </div>

          <!-- 已处理状态结束，无额外提示条 -->
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getComplaintDetail, handleComplaint, uploadFile } from '../api'

const route = useRoute()
const router = useRouter()

const detail = ref(null)
const loading = ref(true)
const handling = ref(false)

const handleForm = reactive({ handlerNotes: '' })

const evidenceInput = ref(null)
const evidenceFiles = ref([])
const evidenceUploading = ref(false)

function formatDate(d) { return d ? new Date(d).toLocaleString('zh-CN') : '' }
function isImage(url) { return /\.(jpe?g|png|gif|webp|bmp)(\?|$)/i.test(url) }
function fileName(url) { const seg = url.split('/'); return decodeURIComponent(seg[seg.length - 1]) }
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}

function pickEvidence() { evidenceInput.value?.click() }
function onEvidence(e) {
  const list = Array.from(e.target.files)
  evidenceFiles.value = evidenceFiles.value.concat(list)
  e.target.value = ''
}
function removeEvidence(i) { evidenceFiles.value.splice(i, 1) }

onMounted(async () => {
  try {
    const res = await getComplaintDetail(route.params.id)
    detail.value = res.data
    handleForm.handlerNotes = res.data.handlerNotes || ''
  } catch (err) {
    console.error('获取详情失败', err)
  } finally {
    loading.value = false
  }
})

// 受理：待处理 -> 处理中（不展示静态提示条）
async function accept() {
  handling.value = true
  try {
    await handleComplaint(route.params.id, { status: 'processing' })
    await reload()
  } catch (err) {
    alert(err.response?.data?.message || '操作失败')
  } finally {
    handling.value = false
  }
}

// 标记已处理：可上传佐证材料（选填） -> 已处理
async function markResolved() {
  handling.value = true
  evidenceUploading.value = true
  try {
    const urls = []
    for (const f of evidenceFiles.value) {
      const res = await uploadFile(f)
      urls.push(res.data.file.url)
    }
    await handleComplaint(route.params.id, {
      status: 'resolved',
      handlerNotes: handleForm.handlerNotes,
      evidence: urls
    })
    evidenceFiles.value = []
    await reload()
  } catch (err) {
    alert(err.response?.data?.message || '操作失败')
  } finally {
    handling.value = false
    evidenceUploading.value = false
  }
}

async function reload() {
  const res = await getComplaintDetail(route.params.id)
  detail.value = res.data
}
</script>
