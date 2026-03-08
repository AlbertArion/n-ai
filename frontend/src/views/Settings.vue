<template>
  <div class="settings-page">
    <!-- 导航栏 -->
    <header class="nav-header">
      <div class="header-content">
        <div class="logo" @click="handleMenuSelect('voice')">
          <span class="logo-mark">N</span>
          <span class="logo-text gradient-text">AI</span>
        </div>
        <nav class="nav-links">
          <a class="nav-link" @click="handleMenuSelect('voice')">语音输入</a>
          <a class="nav-link" @click="handleMenuSelect('history')">历史记录</a>
          <a class="nav-link active" @click="handleMenuSelect('settings')">设置</a>
        </nav>
      </div>
    </header>

    <!-- 主要内容区域 -->
    <main class="main-content">
      <div class="container">
        <!-- 页面标题 -->
        <div class="page-header">
          <div class="page-badge">SETTINGS</div>
          <h1 class="page-title gradient-text">系统设置</h1>
          <p class="page-description">
            配置语音语义增强系统的各项参数
          </p>
        </div>

        <!-- 设置选项卡 -->
        <div class="settings-container">
          <el-tabs v-model="activeTab" type="border-card" class="settings-tabs">
            <!-- 语音设置 -->
            <el-tab-pane label="语音设置" name="voice">
              <div class="settings-section">
                <h3 class="section-title">
                  <el-icon><Microphone /></el-icon>
                  语音识别配置
                </h3>
                
                <el-form :model="voiceSettings" label-width="120px" class="settings-form">
                  <el-form-item label="识别语言">
                    <el-select v-model="voiceSettings.language" style="width: 200px">
                      <el-option label="中文 (简体)" value="zh-CN" />
                      <el-option label="中文 (繁体)" value="zh-TW" />
                      <el-option label="English" value="en-US" />
                    </el-select>
                  </el-form-item>
                  
                  <el-form-item label="连续识别">
                    <el-switch v-model="voiceSettings.continuous" />
                    <span class="form-help">启用后可以持续录音，无需重复点击</span>
                  </el-form-item>
                  
                  <el-form-item label="实时结果">
                    <el-switch v-model="voiceSettings.interimResults" />
                    <span class="form-help">显示识别过程中的临时结果</span>
                  </el-form-item>
                  
                  <el-form-item label="自动停止">
                    <el-input-number
                      v-model="voiceSettings.autoStopDelay"
                      :min="1"
                      :max="30"
                      style="width: 200px"
                    />
                    <span class="form-help">秒后自动停止录音</span>
                  </el-form-item>
                </el-form>
              </div>
            </el-tab-pane>

            <!-- AI增强设置 -->
            <el-tab-pane label="AI增强" name="ai">
              <div class="settings-section">
                <h3 class="section-title">
                  <el-icon><Cpu /></el-icon>
                  AI模型配置
                </h3>
                
                <el-form :model="aiSettings" label-width="120px" class="settings-form">
                  <el-form-item label="增强模式">
                    <el-radio-group v-model="aiSettings.enhancementMode">
                      <el-radio label="basic">基础模式</el-radio>
                      <el-radio label="medical">专业术语模式</el-radio>
                      <el-radio label="full">完整增强模式</el-radio>
                    </el-radio-group>
                  </el-form-item>
                  
                  <el-form-item label="置信度阈值">
                    <el-slider
                      v-model="aiSettings.confidenceThreshold"
                      :min="0.1"
                      :max="1"
                      :step="0.1"
                      :format-tooltip="(val) => (val * 100).toFixed(0) + '%'"
                      style="width: 300px"
                    />
                    <span class="form-help">低于此值的识别结果将被标记为低置信度</span>
                  </el-form-item>
                  
                  <el-form-item label="专业术语库">
                    <el-switch v-model="aiSettings.useMedicalTerms" />
                    <span class="form-help">使用专业术语库进行优化</span>
                  </el-form-item>
                  
                  <el-form-item label="上下文记忆">
                    <el-switch v-model="aiSettings.useContext" />
                    <span class="form-help">使用对话历史进行上下文优化</span>
                  </el-form-item>
                  
                  <el-form-item label="记忆长度">
                    <el-input-number
                      v-model="aiSettings.contextLength"
                      :min="1"
                      :max="20"
                      :disabled="!aiSettings.useContext"
                      style="width: 200px"
                    />
                    <span class="form-help">记住最近几次对话内容</span>
                  </el-form-item>
                </el-form>
              </div>
            </el-tab-pane>

            <!-- 项目分类设置 -->
            <el-tab-pane label="项目分类" name="classification">
              <div class="settings-section">
                <h3 class="section-title">
                  <el-icon><FolderOpened /></el-icon>
                  分类配置
                </h3>
                
                <el-form :model="classificationSettings" label-width="120px" class="settings-form">
                  <el-form-item label="分类模式">
                    <el-radio-group v-model="classificationSettings.mode">
                      <el-radio label="auto">自动分类</el-radio>
                      <el-radio label="manual">手动选择</el-radio>
                      <el-radio label="hybrid">混合模式</el-radio>
                    </el-radio-group>
                  </el-form-item>
                  
                  <el-form-item label="匹配阈值">
                    <el-slider
                      v-model="classificationSettings.matchThreshold"
                      :min="0.1"
                      :max="1"
                      :step="0.1"
                      :format-tooltip="(val) => (val * 100).toFixed(0) + '%'"
                      style="width: 300px"
                    />
                    <span class="form-help">项目匹配的最低置信度要求</span>
                  </el-form-item>
                  
                  <el-form-item label="默认项目">
                    <el-select v-model="classificationSettings.defaultProject" style="width: 300px">
                      <el-option label="无默认项目" value="" />
                      <el-option
                        v-for="project in availableProjects"
                        :key="project"
                        :label="project"
                        :value="project"
                      />
                    </el-select>
                  </el-form-item>
                  
                  <el-form-item label="关键词匹配">
                    <el-switch v-model="classificationSettings.useKeywords" />
                    <span class="form-help">使用关键词进行项目匹配</span>
                  </el-form-item>
                </el-form>
              </div>
            </el-tab-pane>

            <!-- 界面设置 -->
            <el-tab-pane label="界面设置" name="ui">
              <div class="settings-section">
                <h3 class="section-title">
                  <el-icon><Monitor /></el-icon>
                  界面配置
                </h3>
                
                <el-form :model="uiSettings" label-width="120px" class="settings-form">
                  <el-form-item label="主题模式">
                    <el-radio-group v-model="uiSettings.theme">
                      <el-radio label="light">浅色主题</el-radio>
                      <el-radio label="dark">深色主题</el-radio>
                      <el-radio label="auto">跟随系统</el-radio>
                    </el-radio-group>
                  </el-form-item>
                  
                  <el-form-item label="语言">
                    <el-select v-model="uiSettings.language" style="width: 200px">
                      <el-option label="中文" value="zh-CN" />
                      <el-option label="English" value="en-US" />
                    </el-select>
                  </el-form-item>
                  
                  <el-form-item label="动画效果">
                    <el-switch v-model="uiSettings.animations" />
                    <span class="form-help">启用界面动画和过渡效果</span>
                  </el-form-item>
                  
                  <el-form-item label="显示详情">
                    <el-switch v-model="uiSettings.showDetails" />
                    <span class="form-help">默认显示处理详情</span>
                  </el-form-item>
                  
                  <el-form-item label="自动保存">
                    <el-switch v-model="uiSettings.autoSave" />
                    <span class="form-help">自动保存设置到本地存储</span>
                  </el-form-item>
                </el-form>
              </div>
            </el-tab-pane>

            <!-- 数据管理 -->
            <el-tab-pane label="数据管理" name="data">
              <div class="settings-section">
                <h3 class="section-title">
                  <el-icon><DataAnalysis /></el-icon>
                  数据配置
                </h3>
                
                <el-form label-width="120px" class="settings-form">
                  <el-form-item label="历史记录">
                    <div class="data-info">
                      <p>当前记录数: {{ speechStore.historyCount }}</p>
                      <p>平均置信度: {{ (speechStore.averageConfidence * 100).toFixed(1) }}%</p>
                    </div>
                  </el-form-item>
                  
                  <el-form-item label="数据操作">
                    <div class="data-actions">
                      <el-button type="primary" @click="exportData">
                        <el-icon><Download /></el-icon>
                        导出数据
                      </el-button>
                      <el-button type="success" @click="importData">
                        <el-icon><Upload /></el-icon>
                        导入数据
                      </el-button>
                      <el-button type="warning" @click="clearData">
                        <el-icon><Delete /></el-icon>
                        清空数据
                      </el-button>
                    </div>
                  </el-form-item>
                  
                  <el-form-item label="自动清理">
                    <el-switch v-model="dataSettings.autoCleanup" />
                    <span class="form-help">自动清理超过30天的历史记录</span>
                  </el-form-item>
                  
                  <el-form-item label="最大记录数">
                    <el-input-number
                      v-model="dataSettings.maxRecords"
                      :min="100"
                      :max="10000"
                      style="width: 200px"
                    />
                    <span class="form-help">超过此数量时自动删除最旧的记录</span>
                  </el-form-item>
                </el-form>
              </div>
            </el-tab-pane>
          </el-tabs>
          
          <!-- 操作按钮 -->
          <div class="settings-actions">
            <el-button @click="resetSettings">重置设置</el-button>
            <el-button type="primary" @click="saveSettings">保存设置</el-button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { 
  Setting, 
  Microphone, 
  Cpu, 
  FolderOpened, 
  Monitor, 
  DataAnalysis, 
  Download, 
  Upload, 
  Delete 
} from '@element-plus/icons-vue'
import { useSpeechStore } from '@/stores/speech'

