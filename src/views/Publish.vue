<template>
  <div class="publish-page">
    <!-- 悬浮玻璃通知胶囊 -->
    <Transition name="toast-slide">
      <div
        v-if="notification.show"
        class="floating-toast"
        :class="`toast-${notification.type}`"
        role="status"
        aria-live="polite"
      >
        <i
          :class="
            notification.type === 'success'
              ? 'fas fa-check-circle'
              : notification.type === 'info'
                ? 'fas fa-info-circle'
                : 'fas fa-exclamation-circle'
          "
          aria-hidden="true"
        ></i>
        <span>{{ notification.message }}</span>
        <button
          type="button"
          class="toast-close-btn"
          aria-label="关闭通知"
          @click="notification.show = false"
        >
          <i class="fas fa-times"></i>
        </button>
      </div>
    </Transition>

    <!-- 主玻璃创作工作台 -->
    <div class="unified-editor-container glass-panel">
      <!-- 顶部标题与操作栏 -->
      <header class="title-section">
        <div class="title-input-group">
          <span class="title-icon-badge" aria-hidden="true">
            <i class="fas fa-feather-alt"></i>
          </span>
          <label for="articleTitleInput" class="visually-hidden">文章标题</label>
          <input
            id="articleTitleInput"
            v-model="articleForm.title"
            type="text"
            class="header-title-input"
            placeholder="请输入一个吸引人的文章标题..."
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
              saved: autoSaveStatus.includes('已自动保存'),
              failed: autoSaveStatus.includes('失败')
            }"
          >
            <span v-if="autoSaveStatus === '正在自动保存...'" class="spinner-inline"></span>
            <i
              v-else
              class="fas"
              :class="{
                'fa-check-circle': autoSaveStatus.includes('已自动保存'),
                'fa-exclamation-circle': autoSaveStatus === '自动保存失败',
                'fa-circle': autoSaveStatus.includes('未保存')
              }"
            ></i>
            <span>{{ autoSaveStatus }}</span>
          </span>

          <LiquidGlass
            tag="button"
            type="button"
            class="studio-glass-btn"
            tone="light"
            :border-radius="999"
            :blur="12"
            :displacement-scale="10"
            interactive
            title="导入 Markdown 文件"
            @click="triggerMarkdownImport"
          >
            <i class="fas fa-file-import"></i>
            <span class="btn-label">导入 Markdown</span>
          </LiquidGlass>

          <LiquidGlass
            tag="button"
            type="button"
            class="studio-glass-btn"
            tone="light"
            :border-radius="999"
            :blur="12"
            :displacement-scale="10"
            interactive
            :disabled="isSaving"
            @click="saveDraft"
          >
            <i class="fas" :class="isSaving ? 'fa-spinner fa-spin' : 'fa-bookmark'"></i>
            <span class="btn-label">{{ isSaving ? '保存中...' : '保存草稿' }}</span>
          </LiquidGlass>

          <LiquidGlass
            tag="button"
            type="button"
            class="studio-publish-btn"
            tone="gold"
            :border-radius="999"
            :blur="14"
            :displacement-scale="14"
            interactive
            @click="openPublishModal"
          >
            <i class="fas fa-paper-plane"></i>
            <span>{{ isEditMode ? '更新文章' : '发布文章' }}</span>
          </LiquidGlass>
        </div>
      </header>

      <!-- 正文状态与统计条 -->
      <div class="editor-meta-bar">
        <div class="editor-meta-left">
          <span id="articleContentLabel" class="editor-section-badge">
            <i class="fas fa-pen-nib"></i>
            Markdown 正文创作
          </span>
          <span class="editor-tip">支持实时预览、图片拖拽上传及代码块高亮</span>
        </div>

        <div class="editor-meta-right">
          <span class="stat-pill">
            <i class="fas fa-align-left"></i>
            {{ wordCount }} 字
          </span>
          <span class="stat-pill">
            <i class="far fa-clock"></i>
            约 {{ estimatedReadMinutes }} 分钟阅读
          </span>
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
          <div class="modal-title-wrap">
            <span class="modal-title-badge" aria-hidden="true">
              <i class="fas fa-sliders-h"></i>
            </span>
            <div>
              <h2 id="publish-dialog-title" class="modal-heading">
                {{ isEditMode ? '更新文章设置' : '发布设置' }}
              </h2>
              <p class="modal-subheading">完善摘要、封面、标签与作品集归属，让读者更快发现你的内容</p>
            </div>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="关闭发布设置"
            @click="closePublishModal"
          >
            <i class="fas fa-times"></i>
          </button>
        </header>

        <div class="publish-modal-body custom-scroller">
          <div class="settings-grid">
            <!-- 左列：摘要 + 封面 + 标签 -->
            <div class="settings-column">
              <!-- 文章摘要 -->
              <section class="setting-card">
                <div class="setting-header-row">
                  <label for="articleExcerpt" class="setting-label">
                    <i class="fas fa-align-left"></i>
                    文章摘要
                    <span class="required-badge">必填</span>
                  </label>

                  <div class="ai-summary-buttons">
                    <button
                      type="button"
                      class="mini-action-btn ai"
                      :disabled="!articleForm.content.trim() || isGeneratingSummary"
                      title="使用 AI 根据正文自动提取摘要"
                      @click="generateAISummary"
                    >
                      <i class="fas" :class="isGeneratingSummary ? 'fa-spinner fa-spin' : 'fa-magic'"></i>
                      <span>{{ isGeneratingSummary ? '生成中...' : 'AI 生成摘要' }}</span>
                    </button>
                    <button
                      v-if="articleForm.excerpt"
                      type="button"
                      class="mini-action-btn danger"
                      title="清空摘要"
                      @click="clearExcerpt"
                    >
                      <i class="fas fa-trash-alt"></i>
                      <span>清空</span>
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
                  placeholder="用简明的一段话概括文章核心观点，或点击右上角 AI 自动提取..."
                  @blur="excerptTouched = true"
                  @input="onExcerptInput"
                ></textarea>

                <div id="excerpt-help" class="field-footer">
                  <span v-if="showExcerptError" class="field-error-text" role="alert">
                    <i class="fas fa-exclamation-circle"></i>
                    请先填写文章摘要后再发布
                  </span>
                  <span v-else class="field-hint-text">摘要会展示在首页信息流与社交分享卡片中</span>
                  <span class="char-counter" :class="{ warn: articleForm.excerpt.length > 260 }">
                    {{ articleForm.excerpt.length }}/300
                  </span>
                </div>
              </section>

              <!-- 封面图片 -->
              <section class="setting-card">
                <div class="setting-header-row">
                  <span class="setting-label">
                    <i class="fas fa-image"></i>
                    封面图片
                    <span class="optional-badge">可选</span>
                  </span>
                  <button
                    v-if="coverPreview"
                    type="button"
                    class="mini-action-btn danger"
                    @click="removeCover"
                  >
                    <i class="fas fa-trash-alt"></i>
                    <span>移除封面</span>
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
                    <div class="cover-upload-icon">
                      <i class="fas fa-cloud-upload-alt"></i>
                    </div>
                    <p class="cover-upload-title">点击上传或拖拽封面图至此</p>
                    <p class="cover-upload-hint">推荐 16:9 横版高清图（支持 JPG / PNG / WebP）</p>
                  </div>
                  <div v-else class="cover-hover-overlay">
                    <i class="fas fa-camera"></i>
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
                  <label for="tagInputField" class="setting-label">
                    <i class="fas fa-tags"></i>
                    文章标签
                    <span class="optional-badge">可选 · 最多 5 个</span>
                  </label>
                </div>

                <div v-if="articleForm.tags.length > 0" class="tags-container">
                  <span v-for="tag in articleForm.tags" :key="tag" class="tag-pill">
                    <span># {{ tag }}</span>
                    <button
                      type="button"
                      class="tag-remove-btn"
                      :aria-label="`移除标签 ${tag}`"
                      @click="removeTag(tag)"
                    >
                      <i class="fas fa-times"></i>
                    </button>
                  </span>
                </div>

                <div class="tag-input-row">
                  <input
                    id="tagInputField"
                    v-model="newTag"
                    type="text"
                    class="apple-input"
                    placeholder="输入标签后按回车确认..."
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
                  <span class="quick-tags-label">常用标签：</span>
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
                  <label for="portfolioSelect" class="setting-label">
                    <i class="fas fa-layer-group"></i>
                    收录到作品集
                    <span class="optional-badge">可选</span>
                  </label>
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
                    <i class="fas fa-chevron-down select-chevron" aria-hidden="true"></i>
                  </div>

                  <div class="tag-input-row">
                    <label for="newPortfolioInput" class="visually-hidden">新建作品集名称</label>
                    <input
                      id="newPortfolioInput"
                      v-model="newPortfolioName"
                      type="text"
                      class="apple-input"
                      placeholder="或者新建一个作品集名称..."
                      maxlength="40"
                      @keydown.enter.prevent="handlePortfolioEnter"
                    />
                    <button
                      type="button"
                      class="inline-add-btn"
                      :disabled="!newPortfolioName.trim() || isCreatingPortfolio"
                      @click="createNewPortfolio"
                    >
                      <span v-if="isCreatingPortfolio" class="spinner-inline"></span>
                      <span v-else>新建</span>
                    </button>
                  </div>

                  <div v-if="articleForm.portfolioId" class="selected-portfolio-chip">
                    <div class="chip-info">
                      <i class="fas fa-check-circle"></i>
                      <span>已选作品集：<strong>{{ getSelectedPortfolioName() }}</strong></span>
                    </div>
                    <button
                      type="button"
                      class="chip-clear-btn"
                      aria-label="取消选择作品集"
                      @click="clearPortfolio"
                    >
                      <i class="fas fa-times"></i>
                    </button>
                  </div>
                </div>
              </section>

              <!-- 互动与发布选项 -->
              <section class="setting-card compact">
                <div class="setting-header-row mb-2">
                  <span class="setting-label">
                    <i class="fas fa-sliders-h"></i>
                    互动选项
                  </span>
                </div>
                <label for="allowComments" class="brand-checkbox-label">
                  <input
                    id="allowComments"
                    v-model="articleForm.allowComments"
                    type="checkbox"
                    class="brand-checkbox"
                  />
                  <span class="checkbox-text">允许读者在文章下方发表评论与交流</span>
                </label>
              </section>
            </div>
          </div>

          <div v-if="publishErrorMessage" class="modal-error-banner" role="alert">
            <i class="fas fa-exclamation-triangle"></i>
            <span>{{ publishErrorMessage }}</span>
          </div>
        </div>

        <footer class="publish-modal-footer">
          <div class="footer-status-note">
            <i class="fas fa-check-circle" :class="{ ready: canActuallyPublish }"></i>
            <span>
              {{
                canActuallyPublish
                  ? `已就绪，将发布《${articleForm.title.trim()}》`
                  : '请先确保标题、正文与摘要均已填写'
              }}
            </span>
          </div>

          <div class="footer-btn-group">
            <button type="button" class="modal-cancel-btn" @click="closePublishModal">
              返回修改
            </button>
            <LiquidGlass
              tag="button"
              type="submit"
              class="studio-publish-btn"
              tone="gold"
              :border-radius="999"
              :blur="14"
              :displacement-scale="14"
              interactive
              :disabled="isPublishing"
            >
              <i class="fas" :class="isPublishing ? 'fa-spinner fa-spin' : 'fa-paper-plane'"></i>
              <span>{{ isPublishing ? '提交中...' : isEditMode ? '确认更新' : '确认发布' }}</span>
            </LiquidGlass>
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
import LiquidGlass from '@/components/LiquidGlass.vue'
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
  autoSaveStatus.value = '有未保存的更改...'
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
      placeholder: '在这里开始你的创作，支持标准 Markdown 语法与代码块...',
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
    showNotification('请先输入标题或正文内容再保存草稿', 'info')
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
    showNotification('草稿保存失败，请检查网络连接', 'danger')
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

