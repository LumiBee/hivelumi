import request from './config'
import tokenManager from '@/utils/token-manager'

// AI API模块
export const aiAPI = {
  // 生成文章摘要
  generateSummary: async (textContent, maxLength = 100) => {
    try {
      console.log('开始调用AI摘要接口，内容长度:', textContent.length)

      // 使用配置好的axios实例，而不是原生fetch
      const response = await request({
        url: '/ai/generate-summary-deepseek',
        method: 'post',
        data: {
          textContent,
          maxLength
        }
      })

      console.log('AI摘要接口响应数据:', response)

      // 检查响应格式
      if (response && response.summary) {
        return { summary: response.summary }
      } else {
        throw new Error('响应格式异常，缺少summary字段')
      }
    } catch (error) {
      console.error('AI生成摘要失败:', error)
      throw error
    }
  },

  // Java指导同步对话
  javaGuiderSync: async (message, conversationId) => {
    try {
      const response = await request({
        url: '/ai/java_guider/chat/sync',
        method: 'get',
        params: {
          message,
          conversationId
        }
      })
      return response
    } catch (error) {
      console.error('Java指导同步对话失败:', error)
      throw error
    }
  },

  // Java指导异步对话
  javaGuiderAsync: async (message, conversationId) => {
    try {
      const token = tokenManager.getToken()
      const headers = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch(`/api/ai/java_guider/chat/async?message=${encodeURIComponent(message)}&conversationId=${conversationId}`, {
        method: 'GET',
        headers: headers,
        credentials: 'include'
      })
      if (!response.ok) {
        throw new Error('API调用失败')
      }
      return response
    } catch (error) {
      console.error('Java指导异步对话失败:', error)
      throw error
    }
  },

  // Java指导SSE对话
  javaGuiderSSE: async (message, conversationId) => {
    try {
      // 使用统一的API基础URL配置
      const baseURL = request.defaults.baseURL
      const url = `${baseURL}/ai/java_guider/chat/sse/emitter?message=${encodeURIComponent(message)}&conversationId=${conversationId}`

      const token = tokenManager.getToken()
      const headers = {
        'Content-Type': 'application/json'
      }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch(url, {
        method: 'GET',
        headers: headers,
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error(`API调用失败: ${response.status}`)
      }
      return response
    } catch (error) {
      console.error('Java指导SSE对话失败:', error)
      throw error
    }
  },

  // Manus对话（支持会话 ID 与 AbortSignal 防止切换助手时流式串台）
  manusChat: async (message, conversationId, signal) => {
    try {
      const baseURL = request.defaults.baseURL
      let url = `${baseURL}/ai/manus/chat?message=${encodeURIComponent(message)}`
      if (conversationId) {
        url += `&conversationId=${encodeURIComponent(conversationId)}`
      }

      const token = tokenManager.getToken()
      const headers = {
        'Accept': 'text/event-stream',
        'Cache-Control': 'no-cache'
      }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch(url, {
        method: 'GET',
        headers: headers,
        credentials: 'include',
        signal
      })

      if (!response.ok) {
        throw new Error(`API调用失败: ${response.status}`)
      }
      return response
    } catch (error) {
      if (error?.name !== 'AbortError') {
        console.error('Manus对话失败:', error)
      }
      throw error
    }
  },

  // RAG知识库文档上传
  uploadRagDocument: async (file) => {
    try {
      const formData = new FormData()
      formData.append('file', file)

      const token = tokenManager.getToken()
      const headers = {}
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }

      // 使用原生的 fetch 来避免 Axios 全局拦截器导致的 Content-Type 被覆写问题
      const baseURL = request.defaults.baseURL || '/api'
      const response = await fetch(`${baseURL}/ai/rag/upload`, {
        method: 'POST',
        body: formData,
        headers: headers,
        credentials: 'include'
      })

      const contentType = response.headers.get('content-type') || ''
      const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text()

      if (!response.ok) {
        const msg = typeof payload === 'object' ? (payload.message || JSON.stringify(payload)) : payload
        const err = new Error(msg || `HTTP ${response.status}`)
        err.status = response.status
        throw err
      }

      return payload
    } catch (error) {
      console.error('RAG知识库文档上传失败:', error)
      throw error
    }
  },

  // 获取当前用户的 RAG 知识库文档列表
  getRagDocuments: async () => {
    const response = await request({
      url: '/ai/rag/documents',
      method: 'get'
    })
    return Array.isArray(response) ? response : (response?.data || [])
  },

  // 删除指定 RAG 知识库文档及其向量切片
  deleteRagDocument: async (docId) => {
    return request({
      url: `/ai/rag/documents/${docId}`,
      method: 'delete'
    })
  },

  // 一键同步当前用户已发布的站内文章到 RAG 知识库
  syncArticlesToRag: async () => {
    return request({
      url: '/ai/rag/sync-articles',
      method: 'post'
    })
  },

  // 导入内置物联网研发基准语料到个人 RAG 知识库
  seedRagIotCorpus: async () => {
    return request({
      url: '/ai/rag/seed-iot-corpus',
      method: 'post'
    })
  },

  // 获取用户的 RAG 历史会话列表
  getRagConversations: async (assistantType = 'rag', limit = 20) => {
    const response = await request({
      url: '/ai/rag/conversations',
      method: 'get',
      params: { assistantType, limit }
    })
    return Array.isArray(response) ? response : (response?.data || [])
  },

  // 获取指定 RAG 会话的消息记录
  getRagConversationMessages: async (conversationId, assistantType) => {
    const response = await request({
      url: `/ai/rag/conversations/${encodeURIComponent(conversationId)}/messages`,
      method: 'get',
      params: assistantType ? { assistantType } : undefined
    })
    return Array.isArray(response) ? response : (response?.data || [])
  },

  // 删除指定 RAG 会话
  deleteRagConversation: async (conversationId, assistantType) => {
    return request({
      url: `/ai/rag/conversations/${encodeURIComponent(conversationId)}`,
      method: 'delete',
      params: assistantType ? { assistantType } : undefined
    })
  },

  // 执行 RAG 多策略消融与端到端生成评测（同步）
  evaluateRag: async ({ modes = ['bm25', 'naive', 'hybrid', 'rerank', 'advanced'], topK = 5, includeGenerationEval = false, generationSampleLimit = 4 } = {}) => {
    return request({
      url: '/ai/rag/evaluate',
      method: 'post',
      data: { modes, topK, includeGenerationEval, generationSampleLimit },
      timeout: 180000
    })
  },

  // 异步发起 RAG 消融评测任务
  startAsyncRagEvaluation: async ({ modes = ['bm25', 'naive', 'hybrid', 'rerank', 'advanced'], topK = 5, includeGenerationEval = false, generationSampleLimit = 6 } = {}) => {
    return request({
      url: '/ai/rag/evaluate/async',
      method: 'post',
      data: { modes, topK, includeGenerationEval, generationSampleLimit }
    })
  },

  // 轮询异步评测任务状态与结果
  getRagEvaluationJob: async (jobId) => {
    return request({
      url: `/ai/rag/evaluate/jobs/${encodeURIComponent(jobId)}`,
      method: 'get'
    })
  },

  // 查询当前用户的轻量知识图谱摘要
  getRagGraph: async (limit = 60) => {
    return request({
      url: '/ai/rag/graph',
      method: 'get',
      params: { limit }
    })
  },

  // 重建当前用户的轻量知识图谱
  rebuildRagGraph: async () => {
    return request({
      url: '/ai/rag/graph/rebuild',
      method: 'post'
    })
  },

  // 查询当前用户的近期点踩 Bad Case 列表
  getRagBadCases: async (limit = 20) => {
    const response = await request({
      url: '/ai/rag/feedback/bad-cases',
      method: 'get',
      params: { limit }
    })
    return Array.isArray(response) ? response : (response?.data || [])
  },

  // 查询 RAG 运行时 LLMOps 观测摘要
  getRagMetrics: async () => {
    return request({
      url: '/ai/rag/metrics',
      method: 'get'
    })
  },

  // 提交 RAG 回答满意度反馈
  submitRagFeedback: async ({ conversationId, messageIndex, rating, comment = '', query = '', answer = '', citations = null }) => {
    return request({
      url: '/ai/rag/feedback',
      method: 'post',
      data: { conversationId, messageIndex, rating, comment, query, answer, citations }
    })
  }
}
