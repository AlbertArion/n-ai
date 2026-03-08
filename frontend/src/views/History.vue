<template>
  <div class="history-page">
    <!-- 导航栏 -->
    <header class="nav-header">
      <div class="header-content">
        <div class="logo" @click="handleMenuSelect('voice')">
          <span class="logo-mark">N</span>
          <span class="logo-text gradient-text">AI</span>
        </div>
        <nav class="nav-links">
          <a class="nav-link" @click="handleMenuSelect('voice')">语音输入</a>
          <a class="nav-link active" @click="handleMenuSelect('history')">历史记录</a>
          <a class="nav-link" @click="handleMenuSelect('settings')">设置</a>
        </nav>
      </div>
    </header>

    <!-- 主要内容区域 -->
    <main class="main-content">
      <div class="container">
        <!-- 页面标题 -->
        <div class="page-header">
          <div class="page-badge">HISTORY</div>
          <h1 class="page-title gradient-text">处理历史记录</h1>
          <p class="page-description">
            查看和管理语音语义增强的处理历史
          </p>
        </div>

        <!-- 筛选和操作区域 -->
        <div class="card filter-card">
          <el-row :gutter="20">
            <el-col :span="6">
              <el-select
                v-model="filterProject"
                placeholder="选择项目"
                clearable
                style="width: 100%"
              >
                <el-option
                  v-for="project in projectOptions"
                  :key="project"
                  :label="project"
                  :value="project"
                />
              </el-select>
            </el-col>
            <el-col :span="6">
              <el-select
                v-model="filterConfidence"
                placeholder="置信度范围"
                clearable
                style="width: 100%"
              >
                <el-option label="高 (≥80%)" value="high" />
                <el-option label="中 (60-80%)" value="medium" />
                <el-option label="低 (<60%)" value="low" />
              </el-select>
            </el-col>
            <el-col :span="8">
              <el-date-picker
                v-model="dateRange"
                type="daterange"
                range-separator="至"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                style="width: 100%"
              />
            </el-col>
            <el-col :span="4">
              <el-button type="primary" @click="applyFilter" :loading="loading">
                筛选
              </el-button>
            </el-col>
          </el-row>
          
          <div class="filter-actions">
            <el-button @click="clearFilter">清除筛选</el-button>
            <el-button type="success" @click="exportHistory">导出数据</el-button>
            <el-button type="danger" @click="clearAllHistory">清空历史</el-button>
          </div>
        </div>

        <!-- 历史记录列表 -->
        <div class="card history-list-card">
          <div class="card-header">
            <h3 class="card-title">
              <el-icon><Document /></el-icon>
              处理记录 ({{ filteredHistory.length }})
            </h3>
            <div class="card-actions">
              <el-switch
                v-model="showDetails"
                active-text="显示详情"
                inactive-text="隐藏详情"
              />
            </div>
          </div>
          
          <div class="card-content">
            <div v-if="filteredHistory.length === 0" class="empty-history">
              <el-icon><Document /></el-icon>
              <p>暂无历史记录</p>
            </div>
            
            <div v-else class="history-items">
              <div
                v-for="item in paginatedHistory"
                :key="item.id"
                class="history-item"
                :class="{ expanded: expandedItems.includes(item.id) }"
              >
                <!-- 基本信息 -->
                <div class="history-basic" @click="toggleExpanded(item.id)">
                  <div class="history-main">
                    <div class="history-text">
                      <strong>原始文本:</strong> {{ item.originalText }}
                    </div>
                    <div class="history-text">
                      <strong>增强文本:</strong> {{ item.enhancedText }}
                    </div>
                  </div>
                  
                  <div class="history-meta">
                    <el-tag
                      :type="getConfidenceType(item.confidence)"
                      size="small"
                    >
                      {{ (item.confidence * 100).toFixed(1) }}%
                    </el-tag>
                    <span class="history-time">
                      {{ formatTime(item.timestamp) }}
                    </span>
                    <el-button
                      type="text"
                      :icon="expandedItems.includes(item.id) ? 'ArrowUp' : 'ArrowDown'"
                      size="small"
                    />
                  </div>
                </div>
                
                <!-- 详细信息 -->
                <div v-if="showDetails && expandedItems.includes(item.id)" class="history-details">
                  <el-divider />
                  
                  <el-row :gutter="20">
                    <el-col :span="12">
                      <div class="detail-section">
                        <h4>项目分类</h4>
                        <div class="detail-content">
                          <p><strong>匹配项目:</strong> {{ item.classification?.matchedProject || '无匹配' }}</p>
                          <p><strong>匹配度:</strong> {{ (item.classification?.confidence * 100).toFixed(1) }}%</p>
                          <p><strong>匹配原因:</strong> {{ item.classification?.reason || '无' }}</p>
                        </div>
                      </div>
                    </el-col>
                    
                    <el-col :span="12">
                      <div class="detail-section">
                        <h4>处理信息</h4>
                        <div class="detail-content">
                          <p><strong>处理时间:</strong> {{ formatDateTime(item.timestamp) }}</p>
                          <p><strong>记录ID:</strong> {{ item.id }}</p>
                          <p><strong>置信度等级:</strong> {{ getConfidenceLevel(item.confidence) }}</p>
                        </div>
                      </div>
                    </el-col>
                  </el-row>
                  
                  <div class="detail-actions">
                    <el-button size="small" @click="copyText(item.enhancedText)">
                      复制增强文本
                    </el-button>
                    <el-button size="small" type="danger" @click="deleteItem(item.id)">
                      删除记录
                    </el-button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <!-- 分页 -->
          <div v-if="filteredHistory.length > pageSize" class="pagination-wrapper">
            <el-pagination
              v-model:current-page="currentPage"
              v-model:page-size="pageSize"
              :page-sizes="[10, 20, 50, 100]"
              :total="filteredHistory.length"
              layout="total, sizes, prev, pager, next, jumper"
              @size-change="handleSizeChange"
              @current-change="handleCurrentChange"
            />
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Clock, Document } from '@element-plus/icons-vue'
import { useSpeechStore } from '@/stores/speech'

