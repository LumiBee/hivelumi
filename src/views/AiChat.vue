<template>
  <div class="ai-chat-page">
    <div v-if="notification.show" class="floating-toast" :class="`toast-${notification.type}`" role="status">
      <span>{{ notification.message }}</span>
      <button type="button" class="toast-close" @click="notification.show = false">×</button>
    </div>

    <div class="ai-studio-shell">
      <AiSidebar
        :assistants="assistants"
        :selected-id="selectedAssistantId"
        :collapsed="sidebarCollapsed"
        :conversations="history.conversations.value"
        :active-conversation-id="history.activeConversationId.value"
        @toggle="sidebarCollapsed = !sidebarCollapsed"
        @select="selectAssistant"
        @new-conversation="startNewConversation"
        @load-conversation="loadHistoryConversation"
        @delete-conversation="deleteHistoryConversation"
      />

      <section class="chat-main">
        <AiTopbar
          :assistant="currentAssistant"
          v-model:rag-mode="ragMode"
          :doc-count="kb.documents.value.length"
          @open-kb="kbDrawerOpen = !kbDrawerOpen"
          @open-graph="graphModalRef?.open()"
          @open-eval="evalModalRef?.open()"
          @clear="startNewConversation"
        />

        <div ref="messageListRef" class="messages-area" @scroll="streamScroll.handleScroll">
          <div v-if="messages.length === 0" class="welcome-state">
            <h2>{{ currentAssistant.name }}</h2>
            <p>{{ currentAssistant.description }}</p>
            <div class="sample-prompts">
              <button
                v-for="prompt in currentAssistant.samples"
                :key="prompt"
                type="button"
                class="sample-chip"
                @click="inputText = prompt; sendMessage()"
              >
                {{ prompt }}
              </button>
            </div>
          </div>

          <AiMessageItem
            v-for="(msg, idx) in messages"
            :key="msg.id || idx"
            :message="msg"
            :message-index="idx"
            :assistant-name="currentAssistant.name"
            :is-rag="currentAssistant.type === 'rag'"
            @feedback="handleFeedback"
          />
        </div>

        <footer class="composer-bar">
          <div v-if="statusHint" class="status-hint">{{ statusHint }}</div>
          <form class="composer-form" @submit.prevent="sendMessage">
            <textarea
              v-model="inputText"
              rows="2"
              placeholder="输入问题，按 Enter 发送，Shift+Enter 换行..."
              @keydown.enter.exact.prevent="sendMessage"
            ></textarea>
            <button v-if="isStreaming" type="button" class="send-btn stop" @click="stopStreaming">停止</button>
            <button v-else type="submit" class="send-btn" :disabled="!inputText.trim()">发送</button>
          </form>
        </footer>
      </section>

      <RagKnowledgeDrawer
        v-if="currentAssistant.type === 'rag'"
        :open="kbDrawerOpen"
        :documents="kb.documents.value"
        v-model:selected-file-name="kb.selectedFileName.value"
        v-model:include-community="kb.includeCommunity.value"
        :is-uploading="kb.isUploading.value"
        :is-syncing="kb.isSyncingArticles.value"
        :is-seeding="kb.isSeedingCorpus.value"
        @close="kbDrawerOpen = false"
        @upload="kb.uploadFile"
        @sync-articles="kb.syncArticles"
        @seed-corpus="kb.seedIotCorpus"
        @delete-doc="kb.removeDocument"
      />
    </div>

    <RagEvalModal ref="evalModalRef" @notify="showNotify" @corpus-seeded="kb.fetchDocuments" />
    <RagGraphModal ref="graphModalRef" @notify="showNotify" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { aiAPI } from '@/api'
import AiSidebar from '@/components/ai/AiSidebar.vue'
import AiTopbar from '@/components/ai/AiTopbar.vue'
import AiMessageItem from '@/components/ai/AiMessageItem.vue'
import RagKnowledgeDrawer from '@/components/ai/RagKnowledgeDrawer.vue'
import RagEvalModal from '@/components/ai/RagEvalModal.vue'
import RagGraphModal from '@/components/ai/RagGraphModal.vue'
import { useStreamScroll } from '@/composables/ai/useStreamScroll'
import { useConversationHistory } from '@/composables/ai/useConversationHistory'
import { useKnowledgeBase } from '@/composables/ai/useKnowledgeBase'
import { useRagStream } from '@/composables/ai/useRagStream'
import { useAgentStream } from '@/composables/ai/useAgentStream'

const route = useRoute()

const assistants = [
  {
    id: 'rag',
    type: 'rag',
    name: '知识库 RAG 问答',
    icon: 'fas fa-book-open',
    description: 'Hybrid + PPR 图谱 + Rerank 溯源问答',
    samples: [
      'Modbus-RTU 异常码 0x02 与 RS-485 DE/RE 时序如何排查？',
      '边缘网关如何结合 RingBuffer 与指数退避防重连风暴？'
    ]
  },
  {
    id: 'iot-advisor',
    type: 'advisor',
    name: '物联网固件顾问',
    icon: 'fas fa-microchip',
    description: 'ESP32 / STM32 / FreeRTOS / 协议栈',
    samples: [
      'STM32H7 开启 D-Cache 后 UART DMA 接收有哪些坑？',
      'SHT3x 温度跳变到 98℃ 如何逐层排查？'
    ]
  },
  {
    id: 'ops-agent',
    type: 'agent',
    name: 'IotOpsAgent 诊断体',
    icon: 'fas fa-robot',
    description: '联动设备遥测查询与报文工具',
    samples: [
      '查询节点 gw-stm32-rs485-01 当前状态与最近故障',
      '解析 Modbus-RTU 报文 01 03 04 00 FA 02 10 FF EE'
    ]
  }
]