const closePublishModal = () => {
  const dialog = publishDialogRef.value
  if (dialog && dialog.open) {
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
    publishErrorMessage.value = '请填写文章摘要后再发布，或点击「AI 生成摘要」自动提取'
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
      showNotification('文章更新成功！', 'success')
    } else {
      await articleAPI.publishArticle(payload)
      showNotification('文章发布成功！', 'success')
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
    showNotification('已自动生成文章摘要', 'success')
  } catch (error) {
    showNotification('AI 摘要生成失败，请手动输入或重试', 'danger')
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
    showNotification('创建作品集失败，请重试', 'danger')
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
    showNotification('正在解析 Markdown 文件...', 'info')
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

    showNotification('Markdown 文件导入成功！', 'success')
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
      showNotification('文章加载成功，可以开始编辑', 'success')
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
      showNotification('草稿加载成功，可以继续编辑', 'success')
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
  min-block-size: 100dvh;
  padding: 90px 24px 24px;
  background-color: #fbfbfd;
  background-image:
    radial-gradient(circle at 8% 10%, rgba(246, 185, 59, 0.1) 0%, transparent 40%),
    radial-gradient(circle at 92% 85%, rgba(66, 153, 225, 0.08) 0%, transparent 42%);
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
  padding: 10px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 12px 30px -8px rgba(0, 0, 0, 0.14);
  font-size: 0.88rem;
  font-weight: 600;
}

.floating-toast.toast-success { color: #166534; }
.floating-toast.toast-danger { color: #b42318; }
.floating-toast.toast-info { color: #1d4ed8; }

.toast-close-btn {
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.65;
  cursor: pointer;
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
  max-inline-size: 1380px;
  inline-size: 100%;
  block-size: calc(100dvh - 114px);
  min-block-size: 600px;
  margin-inline: auto;
  border-radius: 26px;
  padding: 20px 26px 22px;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(28px) saturate(190%);
  -webkit-backdrop-filter: blur(28px) saturate(190%);
  border: 1px solid rgba(255, 255, 255, 0.85);
  box-shadow:
    0 20px 50px -16px rgba(0, 0, 0, 0.08),
    0 2px 8px rgba(0, 0, 0, 0.02),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

/* 顶部标题区 */
.title-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding-block-end: 16px;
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

.title-icon-badge {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: linear-gradient(135deg, #f6b93b 0%, #e58e26 100%);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 1rem;
  box-shadow: 0 8px 18px -4px rgba(246, 185, 59, 0.45);
  flex-shrink: 0;
}

.header-title-input {
  flex: 1;
  min-inline-size: 0;
  border: none;
  background: transparent;
  font-size: 1.4rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #1d1d1f;
  padding: 6px 0;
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
  gap: 10px;
  flex-shrink: 0;
}

.auto-save-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.045);
  font-size: 0.78rem;
  font-weight: 500;
  color: #6e6e73;
}

.auto-save-pill.saved {
  background: rgba(52, 199, 89, 0.12);
  color: #166534;
}

.auto-save-pill.saving {
  background: rgba(246, 185, 59, 0.16);
  color: #9a6b12;
}

.auto-save-pill.failed {
  background: rgba(255, 59, 48, 0.12);
  color: #b42318;
}

.studio-glass-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 16px;
  font-size: 0.86rem;
  font-weight: 600;
  color: #1d1d1f;
}

.studio-publish-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 20px;
  font-size: 0.88rem;
  font-weight: 700;
  color: #362503;
}

.studio-glass-btn:disabled,
.studio-publish-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 元信息条 */
.editor-meta-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 2px;
  flex-shrink: 0;
}

.editor-meta-left,
.editor-meta-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.editor-section-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.86rem;
  font-weight: 700;
  color: #1d1d1f;
}

