import { ref } from 'vue'
import axios from 'axios'

// 创建axios实例
const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    // 添加时间戳
    config.params = { ...config.params, _t: Date.now() }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data
  },
  (error) => {
    console.error('API请求错误:', error)
    return Promise.reject(error)
  }
)

export function useMedicalSpeechAPI() {
  const loading = ref(false)
  const error = ref(null)

  // 上传音频文件进行语音转文字
  const uploadAudioForTranscription = async (audioBlob, options = {}) => {
    loading.value = true
    error.value = null
    
    try {
      const formData = new FormData()
      const filename = options.audioFilename || 'recording.wav'
      formData.append('audio', audioBlob, filename)
      formData.append('options', JSON.stringify(options))
      
      const response = await api.post('/audio/transcribe', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })
      return response
    } catch (err) {
      error.value = err.message || '语音转文字失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 文字转语音
  const textToSpeech = async (text, options = {}) => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.post('/audio/tts', {
        text,
        options: {
          voice: options.voice || 'zh-CN-XiaoxiaoNeural',
          speed: options.speed || 1.0,
          pitch: options.pitch || 1.0,
          ...options
        }
      }, {
        responseType: 'blob'
      })
      return response
    } catch (err) {
      error.value = err.message || '文字转语音失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 获取可用的语音列表
  const getAvailableVoices = async () => {
    try {
      const response = await api.get('/audio/voices')
      return response
    } catch (err) {
      console.error('获取语音列表失败:', err)
      return { success: false, voices: [] }
    }
  }

  // 发送语音到PRD
  const sendVoiceToPRD = async (data) => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.post('/voice-to-prd', data)
      return response
    } catch (err) {
      error.value = err.message || '请求失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 获取PRD内容
  const getPRDContent = async () => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.get('/prd')
      return response
    } catch (err) {
      error.value = err.message || '获取PRD内容失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 获取任务文件内容（tasks.json）
  // 主接口走 /api (8081)，失败时 fallback 到 prd-monitor (3002)
  const getTasksContent = async () => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.get('/tasks')
      return response
    } catch (err) {
      // 主后端可能未提供 /api/tasks（如未重启），尝试 prd-monitor
      try {
        const base = `${window.location.protocol}//${window.location.hostname}:3002`
        const res = await fetch(`${base}/api/tasks`, { method: 'GET' })
        const data = await res.json()
        if (data?.success !== false) return data
      } catch (_) {}
      error.value = err.message || '获取任务文件失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 清空PRD文档
  const clearPRD = async () => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.delete('/prd')
      return response
    } catch (err) {
      error.value = err.message || '清空PRD文档失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 获取语音语义增强统计
  const getMedicalSpeechStats = async () => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.get('/medical-speech/stats')
      return response
    } catch (err) {
      error.value = err.message || '获取统计信息失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 获取处理历史
  const getProcessingHistory = async () => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.get('/medical-speech/history')
      return response
    } catch (err) {
      error.value = err.message || '获取历史记录失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 设置上下文
  const setContext = async (context) => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.post('/medical-speech/context', { context })
      return response
    } catch (err) {
      error.value = err.message || '设置上下文失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 项目分类
  const classifyRequirement = async (requirement) => {
    loading.value = true
    error.value = null
    
    try {
      const response = await api.post('/classify-requirement', { requirement })
      return response
    } catch (err) {
      error.value = err.message || '项目分类失败'
      throw err
    } finally {
      loading.value = false
    }
  }

  // 健康检查
  const healthCheck = async () => {
    try {
      const response = await api.get('/health')
      return response
    } catch (err) {
      console.error('健康检查失败:', err)
      return { status: 'error', message: err.message }
    }
  }

  return {
    loading,
    error,
    uploadAudioForTranscription,
    textToSpeech,
    getAvailableVoices,
    sendVoiceToPRD,
    getPRDContent,
    getTasksContent,
    clearPRD,
    getMedicalSpeechStats,
    getProcessingHistory,
    setContext,
    classifyRequirement,
    healthCheck
  }
} 