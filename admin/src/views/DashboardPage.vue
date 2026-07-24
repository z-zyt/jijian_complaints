<template>
  <div>
    <div class="page-header">
      <h1>数据概览</h1>
      <span style="color:var(--text-secondary); font-size:0.85rem;">实时更新</span>
    </div>

    <!-- 统计卡片 -->
    <div class="stats-grid">
      <div class="stat-card stat-total">
        <div class="stat-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6"/><path d="M9 17h6"/></svg>
        </div>
        <div>
          <div class="stat-value">{{ stats.total }}</div>
          <div class="stat-label">投诉、举报总数</div>
        </div>
      </div>
      <div class="stat-card stat-pending">
        <div class="stat-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        </div>
        <div>
          <div class="stat-value" style="color:#92400e;">{{ stats.pending }}</div>
          <div class="stat-label">待处理</div>
        </div>
      </div>
      <div class="stat-card stat-processing">
        <div class="stat-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-6.2-8.6"/><path d="M21 3v6h-6"/></svg>
        </div>
        <div>
          <div class="stat-value" style="color:#1e40af;">{{ stats.processing }}</div>
          <div class="stat-label">处理中</div>
        </div>
      </div>
      <div class="stat-card stat-resolved">
        <div class="stat-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="#047857" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div>
          <div class="stat-value" style="color:#065f46;">{{ stats.resolved }}</div>
          <div class="stat-label">已处理</div>
        </div>
      </div>
    </div>

    <!-- 按时间范围的折线图 -->
    <div class="card">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px; flex-wrap:wrap; gap:8px;">
        <h3 style="font-size:1rem;">投诉、举报总数趋势</h3>
        <div class="quick-range">
          <button class="quick-btn" :class="{ active: range === '7' }" @click="setRange('7')">近 7 天</button>
          <button class="quick-btn" :class="{ active: range === '30' }" @click="setRange('30')">近一个月</button>
          <button class="quick-btn" :class="{ active: range === '180' }" @click="setRange('180')">近半年</button>
        </div>
      </div>

      <!-- 自选日期范围（始终显示） -->
      <div class="date-range">
        <label>开始日期
          <input type="date" class="form-input" v-model="startDate" :max="endDate" @change="onDateChange" />
        </label>
        <span class="date-sep">至</span>
        <label>结束日期
          <input type="date" class="form-input" v-model="endDate" :min="startDate" @change="onDateChange" />
        </label>
        <button class="btn btn-primary btn-sm" @click="applyCustom">查询</button>
        <span v-if="dateError" class="date-error">{{ dateError }}</span>
      </div>

      <div v-if="trend.length > 0" class="chart-wrap">
        <svg :viewBox="`0 0 ${chartW} ${chartH}`" class="line-chart" preserveAspectRatio="none">
          <!-- 网格线 -->
          <line v-for="g in gridLines" :key="'g' + g.y"
                :x1="padL" :y1="g.y" :x2="chartW - padR" :y2="g.y"
                stroke="#eef2f7" stroke-width="1" />
          <!-- 坐标轴 -->
          <line :x1="padL" :y1="padT" :x2="padL" :y2="chartH - padB" stroke="#cbd5e1" stroke-width="1" />
          <line :x1="padL" :y1="chartH - padB" :x2="chartW - padR" :y2="chartH - padB" stroke="#cbd5e1" stroke-width="1" />
          <!-- 折线 -->
          <polyline :points="linePoints" fill="none" stroke="#2563eb" stroke-width="2"
                    stroke-linejoin="round" stroke-linecap="round" />
          <!-- 数据点 -->
          <circle v-for="(p, i) in points" :key="'p' + i" :cx="p.x" :cy="p.y" r="3" fill="#2563eb" />
          <!-- Y 轴刻度 -->
          <text v-for="g in gridLines" :key="'yt' + g.y" :x="padL - 8" :y="g.y + 4"
                text-anchor="end" font-size="11" fill="#94a3b8">{{ g.label }}</text>
          <!-- X 轴标签 -->
          <text v-for="(lbl, i) in xLabels" :key="'x' + i" :x="points[i].x" :y="chartH - padB + 16"
                text-anchor="middle" font-size="10" fill="#94a3b8">{{ lbl }}</text>
        </svg>
        <div class="chart-summary">区间总提交：<b>{{ trendTotal }}</b> 条</div>
      </div>
      <div v-else style="text-align:center; color:var(--text-secondary); padding:40px;">
        暂无数据
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { getStats, getTrend } from '../api'

const stats = reactive({ total: 0, pending: 0, processing: 0, resolved: 0 })

const range = ref('7')
const useCustom = ref(false)
const startDate = ref('')
const endDate = ref('')
const dateError = ref('')
const trendLabels = ref([])
const trendValues = ref([])

