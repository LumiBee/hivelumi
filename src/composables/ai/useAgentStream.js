import request from '@/api/config'
import tokenManager from '@/utils/token-manager'
import { streamSse } from '@/utils/sse-client'

export function useAgentStream() {
  let controller = null

  const cancel = () => {
    if (controller) {
      controller.abort()
      controller = null
    }
  }

  const sendStream = async ({ endpoint, message, conversationId, onEvent, onDelta, onError }) => {
    cancel()
    controller = new AbortController()
    const baseURL = request.defaults.baseURL || '/api'
    const params = new URLSearchParams({ message })
    if (conversationId) params.set('conversationId', conversationId)

    const token = tokenManager.getToken()
    const headers = { Accept: 'text/event-stream' }
    if (token) headers.Authorization = `Bearer ${token}`

    try {
      await streamSse({
        url: `${baseURL}${endpoint}?${params.toString()}`,
        headers,
        signal: controller.signal,
        onEvent: (eventName, payload) => {
          if (eventName === 'delta' || eventName === 'message') {
            onDelta?.(payload)
          } else if (eventName === 'error') {
            onError?.(payload)
          } else {
            onEvent?.(eventName, payload)
          }
        }
      })
    } finally {
      controller = null
    }
  }

  const sendIotAdvisor = (opts) => sendStream({ ...opts, endpoint: '/ai/iot_advisor/chat/sse' })
  const sendIotOpsAgent = (opts) => sendStream({ ...opts, endpoint: '/ai/manus/chat' })

  return { sendIotAdvisor, sendIotOpsAgent, cancel }
}
