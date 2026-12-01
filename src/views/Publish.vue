<template>
  <div class="publish-page">
    <!-- 悬浮通知胶囊 -->
    <Transition name="toast-slide">
      <div
        v-if="notification.show"
        class="floating-toast"
        :class="`toast-${notification.type}`"
        role="status"
        aria-live="polite"
      >
        <span>{{ notification.message }}</span>
        <button
          type="button"
          class="toast-close-btn"
          aria-label="关闭通知"
          @click="notification.show = false"
        >
          ×
        </button>
      </div>
    </Transition>

    <!-- 主玻璃创作工作台 -->
    <div class="unified-editor-container">
      <!-- 顶部标题与操作栏 -->
      <header class="title-section">
        <div class="title-input-group">
          <label for="articleTitleInput" class="visually-hidden">文章标题</label>
          <input
            id="articleTitleInput"
            v-model="articleForm.title"
            type="text"
            class="header-title-input"
            placeholder="请输入文章标题..."
            maxlength="100"
            @input="handleTitleChange"
          />
          <span class="title-counter">{{ articleForm.title.length }}/100</span>
        </div>

        <div class="title-actions">
          <span
            v-if="autoSaveStatus"
            class="auto-save-pill"
            :class="{
              saving: autoSaveStatus.includes('正在') || autoSaveStatus.includes('未保存'),
              saved: autoSaveStatus.includes('已保存'),
              failed: autoSaveStatus.includes('失败')
            }"
          >
            <span v-if="autoSaveStatus === '正在自动保存...'" class="spinner-inline"></span>
            <span>{{ autoSaveStatus }}</span>
          </span>

          <button
            type="button"
            class="apple-toolbar-btn apple-btn-quiet"
            @click="triggerMarkdownImport"
          >
            导入 Markdown
          </button>

          <span class="toolbar-divider" aria-hidden="true"></span>

          <button
            type="button"
            class="apple-toolbar-btn apple-btn-secondary"
            :disabled="isSaving"
            @click="saveDraft"
          >
            {{ isSaving ? '保存中...' : '保存草稿' }}
          </button>

          <button
            type="button"
            class="apple-toolbar-btn apple-btn-primary"
            @click="openPublishModal"
          >
            {{ isEditMode ? '更新文章' : '发布文章' }}
          </button>
        </div>
      </header>

      <!-- 正文状态与统计条 -->
      <div class="editor-meta-bar">
        <span id="articleContentLabel" class="editor-section-title">正文</span>
        <div class="editor-meta-right">
          <span>{{ wordCount }} 字</span>
          <span class="meta-dot">·</span>
          <span>约 {{ estimatedReadMinutes }} 分钟阅读</span>
        </div>
      </div>

      <!-- Vditor 编辑器容器 -->
      <div class="content-editor-wrapper" aria-labelledby="articleContentLabel">
        <div id="vditor" ref="editorContainer" class="vditor-surface"></div>
      </div>
    </div>

    <!-- 隐藏的 Markdown 文件输入框 -->
    <input
      ref="markdownInput"
      type="file"
      accept=".md,.markdown"
      class="visually-hidden"
      @change="handleMarkdownImport"
    />

    <!-- 原生 Top-Layer 发布设置弹窗 -->
    <dialog
      ref="publishDialogRef"
      class="publish-dialog"
      aria-labelledby="publish-dialog-title"
      @cancel.prevent="closePublishModal"
      @click="handleDialogBackdropClick"
    >
      <form class="publish-modal-card" novalidate @submit.prevent="confirmPublish">
        <header class="publish-modal-header">
          <div>
            <h2 id="publish-dialog-title" class="modal-heading">
              {{ isEditMode ? '更新文章' : '发布文章' }}
            </h2>
            <p class="modal-subheading">补充摘要、封面与分类信息</p>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="关闭发布设置"
            @click="closePublishModal"
          >
            ✕
          </button>
        </header>

        <div class="publish-modal-body custom-scroller">
          <div class="settings-grid">
            <!-- 左列：摘要 + 封面 -->
            <div class="settings-column">
              <!-- 文章摘要 -->
              <section class="setting-card">
                <div class="setting-header-row">
                  <label for="articleExcerpt" class="setting-label">
                    文章摘要
                    <span class="required-badge">必填</span>
                  </label>

                  <div class="ai-summary-buttons">
                    <button
                      type="button"
                      class="mini-action-btn ai"
                      :disabled="!articleForm.content.trim() || isGeneratingSummary"
                      @click="generateAISummary"
                    >
                      {{ isGeneratingSummary ? '生成中...' : 'AI 生成摘要' }}
                    </button>
                    <button
                      v-if="articleForm.excerpt"
                      type="button"
                      class="mini-action-btn danger"
                      @click="clearExcerpt"
                    >
                      清空
                    </button>
                  </div>
                </div>

                <textarea
                  id="articleExcerpt"
                  ref="excerptTextareaRef"
                  v-model="articleForm.excerpt"
                  name="excerpt"
                  rows="3"
                  maxlength="300"
                  required
                  class="apple-textarea"
                  :class="{ invalid: showExcerptError }"
                  :aria-invalid="showExcerptError ? 'true' : 'false'"
                  aria-describedby="excerpt-help"
                  placeholder="简要概括文章核心内容..."
                  @blur="excerptTouched = true"
                  @input="onExcerptInput"
                ></textarea>

                <div id="excerpt-help" class="field-footer">
                  <span v-if="showExcerptError" class="field-error-text" role="alert">
                    请填写文章摘要
                  </span>
                  <span v-else class="field-hint-text">将展示在首页与分享卡片中</span>
                  <span class="char-counter" :class="{ warn: articleForm.excerpt.length > 260 }">
                    {{ articleForm.excerpt.length }}/300
                  </span>
                </div>
              </section>

              <!-- 封面图片 -->
              <section class="setting-card">
                <div class="setting-header-row">
                  <span class="setting-label">封面图片</span>
                  <button
                    v-if="coverPreview"
                    type="button"
                    class="mini-action-btn danger"
                    @click="removeCover"
                  >
                    移除
                  </button>
                </div>

                <div
                  class="cover-dropzone"
                  :class="{ 'has-cover': Boolean(coverPreview), dragging: isDraggingCover }"
                  :style="coverPreview ? { backgroundImage: `url(${coverPreview})` } : undefined"
                  role="button"
                  tabindex="0"
                  aria-label="点击或拖拽上传文章封面图片"
                  @click="triggerCoverUpload"
                  @keydown.enter.prevent="triggerCoverUpload"
                  @keydown.space.prevent="triggerCoverUpload"
                  @dragover.prevent="isDraggingCover = true"
                  @dragleave.prevent="isDraggingCover = false"
                  @drop.prevent="handleCoverDrop"
                >
                  <div v-if="!coverPreview" class="cover-placeholder">
                    <p class="cover-upload-title">选择或拖拽封面图</p>
                    <p class="cover-upload-hint">推荐 16:9 横版图片</p>
                  </div>
                  <div v-else class="cover-hover-overlay">
                    <span>更换封面</span>
                  </div>
                </div>

                <input
                  ref="coverInput"
                  type="file"
                  accept="image/*"
                  class="visually-hidden"
                  @change="handleCoverUpload"
                />
              </section>
            </div>

            <!-- 右列：标签 + 作品集 + 互动开关 -->
            <div class="settings-column">
              <!-- 文章标签 -->
              <section class="setting-card">
                <div class="setting-header-row">
                  <label for="tagInputField" class="setting-label">标签</label>
                  <span class="optional-badge">{{ articleForm.tags.length }}/5</span>
                </div>

                <div v-if="articleForm.tags.length > 0" class="tags-container">
                  <span v-for="tag in articleForm.tags" :key="tag" class="tag-pill">
                    <span>{{ tag }}</span>
                    <button
                      type="button"
                      class="tag-remove-btn"
                      :aria-label="`移除标签 ${tag}`"
                      @click="removeTag(tag)"
                    >
                      ×
                    </button>
                  </span>
                </div>

                <div class="tag-input-row">
                  <input
                    id="tagInputField"
                    v-model="newTag"
                    type="text"
                    class="apple-input"
                    placeholder="输入标签后按回车添加"
                    maxlength="24"
                    @keydown.enter.prevent="handleTagEnter"
                  />
                  <button
                    type="button"
                    class="inline-add-btn"
                    :disabled="!newTag.trim() || articleForm.tags.length >= 5"
                    @click="addTag"
                  >
                    添加
                  </button>
                </div>

                <div class="quick-tags-bar">
                  <button
                    v-for="preset in availableQuickTags"
                    :key="preset"
                    type="button"
                    class="quick-tag-chip"
                    :disabled="articleForm.tags.length >= 5"
                    @click="appendTag(preset)"
                  >
                    + {{ preset }}
                  </button>
                </div>
              </section>

              <!-- 作品集 -->
              <section class="setting-card">
                <div class="setting-header-row">
                  <label for="portfolioSelect" class="setting-label">作品集</label>
                </div>

                <div class="portfolio-stack">
                  <div class="select-wrap">
                    <select
                      id="portfolioSelect"
                      v-model="selectedPortfolioId"
                      class="apple-select"
                      @change="onPortfolioSelectChange"
                    >
                      <option value="">不加入作品集</option>
                      <option
                        v-for="portfolio in portfolios"
                        :key="portfolio.id"
                        :value="portfolio.id"
                      >
                        {{ portfolio.name }}
                      </option>
                    </select>
                    <span class="select-chevron" aria-hidden="true">⌄</span>
                  </div>

                  <div class="tag-input-row">
                    <label for="newPortfolioInput" class="visually-hidden">新建作品集名称</label>
                    <input
                      id="newPortfolioInput"
                      v-model="newPortfolioName"
                      type="text"
                      class="apple-input"
                      placeholder="新建作品集名称"
                      maxlength="40"
                      @keydown.enter.prevent="handlePortfolioEnter"
                    />
                    <button
                      type="button"
                      class="inline-add-btn"
                      :disabled="!newPortfolioName.trim() || isCreatingPortfolio"
                      @click="createNewPortfolio"
                    >
                      {{ isCreatingPortfolio ? '创建中' : '新建' }}
                    </button>
                  </div>

                  <div v-if="articleForm.portfolioId" class="selected-portfolio-chip">
                    <span>已选择：<strong>{{ getSelectedPortfolioName() }}</strong></span>
                    <button
                      type="button"
                      class="chip-clear-btn"
                      aria-label="取消选择作品集"
                      @click="clearPortfolio"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </section>

              <!-- 互动与发布选项 -->
              <section class="setting-card compact">
                <label for="allowComments" class="brand-checkbox-label">
                  <input
                    id="allowComments"
                    v-model="articleForm.allowComments"
                    type="checkbox"
                    class="brand-checkbox"
                  />
                  <span class="checkbox-text">允许读者评论</span>
                </label>
              </section>
            </div>
          </div>

          <div v-if="publishErrorMessage" class="modal-error-banner" role="alert">
            {{ publishErrorMessage }}
          </div>
        </div>

        <footer class="publish-modal-footer">
          <span class="footer-status-note">
            {{
              canActuallyPublish
                ? `准备发布《${articleForm.title.trim()}》`
                : '请先填写标题、正文与摘要'
            }}
          </span>

          <div class="footer-btn-group">
            <button
              type="button"
              class="apple-toolbar-btn apple-btn-secondary"
              @click="closePublishModal"
            >
              取消
            </button>
            <button
              type="submit"
              class="apple-toolbar-btn apple-btn-primary"
              :disabled="isPublishing"
            >
              {{ isPublishing ? '发布中...' : isEditMode ? '确认更新' : '确认发布' }}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  </div>