.editor-section-badge i {
  color: #e58e26;
}

.editor-tip {
  font-size: 0.8rem;
  color: #86868b;
}

.stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.04);
  font-size: 0.78rem;
  font-weight: 600;
  color: #515154;
  font-variant-numeric: tabular-nums;
}

/* Vditor 容器美化 */
.content-editor-wrapper {
  position: relative;
  flex: 1;
  min-block-size: 0;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.07);
  background: rgba(255, 255, 255, 0.9);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.02);
}

.vditor-surface {
  height: 100%;
}

.content-editor-wrapper :deep(.vditor) {
  border: none;
  border-radius: 18px;
  --panel-background-color: rgba(255, 255, 255, 0.94);
  --toolbar-background-color: rgba(248, 249, 251, 0.92);
  --border-color: rgba(0, 0, 0, 0.06);
  --hover-background-color: rgba(246, 185, 59, 0.14);
  --second-color: #6e6e73;
}

.content-editor-wrapper :deep(.vditor-toolbar) {
  padding: 6px 14px !important;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(249, 250, 252, 0.9);
}

.content-editor-wrapper :deep(.vditor-toolbar__item button) {
  border-radius: 8px;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.content-editor-wrapper :deep(.vditor-toolbar__item button:hover),
.content-editor-wrapper :deep(.vditor-toolbar__item--current button) {
  color: #b4690e;
  background-color: rgba(246, 185, 59, 0.16);
}

.content-editor-wrapper :deep(.vditor-ir pre.vditor-reset) {
  padding: 24px 34px !important;
  font-size: 1rem;
  line-height: 1.75;
  color: #1d1d1f;
  background: transparent;
}

/* 原生发布设置 Dialog */
.publish-dialog {
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  max-inline-size: min(94vw, 980px);
  inline-size: 980px;
  max-block-size: 90dvh;
  overflow: visible;
}

.publish-dialog::backdrop {
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.publish-modal-card {
  display: flex;
  flex-direction: column;
  max-block-size: 88dvh;
  border-radius: 26px;
  background: rgba(252, 252, 254, 0.94);
  backdrop-filter: blur(28px) saturate(190%);
  -webkit-backdrop-filter: blur(28px) saturate(190%);
  border: 1px solid rgba(255, 255, 255, 0.92);
  box-shadow: 0 32px 72px -18px rgba(0, 0, 0, 0.26);
  overflow: hidden;
}

.publish-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  border-block-end: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(255, 255, 255, 0.72);
}

.modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 14px;
}

