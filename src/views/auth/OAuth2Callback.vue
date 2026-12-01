<template>
    <div class="callback-container">
      <p>正在登录，请稍候...</p>
    </div>
  </template>
  
  <script setup>
  import { onMounted } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useAuthStore } from '@/store/auth'; 
  import tokenManager from '@/utils/token-manager'; 
  
  const route = useRoute();
  const router = useRouter();
  const authStore = useAuthStore();
  
  onMounted(async () => {
    const hashParams = new URLSearchParams(
      route.hash && route.hash.startsWith('#') ? route.hash.slice(1) : ''
    );
    const token = hashParams.get('token') || route.query.token;

    if (token) {
      try {
        // 1. 保存 Token
        tokenManager.setToken(token, true);

        // 2. 解析 JWT 负载，填充用户状态
        const parts = token.split('.');
        if (parts.length === 3) {
          let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          while (base64.length % 4 !== 0) {
            base64 += '=';
          }
          const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
              return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
          }).join(''));

          const payload = JSON.parse(jsonPayload);

          const user = {
            id: payload.userId || payload.sub,
            name: payload.username,
            avatarUrl: payload.avatarUrl || ''
          };

          // 更新 Pinia 状态（不将 token 重复写入 localStorage 用户对象）
          authStore.setUser(user, true);
        } else {
          throw new Error('Invalid Token Format');
        }

        // 3. 使用 replace 跳转，清除 URL 中的回调信息
        router.replace('/profile');

      } catch (err) {
        console.error('OAuth 登录处理失败:', err);
        tokenManager.removeToken();
        authStore.setUser(null);
        router.replace('/login');
      }
    } else {
      router.replace('/login');
    }
  });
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