import { marked } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js'

export const escapeHtml = (str) => String(str)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

marked.setOptions({
  breaks: true,
  gfm: true,
  tables: true
})

const highlightCode = (code, language) => {
  const source = String(code || '')
  const rawLang = String(language || '').trim().toLowerCase()
  try {
    if (rawLang && hljs.getLanguage(rawLang)) {
      return { lang: rawLang, html: hljs.highlight(source, { language: rawLang }).value }
    }
    return { lang: rawLang || 'plaintext', html: hljs.highlightAuto(source).value }
  } catch {
    return { lang: rawLang || 'plaintext', html: escapeHtml(source) }
  }
}

const renderer = new marked.Renderer()
renderer.code = (code, language) => {
  const { lang, html } = highlightCode(code, language)
  const safeLang = escapeHtml(lang)
  return `<div class="mac-window"><div class="mac-header"><div class="mac-dots"><span class="dot red"></span><span class="dot yellow"></span><span class="dot green"></span></div><span class="mac-title">${safeLang}</span></div><div class="mac-body"><pre><code class="hljs language-${safeLang}">${html}</code></pre></div></div>`
}

renderer.link = (href, title, text) => {
  const safeHref = String(href || '').trim()
  const allowed = /^(https?:\/\/|\/|#)/i.test(safeHref) ? escapeHtml(safeHref) : '#'
  const safeTitle = title ? ` title="${escapeHtml(title)}"` : ''
  const externalAttrs = /^https?:\/\//i.test(safeHref) ? ' target="_blank" rel="noopener noreferrer"' : ''
  return `<a href="${allowed}"${safeTitle}${externalAttrs}>${text}</a>`
}

export const formatDocTypeShort = (docType) => {
  if (docType === 'article') return '文章'
  if (docType === 'markdown') return 'MD'
  if (docType === 'docx') return 'WORD'
  return 'PDF'
}

export const formatDocTypeFull = (docType) => {
  if (docType === 'article') return '站内文章'
  if (docType === 'markdown') return 'MD'
  if (docType === 'docx') return 'WORD'
  return 'PDF'
}

export const formatModeBadge = (mode, rerankApplied) => {
  if (mode === 'advanced') return rerankApplied ? 'RRF + PPR + Rerank' : 'RRF + PPR'
  if (mode === 'advanced_no_graph') return rerankApplied ? 'RRF + Rerank' : 'RRF 增强'
  if (mode === 'rerank') return rerankApplied ? '双路 + Rerank' : '双路混合'
  if (mode === 'bm25') return 'BM25'
  if (mode === 'naive') return '向量检索'
  return '双路 RRF'
}

export const formatPercent = (val) => `${(Number(val ?? 0) * 100).toFixed(1)}%`

export const buildConversationStorageKey = (assistantType) => {
  const safe = String(assistantType || 'rag').trim().toLowerCase()
  return `hive_ai_conv_${safe}`
}

export const triggerBlobDownload = (filename, content, mimeType) => {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const formatWeatherResult = (data) => String(data || '')
export const formatSearchResult = (data) => String(data || '')

const sanitizeHtml = (html) => {
  if (typeof DOMPurify?.sanitize === 'function') {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
        'a', 'span', 'div', 'button', 'hr',
        'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ],
      ALLOWED_ATTR: ['href', 'title', 'target', 'rel', 'class', 'type', 'data-citation-index']
    })
  }
  return String(html || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?(?:iframe|object|embed)[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2')
}

function protectCodeRegions(markdown) {
  const blocks = []
  const placeholder = (index) => `@@HIVELUMI_CODE_BLOCK_${index}@@`
  // 仅保护围栏代码块与行内代码，避免 MQTT 主题通配符（如 iot/+/temp/#）被误改写为 Markdown 标题
  const protectedText = String(markdown || '')
    .replace(/```[\s\S]*?```/g, (m) => {
      blocks.push(m)
      return placeholder(blocks.length - 1)
    })
    .replace(/`[^`\n]+`/g, (m) => {
      blocks.push(m)
      return placeholder(blocks.length - 1)
    })
  return { protectedText, blocks, placeholder }
}

export const formatMessage = (content) => {
  if (!content) return ''
  try {
    const { protectedText, blocks } = protectCodeRegions(content)
    const normalized = protectedText
      .replace(/^(#{1,6})([^#\s\n])/gm, '$1 $2')
      .replace(/\[(\d{1,2})\](?!\()/g, '<button type="button" class="citation-ref-btn" data-citation-index="$1">[$1]</button>')
      .replace(/\n{3,}/g, '\n\n')

    const restored = normalized.replace(/@@HIVELUMI_CODE_BLOCK_(\d+)@@/g, (_, idx) => blocks[Number(idx)] || '')
    const rendered = marked(restored, { renderer })
    return sanitizeHtml(rendered)
  } catch (error) {
    console.error('Markdown解析失败:', error)
    return sanitizeHtml(escapeHtml(content).replace(/\n/g, '<br>'))
  }
}
