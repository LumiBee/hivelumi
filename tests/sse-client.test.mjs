import assert from 'node:assert/strict'
import { test } from 'node:test'
import { streamSse } from '../src/utils/sse-client.js'

const encode = (str) => new TextEncoder().encode(str)

test('streamSse decodes split UTF-8 characters, named events, multiline data, and stops on [DONE]', async () => {
  const originalFetch = globalThis.fetch
  let released = false

  const utf8Chunk1 = encode('event: meta\ndata: {"mode":"advanced"}\n\nevent: message\ndata: 你好')
  const fullWord = encode('世界')
  const splitFirstHalf = fullWord.subarray(0, 2)
  const splitSecondHalf = fullWord.subarray(2)
  const trailing = encode('\ndata: 第二行\n\ndata: [DONE]\n\ndata: should_ignore\n\n')

  const chunks = [utf8Chunk1, splitFirstHalf, splitSecondHalf, trailing]
  let idx = 0

  globalThis.fetch = async () => ({
    ok: true,
    body: {
      getReader() {
        return {
          async read() {
            if (idx < chunks.length) {
              return { done: false, value: chunks[idx++] }
            }
            return { done: true, value: undefined }
          },
          releaseLock() {
            released = true
          }
        }
      }
    }
  })

  try {
    const events = []
    await streamSse({
      url: '/api/ai/rag/chat/stream',
      onEvent: (eventName, payload) => {
        events.push({ eventName, payload })
      }
    })

    assert.equal(events.length, 2)
    assert.deepEqual(events[0], { eventName: 'meta', payload: '{"mode":"advanced"}' })
    assert.deepEqual(events[1], { eventName: 'message', payload: '你好世界\n第二行' })
    assert.equal(released, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('streamSse releases reader lock when aborted', async () => {
  const originalFetch = globalThis.fetch
  let released = false
  const controller = new AbortController()

  globalThis.fetch = async () => ({
    ok: true,
    body: {
      getReader() {
        return {
          async read() {
            const err = new Error('aborted')
            err.name = 'AbortError'
            throw err
          },
          releaseLock() {
            released = true
          }
        }
      }
    }
  })

  try {
    await assert.rejects(
      () => streamSse({ url: '/api/ai/manus/chat', signal: controller.signal }),
      (err) => err.name === 'AbortError'
    )
    assert.equal(released, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})