</template>

<script setup>
import { Buffer } from 'buffer'
if (typeof window !== 'undefined') {
  window.Buffer = Buffer
}

import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { articleAPI } from '@/api/article'
import { portfolioAPI } from '@/api/portfolio'
import { aiAPI } from '@/api/ai'
import Vditor from 'vditor'
import 'vditor/dist/index.css'
import matter from 'gray-matter'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const articleForm = ref({
  title: '',
  excerpt: '',
  content: '',
  tags: [],
  portfolioId: '',
  allowComments: true,
  coverImg: null
})

const showPublishModal = ref(false)
const publishDialogRef = ref(null)
const excerptTextareaRef = ref(null)
const excerptTouched = ref(false)
const publishAttempted = ref(false)
const publishErrorMessage = ref('')
const isDraggingCover = ref(false)

const wordCount = ref(0)
const newTag = ref('')
const selectedPortfolioId = ref('')
const portfolios = ref([])
const newPortfolioName = ref('')
const isCreatingPortfolio = ref(false)
const isPublishing = ref(false)
const coverPreview = ref(null)
const coverInput = ref(null)
const isEditMode = ref(false)
const editingArticleId = ref(null)
const isSaving = ref(false)
const autoSaveStatus = ref('')
const autoSaveTimeout = ref(null)
const isGeneratingSummary = ref(false)
const notification = ref({ show: false, message: '', type: 'success' })
const editorContainer = ref(null)
let editorInstance = null
const markdownInput = ref(null)
let notificationTimer = null