const selectedAssistantId = ref('rag')
const sidebarCollapsed = ref(false)
const kbDrawerOpen = ref(false)
const ragMode = ref('advanced')
const inputText = ref('')
const messages = ref([])
const isStreaming = ref(false)
const statusHint = ref('')
const notification = ref({ show: false, message: '', type: 'info' })
const messageListRef = ref(null)
const evalModalRef = ref(null)
const graphModalRef = ref(null)

let toastTimer = null
const showNotify = ({ message, type = 'info' }) => {
  notification.value = { show: true, message, type }
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    notification.value.show = false
  }, 3500)
}

const currentAssistant = computed(() => assistants.find((a) => a.id === selectedAssistantId.value) || assistants[0])
const streamScroll = useStreamScroll(messageListRef)
const history = useConversationHistory()
const kb = useKnowledgeBase(showNotify)
const ragStream = useRagStream()
const agentStream = useAgentStream()

const assistantHistoryType = () => {
  if (currentAssistant.value.type === 'rag') return 'rag'
  if (currentAssistant.value.type === 'agent') return 'manus'
  return 'iot-advisor'
}

const stopStreaming = () => {
  ragStream.cancel()
  agentStream.cancel()
  isStreaming.value = false
  statusHint.value = ''
}

const startNewConversation = () => {
  stopStreaming()
  messages.value = []
  history.activeConversationId.value = history.createConversationId(assistantHistoryType())
  streamScroll.resetFollow()
}

const selectAssistant = async (id) => {
  if (id === selectedAssistantId.value) return
  stopStreaming()
  selectedAssistantId.value = id
  startNewConversation()
  await history.fetchConversations(assistantHistoryType(), 20)
}

const loadHistoryConversation = async (convId) => {
  stopStreaming()
  try {
    const rows = await history.loadMessages(convId, assistantHistoryType())
    messages.value = rows.map((r, i) => ({
      id: r.id || `hist-${i}`,
      role: r.role,
      content: r.content,
      citations: r.citations || [],
      meta: null,
      feedback: null
    }))
    await streamScroll.scrollToBottom(true)
  } catch {
    showNotify({ message: '加载历史会话失败', type: 'danger' })
  }
}

const deleteHistoryConversation = async (convId) => {
  try {
    await history.deleteConversation(convId, assistantHistoryType())
    if (!history.activeConversationId.value) startNewConversation()
  } catch {
    showNotify({ message: '删除会话失败', type: 'danger' })
  }
}

const sendMessage = async () => {
  const question = inputText.value.trim()
  if (!question || isStreaming.value) return
  if (!history.activeConversationId.value) {
    history.activeConversationId.value = history.createConversationId(assistantHistoryType())
  }

  inputText.value = ''
  messages.value.push({ id: `u-${Date.now()}`, role: 'user', content: question })
  const assistantMsg = {
    id: `a-${Date.now()}`,
    role: 'assistant',
    content: '',
    citations: [],
    meta: null,
    feedback: null,
    query: question
  }
  messages.value.push(assistantMsg)
  const msgIdx = messages.value.length - 1
  isStreaming.value = true
  streamScroll.resetFollow()
  await streamScroll.scrollToBottom(true)

  try {
    if (currentAssistant.value.type === 'rag') {
      await ragStream.sendRagMessage({
        question,
        mode: ragMode.value,
        conversationId: history.activeConversationId.value,
        fileName: kb.selectedFileName.value,
        includeCommunity: kb.includeCommunity.value,
        onStatus: (s) => { statusHint.value = s?.message || '检索中...' },
        onMeta: (m) => { messages.value[msgIdx].meta = m; statusHint.value = '' },
        onCitations: (c) => { messages.value[msgIdx].citations = Array.isArray(c) ? c : [] },
        onDelta: (text) => {
          messages.value[msgIdx].content += text
          streamScroll.scrollToBottom(false)
        },
        onError: (err) => {
          messages.value[msgIdx].content += `\n\n> 错误：${err?.message || err}`
        }
      })
    } else if (currentAssistant.value.type === 'advisor') {
      await agentStream.sendIotAdvisor({
        message: question,
        conversationId: history.activeConversationId.value,
        onDelta: (text) => {
          messages.value[msgIdx].content += text
          streamScroll.scrollToBottom(false)
        },
        onError: (err) => {
          messages.value[msgIdx].content += `\n\n> 错误：${err?.message || err}`
        }
      })
    } else {
      await agentStream.sendIotOpsAgent({
        message: question,
        conversationId: history.activeConversationId.value,
        onDelta: (text) => {
          messages.value[msgIdx].content += text
          streamScroll.scrollToBottom(false)
        },
        onError: (err) => {
          messages.value[msgIdx].content += `\n\n> 错误：${err?.message || err}`
        }
      })
    }
    history.fetchConversations(assistantHistoryType(), 20)
  } catch (err) {
    if (err?.name !== 'AbortError') {
      messages.value[msgIdx].content += `\n\n> 请求失败：${err?.message || '请稍后重试'}`
    }
  } finally {
    isStreaming.value = false
    statusHint.value = ''
  }
}

