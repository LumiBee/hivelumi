<template>
  <div id="app">
    <!-- 导航栏 -->
    <Navbar />
    
    <!-- 主要内容区域 -->
    <main class="main-content" :style="{ marginTop: isSpecialLayout ? '0' : '67px' }">
      <router-view />
    </main>
    
    <!-- 页脚 - 在特定页面不显示 -->
    <Footer v-if="shouldShowFooter" />
    
    <!-- Toast提示框 -->
    <Toast />
    
    <!-- Vercel Speed Insights - 安全加载版本 -->
    <SafeSpeedInsights />
    
    <!-- Vercel Analytics - 安全加载版本 -->
    <SafeAnalytics />
  </div>
</template>

<script setup>
import { onMounted, computed } from 'vue'
import { useAuthStore } from '@/store/auth'
import { useRoute } from 'vue-router'
import Navbar from '@/components/layout/Navbar.vue'
import Footer from '@/components/layout/Footer.vue'
import Toast from '@/components/Toast.vue'
import SafeSpeedInsights from '@/components/SafeSpeedInsights.vue'
import SafeAnalytics from '@/components/SafeAnalytics.vue'

const authStore = useAuthStore()
const route = useRoute()

// 判断当前是否为特殊布局页面（如文章页、发布页、登录注册页）
const isSpecialLayout = computed(() => {
  return route.path.startsWith('/article/') || 
         route.path === '/publish' || 
         route.path === '/login' || 
         route.path === '/signup';
});

// Footer 显示逻辑：沉浸式工作台与登录注册页不显示
const shouldShowFooter = computed(() => {
  const noFooterRoutes = ['/publish', '/ai-chat', '/messages', '/login', '/signup'];
  return !noFooterRoutes.includes(route.path);
});





onMounted(async () => {
  try {
    // 临时会话由 sessionStorage 生命周期自然管理（关闭标签页自动失效），不在切换标签页时误清登录态
    if (!authStore.isAuthenticated) {
      await authStore.checkAuthStatus()
    }
  } catch (error) {
    console.error('检查认证状态失败:', error)
  }
})


</script>

<style>
#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: transparent;
}

.main-content {
  flex: 1;
  padding-top: 0; /* 移除顶部间距，让轮播图紧贴导航栏 */
  background: transparent;
}

/* 全局样式重置 */
* {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  overflow-x: hidden; /* Prevent horizontal scroll globally */
  width: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Segoe UI', 'Roboto',
    'Helvetica Neue', sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #1d1d1f;
  background-color: #eef2f8;
  background-image:
    radial-gradient(62% 52% at 10% 12%, rgba(246, 185, 59, 0.3) 0%, transparent 65%),
    radial-gradient(56% 52% at 88% 16%, rgba(96, 165, 250, 0.28) 0%, transparent 65%),
    radial-gradient(54% 52% at 76% 88%, rgba(251, 146, 60, 0.2) 0%, transparent 65%),
    radial-gradient(48% 45% at 18% 86%, rgba(56, 189, 248, 0.18) 0%, transparent 65%),
    linear-gradient(160deg, #f6f8fc 0%, #eef2f8 55%, #f5f2eb 100%);
  background-attachment: fixed;
  background-repeat: no-repeat;
}

/* 链接样式 */
a {
  color: #f6d55c;
  text-decoration: none;
}

a:hover {
  color: #e8ca0f;
  text-decoration: none;
}

/* 按钮样式优化 */
.btn-warning {
  background: linear-gradient(135deg, #f6d55c 0%, #e8ca0f 100%);
  border: none;
  font-weight: 600;
}

.btn-warning:hover {
  background: linear-gradient(135deg, #e8ca0f 0%, #d4af37 100%);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(232, 202, 15, 0.3);
}

/* 卡片样式 */
.card {
  border: none;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.card:hover {
  transform: translateY(-5px);
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
}

/* 响应式容器 */
.container-fluid {
  max-width: 1400px;
  margin: 0 auto;
}

/* 滚动条样式 */
::-webkit-scrollbar {
  width: 8px;
}

::-webkit-scrollbar-track {
  background: #f1f1f1;
}

::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
