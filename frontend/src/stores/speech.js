import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useSpeechStore = defineStore('speech', () => {
  // 状态
  const history = ref([])
  const currentContext = ref(null)
  const userPreferences = ref({
    language: 'zh-CN',
    domain: 'medical',
    enhanceSpeech: true
  })

  // 计算属性
  const historyCount = computed(() => history.value.length)
  
  const averageConfidence = computed(() => {
    if (history.value.length === 0) return 0
    const total = history.value.reduce((sum, item) => sum + item.confidence, 0)
    return total / history.value.length
  })

  const recentHistory = computed(() => {
    return history.value.slice(-10).reverse()
  })

  const projectStats = computed(() => {
    const stats = {}
    history.value.forEach(item => {
      const projectName = item.classification?.matchedProject || '未知项目'
      if (!stats[projectName]) {
        stats[projectName] = { count: 0, totalConfidence: 0 }
      }
      stats[projectName].count++
      stats[projectName].totalConfidence += item.confidence
    })
    
    // 计算平均置信度
    Object.keys(stats).forEach(project => {
      stats[project].averageConfidence = stats[project].totalConfidence / stats[project].count
    })
    
    return stats
  })

  // 方法
  const addHistoryItem = (item) => {
    history.value.push({
      ...item,
      id: item.id || Date.now(),
      timestamp: item.timestamp || new Date()
    })
    
    // 保持最多100条记录
    if (history.value.length > 100) {
      history.value = history.value.slice(-100)
    }
  }

  const removeHistoryItem = (id) => {
    const index = history.value.findIndex(item => item.id === id)
    if (index > -1) {
      history.value.splice(index, 1)
    }
  }

  const clearHistory = () => {
    history.value = []
  }

  const setCurrentContext = (context) => {
    currentContext.value = context
  }

  const updateUserPreferences = (preferences) => {
    userPreferences.value = { ...userPreferences.value, ...preferences }
  }

  const getHistoryByProject = (projectName) => {
    return history.value.filter(item => 
      item.classification?.matchedProject === projectName
    )
  }

  const getHistoryByDateRange = (startDate, endDate) => {
    return history.value.filter(item => {
      const itemDate = new Date(item.timestamp)
      return itemDate >= startDate && itemDate <= endDate
    })
  }

  const exportHistory = () => {
    return JSON.stringify(history.value, null, 2)
  }

  const importHistory = (data) => {
    try {
      const parsed = JSON.parse(data)
      if (Array.isArray(parsed)) {
        history.value = parsed
        return true
      }
      return false
    } catch (error) {
      console.error('导入历史记录失败:', error)
      return false
    }
  }

  return {
    // 状态
    history,
    currentContext,
    userPreferences,
    
    // 计算属性
    historyCount,
    averageConfidence,
    recentHistory,
    projectStats,
    
    // 方法
    addHistoryItem,
    removeHistoryItem,
    clearHistory,
    setCurrentContext,
    updateUserPreferences,
    getHistoryByProject,
    getHistoryByDateRange,
    exportHistory,
    importHistory
  }
}) 