// 响应式数据
const router = useRouter()
const speechStore = useSpeechStore()

const activeIndex = ref('settings')
const activeTab = ref('voice')

// 设置对象
const voiceSettings = reactive({
  language: 'zh-CN',
  continuous: true,
  interimResults: true,
  autoStopDelay: 5
})

const aiSettings = reactive({
  enhancementMode: 'medical',
  confidenceThreshold: 0.6,
  useMedicalTerms: true,
  useContext: true,
  contextLength: 5
})

const classificationSettings = reactive({
  mode: 'auto',
  matchThreshold: 0.7,
  defaultProject: '',
  useKeywords: true
})

const uiSettings = reactive({
  theme: 'light',
  language: 'zh-CN',
  animations: true,
  showDetails: true,
  autoSave: true
})

const dataSettings = reactive({
  autoCleanup: true,
  maxRecords: 1000
})

// 计算属性
const availableProjects = computed(() => {
  const projects = new Set()
  speechStore.history.forEach(item => {
    if (item.classification?.matchedProject) {
      projects.add(item.classification.matchedProject)
    }
  })
  return Array.from(projects)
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
    case 'history':
      router.push('/history')
      break
  }
}

const saveSettings = () => {
  // 保存到本地存储
  const settings = {
    voice: voiceSettings,
    ai: aiSettings,
    classification: classificationSettings,
    ui: uiSettings,
    data: dataSettings
  }
  
  localStorage.setItem('niuma-settings', JSON.stringify(settings))
  
  // 更新store中的用户偏好
  speechStore.updateUserPreferences({
    language: voiceSettings.language,
    domain: 'medical',
    enhanceSpeech: aiSettings.useMedicalTerms
  })
  
  ElMessage.success('设置已保存')
}

