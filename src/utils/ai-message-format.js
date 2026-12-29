import { marked } from 'marked'
import DOMPurify from 'dompurify'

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

const renderer = new marked.Renderer()
renderer.code = (code, language) => {
  const validLang = escapeHtml(language || 'plaintext')
  const safeCode = escapeHtml(code || '')
  return `<div class="mac-window"><div class="mac-header"><div class="mac-dots"><span class="dot red"></span><span class="dot yellow"></span><span class="dot green"></span></div><span class="mac-title">${validLang}</span></div><div class="mac-body"><pre><code class="hljs language-${validLang}">${safeCode}</code></pre></div></div>`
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
  if (mode === 'advanced') return rerankApplied ? 'RRF + Rerank' : 'RRF 增强'
  if (mode === 'rerank') return rerankApplied ? '双路 + Rerank' : '双路混合'
  return '双路 RRF'
}

export const formatPercent = (val) => `${(Number(val ?? 0) * 100).toFixed(1)}%`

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

export const formatWeatherResult = (weatherData) => {
  try {
    const processedData = weatherData.replace(/\\n/g, '\n')
    const lines = processedData.split('\n').filter((line) => line.trim())
    let formatted = '## 天气预报\n\n'

    lines.forEach((line) => {
      if (line.includes('日期:')) {
        formatted += `### ${line.replace('日期:', '').trim()}\n`
      } else if (line.includes('温度:')) {
        formatted += `**温度**：${line.replace('温度:', '').trim()}\n`
      } else if (line.includes('白天天气:')) {
        formatted += `**白天**：${line.replace('白天天气:', '').trim()}\n`
      } else if (line.includes('夜晚天气:')) {
        formatted += `**夜晚**：${line.replace('夜晚天气:', '').trim()}\n`
      } else if (line.includes('风力:')) {
        formatted += `**风力**：${line.replace('风力:', '').trim()}\n`
      } else if (line.includes('紫外线:')) {
        formatted += `**紫外线**：${line.replace('紫外线:', '').trim()}\n`
      }
    })

    return formatted + '\n'
  } catch (error) {
    console.error('格式化天气数据失败:', error)
    return weatherData
  }
}

export const formatSearchResult = (searchData) => {
  try {
    const processedData = searchData.replace(/\\n/g, '\n')
    let searchResults = null

    try {
      searchResults = JSON.parse(processedData)
    } catch {
      searchResults = null
    }

    if (!searchResults || !Array.isArray(searchResults)) {
      const objects = processedData.split('}.{')
      const results = []
      for (let i = 0; i < objects.length; i++) {
        let objStr = objects[i]
        if (i > 0) objStr = '{' + objStr
        if (i < objects.length - 1) objStr = objStr + '}'
        try {
          const unescapedStr = JSON.parse('"' + objStr + '"')
          results.push(JSON.parse(unescapedStr))
        } catch {
          try {
            results.push(JSON.parse(objStr))
          } catch (e2) {
            console.debug('忽略无法解析的搜索片段:', e2)
          }
        }
      }
      searchResults = results
    }

    if (Array.isArray(searchResults) && searchResults.length > 0) {
      let formatted = '## 搜索结果\n\n'
      searchResults.forEach((result, index) => {
        formatted += `**${index + 1}. ${result.title || '无标题'}**\n\n`
        if (result.snippet) {
          const shortSnippet = result.snippet.length > 150 ? result.snippet.substring(0, 150) + '...' : result.snippet
          formatted += `${shortSnippet}\n\n`
        }
        if (result.link) {
          formatted += `[查看详情](${result.link})\n\n`
        }
      })
      return formatted
    }

    if (processedData.includes('"title"') || processedData.includes('"position"')) {
      let formatted = '## 搜索结果\n\n'
      const results = []
      const resultPattern = /"position":(\d+),"title":"([^"]+)","link":"([^"]+)","displayed_link":"([^"]+)","snippet":"([^"]*?)"/g
      let match
      while ((match = resultPattern.exec(processedData)) !== null) {
        results.push({
          position: parseInt(match[1]),
          title: match[2],
          link: match[3],
          snippet: match[5]
        })
      }

      if (results.length > 0) {
        results.forEach((result) => {
          formatted += `**${result.position}. ${result.title}**\n\n`
          if (result.snippet && result.snippet.trim()) {
            const shortSnippet = result.snippet.length > 150 ? result.snippet.substring(0, 150) + '...' : result.snippet
            formatted += `${shortSnippet}\n\n`
          }
          if (result.link) {
            formatted += `[查看详情](${result.link})\n\n`
          }
        })
        return formatted
      }
    }

    const lines = processedData.split('\n').filter((line) => line.trim())
    let formatted = '## 搜索结果\n\n'
    lines.forEach((line) => {
      formatted += `- ${line.trim()}\n`
    })
    return formatted + '\n'
  } catch (error) {
    console.error('格式化搜索结果失败:', error)
    return searchData
  }
}

const sanitizeHtml = (html) => {
  if (typeof DOMPurify?.sanitize === 'function') {
    return DOMPurify.sanitize(html)
  }
  return String(html || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?(?:iframe|object|embed)[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2')
}

export const formatMessage = (content) => {
  if (!content) return ''
  try {
    const processedContent = content
      .replace(/^(#{1,6})([^#\s\n])/gm, '$1 $2')
      .replace(/([^\n#])(#{1,6}\s)/g, '$1\n\n$2')
      .replace(/## 学习目标通过/g, '## 学习目标\n\n通过')
      .replace(/## 分阶段路径###/g, '## 分阶段路径\n\n###')
      .replace(/### 第一阶段:/g, '### 第一阶段:\n\n')
      .replace(/### 第二阶段:/g, '### 第二阶段:\n\n')
      .replace(/### 第三阶段:/g, '### 第三阶段:\n\n')
      .replace(/### 第四阶段:/g, '### 第四阶段:\n\n')
      .replace(/## 核心知识点1\./g, '## 核心知识点\n\n1.')
      .replace(/## 实践项目1\./g, '## 实践项目\n\n1.')
      .replace(/## 学习资源1\./g, '## 学习资源\n\n1.')
      .replace(/## 时间规划/g, '## 时间规划\n\n')
      .replace(/## 常见误区1\./g, '## 常见误区\n\n1.')
      .replace(/## 进阶方向1\./g, '## 进阶方向\n\n1.')
      .replace(/(\d+\.\s[^1-9\n]+?)(\d+\.\s)/g, '$1\n\n$2')
      .replace(/(\d+\.\s[^1-9\n]+?)(\d+\.\s)/g, '$1\n\n$2')
      .replace(/\n{3,}/g, '\n\n')

    const result = marked(processedContent, { renderer })
    return sanitizeHtml(result)
  } catch (error) {
    console.error('Markdown解析失败:', error)
    return sanitizeHtml(escapeHtml(content).replace(/\n/g, '<br>'))
  }
}
