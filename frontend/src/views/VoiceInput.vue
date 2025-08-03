<template>
  <div class="chat-page">
    <!-- 侧边栏抽屉 -->
    <el-drawer v-model="sidebarVisible" title="语音识别记录" direction="ltr" size="300px" :with-header="true">
      <div class="sidebar-content">
        <div class="sidebar-header">
          <h3>语音识别记录 ({{ chatHistory.length }})</h3>
          <el-button size="small" type="danger" @click="clearChatHistory" icon="Delete">
            清空记录
          </el-button>
        </div>
        <div class="sidebar-chat-list">
          <div v-if="chatHistory.length === 0" class="chat-empty">
            <p>暂无语音识别记录</p>
          </div>
          <div v-for="(item, index) in chatHistory" :key="index" class="sidebar-chat-item"
            @click="selectChatItem(item)">
            <div class="chat-time">{{ formatChatTime(item.timestamp) }}</div>
            <div class="chat-content">
              <div class="chat-text">{{ item.text }}</div>
              <div v-if="item.confidence" class="chat-confidence">
                置信度: {{ (item.confidence * 100).toFixed(1) }}%
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-drawer>

    <!-- 主聊天界面 -->
    <div class="chat-container">
      <!-- 顶部工具栏 -->
      <div class="chat-header">
        <div class="header-left">
          <h1 class="chat-title">
            🤖 Niuma AI 助手
          </h1>
          <p class="chat-subtitle">与AI助手进行语音对话，自动生成PRD文档</p>
        </div>
        <div class="header-right">
          <el-button type="primary" @click="sidebarVisible = true" icon="Menu">
            语音记录
          </el-button>
        </div>
      </div>

      <!-- 聊天消息区域 -->
      <div class="chat-messages" ref="chatMessagesRef">
        <div v-if="messages.length === 0" class="welcome-message">
          <div class="welcome-content">
            <h2>👋 欢迎使用 Niuma AI 助手</h2>
            <p>点击下方录音按钮开始与AI对话，您的语音将自动转换为文字并发送给AI处理</p>
            <div class="welcome-features">
              <div class="feature-item">
                <el-icon>
                  <Microphone />
                </el-icon>
                <span>语音输入</span>
              </div>
              <div class="feature-item">
                <el-icon>
                  <Document />
                </el-icon>
                <span>自动生成PRD</span>
              </div>
              <div class="feature-item">
                <el-icon>
                  <Connection />
                </el-icon>
                <span>实时进度反馈</span>
              </div>
            </div>
          </div>
        </div>

        <div v-for="(message, index) in messages" :key="index" class="message-item" :class="message.type">
          <div class="message-avatar">
            <el-avatar :size="40" :icon="message.type === 'user' ? 'User' : 'Cpu'" />
          </div>
          <div class="message-content">
            <div class="message-header">
              <span class="message-sender">{{ message.type === 'user' ? '您' : 'Niuma AI' }}</span>
              <span class="message-time">{{ formatChatTime(message.timestamp) }}</span>
            </div>
            <div class="message-text">
              <div v-if="message.audioUrl" class="audio-message">
                <audio :src="message.audioUrl" controls class="message-audio"></audio>
                <div class="audio-transcription">
                  <el-icon>
                    <Microphone />
                  </el-icon>
                  <span>{{ message.text }}</span>
                </div>
              </div>
              <div v-else class="text-message">
                {{ message.text }}
              </div>
              
              <!-- AI处理过程显示 -->
              <div v-if="message.processingStages && message.processingStages.length > 0" class="ai-processing">
                <div class="processing-header">
                  <el-icon>
                    <Cpu />
                  </el-icon>
                  <span>AI增强处理过程</span>
                </div>
                <div class="processing-stages">
                  <div v-for="(stage, stageIndex) in message.processingStages" :key="stageIndex" class="processing-stage">
                    <div class="stage-header">
                      <span class="stage-name">{{ getStageName(stage.stage) }}</span>
                      <el-icon class="stage-icon">
                        <Check />
                      </el-icon>
                    </div>
                    <div class="stage-text">{{ stage.text }}</div>
                  </div>
                </div>
              </div>
              
              <!-- 医疗术语显示 -->
              <div v-if="message.medicalTerms && message.medicalTerms.length > 0" class="medical-terms">
                <div class="terms-header">
                  <el-icon>
                    <FirstAidKit />
                  </el-icon>
                  <span>识别到的医疗术语</span>
                </div>
                <div class="terms-list">
                  <el-tag v-for="term in message.medicalTerms" :key="term" size="small" type="success">
                    {{ term }}
                  </el-tag>
                </div>
              </div>
              
              <!-- 项目分类显示 -->
              <div v-if="message.classification" class="classification">
                <div class="classification-header">
                  <el-icon>
                    <Tools />
                  </el-icon>
                  <span>项目分类结果</span>
                </div>
                <div class="classification-content">
                  <el-tag :type="getClassificationType(message.classification.confidence)">
                    {{ message.classification.projectName }}
                  </el-tag>
                  <span class="confidence">匹配度: {{ (message.classification.confidence * 100).toFixed(1) }}%</span>
                </div>
              </div>
            </div>
            <div v-if="message.progress" class="message-progress">
              <el-progress :percentage="message.progress.percentage" :status="message.progress.status"
                :stroke-width="6" />
              <span class="progress-text">{{ message.progress.text }}</span>
            </div>
            <div v-if="message.serverLogs && message.serverLogs.length > 0" class="server-logs">
              <div class="logs-header">
                <el-icon>
                  <Monitor />
                </el-icon>
                <span>服务器操作日志</span>
              </div>
              <div class="logs-content">
                <div v-for="(log, logIndex) in message.serverLogs" :key="logIndex" class="log-item" :class="log.level">
                  <span class="log-time">{{ formatLogTime(log.timestamp) }}</span>
                  <span class="log-message">{{ log.message }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部输入区域 -->
      <div class="chat-input-area">
        <div class="input-container">
          <el-input v-model="inputText" type="textarea" :rows="3" placeholder="输入文字消息或点击录音按钮发送语音..."
            @keydown.enter.ctrl="sendTextMessage" />
          <div class="input-actions">
            <el-button :type="isRecording ? 'danger' : 'primary'" :icon="isRecording ? 'VideoPause' : 'Microphone'"
              circle size="large" @click="toggleRecording" :loading="isProcessing" />
            <el-button type="primary" @click="sendTextMessage" :disabled="!inputText.trim() || isProcessing">
              发送
            </el-button>
          </div>
        </div>

        <!-- 录音状态显示 -->
        <div v-if="isRecording" class="recording-status">
          <el-icon class="recording-icon">
            <Timer />
          </el-icon>
          <span>正在录音... {{ formatTime(recordingTime) }}</span>
        </div>
      </div>
    </div>
  </div>

</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Cpu,
  Tools,
  FirstAidKit,
  Connection,
  Check,
  Timer,
  VideoPlay,
  VideoPause,
  Delete,
  ChatDotRound,
  Microphone,
  Document,
  Monitor
} from '@element-plus/icons-vue'
import { useSpeechStore } from '@/stores/speech'
import { useMedicalSpeechAPI } from '@/composables/useMedicalSpeechAPI'