// 响应式数据
const router = useRouter()
const speechStore = useSpeechStore()

const activeIndex = ref('history')
const loading = ref(false)
const filterProject = ref('')
const filterConfidence = ref('')
const dateRange = ref([])
const showDetails = ref(false)
const expandedItems = ref([])
const currentPage = ref(1)
const pageSize = ref(20)

// 计算属性
const projectOptions = computed(() => {
  const projects = new Set()
  speechStore.history.forEach(item => {
    if (item.classification?.matchedProject) {
      projects.add(item.classification.matchedProject)
    }
  })
  return Array.from(projects)
})

const filteredHistory = computed(() => {
  let filtered = speechStore.history

  // 项目筛选
  if (filterProject.value) {
    filtered = filtered.filter(item => 
      item.classification?.matchedProject === filterProject.value
    )
  }

  // 置信度筛选
  if (filterConfidence.value) {
    filtered = filtered.filter(item => {
      const confidence = item.confidence
      switch (filterConfidence.value) {
        case 'high':
          return confidence >= 0.8
        case 'medium':
          return confidence >= 0.6 && confidence < 0.8
        case 'low':
          return confidence < 0.6
        default:
          return true
      }
    })
  }

  // 日期筛选
  if (dateRange.value && dateRange.value.length === 2) {
    const [startDate, endDate] = dateRange.value
    filtered = filtered.filter(item => {
      const itemDate = new Date(item.timestamp)
      return itemDate >= startDate && itemDate <= endDate
    })
  }

  return filtered
})

const paginatedHistory = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  const end = start + pageSize.value
  return filteredHistory.value.slice(start, end)
})

// 方法
const handleMenuSelect = (key) => {
  switch (key) {
    case 'voice':
      router.push('/')
      break
          case 'voice-input':
        router.push('/')
      break
    case 'settings':
      router.push('/settings')
      break
  }
}

const applyFilter = () => {
  currentPage.value = 1
  loading.value = true
  setTimeout(() => {
    loading.value = false
  }, 500)
}

const clearFilter = () => {
  filterProject.value = ''
  filterConfidence.value = ''
  dateRange.value = []
  currentPage.value = 1
}