const chartW = 720
const chartH = 280
const padL = 40
const padR = 20
const padT = 20
const padB = 36

const trend = computed(() => trendValues.value)
const trendTotal = computed(() => trendValues.value.reduce((a, b) => a + b, 0))

const maxVal = computed(() => Math.max(1, ...trendValues.value))
const gridLines = computed(() => {
  const lines = []
  const steps = 4
  for (let i = 0; i <= steps; i++) {
    const val = Math.round((maxVal.value / steps) * i)
    const y = padT + (chartH - padT - padB) * (1 - i / steps)
    lines.push({ y, label: val })
  }
  return lines
})

const points = computed(() => {
  const n = trendLabels.value.length
  if (n === 0) return []
  const innerW = chartW - padL - padR
  const innerH = chartH - padT - padB
  return trendValues.value.map((v, i) => {
    const x = n === 1 ? padL + innerW / 2 : padL + (innerW * i) / (n - 1)
    const y = padT + innerH * (1 - v / maxVal.value)
    return { x, y }
  })
})

const linePoints = computed(() => points.value.map(p => `${p.x},${p.y}`).join(' '))

const xLabels = computed(() => {
  // 当数据点过多时，仅显示部分标签避免重叠
  const labels = trendLabels.value.map(l => l.slice(5)) // MM-DD
  if (labels.length <= 15) return labels
  const step = Math.ceil(labels.length / 15)
  return labels.map((l, i) => (i % step === 0 ? l : ''))
})

// 格式化为 YYYY-MM-DD
function fmtDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// 选择快捷范围（近7天 / 近一个月 / 近半年）
function setRange(v) {
  range.value = v
  useCustom.value = false
  dateError.value = ''
  loadTrend()
}

// 自选日期变更校验
function onDateChange() {
  dateError.value = ''
  if (startDate.value && endDate.value && startDate.value > endDate.value) {
    dateError.value = '开始日期不能晚于结束日期'
    return
  }
}

// 点击「查询」用自选日期加载
function applyCustom() {
  dateError.value = ''
  if (!startDate.value || !endDate.value) {
    dateError.value = '请选择开始和结束日期'
    return
  }
  if (startDate.value > endDate.value) {
    dateError.value = '开始日期不能晚于结束日期'
    return
  }
  const s = new Date(startDate.value)
  const e = new Date(endDate.value)
  const span = Math.round((e - s) / (24 * 60 * 60 * 1000)) + 1
  if (span > 366) {
    dateError.value = '自选日期跨度不能超过 366 天'
    return
  }
  useCustom.value = true
  loadTrend()
}

onMounted(async () => {
  try {
    const res = await getStats()
    Object.assign(stats, res.data)
  } catch (err) {
    console.error('获取统计数据失败', err)
  }
  loadTrend()
})

async function loadTrend() {
  try {
    const params = {}
    if (useCustom.value) {
      params.start = startDate.value
      params.end = endDate.value
    } else {
      params.range = range.value
    }
    const res = await getTrend(params)
    trendLabels.value = res.data.labels || []
    trendValues.value = res.data.values || []
  } catch (err) {
    console.error('获取趋势数据失败', err)
  }
}
</script>

<style scoped>
/* 统计卡片状态配色 */
.stat-card.stat-total { background: #f0f6ff; }
.stat-card.stat-pending { background: #fef9ec; }
.stat-card.stat-processing { background: #eef4ff; }
.stat-card.stat-resolved { background: #ecfdf3; }

.stat-icon {
  width: 48px; height: 48px;
  border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.stat-card.stat-total .stat-icon { background: #e0ecff; }
.stat-card.stat-pending .stat-icon { background: #fef3c7; }
.stat-card.stat-processing .stat-icon { background: #dbeafe; }
.stat-card.stat-resolved .stat-icon { background: #d1fae5; }
.stat-icon svg { width: 24px; height: 24px; }

.chart-wrap { width: 100%; }
.line-chart { width: 100%; height: auto; display: block; }
.chart-summary { margin-top: 12px; color: var(--text-secondary); font-size: 0.85rem; }
.quick-range { display: flex; gap: 6px; flex-wrap: wrap; }
.quick-btn {
  padding: 6px 14px; border: 1px solid var(--border); border-radius: 8px;
  background: var(--white); cursor: pointer; font-size: 0.85rem; color: var(--text-secondary);
  transition: all 0.2s;
}
.quick-btn:hover { border-color: var(--primary); color: var(--primary); }
.quick-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
.date-range { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.date-range label { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: var(--text-secondary); }
.date-range .form-input { width: auto; }
.date-sep { padding-bottom: 8px; color: var(--text-secondary); }
.date-error { color: #dc2626; font-size: 0.8rem; padding-bottom: 8px; }
</style>