// 响应式数据
const speechStore = useSpeechStore()
const {
  uploadAudioForTranscription,
  textToSpeech,
  getAvailableVoices,
  sendVoiceToPRD
} = useMedicalSpeechAPI()

const isRecording = ref(false)
const isProcessing = ref(false)
const isTTSLoading = ref(false)
const isTTSPlaying = ref(false)
const inputText = ref('')
const result = ref(null)
const enhancementData = ref(null)
const audioUrl = ref('')
const recordingTime = ref(0)
const recordingTimer = ref(null)
const availableVoices = ref([])
const selectedVoice = ref('zh-CN-XiaoxiaoNeural')
const ttsSpeed = ref(1.0)
const currentAudio = ref(null)
const chatHistory = ref([])
const messages = ref([])
const sidebarVisible = ref(false)
const chatMessagesRef = ref(null)
let mediaRecorder = null

// 计算属性
const recordingHint = computed(() => {
  if (isRecording.value) {
    return '正在录音，点击停止'
  }
  return '点击录音按钮开始'
})

// 生命周期
onMounted(async () => {
  await loadAvailableVoices()
  detectEnvironment()
})

onUnmounted(() => {
  stopRecording()
  stopTTS()
  if (currentAudio.value) {
    currentAudio.value.pause()
    currentAudio.value = null
  }
})

