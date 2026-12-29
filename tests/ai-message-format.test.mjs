import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  escapeHtml,
  formatDocTypeFull,
  formatDocTypeShort,
  formatMessage,
  formatModeBadge,
  formatPercent
} from '../src/utils/ai-message-format.js'

test('escapeHtml neutralizes HTML tags and quote attributes', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script> & \'test\''),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
  )
})

test('doc type and mode badge formatters return expected labels', () => {
  assert.equal(formatDocTypeShort('article'), '文章')
  assert.equal(formatDocTypeShort('docx'), 'WORD')
  assert.equal(formatDocTypeFull('markdown'), 'MD')
  assert.equal(formatModeBadge('advanced', true), 'RRF + Rerank')
  assert.equal(formatModeBadge('rerank', false), '双路混合')
  assert.equal(formatPercent(0.8819), '88.2%')
})

test('formatMessage sanitizes code blocks, strips scripts/events, and normalizes markdown headings', () => {
  const raw = '##核心要点\n1. 支持[1]引用溯源\n<script>alert(1)</script><img src=x onerror="alert(2)">\n```java\nSystem.out.println("<ok>");\n```'
  const out = formatMessage(raw)
  assert.match(out, /<h2>核心要点<\/h2>/)
  assert.match(out, /class="mac-window"/)
  assert.match(out, /&lt;ok&gt;/)
  assert.equal(out.includes('<script>'), false)
  assert.equal(out.includes('onerror='), false)
})