const quickTagPresets = ['Java', 'Spring Boot', 'Vue 3', 'Redis', 'Elasticsearch', 'Spring AI', '架构设计', '性能调优']

const availableQuickTags = computed(() =>
  quickTagPresets.filter((tag) => !articleForm.value.tags.includes(tag))
)

const estimatedReadMinutes = computed(() => Math.max(1, Math.ceil(wordCount.value / 350)))

const canPublish = computed(() =>
  articleForm.value.title.trim() !== '' && articleForm.value.content.trim() !== ''
)

const canActuallyPublish = computed(() =>
  articleForm.value.title.trim() !== '' &&
  articleForm.value.content.trim() !== '' &&
  articleForm.value.excerpt.trim() !== ''
)

const showExcerptError = computed(() =>
  (excerptTouched.value || publishAttempted.value) && !articleForm.value.excerpt.trim()
)

const showNotification = (message, type = 'success') => {
  notification.value = { show: true, message, type }
  if (notificationTimer) clearTimeout(notificationTimer)
  notificationTimer = setTimeout(() => {
    notification.value.show = false
  }, 3200)
}

const handleTitleChange = () => {
  triggerAutoSave()
}

const updateWordCount = () => {
  if (editorInstance) {
    const text = editorInstance.getValue().replace(/<\/?[^>]+(>|$)/g, '')
    const matches = text.match(/[\u4e00-\u9fa5]|\b\w+\b/g)
    wordCount.value = matches ? matches.length : 0
  }
}

const triggerAutoSave = () => {
  if (!isEditMode.value && !editingArticleId.value && !articleForm.value.title.trim() && !articleForm.value.content.trim()) {
    autoSaveStatus.value = ''
    return
  }
  if (autoSaveTimeout.value) clearTimeout(autoSaveTimeout.value)
  isSaving.value = true
  autoSaveStatus.value = '有未保存的更改'
  autoSaveTimeout.value = setTimeout(() => {
    saveDraft()
  }, 3000)
}

const initEditor = async () => {
  if (editorContainer.value && !editorInstance) {
    editorInstance = new Vditor(editorContainer.value, {
      cache: {
        id: editingArticleId.value ? `article-${editingArticleId.value}` : 'new-article'
      },
      height: '100%',
      mode: 'ir',
      placeholder: '开始写作...',
      upload: {
        accept: 'image/*',
        max: 5 * 1024 * 1024,
        handler: async (files) => {
          try {
            const file = files[0]
            const imgUrl = await articleAPI.uploadArticleImage(file)
            const imageMarkdown = `![${file.name}](${imgUrl})`
            editorInstance.insertValue(imageMarkdown)
            return ''
          } catch (error) {
            console.error('图片上传失败:', error)
            showNotification('图片上传失败，请重试', 'danger')
            return ''
          }
        }
      },
      after: () => {
        if (articleForm.value.content) {
          editorInstance.setValue(articleForm.value.content)
        }
        updateWordCount()
      },
      input: (value) => {
        articleForm.value.content = value
        updateWordCount()
        triggerAutoSave()
      }
    })
  }
}

const saveDraft = async () => {
  if (!articleForm.value.title.trim() && !articleForm.value.content.trim()) {
    isSaving.value = false
    showNotification('请先输入标题或正文内容', 'info')
    return
  }
  if (isSaving.value) autoSaveStatus.value = '正在自动保存...'
  try {
    const draftData = {
      ...articleForm.value,
      tags: articleForm.value.tags,
      portfolioName: getSelectedPortfolioName()
    }
    if (editingArticleId.value) {
      draftData.id = editingArticleId.value
    }
    const response = await articleAPI.saveDraft(draftData)
    if (response && response.articleId) {
      editingArticleId.value = response.articleId
    }
    autoSaveStatus.value = `已保存 ${new Date().toLocaleTimeString()}`
  } catch (error) {
    autoSaveStatus.value = '自动保存失败'
    showNotification('草稿保存失败，请检查网络', 'danger')
  } finally {
    isSaving.value = false
  }
}

const openPublishModal = () => {
  if (!articleForm.value.title.trim()) {
    showNotification('请先填写文章标题', 'danger')
    document.getElementById('articleTitleInput')?.focus()
    return
  }
  if (!articleForm.value.content.trim()) {
    showNotification('请先编写文章正文内容', 'danger')
    return
  }
  publishErrorMessage.value = ''
  publishAttempted.value = false
  showPublishModal.value = true
  nextTick(() => {
    const dialog = publishDialogRef.value
    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  })
}

let supportsDisplayTransition
const canTransitionDisplay = () => {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false
  }
  const probe = document.createElement('div')
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;'
  document.body.appendChild(probe)
  getComputedStyle(probe).display
  probe.style.display = 'none'
  supportsDisplayTransition = getComputedStyle(probe).display === 'block'
  probe.remove()
  return supportsDisplayTransition
}

const supportsTopLayerExit = () =>
  typeof window !== 'undefined' && Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay()

