<template>
  <div class="query">
    <h2 class="page-title">进度查询</h2>

    <div v-if="!result" class="form-box">
      <form @submit.prevent="doQuery">
        <div class="field">
          <label>查询编号 <span class="req">*</span></label>
          <input type="text" v-model="queryCode" placeholder="请输入查询编号" required />
        </div>
        <div class="field">
          <label>查询密码 <span class="req">*</span></label>
          <input type="text" v-model="queryPassword" placeholder="请输入查询密码" required />
        </div>
        <div v-if="errorMsg" class="err">{{ errorMsg }}</div>
        <button type="submit" class="submit-btn" :disabled="loading">
          {{ loading ? '查询中...' : '查询' }}
        </button>
      </form>
    </div>

    <div v-else class="result">
      <h3>举报详情</h3>
      <div class="info"><span>查询编号</span><b>{{ result.queryCode }}</b></div>
      <div class="info"><span>举报标题</span><b>{{ result.title }}</b></div>
      <div class="info"><span>举报类型</span><b>{{ result.complaintType }}</b></div>
      <div class="info"><span>处理状态</span><b class="status">{{ result.statusLabel }}</b></div>
      <div class="info"><span>提交时间</span><b>{{ formatDate(result.createdAt) }}</b></div>
      <div class="info" v-if="result.handlerNotes"><span>处理反馈</span><b>{{ result.handlerNotes }}</b></div>
      <button class="submit-btn outline" @click="reset">返回重新查询</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { queryComplaint } from '../api'

const queryCode = ref('')
const queryPassword = ref('')
const loading = ref(false)
const result = ref(null)
const errorMsg = ref('')

function formatDate(d) {
  return d ? new Date(d).toLocaleString('zh-CN') : ''
}

async function doQuery() {
  errorMsg.value = ''
  loading.value = true
  try {
    const res = await queryComplaint({
      queryCode: queryCode.value.trim(),
      queryPassword: queryPassword.value.trim()
    })
    result.value = res.data
  } catch (err) {
    errorMsg.value = err.response?.data?.message || '查询失败，请检查编号和密码'
  } finally {
    loading.value = false
  }
}

function reset() {
  result.value = null
  queryCode.value = ''
  queryPassword.value = ''
}
</script>
