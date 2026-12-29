export async function streamSse({ url, headers = {}, signal, credentials = 'include', onEvent }) {
  const response = await fetch(url, {
    method: 'GET',
    headers,
    credentials,
    signal
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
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
