export class SseHttpError extends Error {
  constructor(status, message) {
    super(message || `HTTP error! status: ${status}`)
    this.name = 'SseHttpError'
    this.status = status
  }
}

export class SseStreamError extends Error {
  constructor(code, message) {
    super(message || 'SSE stream error')
    this.name = 'SseStreamError'
    this.code = code || 'STREAM_ERROR'
  }
}

function parseDeltaPayload(rawPayload) {
  if (!rawPayload) return ''
  try {
    const parsed = JSON.parse(rawPayload)
    if (parsed && typeof parsed === 'object' && typeof parsed.text === 'string') {
      return parsed.text
    }
  } catch {
    // 兼容纯文本 SSE 数据帧
  }
  return rawPayload
}

export async function streamSse({ url, headers = {}, signal, credentials = 'include', onEvent }) {
  const response = await fetch(url, {
    method: 'GET',
    headers,
    credentials,
    signal
  })

  if (!response.ok) {
    throw new SseHttpError(response.status, `HTTP error! status: ${response.status}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let accumulatedData = ''
  let currentEvent = 'message'
  let eventDataLines = []

  const flushEvent = async () => {
    if (eventDataLines.length === 0) {
      currentEvent = 'message'
      return false
    }
    const payload = eventDataLines.join('\n')
    const eventName = currentEvent
    eventDataLines = []
    currentEvent = 'message'

    if (payload === '[DONE]') {
      return true
    }
    if (eventName === 'error') {
      let code = 'STREAM_ERROR'
      let message = payload
      try {
        const parsed = JSON.parse(payload)
        if (parsed && typeof parsed === 'object') {
          code = parsed.code || code
          message = parsed.message || message
        }
      } catch {
        // plain error text
      }
      if (onEvent) {
        await onEvent('error', { code, message })
        return true
      }
      throw new SseStreamError(code, message)
    }
    if (eventName === 'delta') {
      if (onEvent) {
        await onEvent('delta', parseDeltaPayload(payload))
      }
      return false
    }
    if (onEvent) {
      await onEvent(eventName, payload)
    }
    return false
  }

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) {
        accumulatedData += decoder.decode()
        break
      }
      accumulatedData += decoder.decode(value, { stream: true })
      const lines = accumulatedData.split('\n')
      accumulatedData = lines.pop() || ''

      for (const rawLine of lines) {
        const line = rawLine.replace(/\r$/, '')
        if (line === '') {
          const stopped = await flushEvent()
          if (stopped) return
          continue
        }
        if (line.startsWith(':')) {
          continue
        }
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim()
          continue
        }
        if (line.startsWith('data:')) {
          eventDataLines.push(line.startsWith('data: ') ? line.slice(6) : line.slice(5))
        }
      }
    }

    if (accumulatedData) {
      const trailing = accumulatedData.replace(/\r$/, '')
      if (trailing.startsWith('data:')) {
        eventDataLines.push(trailing.startsWith('data: ') ? trailing.slice(6) : trailing.slice(5))
      }
    }
    await flushEvent()
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // ignore lock release error after abort
    }
  }
}
