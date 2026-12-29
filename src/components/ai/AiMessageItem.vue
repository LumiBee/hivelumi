<template>
  <article class="msg-item" :class="message.role" @click="handleBodyClick">
    <div class="msg-role">{{ message.role === 'user' ? '我' : (assistantName || '助手') }}</div>
    <div class="msg-bubble">
      <div v-if="message.role === 'assistant'" class="msg-html" v-html="renderedHtml"></div>
      <div v-else class="msg-plain">{{ message.content }}</div>

      <div v-if="message.meta" class="msg-meta">
        <span class="meta-chip">{{ formatModeBadge(message.meta.mode, message.meta.rerankApplied) }}</span>
        <span v-if="message.meta.routeType" class="meta-chip">{{ message.meta.routeType }}</span>
        <span v-if="message.meta.latencyMs" class="meta-chip">{{ message.meta.latencyMs }} ms</span>
        <span v-if="message.meta.cacheHit" class="meta-chip hit">缓存命中</span>
      </div>

      <RagCitationList
        v-if="message.citations && message.citations.length"
        :citations="message.citations"
        :active-index="activeCitationIndex"
      />

      <div v-if="message.role === 'assistant' && message.content && isRag" class="msg-feedback">
        <button type="button" class="fb-btn" :class="{ active: message.feedback === 'up' }" @click="$emit('feedback', { index: messageIndex, rating: 'up' })">有帮助</button>
        <button type="button" class="fb-btn" :class="{ active: message.feedback === 'down' }" @click="$emit('feedback', { index: messageIndex, rating: 'down' })">需改进</button>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue'
import RagCitationList from './RagCitationList.vue'
import { formatMessage, formatModeBadge } from '@/utils/ai-message-format'

const props = defineProps({
  message: { type: Object, required: true },
  messageIndex: { type: Number, required: true },
  assistantName: { type: String, default: '' },
  isRag: { type: Boolean, default: false }
})
defineEmits(['feedback'])

const activeCitationIndex = ref(null)
const renderedHtml = computed(() => formatMessage(props.message.content || ''))

const handleBodyClick = (event) => {
  const btn = event.target?.closest?.('[data-citation-index]')
  if (btn) {
    activeCitationIndex.value = Number(btn.getAttribute('data-citation-index'))
  }
}
</script>

<style scoped>
.msg-item { display: flex; flex-direction: column; gap: 4px; max-width: 90%; }
.msg-item.user { align-self: flex-end; align-items: flex-end; }
.msg-item.assistant { align-self: flex-start; align-items: flex-start; }
.msg-role { font-size: 0.72rem; color: #64748b; }
.msg-bubble { padding: 10px 14px; border-radius: 14px; background: #fff; border: 1px solid #e2e8f0; font-size: 0.88rem; line-height: 1.55; max-width: 100%; overflow-x: auto; }
.msg-item.user .msg-bubble { background: #2563eb; color: #fff; border-color: #2563eb; }
.msg-plain { white-space: pre-wrap; word-break: break-word; }
.msg-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.meta-chip { padding: 2px 7px; border-radius: 999px; background: #f1f5f9; font-size: 0.7rem; color: #475569; }
.meta-chip.hit { background: #dcfce7; color: #166534; }
.msg-feedback { display: flex; gap: 6px; margin-top: 8px; }
.fb-btn { padding: 2px 9px; border-radius: 999px; border: 1px solid #cbd5e1; background: #fff; font-size: 0.72rem; cursor: pointer; }
.fb-btn.active { background: #eff6ff; border-color: #2563eb; color: #1d4ed8; }
</style>
