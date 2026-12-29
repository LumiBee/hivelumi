import request from '@/api/config'
import tokenManager from '@/utils/token-manager'
import { streamSse } from '@/utils/sse-client'

export function useRagStream() {
  let controller = null

  const cancel = () => {
    if (controller) {
      controller.abort()
      controller = null
    }
  }

  const sendRagMessage = async ({
    question,
    mode = 'advanced',
    conversationId = '',
    fileName = '',
    includeCommunity = true,
    onStatus,
    onMeta,
    onCitations,
    onDelta,
    onError
  }) => {
    cancel()
    controller = new AbortController()
    const baseURL = request.defaults.baseURL || '/api'
    const params = new URLSearchParams({
      question,
      mode,
      conversationId,
      includeCommunity: String(Boolean(includeCommunity))
    })
    if (fileName) params.set('fileName', fileName)

    const token = tokenManager.getToken()
    const headers = { Accept: 'text/event-stream' }
    if (token) headers.Authorization = `Bearer ${token}`

    try {
      await streamSse({
        url: `${baseURL}/ai/rag/chat/stream?${params.toString()}`,
        headers,
        signal: controller.signal,
        onEvent: (eventName, payload) => {
          if (eventName === 'status') {
            onStatus?.(safeParse(payload))
          } else if (eventName === 'meta') {
            onMeta?.(safeParse(payload))
          } else if (eventName === 'citations') {
            onCitations?.(safeParse(payload))
          } else if (eventName === 'delta' || eventName === 'message') {
            onDelta?.(payload)
          } else if (eventName === 'error') {
            onError?.(payload)
          }
        }
      })
    } finally {
      controller = null
    }
  }

  return { sendRagMessage, cancel }
}

function safeParse(raw) {
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}
