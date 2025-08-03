<template>
  <div class="voice-input-page">
    <!-- 语音输入卡片 -->
    <div class="voice-input-card">
      <!-- 标题 -->
      <h1 class="card-title">
        🎤 语音输入转文字
      </h1>
      
      <!-- 说明文字 -->
      <p class="card-description">
        点击录音按钮开始语音输入，支持实时转文字，可手动编辑内容
      </p>
      
      <!-- 录音按钮 -->
      <div class="record-section">
        <el-button
          :type="isRecording ? 'danger' : 'primary'"
          :icon="isRecording ? 'VideoPause' : 'Microphone'"
          size="large"
          circle
          class="record-btn"
          @click="toggleRecording"
          :loading="isProcessing"
        />
        <p class="record-hint">点击录音按钮开始</p>
      </div>
      
      <!-- 文本输入区域 -->
      <div class="text-area">
        <el-input
          v-model="inputText"
          type="textarea"
          :rows="8"
          placeholder="语音转文字的内容将显示在这里，您可以手动编辑..."
          :disabled="isProcessing"
          @input="handleTextInput"
        />
      </div>
      
      <!-- 操作按钮 -->
      <div class="action-buttons">
        <el-button
          type="info"
          icon="Delete"
          @click="clearText"
          :disabled="!inputText.trim() || isProcessing"
        >
          清空
        </el-button>
        <el-button
          type="primary"
          icon="Upload"
          @click="sendToServer"
          :disabled="!inputText.trim() || isProcessing"
          :loading="isProcessing"
        >
          发送到PRD
        </el-button>
      </div>
    </div>

    <!-- 处理结果 -->
    <div v-if="result" class="result-card">
      <el-result
        :icon="result.success ? 'success' : 'error'"
        :title="result.success ? '处理成功' : '处理失败'"
        :sub-title="result.message"
      >
        <template #extra>
          <el-button type="primary" @click="clearResult">继续输入</el-button>
        </template>
      </el-result>
    </div>

    <!-- 医疗语音增强处理阶段 -->
    <div v-if="enhancementData" class="enhancement-card">
      <h3 class="enhancement-title">
        <el-icon><Cpu /></el-icon>
        AI医疗语音增强处理
      </h3>
      
      <!-- 处理阶段 -->
      <div class="enhancement-stages">
        <div
          v-for="(stage, index) in enhancementData.processingStages"
          :key="index"
          class="enhancement-stage"
          :class="stage.stage"
        >
          <h4 class="stage-title">
            <el-icon v-if="stage.stage === 'basic'"><Tools /></el-icon>
            <el-icon v-else-if="stage.stage === 'medical'"><FirstAidKit /></el-icon>
            <el-icon v-else-if="stage.stage === 'context'"><Brain /></el-icon>
            <el-icon v-else-if="stage.stage === 'validated'"><Check /></el-icon>
            {{ getStageName(stage.stage) }}
          </h4>
          
          <div class="text-comparison">
            <div class="text-original">
              <strong>处理前</strong>
              <span>{{ getBeforeText(index) }}</span>
            </div>
            <div class="text-enhanced">
              <strong>处理后</strong>
              <span>{{ stage.text }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 置信度和医疗术语 -->
      <div class="enhancement-info">
        <el-row :gutter="20">
          <el-col :span="12">
            <div class="confidence-info">
              <h4>识别置信度</h4>
              <el-progress
                :percentage="enhancementData.confidence * 100"
                :color="getConfidenceColor(enhancementData.confidence)"
                :stroke-width="8"
              />
              <span class="confidence-text">
                {{ (enhancementData.confidence * 100).toFixed(1) }}%
                ({{ getConfidenceLevel(enhancementData.confidence) }})
              </span>
            </div>
          </el-col>
          <el-col :span="12">
            <div class="medical-terms-info" v-if="enhancementData.medicalTerms.length">
              <h4>识别到的医疗术语</h4>
              <el-tag
                v-for="term in enhancementData.medicalTerms"
                :key="term"
                type="success"
                size="small"
                class="medical-term-tag"
              >
                {{ term }}
              </el-tag>
            </div>
          </el-col>
        </el-row>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useSpeechStore } from '@/stores/speech'
import { useMedicalSpeechAPI } from '@/composables/useMedicalSpeechAPI'

// 响应式数据
const speechStore = useSpeechStore()
const { sendVoiceToPRD } = useMedicalSpeechAPI()

const isRecording = ref(false)
const isProcessing = ref(false)
const inputText = ref('')
const result = ref(null)
const enhancementData = ref(null)

// 语音识别相关
let recognition = null

// 生命周期
onMounted(() => {
  initSpeechRecognition()
})

onUnmounted(() => {
  if (recognition) {
    recognition.stop()
  }
})

// 方法
const initSpeechRecognition = () => {
  if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    recognition = new SpeechRecognition()
    
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'zh-CN'
    
    recognition.onstart = () => {
      // 录音开始时的处理
    }
    
    recognition.onresult = (event) => {
      let finalTranscript = ''
      let interimTranscript = ''
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          finalTranscript += transcript
        } else {
          interimTranscript += transcript
        }
      }
      
      if (finalTranscript) {
        inputText.value += finalTranscript + ' '
      }
    }
    
    recognition.onerror = (event) => {
      console.error('语音识别错误:', event.error)
      ElMessage.error('语音识别出错，请重试')
      stopRecording()
    }
    
    recognition.onend = () => {
      if (isRecording.value) {
        recognition.start()
      }
    }
  } else {
    ElMessage.warning('您的浏览器不支持语音识别功能')
  }
}

