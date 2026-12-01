import axios from 'axios'
import { useAuthStore } from '@/store/auth'
import { clearSafeUserStorage } from '@/utils/bigint-helper'
import tokenManager from '@/utils/token-manager'

let isHandling401 = false

// 获取API基础URL（带混合内容防护）
const getApiBaseUrl = () => {
  let envApiUrl = import.meta.env.VITE_API_URL

  // 规范化：若存在环境变量，统一补齐 /api 并在 HTTPS 页面上强制 https 协议
  if (envApiUrl) {
    // 补 /api
    if (!envApiUrl.includes('/api')) {
      envApiUrl = `${envApiUrl.replace(/\/$/, '')}/api`
    }

    // 如果当前页面是 https，且 env 是 http，则自动升级为 https，避免 Mixed Content
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && envApiUrl.startsWith('http://')) {
      envApiUrl = envApiUrl.replace('http://', 'https://')
    }

    return envApiUrl
  }

  // 开发环境默认：使用相对路径，让vite代理处理，避免CORS
  if (import.meta.env.DEV) {
    return '/api'
  }

  // Preview模式：使用相对路径，让vite代理处理
  if (import.meta.env.MODE === 'preview') {
    return '/api'
  }

  // 生产环境：使用当前域名下的API路径，避免CORS问题
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol
    const hostname = window.location.hostname
    const port = window.location.port ? `:${window.location.port}` : ''
    return `${protocol}//${hostname}${port}/api`
  }

  // 备用方案：使用默认域名
  return 'https://api.hivelumi.com/api'
}

// 创建axios实例
const request = axios.create({
  baseURL: getApiBaseUrl(), // 后端API地址（已包含/api前缀）
  timeout: 600000, // 请求超时时间增加到10分钟（AI生成长内容需要更长时间）
  // 同时兼容 Bearer Token 与 Cookie Session（生产环境常见跨子域部署）
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json;charset=UTF-8',
    'Accept': 'application/json'
  },
  // 添加重试配置
  retry: 3, // 重试次数
  retryDelay: 1000 // 重试间隔（毫秒）
})

// 统一请求拦截器：从 tokenManager 读取当前会话或持久化 JWT
request.interceptors.request.use(
  config => {
    const token = tokenManager.getToken()

    if (token) {
      config.headers = config.headers || {}
      config.headers['Authorization'] = `Bearer ${token}`
    }

    return config
  },
  error => {
    console.error('请求错误：', error)
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  response => {
    // 直接返回响应数据，不做额外处理
    return response.data
  },
  async error => {
    console.error('响应错误：', error)

    const config = error.config
    const statusCode = error.response?.status
    const method = (config?.method || 'get').toUpperCase()
    const isIdempotent = ['GET', 'HEAD', 'OPTIONS'].includes(method)

    // 仅对幂等请求的网络错误或 5xx 临时错误进行重试，避免 POST/PUT/DELETE 重复提交，也绝不重试 4xx
    const isRetryable = isIdempotent && (!statusCode || statusCode >= 500)
    if (isRetryable && config && config.retry) {
      config._retryCount = config._retryCount || 0
      if (config._retryCount < config.retry) {
        config._retryCount++
        console.log(`请求重试中 (${config._retryCount}/${config.retry}): ${config.url}`)
        await new Promise(resolve => setTimeout(resolve, config.retryDelay || 1000))
        return request(config)
      }
    }

    if (error.response) {
      const { status, data } = error.response

      switch (status) {
        case 400:
          console.error('请求参数错误：', data)
          break
        case 401:
          // 未登录或认证过期
          console.error('认证失败：', data)

          // 对于登录请求，我们不重定向，而是在页面上显示错误信息
          if (error.config?.url?.includes('/login')) {
            return Promise.reject({
              status,
              message: '用户名或密码错误',
              data
            })
          }

          // 并发 401 防重入锁，避免重复登出和重复跳转
          if (!isHandling401) {
            isHandling401 = true
            try {
              const authStore = useAuthStore()

              if (authStore.isAuthenticated || tokenManager.getToken()) {
                console.warn('检测到 token 过期，正在清除用户状态...')

                if (window.$toast) {
                  window.$toast.warning('登录已过期，请重新登录')
                }

                await authStore.logout()

                setTimeout(async () => {
                  try {
                    const { default: appRouter } = await import('@/router')
                    const currentPath = appRouter.currentRoute.value.fullPath
                    if (currentPath !== '/login') {
                      await appRouter.push({
                        path: '/login',
                        query: currentPath !== '/' ? { redirect: currentPath } : {}
                      })
                    }
                  } catch (navErr) {
                    window.location.href = '/login'
                  } finally {
                    isHandling401 = false
                  }
                }, 1500)
              } else {
                isHandling401 = false
              }
            } catch (logoutError) {
              console.error('清除用户信息失败:', logoutError)
              clearSafeUserStorage()
              tokenManager.removeToken()
              setTimeout(() => {
                isHandling401 = false
                window.location.href = '/login'
              }, 1500)
            }
          }
          break
        case 403:
          console.error('权限不足：', data)
          break
        case 404:
          console.error('请求的资源不存在：', data)
          break
        case 500:
          console.error('服务器内部错误：', data)
          break
        default:
          console.error(`HTTP错误 ${status}：`, data)
      }

      // 返回格式化的错误信息
      return Promise.reject({
        status,
        message: data?.message || `HTTP错误 ${status}`,
        data
      })
    } else if (error.request) {
      // 网络错误
      console.error('网络错误：', error.message)
      return Promise.reject({
        status: 0,
        message: '网络连接失败，请检查您的网络',
        data: null
      })
    } else {
      // 其他错误
      console.error('未知错误：', error.message)
      return Promise.reject({
        status: -1,
        message: error.message || '未知错误',
        data: null
      })
    }
  }
)

export default request
