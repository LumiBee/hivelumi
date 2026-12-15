<template>
  <div v-if="message.role === 'assistant' && message.citations && message.citations.length > 0" class="citations-box">
    <button
      type="button"
      class="citations-toggle"
      :aria-expanded="Boolean(message.citationsOpen)"
      @click="$emit('toggle-citations')"
    >
      <span class="citations-toggle-left">
        <span class="citations-badge">参考来源 · {{ message.citations.length }}</span>
        <span
          v-if="message.ragMode === 'advanced' || message.ragMode === 'hybrid' || message.ragMode === 'rerank'"
          class="rewrite-pill"
          :title="message.retrievalSummary || (message.rewrittenQuery ? `检索改写：${message.rewrittenQuery}` : '')"
        >
          {{ formatModeBadge(message.ragMode, message.rerankApplied) }}
        </span>
      </span>
      <span class="citations-chevron">{{ message.citationsOpen ? '收起' : '展开出处' }}</span>
    </button>

    <div v-if="message.citationsOpen" class="citations-list">
      <div
        v-for="item in message.citations"
        :key="item.index"
        class="citation-card"
      >
        <div class="citation-head">
          <span class="citation-index">[{{ item.index }}]</span>
          <span class="doc-type-tag" :class="item.docType">
            {{ formatDocTypeFull(item.docType) }}
          </span>
          <span class="citation-source">{{ item.sourceName }}</span>
          <span v-if="item.pageNumber" class="citation-meta">第 {{ item.pageNumber }} 页</span>
          <span v-else-if="item.sectionTitle" class="citation-meta">{{ item.sectionTitle }}</span>
          <span v-if="item.score != null" class="citation-score">相关度 {{ item.score }}</span>
          <button
            v-if="item.articleId"
            type="button"
            class="citation-article-link"
            @click="$emit('open-article', item.articleId)"
          >
            阅读原文
          </button>
        </div>
        <p class="citation-snippet">{{ item.snippet }}</p>
      </div>
    </div>
  </div>

  <div
    v-if="showFeedback && message.role === 'assistant' && !message.isTyping && message.content"
    class="rag-feedback-row"
  >
    <button
      type="button"
      class="rag-feedback-btn"
      :class="{ active: message.feedback === 'up' }"
      title="回答有帮助"
      @click="$emit('submit-feedback', 'up')"
    >
      👍 有帮助
    </button>
    <button
      type="button"
      class="rag-feedback-btn"
      :class="{ active: message.feedback === 'down' }"
      title="回答需改进"
      @click="$emit('submit-feedback', 'down')"
    >
      👎 待改进
    </button>
  </div>
</template>

<script setup>
import { formatDocTypeFull, formatModeBadge } from '@/utils/ai-message-format'

defineProps({
  message: {
    type: Object,
    required: true
  },
  showFeedback: {
    type: Boolean,
    default: false
  }
})

defineEmits(['toggle-citations', 'open-article', 'submit-feedback'])
</script>

<style scoped>
.citations-box {
  margin-block-start: 12px;
  padding-block-start: 10px;
  border-block-start: 1px solid rgba(0, 0, 0, 0.06);
}

.citations-toggle {
  width: 100%;
  border: none;
  background: transparent;
  padding: 2px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  color: #515154;
  font-size: 0.76rem;
}

.citations-toggle-left {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.citations-badge {
  font-weight: 600;
  color: #1d1d1f;
}

.rewrite-pill {
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(52, 199, 89, 0.14);
  color: #15803d;
  font-size: 0.68rem;
  font-weight: 600;
}

.citations-chevron {
  color: #0071e3;
  font-weight: 500;
}

.citations-list {
  margin-block-start: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.citation-card {
  padding: 10px 12px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.citation-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-block-end: 5px;
  font-size: 0.75rem;
}

.citation-index {
  font-weight: 700;
  color: #1d1d1f;
}

.doc-type-tag {
  font-size: 0.66rem;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(0, 113, 227, 0.12);
  color: #0066cc;
  flex-shrink: 0;
}

.doc-type-tag.article {
  background: rgba(246, 185, 59, 0.22);
  color: #9a6b12;
}

.doc-type-tag.markdown {
  background: rgba(52, 199, 89, 0.16);
  color: #15803d;
}

.doc-type-tag.docx {
  background: rgba(88, 86, 214, 0.14);
  color: #4f46e5;
}

.citation-source {
  font-weight: 600;
  color: #1d1d1f;
}

.citation-meta,
.citation-score {
  font-size: 0.7rem;
  color: #86868b;
}

.citation-article-link {
  margin-inline-start: auto;
  border: none;
  background: rgba(0, 113, 227, 0.1);
  color: #0071e3;
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  cursor: pointer;
}

.citation-article-link:hover {
  background: rgba(0, 113, 227, 0.18);
}

.citation-snippet {
  margin: 0;
  font-size: 0.76rem;
  line-height: 1.5;
  color: #515154;
}

.rag-feedback-row {
  display: flex;
  gap: 8px;
  margin-block-start: 8px;
}

.rag-feedback-btn {
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.72);
  color: #6e6e73;
  font-size: 0.74rem;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
}

.rag-feedback-btn.active {
  background: rgba(0, 113, 227, 0.12);
  border-color: rgba(0, 113, 227, 0.35);
  color: #0071e3;
  font-weight: 600;
}
</style>