// 方法
const detectEnvironment = () => {
  // 检测是否在微信环境中
  const isWeChat = /MicroMessenger/i.test(navigator.userAgent)
  if (isWeChat) {
    ElMessage.info('检测到微信环境，将使用微信TTS SDK')
  } else {
    ElMessage.info('网页环境，将使用通义大模型TTS接口')
  }
}

const loadAvailableVoices = async () => {
  try {
    const response = await getAvailableVoices()
    if (response.success) {
      availableVoices.value = response.voices
    } else {
      // 默认语音列表
      availableVoices.value = [
        { label: '小冰 (女声)', value: 'zh-CN-XiaoxiaoNeural' },
        { label: '云扬 (男声)', value: 'zh-CN-YunyangNeural' },
        { label: '晓伊 (女声)', value: 'zh-CN-XiaoyiNeural' },
        { label: '云枫 (男声)', value: 'zh-CN-YunfengNeural' }
      ]
    }
  } catch (error) {
    console.error('加载语音列表失败:', error)
  }
}

const toggleRecording = () => {
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

const startRecording = async () => {
  try {
    // 首先检查浏览器是否支持getUserMedia
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('浏览器不支持麦克风访问')
    }

    // 检查麦克风权限状态
    const permissionStatus = await navigator.permissions.query({ name: 'microphone' })

    if (permissionStatus.state === 'denied') {
      ElMessage.error('麦克风权限被拒绝，请在浏览器设置中允许麦克风访问')
      return
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    })

    mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'audio/webm;codecs=opus'
    })

    const chunks = []

    mediaRecorder.ondataavailable = (event) => {
      chunks.push(event.data)
    }

    mediaRecorder.onstop = async () => {
      const audioBlob = new Blob(chunks, { type: 'audio/webm' })
      audioUrl.value = URL.createObjectURL(audioBlob)

      // 上传到后台进行语音转文字
      await transcribeAudio(audioBlob)

      // 停止所有轨道
      stream.getTracks().forEach(track => track.stop())
    }

    mediaRecorder.start()
    isRecording.value = true
    recordingTime.value = 0

    // 开始计时
    recordingTimer.value = setInterval(() => {
      recordingTime.value++
    }, 1000)

    ElMessage.success('录音开始')

  } catch (error) {
    console.error('录音失败:', error)

    let errorMessage = '录音失败'
    if (error.name === 'NotAllowedError') {
      errorMessage = '麦克风权限被拒绝，请点击地址栏左侧的麦克风图标并选择"允许"'
    } else if (error.name === 'NotFoundError') {
      errorMessage = '未找到麦克风设备，请检查设备连接'
    } else if (error.name === 'NotSupportedError') {
      errorMessage = '浏览器不支持录音功能，请使用Chrome、Firefox或Safari'
    } else if (error.name === 'NotReadableError') {
      errorMessage = '麦克风被其他应用占用，请关闭其他使用麦克风的应用'
    } else {
      errorMessage = `录音失败: ${error.message}`
    }

    ElMessage.error(errorMessage)
  }
}

const stopRecording = () => {
  if (mediaRecorder && isRecording.value) {
    mediaRecorder.stop()
    isRecording.value = false
    if (recordingTimer.value) {
      clearInterval(recordingTimer.value)
      recordingTimer.value = null
    }
  }
}