const exportHistory = () => {
  const data = speechStore.exportHistory()
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `niuma-history-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  ElMessage.success('历史记录已导出')
}

const clearAllHistory = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要清空所有历史记录吗？此操作不可恢复。',
      '确认清空',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    speechStore.clearHistory()
    ElMessage.success('历史记录已清空')
  } catch {
    // 用户取消
  }
}

const toggleExpanded = (id) => {
  const index = expandedItems.value.indexOf(id)
  if (index > -1) {
    expandedItems.value.splice(index, 1)
  } else {
    expandedItems.value.push(id)
  }
}

const getConfidenceType = (confidence) => {
  if (confidence >= 0.8) return 'success'
  if (confidence >= 0.6) return 'warning'
  return 'danger'
}

const getConfidenceLevel = (confidence) => {
  if (confidence >= 0.8) return '高'
  if (confidence >= 0.6) return '中'
  return '低'
}

const formatTime = (timestamp) => {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now - date
  
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return date.toLocaleDateString()
}

const formatDateTime = (timestamp) => {
  return new Date(timestamp).toLocaleString('zh-CN')
}

const copyText = (text) => {
  navigator.clipboard.writeText(text).then(() => {
    ElMessage.success('文本已复制到剪贴板')
  }).catch(() => {
    ElMessage.error('复制失败')
  })
}

const deleteItem = async (id) => {
  try {
    await ElMessageBox.confirm(
      '确定要删除这条记录吗？',
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    speechStore.removeHistoryItem(id)
    ElMessage.success('记录已删除')
  } catch {
    // 用户取消
  }
}

const handleSizeChange = (size) => {
  pageSize.value = size
  currentPage.value = 1
}

const handleCurrentChange = (page) => {
  currentPage.value = page
}

// 生命周期
onMounted(() => {
  // 初始化
})
</script>

<style scoped>
.history-page {
  min-height: 100vh;
  background: var(--bg-primary);
}

/* Nav Header */
.nav-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(10, 15, 30, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid var(--border-subtle);
  padding: 0 24px;
  height: 60px;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1200px;
  margin: 0 auto;
  height: 100%;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 20px;
  font-weight: 700;
}

.logo-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal));
  color: var(--bg-primary);
  border-radius: 7px;
  font-weight: 800;
  font-size: 14px;
}

.logo-text {
  font-family: 'Inter', sans-serif;
}

.nav-links {
  display: flex;
  gap: 8px;
}

.nav-link {
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-secondary);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-fast);
  font-weight: 500;
  text-decoration: none;
}

.nav-link:hover {
  color: var(--text-primary);
  background: var(--bg-card);
}

.nav-link.active {
  color: var(--accent-cyan);
  background: var(--accent-cyan-dim);
}

/* Main Content */
.main-content {
  padding: 48px 24px;
}

.container {
  max-width: 1000px;
  margin: 0 auto;
}

.page-header {
  text-align: center;
  margin-bottom: 48px;
}

.page-badge {
  display: inline-block;
  padding: 5px 16px;
  border: 1px solid var(--border-accent);
  border-radius: 50px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--accent-cyan);
  margin-bottom: 20px;
  background: var(--accent-cyan-dim);
}

.page-title {
  font-size: 36px;
  font-weight: 800;
  margin-bottom: 12px;
  font-family: 'Inter', 'PingFang SC', sans-serif;
}

.page-description {
  font-size: 15px;
  color: var(--text-secondary);
}

/* Cards */
.filter-card, .history-list-card {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 24px;
  margin-bottom: 24px;
  backdrop-filter: blur(16px);
}

.filter-actions {
  margin-top: 20px;
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.filter-actions :deep(.el-button--primary) {
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal)) !important;
  border: none !important;
  color: var(--bg-primary) !important;
  font-weight: 600 !important;
}

.filter-actions :deep(.el-button--success) {
  background: rgba(16, 185, 129, 0.12) !important;
  border: 1px solid rgba(16, 185, 129, 0.25) !important;
  color: var(--accent-emerald) !important;
}

.filter-actions :deep(.el-button--danger) {
  background: rgba(244, 63, 94, 0.1) !important;
  border: 1px solid rgba(244, 63, 94, 0.2) !important;
  color: var(--accent-rose) !important;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-primary);
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.card-title .el-icon {
  color: var(--accent-cyan);
}

.empty-history {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px;
  color: var(--text-muted);
}

.empty-history .el-icon {
  font-size: 48px;
  margin-bottom: 16px;
  opacity: 0.4;
}

.history-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-item {
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: all var(--transition-normal);
}

.history-item:hover {
  border-color: var(--border-hover);
  box-shadow: var(--shadow-md);
}

.history-item.expanded {
  border-color: var(--border-accent);
}

.history-basic {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 18px 20px;
  cursor: pointer;
  background: var(--bg-card);
  transition: background var(--transition-fast);
}

.history-basic:hover {
  background: var(--bg-card-hover);
}

.history-main {
  flex: 1;
  margin-right: 20px;
}

.history-text {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
  line-height: 1.6;
}

.history-text strong {
  color: var(--text-primary);
  font-weight: 600;
}

.history-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  min-width: 110px;
}

.history-time {
  font-size: 12px;
  color: var(--text-muted);
}

.history-details {
  padding: 20px;
  background: rgba(255, 255, 255, 0.01);
  border-top: 1px solid var(--border-subtle);
}

.detail-section {
  margin-bottom: 20px;
}

.detail-section h4 {
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
}

.detail-content p {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
  line-height: 1.6;
}

.detail-content strong {
  color: var(--text-primary);
}

.detail-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-subtle);
}

@media (max-width: 768px) {
  .header-content {
    flex-direction: column;
    gap: 12px;
    height: auto;
    padding: 12px 0;
  }

  .nav-header {
    height: auto;
  }

  .page-title {
    font-size: 28px;
  }

  .history-basic {
    flex-direction: column;
    gap: 12px;
  }

  .history-meta {
    align-items: flex-start;
    min-width: auto;
  }

  .detail-actions {
    flex-direction: column;
  }
}
</style> 