const closePublishModal = async () => {
  const dialog = publishDialogRef.value
  if (dialog && dialog.open) {
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '')
      const animations = dialog.getAnimations({ subtree: true })
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 600))
        ])
      }
      if (!dialog.hasAttribute('data-closing')) return
      dialog.removeAttribute('data-closing')
    }
    dialog.close()
  }
  showPublishModal.value = false
}

const handleDialogBackdropClick = (event) => {
  if (event.target === publishDialogRef.value) {
    closePublishModal()
  }
}

const onExcerptInput = () => {
  if (articleForm.value.excerpt.trim()) {
    publishErrorMessage.value = ''
  }
}

const confirmPublish = async () => {
  publishAttempted.value = true
  publishErrorMessage.value = ''

  if (!canPublish.value) {
    publishErrorMessage.value = '请确保文章标题与正文内容不为空'
    return
  }
  if (!articleForm.value.excerpt.trim()) {
    publishErrorMessage.value = '请填写文章摘要后再发布'
    await nextTick()
    excerptTextareaRef.value?.focus()
    return
  }

  isPublishing.value = true
  try {
    const payload = {
      articleId: editingArticleId.value || undefined,
      title: articleForm.value.title.trim(),
      content: articleForm.value.content,
      excerpt: articleForm.value.excerpt.trim(),
      tagsName: articleForm.value.tags,
      portfolioName: getSelectedPortfolioName() || null
    }

    if (isEditMode.value) {
      await articleAPI.updateArticle(editingArticleId.value, payload)
      showNotification('文章更新成功', 'success')
    } else {
      await articleAPI.publishArticle(payload)
      showNotification('文章发布成功', 'success')
    }
    closePublishModal()
    router.push('/')
  } catch (error) {
    publishErrorMessage.value = error?.message || error?.data?.message || '发布失败，请稍后重试'
  } finally {
    isPublishing.value = false
  }
}

const generateAISummary = async () => {
  if (!articleForm.value.content.trim()) return
  isGeneratingSummary.value = true
  try {
    const response = await aiAPI.generateSummary(articleForm.value.content)
    articleForm.value.excerpt = response?.summary || ''
    publishErrorMessage.value = ''
    showNotification('已生成文章摘要', 'success')
  } catch (error) {
    showNotification('AI 摘要生成失败', 'danger')
  } finally {
    isGeneratingSummary.value = false
  }
}

const clearExcerpt = () => {
  articleForm.value.excerpt = ''
}

const triggerCoverUpload = () => {
  coverInput.value?.click()
}

const readCoverFile = (file) => {
  if (!file || !file.type.startsWith('image/')) {
    showNotification('请选择有效的图片文件', 'danger')
    return
  }
  const reader = new FileReader()
  reader.onload = (ev) => {
    coverPreview.value = ev.target?.result || null
  }
  reader.readAsDataURL(file)
  articleForm.value.coverImg = file
}

const handleCoverUpload = (e) => {
  const file = e.target.files?.[0]
  if (file) readCoverFile(file)
}

const handleCoverDrop = (e) => {
  isDraggingCover.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) readCoverFile(file)
}

const removeCover = () => {
  coverPreview.value = null
  articleForm.value.coverImg = null
  if (coverInput.value) coverInput.value.value = ''
}

const appendTag = (rawTag) => {
  const tag = String(rawTag || '').trim()
  if (!tag) return
  if (articleForm.value.tags.length >= 5) {
    showNotification('最多支持添加 5 个标签', 'info')
    return
  }
  if (!articleForm.value.tags.includes(tag)) {
    articleForm.value.tags.push(tag)
  }
}

const addTag = () => {
  appendTag(newTag.value)
  newTag.value = ''
}

const handleTagEnter = (e) => {
  if (e?.isComposing || e?.keyCode === 229) return
  addTag()
}

const removeTag = (tag) => {
  articleForm.value.tags = articleForm.value.tags.filter((t) => t !== tag)
}

const loadPortfolios = async () => {
  try {
    const response = await portfolioAPI.getAllPortfolios()
    portfolios.value = Array.isArray(response) ? response : (response?.data || [])
  } catch {
    portfolios.value = []
  }
}

const onPortfolioSelectChange = () => {
  articleForm.value.portfolioId = selectedPortfolioId.value
}

const selectPortfolio = (id) => {
  selectedPortfolioId.value = id
  articleForm.value.portfolioId = id
}

const createNewPortfolio = async () => {
  const name = newPortfolioName.value.trim()
  if (!name || isCreatingPortfolio.value) return
  isCreatingPortfolio.value = true
  try {
    const newPortfolio = await portfolioAPI.createPortfolio({ title: name })
    if (newPortfolio?.id) {
      portfolios.value.push(newPortfolio)
      selectPortfolio(newPortfolio.id)
      newPortfolioName.value = ''
      showNotification(`已创建作品集「${newPortfolio.name || name}」`, 'success')
    }
  } catch (error) {
    showNotification('创建作品集失败', 'danger')
  } finally {
    isCreatingPortfolio.value = false
  }
}

const handlePortfolioEnter = (e) => {
  if (e?.isComposing || e?.keyCode === 229) return
  createNewPortfolio()
}

const getSelectedPortfolioName = () => {
  if (articleForm.value.portfolioId) {
    const portfolio = portfolios.value.find((p) => String(p.id) === String(articleForm.value.portfolioId))
    return portfolio ? portfolio.name : ''
  }
  return newPortfolioName.value.trim() || ''
}

const clearPortfolio = () => {
  selectedPortfolioId.value = ''
  articleForm.value.portfolioId = ''
  newPortfolioName.value = ''
}

const triggerMarkdownImport = () => {
  markdownInput.value?.click()
}