const transcribeAudio = async (audioBlob) => {
  isProcessing.value = true

  try {
    // 添加处理进度消息
    const processingMessage = {
      type: 'system',
      text: '正在使用AI增强语音识别结果...',
      timestamp: new Date(),
      progress: {
        percentage: 0,
        status: 'processing',
        stages: []
      }
    }
    messages.value.push(processingMessage)

    const response = await uploadAudioForTranscription(audioBlob, {
      language: 'zh-CN',
      domain: 'medical',
      userAgent: navigator.userAgent,
      recordingDuration: recordingTime.value
    })

    if (response.success) {
      // 移除处理进度消息
      messages.value.pop()

      inputText.value = response.transcription

      // 添加到聊天记录
      const chatItem = {
        text: response.transcription,
        confidence: response.confidence || 0.8,
        timestamp: new Date(),
        type: 'recognition',
        processingStages: response.processingStages || [],
        medicalTerms: response.medicalTerms || [],
        classification: response.classification || null,
        originalText: response.originalText
      }

      chatHistory.value.push(chatItem)

      // 添加用户消息到聊天界面，包含AI处理信息
      const userMessage = {
        type: 'user',
        text: response.transcription,
        timestamp: new Date(),
        audioUrl: audioUrl.value,
        confidence: response.confidence || 0.8,
        processingStages: response.processingStages || [],
        medicalTerms: response.medicalTerms || [],
        classification: response.classification || null,
        originalText: response.originalText
      }

      messages.value.push(userMessage)

      // 自动发送给AI处理
      await sendToAI(userMessage)

      ElMessage.success('语音转文字完成，AI增强处理完成')
    } else {
      // 移除处理进度消息
      messages.value.pop()
      ElMessage.error(response.error || '语音转文字失败')
    }
  } catch (error) {
    console.error('语音转文字失败:', error)
    // 移除处理进度消息
    if (messages.value.length > 0 && messages.value[messages.value.length - 1].type === 'system') {
      messages.value.pop()
    }
    ElMessage.error('语音转文字失败，请重试')
  } finally {
    isProcessing.value = false
  }
}

const playAudio = () => {
  if (audioUrl.value) {
    const audio = new Audio(audioUrl.value)
    audio.play()
  }
}

const deleteAudio = () => {
  if (audioUrl.value) {
    URL.revokeObjectURL(audioUrl.value)
    audioUrl.value = ''
  }
}

const playTextAsSpeech = async () => {
  if (!inputText.value.trim()) return

  isTTSLoading.value = true

  try {
    const response = await textToSpeech(inputText.value, {
      voice: selectedVoice.value,
      speed: ttsSpeed.value
    })

    if (response) {
      const audioBlob = response
      const audioUrl = URL.createObjectURL(audioBlob)

      // 停止当前播放的音频
      if (currentAudio.value) {
        currentAudio.value.pause()
      }

      currentAudio.value = new Audio(audioUrl)
      currentAudio.value.play()
      isTTSPlaying.value = true

      currentAudio.value.onended = () => {
        isTTSPlaying.value = false
        URL.revokeObjectURL(audioUrl)
      }

      ElMessage.success('开始播放语音')
    }
  } catch (error) {
    console.error('文字转语音失败:', error)
    ElMessage.error('文字转语音失败，请重试')
  } finally {
    isTTSLoading.value = false
  }
}

const stopTTS = () => {
  if (currentAudio.value) {
    currentAudio.value.pause()
    currentAudio.value = null
    isTTSPlaying.value = false
  }
}

const handleTextInput = () => {
  // 文本输入处理
}

const clearText = () => {
  inputText.value = ''
  result.value = null
  enhancementData.value = null
  deleteAudio()
  stopTTS()
}

const clearChatHistory = () => {
  chatHistory.value = []
  console.log('聊天记录已清空')
}

const addTestChatItem = () => {
  const testItem = {
    text: '这是一条测试聊天记录',
    confidence: 0.95,
    timestamp: new Date(),
    type: 'test'
  }
  chatHistory.value.push(testItem)
  console.log('测试聊天记录已添加:', testItem)
  console.log('当前聊天记录数量:', chatHistory.value.length)
}

const sendTextMessage = async () => {
  if (!inputText.value.trim() || isProcessing.value) return

  const userMessage = {
    type: 'user',
    text: inputText.value,
    timestamp: new Date()
  }

  messages.value.push(userMessage)
  const currentText = inputText.value
  inputText.value = ''

  await sendToAI(userMessage)
}

