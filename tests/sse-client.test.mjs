import test from 'node:test'
import assert from 'node:assert/strict'
import { streamSse, SseHttpError } from '../src/utils/sse-client.js'

const makeStreamResponse = (chunks, status = 200) => {
  const encoder = new TextEncoder()
  return {
    ok: status >= 200 && status < 300,
    status,
    body: new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk))
        }
        controller.close()
      }
    })
  }
}

test('streamSse preserves leading spaces and newlines in JSON delta frames', async () => {
  const origFetch = globalThis.fetch
  globalThis.fetch = async () => makeStreamResponse([
    'event: meta\ndata: {"mode":"advanced"}\n\n',
    'event: delta\ndata: {"text":"  indented"}\n\n',
    'event: delta\ndata: {"text":"\\nnext line"}\n\n',
    'data: [DONE]\n\n'
  ])
  const events = []
  try {
    await streamSse({ url: '/test', onEvent: (e, d) => events.push([e, d]) })
  } finally {
    globalThis.fetch = origFetch
  }
  assert.equal(events[0][0], 'meta')
  assert.equal(events[1][1], '  indented')
  assert.equal(events[2][1], '\nnext line')
  assert.equal(events.length, 3)
})

test('streamSse handles error event frames and non-2xx HTTP status', async () => {
  const origFetch = globalThis.fetch
  globalThis.fetch = async () => makeStreamResponse([
    'event: error\ndata: {"code":"ES_DOWN","message":"向量库未连接"}\n\n'
  ])
  let errEvt = null
  try {
    await streamSse({ url: '/test', onEvent: (e, d) => { if (e === 'error') errEvt = d } })
    assert.deepEqual(errEvt, { code: 'ES_DOWN', message: '向量库未连接' })

    globalThis.fetch = async () => makeStreamResponse([], 401)
    await assert.rejects(() => streamSse({ url: '/test' }), SseHttpError)
  } finally {
    globalThis.fetch = origFetch
  }
})
