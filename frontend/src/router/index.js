import { createRouter, createWebHistory } from 'vue-router'
import VoiceInput from '@/views/VoiceInput.vue'

const routes = [
  {
    path: '/',
    name: 'VoiceInput',
    component: VoiceInput,
    meta: {
      title: '语音输入'
    }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫 - 设置页面标题
router.beforeEach((to, from, next) => {
  if (to.meta.title) {
    document.title = `${to.meta.title} - N AI 语音语义增强系统`
  }
  next()
})

export default router 