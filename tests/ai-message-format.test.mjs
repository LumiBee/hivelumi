import test from 'node:test'
import assert from 'node:assert/strict'
import { formatMessage, formatModeBadge, formatPercent } from '../src/utils/ai-message-format.js'

test('formatMessage preserves MQTT wildcard topics and highlights code fences', () => {
  const md = '订阅 `iot/+/sensor/#` 主题：\n\n```c\nint crc = 0xA001;\n```\n\n详见 [1] 与 [外部文档](https://example.com)。'
  const html = formatMessage(md)
  assert.ok(html.includes('iot/+/sensor/#'))
  assert.ok(html.includes('citation-ref-btn'))
  assert.ok(html.includes('data-citation-index="1"'))
  assert.ok(html.includes('rel="noopener noreferrer"'))
  assert.ok(html.includes('hljs'))
})

test('formatMessage strips unsafe script tags and formats badges', () => {
  const html = formatMessage('正常内容 <script>alert(1)</script>')
  assert.equal(html.includes('<script'), false)
  assert.equal(formatModeBadge('advanced', true), 'RRF + PPR + Rerank')
  assert.equal(formatModeBadge('bm25', false), 'BM25')
  assert.equal(formatPercent(0.875), '87.5%')
})