const handleMarkdownImport = async (event) => {
  const file = event.target.files?.[0]
  if (!file) return

  try {
    const text = await file.text()
    const parsed = matter(text)
    const { data: frontMatter, content: rawContent } = parsed

    let title = frontMatter.title || ''
    let content = rawContent

    if (!title) {
      const h1Match = content.match(/^#\s+(.+)$/m)
      if (h1Match) {
        title = h1Match[1].trim()
        content = content.replace(/^#\s+.+$/m, '').trim()
      } else {
        title = file.name.replace(/\.(md|markdown)$/i, '')
      }
    }

    articleForm.value.title = title
    articleForm.value.content = content
    articleForm.value.excerpt = frontMatter.excerpt || frontMatter.description || ''

    if (frontMatter.tags) {
      if (Array.isArray(frontMatter.tags)) {
        articleForm.value.tags = frontMatter.tags.slice(0, 5)
      } else if (typeof frontMatter.tags === 'string') {
        articleForm.value.tags = frontMatter.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 5)
      }
    }

    if (frontMatter.portfolio) {
      const existingPortfolio = portfolios.value.find(
        (p) => p.name.toLowerCase() === frontMatter.portfolio.toLowerCase()
      )
      if (existingPortfolio) {
        selectPortfolio(existingPortfolio.id)
      } else {
        newPortfolioName.value = frontMatter.portfolio
      }
    }

    if (editorInstance) {
      editorInstance.setValue(articleForm.value.content)
      updateWordCount()
    }

    showNotification('Markdown 导入成功', 'success')
  } catch (error) {
    console.error('导入Markdown失败:', error)
    showNotification('导入失败：' + error.message, 'danger')
  } finally {
    if (markdownInput.value) markdownInput.value.value = ''
  }
}

const loadArticleForEdit = async (articleSlug) => {
  try {
    autoSaveStatus.value = ''
    const article = await articleAPI.getArticleBySlug(articleSlug)
    const articleData = article?.data || article
    if (articleData && articleData.articleId) {
      articleForm.value = {
        title: articleData.title || '',
        excerpt: articleData.excerpt || '',
        content: articleData.content || '',
        tags: articleData.tags ? articleData.tags.map((tag) => tag.name) : [],
        portfolioId: articleData.portfolioId || '',
        allowComments: articleData.allowComments !== false,
        coverImg: null
      }
      if (articleData.coverImg || articleData.backgroundUrl) {
        coverPreview.value = articleData.coverImg || articleData.backgroundUrl
      }
      if (articleData.portfolioId) {
        selectedPortfolioId.value = articleData.portfolioId
      }
      editingArticleId.value = articleData.articleId
      isEditMode.value = true

      if (editorInstance) {
        editorInstance.setValue(articleForm.value.content)
        updateWordCount()
      }
      showNotification('文章已加载', 'success')
    } else {
      showNotification('文章数据为空', 'danger')
    }
  } catch (error) {
    showNotification('加载文章失败：' + (error.message || '未知错误'), 'danger')
  }
}

const loadDraftForEdit = async (draftId) => {
  try {
    autoSaveStatus.value = ''
    const draft = await articleAPI.getDraftById(draftId)
    const draftData = draft?.data || draft
    if (draftData && draftData.articleId) {
      articleForm.value = {
        title: draftData.title || '',
        excerpt: draftData.excerpt || '',
        content: draftData.content || '',
        tags: draftData.tags ? draftData.tags : [],
        portfolioId: draftData.portfolioId || '',
        allowComments: true,
        coverImg: null
      }
      if (draftData.portfolioId) {
        selectedPortfolioId.value = draftData.portfolioId
      }
      editingArticleId.value = draftData.articleId

      if (editorInstance) {
        editorInstance.setValue(articleForm.value.content)
        updateWordCount()
      }
      showNotification('草稿已加载', 'success')
    } else {
      showNotification('草稿数据为空', 'danger')
    }
  } catch (error) {
    showNotification('加载草稿失败：' + (error.message || '未知错误'), 'danger')
  }
}

onMounted(async () => {
  if (!authStore.isAuthenticated) {
    router.push('/login')
    return
  }
  await nextTick()
  await initEditor()
  loadPortfolios()
})

onUnmounted(() => {
  if (editorInstance) {
    editorInstance.destroy()
    editorInstance = null
  }
  if (autoSaveTimeout.value) {
    clearTimeout(autoSaveTimeout.value)
    autoSaveTimeout.value = null
  }
  if (notificationTimer) {
    clearTimeout(notificationTimer)
    notificationTimer = null
  }
  autoSaveStatus.value = ''
})

watch(
  () => route.query,
  (query) => {
    if (query.edit) {
      loadArticleForEdit(query.edit)
    } else if (query.draft) {
      loadDraftForEdit(query.draft)
    }
  },
  { immediate: true }
)
</script>

<style scoped>
.publish-page {
  position: relative;
  overflow-x: hidden;
  min-block-size: 100dvh;
  padding: 90px 24px 24px;
  background-color: #eef2f8;
  background-image:
    radial-gradient(62% 52% at 10% 12% var(--in-oklab, ), rgba(246, 185, 59, 0.34) 0%, transparent 65%),
    radial-gradient(56% 52% at 88% 18% var(--in-oklab, ), rgba(96, 165, 250, 0.28) 0%, transparent 65%),
    radial-gradient(58% 55% at 72% 88% var(--in-oklab, ), rgba(251, 146, 60, 0.22) 0%, transparent 65%),
    radial-gradient(48% 45% at 22% 86% var(--in-oklab, ), rgba(56, 189, 248, 0.2) 0%, transparent 65%),
    linear-gradient(160deg var(--in-oklab, ), #f6f8fc 0%, #eef2f8 55%, #f5f2eb 100%);
  display: flex;
  flex-direction: column;
  color: #1d1d1f;
}

/* 悬浮通知胶囊 */
.floating-toast {
  position: fixed;
  top: 86px;
  right: 28px;
  z-index: 2100;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(0, 0, 0, 0.07);
  box-shadow: 0 12px 30px -8px rgba(0, 0, 0, 0.12);
  font-size: 0.86rem;
  font-weight: 500;
}

.floating-toast.toast-success { color: #166534; }
.floating-toast.toast-danger { color: #b42318; }
.floating-toast.toast-info { color: #1d4ed8; }

.toast-close-btn {
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.6;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  padding: 0 2px;
}

.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: opacity 0.24s ease, transform 0.24s ease;
}

.toast-slide-enter-from,
.toast-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* 主玻璃容器 */
.unified-editor-container {
  position: relative;
  isolation: isolate;
  max-inline-size: 1320px;
  inline-size: 100%;
  block-size: calc(100dvh - 114px);
  min-block-size: 600px;
  margin-inline: auto;
  border-radius: 28px;
  padding: 20px 28px 24px;
  display: flex;
  flex-direction: column;
  background: linear-gradient(
    155deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.64) 0%,
    rgba(255, 255, 255, 0.38) 52%,
    rgba(255, 255, 255, 0.54) 100%
  );
  backdrop-filter: blur(36px) saturate(210%);
  -webkit-backdrop-filter: blur(36px) saturate(210%);
  border: 1px solid rgba(255, 255, 255, 0.85);
  box-shadow:
    0 28px 64px -18px rgba(15, 23, 42, 0.14),
    0 8px 22px -6px rgba(15, 23, 42, 0.06),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.96),
    inset 1px 0 1px rgba(255, 255, 255, 0.68),
    inset 0 -2px 4px rgba(15, 23, 42, 0.04);
}

.unified-editor-container::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(95% 42% at 22% 0%, rgba(255, 255, 255, 0.65) 0%, transparent 65%);
  z-index: 0;
}

.unified-editor-container > * {
  position: relative;
  z-index: 1;
}

/* 顶部标题区 */
.title-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding-block-end: 14px;
  border-block-end: 1px solid rgba(0, 0, 0, 0.06);
  flex-shrink: 0;
}