const toggleRecording = () => {
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

const startRecording = () => {
  if (!recognition) return
  
  isRecording.value = true
  recognition.start()
}

const stopRecording = () => {
  if (!recognition) return
  
  isRecording.value = false
  recognition.stop()
}

const handleTextInput = () => {
  // 文本输入处理
}

const clearText = () => {
  inputText.value = ''
  result.value = null
  enhancementData.value = null
}

const sendToServer = async () => {
  if (!inputText.value.trim()) return
  
  isProcessing.value = true
  result.value = null
  enhancementData.value = null
  
  try {
    const response = await sendVoiceToPRD({
      text: inputText.value,
      audioContext: {
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent
      },
      userContext: {
        currentProject: getCurrentProjectContext(),
        userPreferences: getUserPreferences()
      }
    })
    
    if (response.success) {
      result.value = response
      enhancementData.value = response.speechEnhancement
      
      // 保存到store
      speechStore.addHistoryItem({
        id: Date.now(),
        originalText: response.speechEnhancement.originalText,
        enhancedText: response.speechEnhancement.enhancedText,
        confidence: response.speechEnhancement.confidence,
        classification: response.classification,
        timestamp: new Date()
      })
      
      ElMessage.success('医疗语音内容已成功优化、分类并添加到PRD文档')
      clearText()
    } else {
      result.value = response
      ElMessage.error(response.error || '处理失败')
    }
  } catch (error) {
    console.error('发送失败:', error)
    ElMessage.error('网络错误，请检查连接后重试')
  } finally {
    isProcessing.value = false
  }
}

const clearResult = () => {
  result.value = null
  enhancementData.value = null
}

const getCurrentProjectContext = () => {
  return 'medical'
}

const getUserPreferences = () => {
  return {
    language: 'zh-CN',
    domain: 'medical',
    enhanceSpeech: true
  }
}

const getStageName = (stage) => {
  const stageNames = {
    'basic': '基础纠错优化',
    'medical': '医疗术语优化',
    'context': '上下文优化',
    'validated': '语义验证'
  }
  return stageNames[stage] || stage
}

const getBeforeText = (index) => {
  if (index === 0) {
    return enhancementData.value?.originalText || '原始文本'
  }
  return enhancementData.value?.processingStages[index - 1]?.text || '上一步结果'
}

const getConfidenceColor = (confidence) => {
  if (confidence >= 0.8) return '#67c23a'
  if (confidence >= 0.6) return '#e6a23c'
  return '#f56c6c'
}

const getConfidenceLevel = (confidence) => {
  if (confidence >= 0.8) return '高'
  if (confidence >= 0.6) return '中'
  return '低'
}
</script>

<style scoped>
.voice-input-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
}

.voice-input-card {
  background: white;
  border-radius: 12px;
  padding: 40px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  max-width: 600px;
  width: 100%;
  text-align: center;
}

.card-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 12px;
}

.card-description {
  font-size: 14px;
  color: #666;
  margin-bottom: 30px;
  line-height: 1.5;
}

.record-section {
  margin-bottom: 30px;
}

.record-btn {
  width: 80px;
  height: 80px;
  font-size: 24px;
  margin-bottom: 12px;
}

.record-hint {
  font-size: 14px;
  color: #666;
  margin: 0;
}

.text-area {
  margin-bottom: 24px;
}

.action-buttons {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.result-card, .enhancement-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  margin-top: 20px;
  max-width: 600px;
  width: 100%;
}

.enhancement-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
  color: #333;
  font-size: 20px;
}

.enhancement-stages {
  margin-bottom: 24px;
}

.enhancement-stage {
  margin-bottom: 20px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #409eff;
}

.enhancement-stage.medical {
  border-left-color: #67c23a;
}

.enhancement-stage.context {
  border-left-color: #e6a23c;
}

.enhancement-stage.validated {
  border-left-color: #f56c6c;
}

.stage-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: #333;
  font-size: 16px;
  font-weight: 600;
}

.text-comparison {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.text-original, .text-enhanced {
  padding: 12px;
  background: white;
  border-radius: 6px;
  font-size: 14px;
  line-height: 1.5;
}

.text-original strong, .text-enhanced strong {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  text-transform: uppercase;
  color: #999;
}

.enhancement-info {
  border-top: 1px solid #eee;
  padding-top: 20px;
}

.confidence-info h4, .medical-terms-info h4 {
  margin-bottom: 12px;
  color: #333;
  font-size: 16px;
}

.confidence-text {
  display: block;
  margin-top: 8px;
  font-size: 14px;
  color: #666;
}

.medical-term-tag {
  margin-right: 8px;
  margin-bottom: 8px;
}

@media (max-width: 768px) {
  .voice-input-card {
    padding: 24px;
  }
  
  .card-title {
    font-size: 20px;
  }
  
  .text-comparison {
    grid-template-columns: 1fr;
  }
  
  .action-buttons {
    flex-direction: column;
  }
}
</style> 