const resetSettings = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要重置所有设置吗？此操作不可恢复。',
      '确认重置',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    // 重置所有设置
    Object.assign(voiceSettings, {
      language: 'zh-CN',
      continuous: true,
      interimResults: true,
      autoStopDelay: 5
    })
    
    Object.assign(aiSettings, {
      enhancementMode: 'medical',
      confidenceThreshold: 0.6,
      useMedicalTerms: true,
      useContext: true,
      contextLength: 5
    })
    
    Object.assign(classificationSettings, {
      mode: 'auto',
      matchThreshold: 0.7,
      defaultProject: '',
      useKeywords: true
    })
    
    Object.assign(uiSettings, {
      theme: 'light',
      language: 'zh-CN',
      animations: true,
      showDetails: true,
      autoSave: true
    })
    
    Object.assign(dataSettings, {
      autoCleanup: true,
      maxRecords: 1000
    })
    
    ElMessage.success('设置已重置')
  } catch {
    // 用户取消
  }
}

const exportData = () => {
  const data = speechStore.exportHistory()
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `niuma-data-${new Date().toISOString().split('T')[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  ElMessage.success('数据已导出')
}

const importData = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = (event) => {
    const file = event.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const success = speechStore.importHistory(e.target.result)
          if (success) {
            ElMessage.success('数据导入成功')
          } else {
            ElMessage.error('数据格式错误')
          }
        } catch (error) {
          ElMessage.error('导入失败')
        }
      }
      reader.readAsText(file)
    }
  }
  input.click()
}

const clearData = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要清空所有数据吗？此操作不可恢复。',
      '确认清空',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    speechStore.clearHistory()
    ElMessage.success('数据已清空')
  } catch {
    // 用户取消
  }
}

const loadSettings = () => {
  const saved = localStorage.getItem('niuma-settings')
  if (saved) {
    try {
      const settings = JSON.parse(saved)
      Object.assign(voiceSettings, settings.voice || {})
      Object.assign(aiSettings, settings.ai || {})
      Object.assign(classificationSettings, settings.classification || {})
      Object.assign(uiSettings, settings.ui || {})
      Object.assign(dataSettings, settings.data || {})
    } catch (error) {
      console.error('加载设置失败:', error)
    }
  }
}

// 生命周期
onMounted(() => {
  loadSettings()
})
</script>

<style scoped>
.settings-page {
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
  max-width: 900px;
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

/* Settings Container */
.settings-container {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  overflow: hidden;
  backdrop-filter: blur(16px);
}

.settings-tabs {
  border: none !important;
  background: transparent !important;
}

.settings-tabs :deep(.el-tabs__header) {
  margin: 0 !important;
  background: rgba(255, 255, 255, 0.02) !important;
  border-bottom: 1px solid var(--border-subtle) !important;
}

.settings-tabs :deep(.el-tabs__nav-wrap) {
  padding: 0 20px;
}

.settings-tabs :deep(.el-tabs__item) {
  height: 50px;
  line-height: 50px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary) !important;
}

.settings-tabs :deep(.el-tabs__item.is-active) {
  color: var(--accent-cyan) !important;
}

.settings-tabs :deep(.el-tabs__active-bar) {
  background: var(--accent-cyan) !important;
}

.settings-section {
  padding: 32px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text-primary);
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 28px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-subtle);
}

.section-title .el-icon {
  color: var(--accent-cyan);
}

.settings-form {
  max-width: 600px;
}

.form-help {
  margin-left: 12px;
  font-size: 12px;
  color: var(--text-muted);
}

.data-info p {
  margin: 6px 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.data-actions {
  display: flex;
  gap: 10px;
}

.data-actions :deep(.el-button--primary) {
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal)) !important;
  border: none !important;
  color: var(--bg-primary) !important;
  font-weight: 600 !important;
}

.data-actions :deep(.el-button--success) {
  background: rgba(16, 185, 129, 0.12) !important;
  border: 1px solid rgba(16, 185, 129, 0.25) !important;
  color: var(--accent-emerald) !important;
}

.data-actions :deep(.el-button--warning) {
  background: rgba(244, 63, 94, 0.1) !important;
  border: 1px solid rgba(244, 63, 94, 0.2) !important;
  color: var(--accent-rose) !important;
}

.settings-actions {
  display: flex;
  justify-content: center;
  gap: 14px;
  padding: 24px;
  background: rgba(255, 255, 255, 0.02);
  border-top: 1px solid var(--border-subtle);
}

.settings-actions :deep(.el-button--primary) {
  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-teal)) !important;
  border: none !important;
  color: var(--bg-primary) !important;
  font-weight: 600 !important;
}

.settings-actions :deep(.el-button--default) {
  background: var(--bg-card) !important;
  border: 1px solid var(--border-subtle) !important;
  color: var(--text-secondary) !important;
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

  .settings-section {
    padding: 20px;
  }

  .data-actions {
    flex-direction: column;
  }

  .settings-actions {
    flex-direction: column;
    align-items: center;
  }
}
</style> 