.title-input-group {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 360px;
  min-inline-size: 0;
}

.header-title-input {
  flex: 1;
  min-inline-size: 0;
  border: none;
  background: transparent;
  font-size: 1.55rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #1d1d1f;
  padding: 4px 0;
  outline: none;
}

.header-title-input::placeholder {
  color: #aeaeb2;
  font-weight: 600;
}

.title-counter {
  font-size: 0.78rem;
  color: #86868b;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.title-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
}

.auto-save-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.04);
  font-size: 0.76rem;
  font-weight: 500;
  color: #6e6e73;
}

.auto-save-pill.saved {
  background: rgba(52, 199, 89, 0.12);
  color: #166534;
}

.auto-save-pill.saving {
  background: rgba(246, 185, 59, 0.15);
  color: #9a6b12;
}

.auto-save-pill.failed {
  background: rgba(255, 59, 48, 0.1);
  color: #b42318;
}

.toolbar-divider {
  width: 1px;
  height: 16px;
  background: rgba(0, 0, 0, 0.09);
  margin-inline: 2px;
  flex-shrink: 0;
}

.apple-toolbar-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  border-radius: 999px;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Helvetica Neue', sans-serif;
  font-size: 0.84rem;
  letter-spacing: -0.01em;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  -webkit-font-smoothing: antialiased;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.16s ease,
    box-shadow 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
}

.apple-toolbar-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.apple-toolbar-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(0, 113, 227, 0.28);
}

.apple-toolbar-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

/* Tier 1：安静工具按钮（导入 Markdown） */
.apple-btn-quiet {
  padding: 0 13px;
  border: 1px solid transparent;
  background: transparent;
  color: #515154;
  font-weight: 500;
}

.apple-btn-quiet:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.055);
  color: #1d1d1f;
}

/* Tier 2：毛玻璃次级胶囊（保存草稿 / 取消） */
.apple-btn-secondary {
  padding: 0 15px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  color: #1d1d1f;
  font-weight: 500;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 4px 12px -4px rgba(15, 23, 42, 0.08);
}

.apple-btn-secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(0, 0, 0, 0.12);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 1),
    0 2px 6px rgba(0, 0, 0, 0.06),
    0 6px 16px -6px rgba(15, 23, 42, 0.12);
}

/* Tier 3：Apple 高对比度主行动胶囊（发布文章 / 确认发布） */
.apple-btn-primary {
  padding: 0 18px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: linear-gradient(180deg, #2d2d30 0%, #1d1d1f 100%);
  color: #ffffff;
  font-weight: 600;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 1px 2px rgba(0, 0, 0, 0.14),
    0 8px 20px -6px rgba(29, 29, 31, 0.42);
}

.apple-btn-primary:hover:not(:disabled) {
  background: linear-gradient(180deg, #3a3a3d 0%, #262629 100%);
  transform: translateY(-0.5px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.26),
    0 3px 8px rgba(0, 0, 0, 0.16),
    0 10px 24px -6px rgba(29, 29, 31, 0.48);
}

.apple-btn-primary:active:not(:disabled) {
  transform: scale(0.97);
}

/* 元信息条 */
.editor-meta-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 2px;
  flex-shrink: 0;
}

.editor-section-title {
  font-size: 0.82rem;
  font-weight: 600;
  color: #86868b;
  letter-spacing: 0.01em;
}

.editor-meta-right {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
  color: #86868b;
  font-variant-numeric: tabular-nums;
}

.meta-dot {
  opacity: 0.5;
}

/* Vditor 容器美化 */
.content-editor-wrapper {
  position: relative;
  flex: 1;
  min-block-size: 0;
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.84);
  background: linear-gradient(
    180deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.76) 0%,
    rgba(255, 255, 255, 0.64) 100%
  );
  backdrop-filter: blur(20px) saturate(170%);
  -webkit-backdrop-filter: blur(20px) saturate(170%);
  box-shadow:
    0 12px 30px -12px rgba(15, 23, 42, 0.08),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.94),
    inset 0 -1px 2px rgba(15, 23, 42, 0.03);
}

.vditor-surface {
  height: 100%;
}

.content-editor-wrapper :deep(.vditor) {
  border: none;
  border-radius: 20px;
  background: transparent;
  --panel-background-color: rgba(255, 255, 255, 0.72);
  --toolbar-background-color: rgba(255, 255, 255, 0.48);
  --border-color: rgba(255, 255, 255, 0.65);
  --hover-background-color: rgba(246, 185, 59, 0.16);
  --second-color: #6e6e73;
}