const sendToAI = async (userMessage) => {
  isProcessing.value = true

  // 添加AI消息占位符
  const aiMessage = {
    type: 'ai',
    text: '正在处理您的请求...',
    timestamp: new Date(),
    progress: {
      percentage: 0,
      status: '',
      text: '正在分析语音内容...'
    },
    serverLogs: []
  }

  messages.value.push(aiMessage)
  scrollToBottom()

  try {
    const response = await sendVoiceToPRD({
      text: userMessage.text,
      audioContext: {
        timestamp: userMessage.timestamp.toISOString(),
        userAgent: navigator.userAgent,
        recordingDuration: recordingTime.value
      },
      userContext: {
        currentProject: getCurrentProjectContext(),
        userPreferences: getUserPreferences()
      }
    })

    if (response.success) {
      // 更新AI消息
      aiMessage.text = response.message || '处理完成'
      aiMessage.progress = {
        percentage: 100,
        status: 'success',
        text: '处理完成'
      }
      aiMessage.serverLogs = [
        {
          timestamp: new Date(),
          level: 'info',
          message: '语音识别增强完成'
        },
        {
          timestamp: new Date(),
          level: 'info',
          message: `置信度: ${(response.speechEnhancement.confidence * 100).toFixed(1)}%`
        },
        {
          timestamp: new Date(),
          level: 'info',
          message: `匹配项目: ${response.classification.matchedProject}`
        },
        {
          timestamp: new Date(),
          level: 'info',
          message: `匹配度: ${(response.classification.confidence * 100).toFixed(1)}%`
        }
      ]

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
    } else {
      aiMessage.text = response.error || '处理失败'
      aiMessage.progress = {
        percentage: 0,
        status: 'exception',
        text: '处理失败'
      }
      aiMessage.serverLogs = [
        {
          timestamp: new Date(),
          level: 'error',
          message: response.error || '处理失败'
        }
      ]

      ElMessage.error(response.error || '处理失败')
    }
  } catch (error) {
    console.error('发送失败:', error)
    aiMessage.text = '网络错误，请检查连接后重试'
    aiMessage.progress = {
      percentage: 0,
      status: 'exception',
      text: '网络错误'
    }
    aiMessage.serverLogs = [
      {
        timestamp: new Date(),
        level: 'error',
        message: '网络错误，请检查连接后重试'
      }
    ]

    ElMessage.error('网络错误，请检查连接后重试')
  } finally {
    isProcessing.value = false
    scrollToBottom()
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

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

const formatChatTime = (timestamp) => {
  const date = new Date(timestamp)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

// 获取处理阶段名称
const getStageName = (stage) => {
  const stageNames = {
    'original': '原始识别',
    'basic': '基础纠错',
    'medical': '医疗术语优化',
    'context': '上下文优化',
    'validated': '语义验证'
  }
  return stageNames[stage] || stage
}

// 获取分类类型
const getClassificationType = (confidence) => {
  if (confidence >= 0.8) return 'success'
  if (confidence >= 0.6) return 'warning'
  return 'info'
}

const selectChatItem = (item) => {
  inputText.value = item.text
  sidebarVisible.value = false
}

const scrollToBottom = () => {
  nextTick(() => {
    if (chatMessagesRef.value) {
      chatMessagesRef.value.scrollTop = chatMessagesRef.value.scrollHeight
    }
  })
}

const formatLogTime = (timestamp) => {
  const date = new Date(timestamp)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}
</script>

<style scoped>
.chat-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.chat-container {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  max-width: 1200px;
  width: 100%;
  height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-header {
  padding: 20px 24px;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f8f9fa;
}

.header-left {
  flex: 1;
}

.chat-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin: 0 0 4px 0;
}

.chat-subtitle {
  font-size: 14px;
  color: #666;
  margin: 0;
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  background: #f8f9fa;
}

.welcome-message {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
}

.welcome-content h2 {
  color: #333;
  margin-bottom: 16px;
}

.welcome-content p {
  color: #666;
  margin-bottom: 32px;
  font-size: 16px;
}

.welcome-features {
  display: flex;
  gap: 32px;
  justify-content: center;
  flex-wrap: wrap;
}

.feature-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #666;
}

.feature-item .el-icon {
  font-size: 24px;
  color: #409eff;
}

.message-item {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  animation: fadeIn 0.3s ease-in;
}

.message-item.user {
  flex-direction: row-reverse;
}

.message-avatar {
  flex-shrink: 0;
}

.message-content {
  flex: 1;
  max-width: 70%;
}

.message-item.user .message-content {
  text-align: right;
}

.message-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #999;
}

.message-item.user .message-header {
  justify-content: flex-end;
}

.message-sender {
  font-weight: 600;
  color: #333;
}

.message-text {
  background: white;
  padding: 12px 16px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  word-wrap: break-word;
}

.message-item.user .message-text {
  background: #409eff;
  color: white;
}

.audio-message {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.message-audio {
  width: 100%;
  height: 40px;
}

.audio-transcription {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #666;
}

.message-progress {
  margin-top: 12px;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 8px;
}

.progress-text {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #666;
}

/* AI处理过程样式 */
.ai-processing {
  margin-top: 16px;
  padding: 16px;
  background: linear-gradient(135deg, #f0f8ff 0%, #e6f3ff 100%);
  border-radius: 12px;
  border: 1px solid #d1ecf1;
}

.processing-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-weight: 600;
  color: #0c5460;
}

.processing-stages {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.processing-stage {
  padding: 12px;
  background: white;
  border-radius: 8px;
  border-left: 4px solid #28a745;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.stage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.stage-name {
  font-weight: 600;
  color: #155724;
  font-size: 14px;
}

.stage-icon {
  color: #28a745;
  font-size: 16px;
}

.stage-text {
  font-size: 13px;
  color: #495057;
  line-height: 1.5;
  background: #f8f9fa;
  padding: 8px;
  border-radius: 4px;
  border-left: 3px solid #28a745;
}

/* 医疗术语样式 */
.medical-terms {
  margin-top: 16px;
  padding: 16px;
  background: linear-gradient(135deg, #f0fff4 0%, #e6ffed 100%);
  border-radius: 12px;
  border: 1px solid #c3e6cb;
}

.terms-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-weight: 600;
  color: #155724;
}

.terms-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* 项目分类样式 */
.classification {
  margin-top: 16px;
  padding: 16px;
  background: linear-gradient(135deg, #fff8f0 0%, #ffe6d1 100%);
  border-radius: 12px;
  border: 1px solid #f5c6cb;
}

.classification-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-weight: 600;
  color: #856404;
}

.classification-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.confidence {
  font-size: 13px;
  color: #856404;
  font-weight: 500;
}

.server-logs {
  margin-top: 12px;
  border-top: 1px solid #eee;
  padding-top: 12px;
}

.logs-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #666;
  font-weight: 600;
}

.logs-content {
  background: #f8f9fa;
  border-radius: 6px;
  padding: 8px;
  max-height: 120px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  gap: 8px;
  font-size: 11px;
  margin-bottom: 4px;
  padding: 2px 4px;
  border-radius: 3px;
}

.log-item.info {
  background: #e1f3d8;
  color: #67c23a;
}

.log-item.error {
  background: #fef0f0;
  color: #f56c6c;
}

.log-item.warning {
  background: #fdf6ec;
  color: #e6a23c;
}

.log-time {
  font-weight: 600;
  min-width: 60px;
}

.chat-input-area {
  padding: 20px 24px;
  border-top: 1px solid #eee;
  background: white;
}

.input-container {
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

.input-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.recording-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 8px 12px;
  background: #fef0f0;
  border-radius: 6px;
  color: #f56c6c;
  font-size: 14px;
}

.recording-icon {
  animation: pulse 1s infinite;
}

.sidebar-content {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #eee;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 16px;
  color: #333;
}

.sidebar-chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}

.sidebar-chat-item {
  padding: 12px;
  margin-bottom: 8px;
  background: #f8f9fa;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.sidebar-chat-item:hover {
  background: #e9ecef;
}

.sidebar-chat-item .chat-time {
  font-size: 11px;
  color: #999;
  margin-bottom: 4px;
}

.sidebar-chat-item .chat-content {
  margin: 0;
}

.sidebar-chat-item .chat-text {
  font-size: 13px;
  color: #333;
  line-height: 1.4;
  margin-bottom: 4px;
}

.sidebar-chat-item .chat-confidence {
  font-size: 11px;
  color: #666;
}

.chat-empty {
  text-align: center;
  padding: 40px 20px;
  color: #999;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse {

  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.5;
  }
}

@media (max-width: 768px) {
  .chat-container {
    height: 90vh;
  }

  .chat-header {
    padding: 16px;
  }

  .chat-title {
    font-size: 20px;
  }

  .chat-messages {
    padding: 16px;
  }

  .message-content {
    max-width: 85%;
  }

  .chat-input-area {
    padding: 16px;
  }

  .input-container {
    flex-direction: column;
    align-items: stretch;
  }

  .input-actions {
    justify-content: center;
  }
}
</style>