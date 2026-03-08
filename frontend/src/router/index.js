import { createRouter, createWebHistory } from 'vue-router'
import VoiceInput from '@/views/VoiceInput.vue'

const routes = [
  {
    path: '/',
    name: 'VoiceInput',
    component: VoiceInput,
    meta: { title: '语音输入' }
  },
  {
    path: '/history',
    name: 'History',
    component: () => import('@/views/History.vue'),
    meta: { title: '历史记录' }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/Settings.vue'),
    meta: { title: '系统设置' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫 - 设置页面标题
router.beforeEach((to, from, next) => {
  if (to.meta.title) {
    document.title = 'N AI: Agentic AI Coding'
  }
  next()
})

export default router 