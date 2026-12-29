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
.ai-chat-page { height: calc(100vh - 67px); display: flex; flex-direction: column; background: #f1f5f9; }
.ai-studio-shell { flex: 1; min-height: 0; display: flex; }
.chat-main { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #f8fafc; }
.messages-area { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 24px; display: flex; flex-direction: column; gap: 14px; }
.welcome-state { margin: auto; text-align: center; max-width: 560px; color: #334155; }
.sample-prompts { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 14px; }
.sample-chip { padding: 7px 12px; border-radius: 999px; border: 1px solid #cbd5e1; background: #fff; font-size: 0.8rem; cursor: pointer; }
.sample-chip:hover { border-color: #2563eb; color: #1d4ed8; }
.composer-bar { padding: 10px 18px 14px; border-top: 1px solid #e2e8f0; background: #fff; }
.status-hint { font-size: 0.76rem; color: #2563eb; margin-bottom: 6px; }
.composer-form { display: flex; gap: 8px; align-items: flex-end; }
.composer-form textarea { flex: 1; resize: none; border: 1px solid #cbd5e1; border-radius: 12px; padding: 8px 12px; font-size: 0.88rem; }
.send-btn { height: 40px; padding: 0 18px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 0.84rem; cursor: pointer; white-space: nowrap; }
.send-btn.stop { background: #dc2626; }
.send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.floating-toast {
  position: fixed; top: 76px; right: 20px; z-index: 1200; display: flex; align-items: center; gap: 10px;
  padding: 9px 14px; border-radius: 10px; background: #0f172a; color: #fff; font-size: 0.82rem;
}
.floating-toast.toast-success { background: #15803d; }
.floating-toast.toast-danger { background: #b91c1c; }
.toast-close { background: none; border: none; color: #fff; font-size: 1rem; cursor: pointer; }
</style>
