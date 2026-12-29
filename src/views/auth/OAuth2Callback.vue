<template>
  <div class="callback-container">
    <p>正在登录，请稍候...</p>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import tokenManager from '@/utils/token-manager'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

onMounted(async () => {
  const hashParams = new URLSearchParams(
    route.hash && route.hash.startsWith('#') ? route.hash.slice(1) : ''
  )
  const token = hashParams.get('token') || route.query.token

  if (!token) {
    router.replace('/login')
    return
  }

  const user = tokenManager.extractUserFromToken(token)
  if (!user) {
    tokenManager.removeToken()
    authStore.setUser(null)
    router.replace('/login')
    return
  }

  tokenManager.setToken(token, true)
  authStore.setUser(user, true)
  router.replace('/profile')
})
</script>

<style scoped>
.callback-container {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80vh;
  font-size: 1.2rem;
  color: #666;
}
</style>
