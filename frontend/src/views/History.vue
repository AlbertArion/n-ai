<template>
  <div class="history-page">
    <!-- 导航栏 -->
    <el-header class="header">
      <div class="header-content">
        <div class="logo">
          <el-icon class="logo-icon"><Clock /></el-icon>
          <span class="logo-text">Niuma</span>
        </div>
        <el-menu
          mode="horizontal"
          :default-active="activeIndex"
          @select="handleMenuSelect"
          class="nav-menu"
        >
          <el-menu-item index="voice">语音输入</el-menu-item>
          <el-menu-item index="voice-input">语音输入</el-menu-item>
          <el-menu-item index="history">历史记录</el-menu-item>
          <el-menu-item index="settings">设置</el-menu-item>
        </el-menu>
      </div>
    </el-header>

    <!-- 主要内容区域 -->
    <el-main class="main-content">
      <div class="container">
        <!-- 页面标题 -->
        <div class="page-header">
          <h1 class="page-title">
            <el-icon><Clock /></el-icon>
            处理历史记录
          </h1>
          <p class="page-description">
            查看和管理医疗语音增强的处理历史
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
    </el-main>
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
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.header {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 24px;
  font-weight: bold;
  color: #667eea;
}

.logo-icon {
  font-size: 28px;
}

.nav-menu {
  background: transparent;
  border: none;
}

.main-content {
  padding: 40px 20px;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  text-align: center;
  margin-bottom: 40px;
  color: white;
}

.page-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 36px;
  font-weight: 600;
  margin-bottom: 12px;
}

.page-description {
  font-size: 18px;
  opacity: 0.9;
}

.filter-card, .history-list-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  margin-bottom: 30px;
}

.filter-actions {
  margin-top: 20px;
  display: flex;
  gap: 12px;
  justify-content: flex-end;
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
  color: #333;
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.empty-history {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px;
  color: #999;
}

.empty-history .el-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.history-items {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.history-item {
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  overflow: hidden;
  transition: all 0.3s ease;
}

.history-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.history-item.expanded {
  border-color: #409eff;
}

.history-basic {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px;
  cursor: pointer;
  background: #fafafa;
}

.history-main {
  flex: 1;
  margin-right: 20px;
}

.history-text {
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
  line-height: 1.5;
}

.history-text strong {
  color: #333;
}

.history-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  min-width: 120px;
}

.history-time {
  font-size: 12px;
  color: #999;
}

.history-details {
  padding: 20px;
  background: white;
}

.detail-section {
  margin-bottom: 20px;
}

.detail-section h4 {
  color: #333;
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 12px;
}

.detail-content p {
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
  line-height: 1.5;
}

.detail-content strong {
  color: #333;
}

.detail-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid #e4e7ed;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 30px;
  padding-top: 20px;
  border-top: 1px solid #e4e7ed;
}

@media (max-width: 768px) {
  .header-content {
    flex-direction: column;
    gap: 16px;
  }
  
  .page-title {
    font-size: 28px;
  }
  
  .filter-card .el-row .el-col {
    margin-bottom: 16px;
  }
  
  .history-basic {
    flex-direction: column;
    gap: 16px;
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