.content-editor-wrapper :deep(.vditor-toolbar) {
  padding: 8px 16px !important;
  border-bottom: 1px solid rgba(0, 0, 0, 0.055);
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.72) 0%,
    rgba(255, 255, 255, 0.42) 100%
  );
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.content-editor-wrapper :deep(.vditor-toolbar__item button) {
  border-radius: 9px;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.content-editor-wrapper :deep(.vditor-toolbar__item button:hover),
.content-editor-wrapper :deep(.vditor-toolbar__item--current button) {
  color: #b4690e;
  background-color: rgba(246, 185, 59, 0.16);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
}

.content-editor-wrapper :deep(.vditor-ir pre.vditor-reset) {
  padding: 26px 34px !important;
  font-size: 1rem;
  line-height: 1.75;
  color: #1d1d1f;
  background: transparent;
}

/* 原生发布设置 Dialog（Top-Layer 液态玻璃入退场动画） */
.publish-dialog {
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  max-inline-size: min(94vw, 920px);
  inline-size: 920px;
  max-block-size: 90dvh;
  overflow: visible;
  opacity: 0;
  transition-property: opacity, transform, display, overlay;
  transition-duration: 0.28s;
  transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  transition-behavior: allow-discrete;
}

@media (prefers-reduced-motion: no-preference) {
  .publish-dialog {
    transform: scale(0.95) translateY(8px);
  }
}

.publish-dialog::backdrop {
  background: rgba(15, 23, 42, 0);
  backdrop-filter: blur(0px);
  -webkit-backdrop-filter: blur(0px);
  transition-property: background-color, backdrop-filter, display, overlay;
  transition-duration: 0.28s;
  transition-timing-function: ease-out;
  transition-behavior: allow-discrete;
}

.publish-dialog[open]:where(:not([data-closing])) {
  opacity: 1;
}

@media (prefers-reduced-motion: no-preference) {
  .publish-dialog[open]:where(:not([data-closing])) {
    transform: scale(1) translateY(0);
  }
}

.publish-dialog[open]:where(:not([data-closing]))::backdrop {
  background: rgba(15, 23, 42, 0.28);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
}

@starting-style {
  .publish-dialog[open]:where(:not([data-closing])) {
    opacity: 0;
  }
  .publish-dialog[open]:where(:not([data-closing]))::backdrop {
    background: rgba(15, 23, 42, 0);
    backdrop-filter: blur(0px);
    -webkit-backdrop-filter: blur(0px);
  }
}

@media (prefers-reduced-motion: no-preference) {
  @starting-style {
    .publish-dialog[open]:where(:not([data-closing])) {
      transform: scale(0.95) translateY(8px);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .publish-dialog,
  .publish-dialog::backdrop {
    transition-duration: 0.1s;
  }
}

.publish-modal-card {
  position: relative;
  display: flex;
  flex-direction: column;
  max-block-size: 88dvh;
  border-radius: 28px;
  background: linear-gradient(
    155deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.78) 0%,
    rgba(248, 250, 254, 0.62) 55%,
    rgba(255, 252, 245, 0.72) 100%
  );
  backdrop-filter: blur(40px) saturate(210%);
  -webkit-backdrop-filter: blur(40px) saturate(210%);
  border: 1px solid rgba(255, 255, 255, 0.92);
  box-shadow:
    0 36px 80px -20px rgba(15, 23, 42, 0.28),
    0 8px 24px -6px rgba(15, 23, 42, 0.1),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.98),
    inset 1px 0 1px rgba(255, 255, 255, 0.75),
    inset 0 -2px 5px rgba(15, 23, 42, 0.05);
  overflow: hidden;
}

.publish-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 26px 16px;
  border-block-end: 1px solid rgba(255, 255, 255, 0.7);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.3) 100%);
}

.modal-heading {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #1d1d1f;
}

.modal-subheading {
  margin: 3px 0 0;
  font-size: 0.82rem;
  color: #86868b;
}

.modal-close-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.055);
  color: #515154;
  font-size: 0.88rem;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.modal-close-btn:hover {
  background: rgba(0, 0, 0, 0.1);
}

.publish-modal-body {
  flex: 1;
  min-block-size: 0;
  overflow-y: auto;
  padding: 20px 26px;
  overscroll-behavior: contain;
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.settings-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-inline-size: 0;
}

.setting-card {
  background: linear-gradient(
    160deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.78) 0%,
    rgba(255, 255, 255, 0.52) 100%
  );
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.88);
  border-radius: 18px;
  padding: 16px 18px;
  box-shadow:
    0 10px 26px -10px rgba(15, 23, 42, 0.08),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.96),
    inset 0 -1px 2px rgba(15, 23, 42, 0.03);
}

.setting-card.compact {
  padding: 14px 18px;
}

.setting-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-block-end: 10px;
}

.setting-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  font-weight: 600;
  color: #1d1d1f;
  margin: 0;
}

.required-badge {
  font-size: 0.7rem;
  font-weight: 600;
  color: #b42318;
  background: rgba(255, 59, 48, 0.09);
  padding: 2px 7px;
  border-radius: 999px;
}

.optional-badge {
  font-size: 0.74rem;
  font-weight: 500;
  color: #86868b;
}

.ai-summary-buttons {
  display: flex;
  gap: 6px;
}

.mini-action-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
  font-size: 0.76rem;
  font-weight: 500;
  color: #1d1d1f;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.mini-action-btn.ai {
  color: #9a6b12;
  border-color: rgba(246, 185, 59, 0.42);
  background: rgba(246, 185, 59, 0.1);
}

.mini-action-btn.ai:hover:not(:disabled) {
  background: rgba(246, 185, 59, 0.2);
}

.mini-action-btn.danger {
  color: #b42318;
  border-color: rgba(255, 59, 48, 0.22);
  background: rgba(255, 59, 48, 0.05);
}

.mini-action-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.apple-textarea,
.apple-input,
.apple-select {
  inline-size: 100%;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 10px;
  background: #fff;
  padding: 9px 12px;
  font: inherit;
  font-size: max(1rem, 0.9rem);
  color: #1d1d1f;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.apple-textarea {
  resize: vertical;
  min-block-size: 82px;
  line-height: 1.55;
}

.apple-textarea:focus-visible,
.apple-input:focus-visible,
.apple-select:focus-visible {
  outline: none;
  border-color: #e58e26;
  box-shadow: 0 0 0 3px rgba(246, 185, 59, 0.18);
}

