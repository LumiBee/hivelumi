import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authAPI } from '@/api/auth'
import { userAPI } from '@/api/user'
import {
  getSafeUserFromStorage,
  setSafeUserToStorage,
  clearSafeUserStorage,
  debugId
} from '@/utils/bigint-helper'
import tokenManager from '@/utils/token-manager'

// 本地存储键名
const AUTH_USER_KEY = 'hive_auth_user'

export const useAuthStore = defineStore('auth', () => {
  // 尝试从本地存储中恢复用户信息，使用安全的JSON解析
  const storedUser = getSafeUserFromStorage(AUTH_USER_KEY)

  // 状态
  const user = ref(storedUser)
  const isLoading = ref(false)
  const error = ref(null)

  // 计算属性
  const isAuthenticated = computed(() => !!user.value)
  const userName = computed(() => user.value?.name || '')
  const userAvatar = computed(() => user.value?.avatarUrl || '')

  // 使用Session认证，通过Cookie自动管理认证状态

  // 方法
  const setUser = (userData, remember = sessionStorage.getItem('temp_session') !== 'true') => {
    if (userData && userData.id) {
      debugId(userData.id, '用户ID');
    }

    // 不将敏感 token 字段写入通用用户信息存储，令牌统一由 tokenManager 管理
    const sanitizedUser = userData ? (({ token: _t, ...rest }) => rest)(userData) : null;
    user.value = sanitizedUser
    error.value = null

    if (sanitizedUser) {
      setSafeUserToStorage(sanitizedUser, AUTH_USER_KEY, remember)
    } else {
      clearSafeUserStorage(AUTH_USER_KEY)
    }
  }

  const setError = (errorMessage) => {
    error.value = errorMessage
  }

  const clearError = () => {
    error.value = null
  }

  const setLoading = (loading) => {
    isLoading.value = loading
  }

  // 使用Session认证，通过Cookie自动管理认证状态
  // Session认证由后端自动管理，前端只需要保持用户状态即可

  // 检查认证状态（同步校验 token 有效性）
  const checkAuthStatus = async () => {
    if (isLoading.value) {
      return user.value !== null
    }

    try {
      setLoading(true)
      clearError()

      const token = tokenManager.getToken()
      if (!token) {
        if (user.value) {
          setUser(null)
        }
        return false
      }

      const expiry = tokenManager.getTokenExpiry(token)
      if (expiry && expiry <= Date.now()) {
        tokenManager.removeToken()
        setUser(null)
        return false
      }

      return user.value !== null
    } catch (err) {
      console.error('检查认证状态失败:', err)
      tokenManager.removeToken()
      setUser(null)
      return false
    } finally {
      setLoading(false)
    }
  }

  // 登录
  const login = async (credentials) => {
    try {
      setLoading(true)
      clearError()

      // 创建登录数据对象，使用与后端匹配的参数名称
      const loginData = {
        account: credentials.account, // 这里使用account，与SecurityConfig中配置的usernameParameter一致
        password: credentials.password,
        'remember-me': credentials.rememberMe ? 'on' : ''
      }

      try {
        // 尝试登录
        const response = await authAPI.login(loginData)

        // 检查响应
        if (response && response.success) {

          // 清除认证检查标记，确保下次可以正常检查
          sessionStorage.removeItem('authChecked')

          // 直接使用响应中的用户信息
          if (response.user) {
            const remember = Boolean(credentials.rememberMe)

            if (response.token) {
              tokenManager.setToken(response.token, remember)
            }

            if (!remember) {
              sessionStorage.setItem('temp_session', 'true')
            } else {
              sessionStorage.removeItem('temp_session')
            }

            setUser(response.user, remember)

            return true
          } else {
            console.error('登录成功但未返回用户信息')
            setError('登录成功但未返回用户信息')
            return false
          }
        } else {
          console.error('登录请求失败:', response)
          setError(response?.message || '登录失败，请稍后重试')
          return false
        }
      } catch (loginErr) {
        console.error('登录请求失败:', loginErr)

        if (loginErr.status === 401) {
          setError('用户名或密码错误')
        } else {
          setError(loginErr.message || '登录失败，请稍后重试')
        }
        return false
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || '登录失败，请检查用户名和密码'
      setError(errorMsg)
      return false
    } finally {
      setLoading(false)
    }
  }

  // 注册
  const register = async (signupData) => {
    try {
      setLoading(true)
      clearError()

      // 使用API模块中的register方法
      const response = await authAPI.register({
        username: signupData.username,
        email: signupData.email,
        password: signupData.password,
        confirmPassword: signupData.confirmPassword
      })


      if (response && response.success) {
        return true
      } else {
        // 处理后端返回的特定错误
        if (response && response.errors) {
          // 将所有错误信息保存，以便前端可以显示在对应字段下方
          const fieldErrors = {}

          if (response.errors.username) {
            fieldErrors.username = response.errors.username
            setError('用户名: ' + response.errors.username)
          }
          if (response.errors.email) {
            fieldErrors.email = response.errors.email
            setError('邮箱: ' + response.errors.email)
          }
          if (response.errors.password) {
            fieldErrors.password = response.errors.password
            setError('密码: ' + response.errors.password)
          }
          if (response.errors.confirmPassword) {
            fieldErrors.confirmPassword = response.errors.confirmPassword
            setError('确认密码: ' + response.errors.confirmPassword)
          }

          // 如果有任何字段错误，返回这些错误
          if (Object.keys(fieldErrors).length > 0) {
            return { success: false, fieldErrors }
          } else {
            setError(response.message || '注册失败，请稍后重试')
          }
        } else {
          setError(response?.message || '注册失败，请稍后重试')
        }
        return false
      }
    } catch (err) {
      console.error('注册错误:', err)

      // 检查是否有响应数据
      if (err.data && err.data.errors) {
        const fieldErrors = {}

        if (err.data.errors.username) {
          fieldErrors.username = err.data.errors.username
        }
        if (err.data.errors.email) {
          fieldErrors.email = err.data.errors.email
        }

        if (Object.keys(fieldErrors).length > 0) {
          return { success: false, fieldErrors }
        }
      }

      const errorMsg = err.message || '注册失败，请稍后重试'
      setError(errorMsg)
      return false
    } finally {
      setLoading(false)
    }
  }

  // 登出
  const logout = async () => {
    try {
      setLoading(true)
      await authAPI.logout()
    } catch (err) {
      console.error('登出失败:', err)
    } finally {
      setUser(null);
      tokenManager.removeToken();
      sessionStorage.removeItem('authChecked');
      sessionStorage.removeItem('temp_session');
      setLoading(false);
    }
  }

  const fetchUser = async () => {
    try {
      const username = user.value?.name
      if (!username) {
        const recovered = tokenManager.extractUserFromToken(tokenManager.getToken())
        if (recovered) {
          setUser(recovered)
          return recovered
        }
        return null
      }
      const response = await userAPI.getProfile(username, 1, 1)
      const profile = response?.user || response?.data?.user || response?.data
      if (profile) {
        setUser({ ...user.value, ...profile })
      }
      return user.value
    } catch (error) {
      const status = error?.status ?? error?.response?.status
      if (status === 401) {
        await logout()
      }
      throw error
    }
  }

  // 更新用户信息
  const updateUserProfile = async (profileData) => {
    try {
      setLoading(true)
      clearError()

      // 直接更新本地用户信息，不调用API
      if (user.value) {
        const updatedUser = { ...user.value, ...profileData }
        setUser(updatedUser)
      }
      return true
    } catch (err) {
      const errorMsg = err.response?.data?.message || '更新用户信息失败'
      setError(errorMsg)
      return false
    } finally {
      setLoading(false)
    }
  }

  return {
    // 状态
    user,
    isLoading,
    error,

    // 计算属性
    isAuthenticated,
    userName,
    userAvatar,

    // 方法
    setUser,
    setError,
    clearError,
    setLoading,
    checkAuthStatus,
    login,
    register,
    logout,
    updateUserProfile,
    fetchUser
  }
})