.modal-title-badge {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: linear-gradient(135deg, #f6b93b 0%, #e58e26 100%);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 1rem;
  flex-shrink: 0;
}

.modal-heading {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  color: #1d1d1f;
}

.modal-subheading {
  margin: 2px 0 0;
  font-size: 0.8rem;
  color: #86868b;
}

.modal-close-btn {
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.055);
  color: #515154;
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
  padding: 20px 24px;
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
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 18px;
  padding: 16px 18px;
  box-shadow: 0 4px 16px -6px rgba(0, 0, 0, 0.04);
}

.setting-card.compact {
  padding: 14px 18px;
}

.setting-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-block-end: 12px;
}

.setting-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.92rem;
  font-weight: 700;
  color: #1d1d1f;
  margin: 0;
}

.setting-label i {
  color: #d99b18;
}

.required-badge {
  font-size: 0.72rem;
  font-weight: 700;
  color: #b42318;
  background: rgba(255, 59, 48, 0.1);
  padding: 2px 8px;
  border-radius: 999px;
}

.optional-badge {
  font-size: 0.72rem;
  font-weight: 500;
  color: #86868b;
}

.ai-summary-buttons {
  display: flex;
  gap: 6px;
}

.mini-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
  font-size: 0.76rem;
  font-weight: 600;
  color: #1d1d1f;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.mini-action-btn.ai {
  color: #9a6b12;
  border-color: rgba(246, 185, 59, 0.45);
  background: rgba(246, 185, 59, 0.12);
}

