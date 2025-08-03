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

  // 获取医疗语音增强统计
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
    sendVoiceToPRD,
    getPRDContent,
    clearPRD,
    getMedicalSpeechStats,
    getProcessingHistory,
    setContext,
    classifyRequirement,
    healthCheck
  }
} 