.apple-textarea.invalid {
  border-color: #d70015;
  box-shadow: 0 0 0 3px rgba(255, 59, 48, 0.12);
}

.field-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-block-start: 8px;
  font-size: 0.75rem;
}

.field-hint-text {
  color: #86868b;
}

.field-error-text {
  color: #d70015;
  font-weight: 500;
}

.char-counter {
  color: #86868b;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.char-counter.warn {
  color: #c2410c;
  font-weight: 600;
}

/* 封面拖拽区 */
.cover-dropzone {
  position: relative;
  inline-size: 100%;
  aspect-ratio: 16 / 9;
  max-block-size: 170px;
  border-radius: 12px;
  border: 1.5px dashed rgba(0, 0, 0, 0.14);
  background-color: rgba(0, 0, 0, 0.015);
  background-size: cover;
  background-position: center;
  display: grid;
  place-items: center;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.cover-dropzone:hover,
.cover-dropzone.dragging {
  border-color: #e58e26;
  background-color: rgba(246, 185, 59, 0.06);
}

.cover-dropzone:focus-visible {
  outline: 2px solid #e58e26;
  outline-offset: 2px;
}

.cover-dropzone.has-cover {
  border-style: solid;
  border-color: rgba(0, 0, 0, 0.08);
}

.cover-placeholder {
  text-align: center;
  padding: 16px;
}

.cover-upload-title {
  margin: 0 0 4px;
  font-size: 0.86rem;
  font-weight: 600;
  color: #1d1d1f;
}

.cover-upload-hint {
  margin: 0;
  font-size: 0.75rem;
  color: #86868b;
}

.cover-hover-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.42);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 0.86rem;
  font-weight: 600;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.cover-dropzone.has-cover:hover .cover-hover-overlay {
  opacity: 1;
}

/* 标签 */
.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-block-end: 10px;
}

.tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(246, 185, 59, 0.16);
  border: 1px solid rgba(246, 185, 59, 0.3);
  color: #5c3d04;
  font-size: 0.8rem;
  font-weight: 500;
}

.tag-remove-btn {
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.65;
  padding: 0;
  cursor: pointer;
  font-size: 0.9rem;
  line-height: 1;
}

.tag-input-row {
  display: flex;
  gap: 8px;
}

.inline-add-btn {
  flex-shrink: 0;
  padding: 0 15px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.035);
  color: #1d1d1f;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.inline-add-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.07);
}

.inline-add-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.quick-tags-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-block-start: 10px;
}

.quick-tag-chip {
  border: 1px solid rgba(0, 0, 0, 0.07);
  background: rgba(0, 0, 0, 0.02);
  color: #515154;
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 0.74rem;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.quick-tag-chip:hover:not(:disabled) {
  border-color: rgba(246, 185, 59, 0.45);
  background: rgba(246, 185, 59, 0.1);
  color: #7c5106;
}

/* 作品集 */
.portfolio-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.select-wrap {
  position: relative;
}

.apple-select {
  appearance: none;
  padding-inline-end: 34px;
  cursor: pointer;
}

.select-chevron {
  position: absolute;
  inset-inline-end: 13px;
  top: 46%;
  transform: translateY(-50%);
  color: #86868b;
  font-size: 0.95rem;
  pointer-events: none;
}

.selected-portfolio-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(52, 199, 89, 0.09);
  border: 1px solid rgba(52, 199, 89, 0.22);
  color: #166534;
  font-size: 0.82rem;
}

.chip-clear-btn {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.95rem;
  line-height: 1;
  cursor: pointer;
}

/* 品牌一致性 Checkbox（含 @supports not 回退） */
.brand-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  font-size: 0.88rem;
  color: #1d1d1f;
  min-block-size: 32px;
}

.brand-checkbox {
  width: 17px;
  height: 17px;
  accent-color: #c27803;
  cursor: pointer;
}

@supports not (accent-color: #c27803) {
  .brand-checkbox {
    position: absolute;
    clip-path: inset(50%);
    overflow: hidden;
    width: 1px;
    height: 1px;
  }

  .checkbox-text {
    position: relative;
    padding-inline-start: 26px;
  }

  .checkbox-text::before {
    content: '';
    position: absolute;
    inset-inline-start: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 17px;
    height: 17px;
    border: 1.5px solid #86868b;
    border-radius: 5px;
    background: #fff;
  }

  .brand-checkbox:checked + .checkbox-text::before {
    background: #c27803;
    border-color: #c27803;
  }

  .brand-checkbox:checked + .checkbox-text::after {
    content: '✓';
    position: absolute;
    inset-inline-start: 3px;
    top: 50%;
    transform: translateY(-50%);
    color: #fff;
    font-size: 0.76rem;
    font-weight: 700;
  }
}

.modal-error-banner {
  margin-block-start: 14px;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(255, 59, 48, 0.09);
  border: 1px solid rgba(255, 59, 48, 0.22);
  color: #b42318;
  font-size: 0.84rem;
  font-weight: 500;
}

.publish-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 26px;
  border-block-start: 1px solid rgba(0, 0, 0, 0.055);
  background: rgba(255, 255, 255, 0.78);
}

.footer-status-note {
  font-size: 0.82rem;
  color: #86868b;
}

.footer-btn-group {
  display: flex;
  align-items: center;
  gap: 10px;
}


.spinner-inline {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid rgba(246, 185, 59, 0.25);
  border-radius: 50%;
  border-top-color: #d99b18;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.custom-scroller {
  --scrollbar-thumb: rgba(134, 134, 139, 0.42);
  --scrollbar-track: transparent;
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}

.visually-hidden {
  position: absolute;
  clip-path: inset(50%);
  overflow: hidden;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
  white-space: nowrap;
}

@media (max-width: 900px) {
  .publish-page {
    padding: 84px 12px 18px;
  }

  .unified-editor-container {
    padding: 14px 16px;
    block-size: auto;
    min-block-size: calc(100dvh - 102px);
  }

  .content-editor-wrapper {
    min-block-size: 460px;
  }

  .settings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