.mini-action-btn.ai:hover:not(:disabled) {
  background: rgba(246, 185, 59, 0.22);
}

.mini-action-btn.danger {
  color: #b42318;
  border-color: rgba(255, 59, 48, 0.25);
  background: rgba(255, 59, 48, 0.06);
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
  border-radius: 12px;
  background: #fff;
  padding: 10px 12px;
  font: inherit;
  font-size: max(1rem, 0.92rem);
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
  box-shadow: 0 0 0 3px rgba(246, 185, 59, 0.2);
}

.apple-textarea.invalid {
  border-color: #d70015;
  box-shadow: 0 0 0 3px rgba(255, 59, 48, 0.14);
}

.field-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-block-start: 8px;
  font-size: 0.76rem;
}

.field-hint-text {
  color: #86868b;
}

.field-error-text {
  color: #d70015;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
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
  max-block-size: 175px;
  border-radius: 14px;
  border: 2px dashed rgba(0, 0, 0, 0.12);
  background-color: rgba(246, 185, 59, 0.04);
  background-size: cover;
  background-position: center;
  display: grid;
  place-items: center;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease;
}

.cover-dropzone:hover,
.cover-dropzone.dragging {
  border-color: #e58e26;
  background-color: rgba(246, 185, 59, 0.1);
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

.cover-upload-icon {
  width: 44px;
  height: 44px;
  margin: 0 auto 8px;
  border-radius: 50%;
  background: rgba(246, 185, 59, 0.16);
  color: #d99b18;
  display: grid;
  place-items: center;
  font-size: 1.2rem;
}

.cover-upload-title {
  margin: 0 0 2px;
  font-size: 0.86rem;
  font-weight: 600;
  color: #1d1d1f;
}

.cover-upload-hint {
  margin: 0;
  font-size: 0.74rem;
  color: #86868b;
}

.cover-hover-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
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
  gap: 7px;
  margin-block-end: 10px;
}

.tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(246, 185, 59, 0.18);
  border: 1px solid rgba(246, 185, 59, 0.35);
  color: #5c3d04;
  font-size: 0.8rem;
  font-weight: 600;
}

.tag-remove-btn {
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.7;
  padding: 0;
  cursor: pointer;
  font-size: 0.74rem;
}

.tag-input-row {
  display: flex;
  gap: 8px;
}

.inline-add-btn {
  flex-shrink: 0;
  padding: 0 16px;
  border-radius: 12px;
  border: 1px solid rgba(246, 185, 59, 0.45);
  background: rgba(246, 185, 59, 0.14);
  color: #7c5106;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.inline-add-btn:hover:not(:disabled) {
  background: rgba(246, 185, 59, 0.24);
}

.inline-add-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.quick-tags-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-block-start: 10px;
}

.quick-tags-label {
  font-size: 0.74rem;
  color: #86868b;
}

.quick-tag-chip {
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.025);
  color: #515154;
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 0.74rem;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.quick-tag-chip:hover:not(:disabled) {
  border-color: rgba(246, 185, 59, 0.5);
  background: rgba(246, 185, 59, 0.12);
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
  padding-inline-end: 36px;
  cursor: pointer;
}

.select-chevron {
  position: absolute;
  inset-inline-end: 13px;
  top: 50%;
  transform: translateY(-50%);
  color: #86868b;
  font-size: 0.8rem;
  pointer-events: none;
}

.selected-portfolio-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(52, 199, 89, 0.1);
  border: 1px solid rgba(52, 199, 89, 0.25);
  color: #166534;
  font-size: 0.82rem;
}

.chip-info {
  display: flex;
  align-items: center;
  gap: 7px;
}

.chip-clear-btn {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

/* 品牌一致性 Checkbox（含 @supports not 回退） */
.brand-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  font-size: 0.88rem;
  color: #3a3a3c;
  min-block-size: 36px;
}

.brand-checkbox {
  width: 18px;
  height: 18px;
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
    width: 18px;
    height: 18px;
    border: 2px solid #86868b;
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
    font-size: 0.78rem;
    font-weight: 700;
  }
}

.modal-error-banner {
  margin-block-start: 14px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(255, 59, 48, 0.1);
  border: 1px solid rgba(255, 59, 48, 0.25);
  color: #b42318;
  font-size: 0.85rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}

.publish-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 24px;
  border-block-start: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(255, 255, 255, 0.78);
}

.footer-status-note {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: #6e6e73;
}

.footer-status-note i {
  color: #aeaeb2;
}

.footer-status-note i.ready {
  color: #34c759;
}

.footer-btn-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.modal-cancel-btn {
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: #fff;
  color: #3a3a3c;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.modal-cancel-btn:hover {
  background: #f5f5f7;
}

.spinner-inline {
  display: inline-block;
  width: 13px;
  height: 13px;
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

  .editor-tip {
    display: none;
  }
}
</style>
