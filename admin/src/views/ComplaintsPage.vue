<template>
  <div>
    <div class="page-header">
      <h1>投诉、举报管理</h1>
      <span style="color:var(--text-secondary); font-size:0.85rem;">共 {{ total }} 条记录</span>
    </div>

    <!-- 筛选 -->
    <div class="card">
      <div class="filters">
        <select class="form-select" v-model="filters.status" @change="onFilterChange">
          <option value="">全部状态</option>
          <option value="pending">待处理</option>
          <option value="processing">处理中</option>
          <option value="resolved">已处理</option>
        </select>
        <input type="text" class="form-input" v-model="filters.keyword" placeholder="搜索投诉、举报对象、内容、姓名、电话..."
               @keyup.enter="onFilterChange" style="width:240px;" />
        <button class="btn btn-primary btn-sm" @click="onFilterChange">搜索</button>
      </div>

      <!-- 表格 -->
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>举报对象</th>
              <th>举报内容</th>
              <th>举报人</th>
              <th>联系方式</th>
              <th>提交时间</th>
              <th>状态</th>
              <th>处理人</th>
              <th>处理时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="list.length === 0">
              <td colspan="9" style="text-align:center; padding:40px; color:var(--text-secondary);">暂无举报数据</td>
            </tr>
            <tr v-for="item in list" :key="item._id">
              <td style="max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">{{ item.target }}</td>
              <td style="max-width:240px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">{{ item.content }}</td>
              <td>{{ item.name }}</td>
              <td>{{ item.phone }}</td>
              <td style="font-size:0.85rem;">{{ formatDate(item.createdAt) }}</td>
              <td><span class="status-badge" :class="'status-' + item.status">{{ item.statusLabel }}</span></td>
              <td>{{ item.handlerName || '—' }}</td>
              <td style="font-size:0.85rem;">{{ item.handledAt ? formatDate(item.handledAt) : '—' }}</td>
              <td>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button class="btn btn-outline btn-sm" @click="$router.push(`/complaints/${item._id}`)">查看</button>
                  <button class="btn btn-danger btn-sm" @click="doDelete(item._id)">删除</button>
                  <button v-if="item.status === 'pending'" class="btn btn-primary btn-sm" @click="quickHandle(item._id, 'processing')">受理</button>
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
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { getComplaints, handleComplaint, deleteComplaint } from '../api'

const list = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(20)
const jumpPage = ref(1)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))

// 页码按钮窗口：当前页前后各 2 页，首尾始终显示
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

const filters = reactive({ status: '', keyword: '' })

function formatDate(d) { return d ? new Date(d).toLocaleString('zh-CN') : '' }

function goPage(p) {
  if (p < 1 || p > totalPages.value || p === page.value) return
  page.value = p
  loadData()
}

// 每页条数变更后回到第一页
function onPageSizeChange() {
  page.value = 1
  loadData()
}

// 切换筛选条件时回到第一页
function onFilterChange() {
  page.value = 1
  loadData()
}

async function loadData() {
  try {
    const res = await getComplaints({
      status: filters.status, keyword: filters.keyword,
      page: page.value, limit: limit.value
    })
    list.value = res.data.list
    total.value = res.data.total
    jumpPage.value = page.value
  } catch (err) {
    console.error('获取列表失败', err)
  }
}

async function quickHandle(id, status) {
  try {
    await handleComplaint(id, { status })
    loadData()
  } catch (err) {
    alert('操作失败: ' + (err.response?.data?.message || err.message))
  }
}

async function doDelete(id) {
  if (!confirm('确定要删除这条投诉、举报吗？此操作不可恢复。')) return
  try {
    await deleteComplaint(id)
    loadData()
  } catch (err) {
    alert('删除失败: ' + (err.response?.data?.message || err.message))
  }
}

onMounted(loadData)
</script>