const handleFeedback = async ({ index, rating }) => {
  const msg = messages.value[index]
  if (!msg) return
  try {
    await aiAPI.submitRagFeedback({
      conversationId: history.activeConversationId.value,
      messageIndex: index,
      rating,
      query: msg.query || '',
      answer: (msg.content || '').slice(0, 1200),
      citations: msg.citations || null
    })
    msg.feedback = rating
    showNotify({ message: rating === 'up' ? '已记录正向反馈' : '已记录反馈并失效相关缓存', type: 'success' })
  } catch {
    showNotify({ message: '提交反馈失败', type: 'danger' })
  }
}

onMounted(async () => {
  const requested = String(route.query.assistant || '')
  if (assistants.some((a) => a.id === requested)) {
    selectedAssistantId.value = requested
  }
  history.activeConversationId.value = history.createConversationId(assistantHistoryType())
  await Promise.all([
    kb.fetchDocuments(),
    history.fetchConversations(assistantHistoryType(), 20)
  ])
})

onBeforeUnmount(() => {
  stopStreaming()
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<style scoped>
.ai-chat-page {
  position: relative;
  overflow-x: hidden;
  min-block-size: 100dvh;
  padding: 90px 24px 24px;
  display: flex;
  flex-direction: column;
  background: transparent;
  color: #1d1d1f;
}

.ai-studio-shell {
  position: relative;
  isolation: isolate;
  flex: 1;
  min-height: 0;
  max-inline-size: 1360px;
  inline-size: 100%;
  block-size: calc(100dvh - 114px);
  min-block-size: 560px;
  margin-inline: auto;
  display: flex;
  border-radius: 28px;
  overflow: hidden;
  background: linear-gradient(
    155deg,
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

.ai-studio-shell::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(95% 42% at 22% 0%, rgba(255, 255, 255, 0.65) 0%, transparent 65%);
  z-index: 0;
}

.ai-studio-shell > * {
  position: relative;
  z-index: 1;
}

.chat-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: transparent;
}

.messages-area {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.welcome-state {
  margin: auto;
  text-align: center;
  max-width: 560px;
  color: #334155;
}

.welcome-state h2 {
  font-weight: 700;
  color: #1d1d1f;
  letter-spacing: -0.02em;
}

.sample-prompts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 16px;
}

.sample-chip {
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.68);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
  color: #1d1d1f;
  font-size: 0.82rem;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
}

.sample-chip:hover {
  background: rgba(255, 255, 255, 0.9);
  border-color: rgba(37, 99, 235, 0.35);
  color: #1d4ed8;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.12);
}

.composer-bar {
  padding: 12px 20px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.68);
  background: rgba(255, 255, 255, 0.45);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

.status-hint {
  font-size: 0.76rem;
  color: #2563eb;
  margin-bottom: 6px;
}

.composer-form {
  display: flex;
  gap: 10px;
  align-items: flex-end;
}

.composer-form textarea {
  flex: 1;
  resize: none;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  padding: 9px 14px;
  font-size: 0.88rem;
  background: rgba(255, 255, 255, 0.76);
  color: #1d1d1f;
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.05);
  outline: none;
  transition: background 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.composer-form textarea:focus {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(37, 99, 235, 0.4);
  box-shadow:
    0 0 0 3px rgba(37, 99, 235, 0.14),
    inset 0 1px 2px rgba(15, 23, 42, 0.04);
}

.send-btn {
  height: 42px;
  padding: 0 20px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #fff;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 6px 16px -4px rgba(37, 99, 235, 0.4);
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}

.send-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 20px -4px rgba(37, 99, 235, 0.48);
}

.send-btn.stop {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  box-shadow: 0 6px 16px -4px rgba(220, 38, 38, 0.38);
}

.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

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
  color: #1d4ed8;
  font-size: 0.86rem;
  font-weight: 500;
}

.floating-toast.toast-success { color: #166534; }
.floating-toast.toast-danger { color: #b42318; }
.floating-toast.toast-info { color: #1d4ed8; }

.toast-close {
  background: none;
  border: none;
  color: inherit;
  opacity: 0.6;
  font-size: 1rem;
  line-height: 1;
  padding: 0 2px;
  cursor: pointer;
}

@media (max-width: 768px) {
  .ai-chat-page {
    padding: 78px 10px 12px;
  }

  .ai-studio-shell {
    block-size: calc(100dvh - 90px);
    min-block-size: 480px;
    border-radius: 20px;
  }

  .messages-area {
    padding: 14px;
  }
}
</style>
