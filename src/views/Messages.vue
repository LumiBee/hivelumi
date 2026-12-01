<template>
  <div class="messages-page py-4">
    <div class="container-fluid" style="max-width: 1200px;">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 class="mb-0 fw-bold">
            <i class="fas fa-envelope text-warning me-2"></i>站内私信
          </h3>
          <small class="text-muted">与社区作者实时沟通交流</small>
        </div>
        <button class="btn btn-warning fw-semibold" @click="showNewModal = true">
          <i class="fas fa-plus me-1"></i>发起私信
        </button>
      </div>

      <div class="card shadow-sm border-0 messages-shell">
        <div class="row g-0 h-100">
          <!-- 左侧会话列表 -->
          <div class="col-md-4 border-end d-flex flex-column conversation-sidebar">
            <div class="p-3 border-bottom bg-light d-flex justify-content-between align-items-center">
              <span class="fw-semibold">会话列表</span>
              <button
                class="btn btn-sm btn-outline-secondary"
                :disabled="loadingConversations"
                @click="loadConversations"
                title="刷新会话"
              >
                <i class="fas fa-sync-alt" :class="{ 'fa-spin': loadingConversations }"></i>
              </button>
            </div>

            <div class="flex-grow-1 overflow-auto">
              <div v-if="loadingConversations && conversations.length === 0" class="text-center py-5 text-muted">
                <div class="spinner-border spinner-border-sm text-warning me-2"></div>加载中...
              </div>
              <div v-else-if="conversations.length === 0" class="text-center py-5 px-3 text-muted">
                <i class="far fa-comments fa-2x mb-2 d-block opacity-50"></i>
                暂无私信会话，点击右上角「发起私信」开始聊天。
              </div>
              <button
                v-for="conv in conversations"
                :key="conv.peerId"
                type="button"
                class="conversation-item w-100 text-start border-0 border-bottom px-3 py-3 d-flex align-items-center gap-3"
                :class="{ active: activePeer && String(activePeer.peerId) === String(conv.peerId) }"
                @click="selectConversation(conv)"
              >
                <img
                  :src="conv.peerAvatar || defaultAvatar"
                  :alt="conv.peerName"
                  class="rounded-circle flex-shrink-0 avatar-sm"
                  @error="onAvatarError"
                />
                <div class="flex-grow-1 min-w-0">
                  <div class="d-flex justify-content-between align-items-center">
                    <span class="fw-semibold text-truncate">{{ conv.peerName }}</span>
                    <small class="text-muted flex-shrink-0 ms-2">{{ formatTime(conv.lastMessageTime) }}</small>
                  </div>
                  <div class="d-flex justify-content-between align-items-center mt-1">
                    <small class="text-muted text-truncate">{{ conv.lastMessage }}</small>
                    <span v-if="conv.unreadCount > 0" class="badge rounded-pill bg-danger ms-2">
                      {{ conv.unreadCount > 99 ? '99+' : conv.unreadCount }}
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <!-- 右侧消息窗口 -->
          <div class="col-md-8 d-flex flex-column chat-panel">
            <template v-if="activePeer">
              <div class="p-3 border-bottom bg-light d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center gap-2">
                  <img
                    :src="activePeer.peerAvatar || defaultAvatar"
                    :alt="activePeer.peerName"
                    class="rounded-circle avatar-xs"
                    @error="onAvatarError"
                  />
                  <router-link
                    :to="`/profile/${encodeURIComponent(activePeer.peerName)}`"
                    class="fw-semibold text-decoration-none text-dark"
                  >
                    {{ activePeer.peerName }}
                  </router-link>
                </div>
                <button
                  class="btn btn-sm btn-outline-secondary"
                  :disabled="loadingMessages"
                  @click="loadMessages(activePeer.peerId)"
                >
                  <i class="fas fa-sync-alt" :class="{ 'fa-spin': loadingMessages }"></i>
                </button>
              </div>

              <div ref="messageListRef" class="flex-grow-1 overflow-auto p-3 message-list">
                <div v-if="loadingMessages && messages.length === 0" class="text-center py-5 text-muted">
                  <div class="spinner-border spinner-border-sm text-warning me-2"></div>加载消息中...
                </div>
                <div v-else-if="messages.length === 0" class="text-center py-5 text-muted">
                  还没有消息记录，发一条打个招呼吧。
                </div>

                <div
                  v-for="msg in messages"
                  :key="msg.id"
                  class="d-flex mb-3"
                  :class="isSelf(msg) ? 'justify-content-end' : 'justify-content-start'"
                >
                  <div class="message-bubble-wrap" :class="isSelf(msg) ? 'text-end' : 'text-start'">
                    <div
                      class="message-bubble px-3 py-2 rounded-3"
                      :class="isSelf(msg) ? 'bg-warning text-dark' : 'bg-white border'"
                    >
                      <div class="message-text">{{ msg.content }}</div>
                    </div>
                    <div class="d-flex align-items-center gap-2 mt-1" :class="isSelf(msg) ? 'justify-content-end' : 'justify-content-start'">
                      <small class="text-muted">{{ formatTime(msg.gmtCreate) }}</small>
                      <button
                        type="button"
                        class="btn btn-link btn-sm p-0 text-muted text-decoration-none delete-btn"
                        title="删除消息"
                        @click="handleDelete(msg.id)"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="p-3 border-top bg-white">
                <div v-if="errorText" class="alert alert-danger py-2 px-3 small mb-2">
                  {{ errorText }}
                </div>
                <div class="d-flex gap-2 align-items-end">
                  <textarea
                    v-model="draft"
                    rows="2"
                    maxlength="2000"
                    class="form-control"
                    placeholder="输入私信内容，按 Ctrl/⌘ + Enter 发送..."
                    @keydown.ctrl.enter.prevent="handleSend"
                    @keydown.meta.enter.prevent="handleSend"
                  ></textarea>
                  <button
                    class="btn btn-warning fw-semibold px-4 flex-shrink-0"
                    :disabled="sending || !draft.trim()"
                    @click="handleSend"
                  >
                    {{ sending ? '发送中...' : '发送' }}
                  </button>
                </div>
                <div class="text-end mt-1">
                  <small class="text-muted">{{ draft.length }} / 2000</small>
                </div>
              </div>
            </template>

            <div v-else class="flex-grow-1 d-flex flex-column justify-content-center align-items-center text-muted p-4">
              <i class="far fa-paper-plane fa-3x mb-3 opacity-50"></i>
              <p class="mb-2">选择左侧会话查看消息，或发起新的私信</p>
              <button class="btn btn-outline-warning text-dark" @click="showNewModal = true">
                发起新私信
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 发起新私信弹窗 -->
    <div v-if="showNewModal" class="modal-backdrop-custom d-flex align-items-center justify-content-center">
      <div class="card shadow border-0" style="width: 100%; max-width: 460px;">
        <div class="card-header bg-white d-flex justify-content-between align-items-center">
          <h6 class="mb-0 fw-bold">发起新私信</h6>
          <button type="button" class="btn-close" @click="closeNewModal"></button>
        </div>
        <div class="card-body">
          <div v-if="newModalError" class="alert alert-danger py-2 small">{{ newModalError }}</div>
          <div class="mb-3">
            <label class="form-label fw-semibold">对方用户名</label>
            <input
              v-model="newReceiverName"
              type="text"
              class="form-control"
              placeholder="请输入接收者的用户名"
            />
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold">私信内容</label>
            <textarea
              v-model="newContent"
              rows="4"
              maxlength="2000"
              class="form-control"
              placeholder="输入你想说的话..."
            ></textarea>
          </div>
        </div>
        <div class="card-footer bg-white d-flex justify-content-end gap-2">
          <button class="btn btn-light" @click="closeNewModal">取消</button>
          <button
            class="btn btn-warning fw-semibold"
            :disabled="sending || !newReceiverName.trim() || !newContent.trim()"
            @click="handleSendNew"
          >
            {{ sending ? '发送中...' : '发送私信' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { messageAPI } from '@/api/message'
import { useAuthStore } from '@/store/auth'

const route = useRoute()
const authStore = useAuthStore()

const defaultAvatar = '/img/default-avatar.png'
const conversations = ref([])
const activePeer = ref(null)
const messages = ref([])
const draft = ref('')
const loadingConversations = ref(false)
const loadingMessages = ref(false)
const sending = ref(false)
const errorText = ref('')
const messageListRef = ref(null)

// 发起新私信弹窗状态
const showNewModal = ref(false)
const newReceiverName = ref('')
const newContent = ref('')
const newModalError = ref('')

const isSelf = (msg) => {
  const myId = authStore.user?.id
  if (myId != null) {
    return String(msg.senderId) === String(myId)
  }
  return msg.senderName && msg.senderName === authStore.user?.name
}

const scrollToBottom = async () => {
  await nextTick()
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messageListRef.value.scrollHeight
  }
}

const formatTime = (val) => {
  if (!val) return ''
  const date = new Date(val)
  if (Number.isNaN(date.getTime())) return String(val)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const onAvatarError = (e) => {
  e.target.src = defaultAvatar
}

const loadConversations = async () => {
  loadingConversations.value = true
  try {
    const res = await messageAPI.getConversations()
    conversations.value = Array.isArray(res) ? res : (res?.data || [])
  } catch (err) {
    console.error('加载私信会话失败:', err)
  } finally {
    loadingConversations.value = false
  }
}

const loadMessages = async (peerId) => {
  if (!peerId) return
  loadingMessages.value = true
  errorText.value = ''
  try {
    const res = await messageAPI.getConversationMessages(peerId)
    messages.value = Array.isArray(res) ? res : (res?.data || [])
    // 本地清零未读角标
    const conv = conversations.value.find((c) => String(c.peerId) === String(peerId))
    if (conv) conv.unreadCount = 0
    await scrollToBottom()
  } catch (err) {
    errorText.value = '加载消息记录失败，请稍后重试'
    console.error(err)
  } finally {
    loadingMessages.value = false
  }
}

const selectConversation = async (conv) => {
  activePeer.value = conv
  await loadMessages(conv.peerId)
}

const handleSend = async () => {
  if (!activePeer.value || !draft.value.trim() || sending.value) return
  sending.value = true
  errorText.value = ''
  try {
    const res = await messageAPI.sendMessage({
      receiverId: activePeer.value.peerId,
      content: draft.value.trim()
    })
    const created = res?.id ? res : res?.data
    if (created) {
      messages.value.push(created)
      activePeer.value.lastMessage = created.content
      activePeer.value.lastMessageTime = created.gmtCreate
    }
    draft.value = ''
    await scrollToBottom()
    await loadConversations()
  } catch (err) {
    errorText.value = err?.response?.data?.message || '发送失败，请重试'
  } finally {
    sending.value = false
  }
}

const closeNewModal = () => {
  showNewModal.value = false
  newModalError.value = ''
}

const handleSendNew = async () => {
  if (!newReceiverName.value.trim() || !newContent.value.trim() || sending.value) return
  sending.value = true
  newModalError.value = ''
  try {
    const res = await messageAPI.sendMessage({
      receiverName: newReceiverName.value.trim(),
      content: newContent.value.trim()
    })
    const created = res?.id ? res : res?.data
    newReceiverName.value = ''
    newContent.value = ''
    closeNewModal()
    await loadConversations()
    if (created?.receiverId) {
      const target = conversations.value.find((c) => String(c.peerId) === String(created.receiverId))
      if (target) {
        await selectConversation(target)
      }
    }
  } catch (err) {
    newModalError.value = err?.response?.data?.message || '发送失败，请检查用户名是否正确'
  } finally {
    sending.value = false
  }
}

const handleDelete = async (messageId) => {
  try {
    await messageAPI.deleteMessage(messageId)
    messages.value = messages.value.filter((m) => m.id !== messageId)
    await loadConversations()
  } catch (err) {
    errorText.value = '删除消息失败'
  }
}

onMounted(async () => {
  await loadConversations()
  const targetName = route.query.to
  if (targetName) {
    const existing = conversations.value.find((c) => c.peerName === targetName)
    if (existing) {
      await selectConversation(existing)
    } else {
      newReceiverName.value = String(targetName)
      showNewModal.value = true
    }
  } else if (conversations.value.length > 0) {
    await selectConversation(conversations.value[0])
  }
})
</script>

<style scoped>
.messages-shell {
  height: calc(100vh - 210px);
  min-height: 520px;
  overflow: hidden;
  border-radius: 12px;
}

.conversation-sidebar,
.chat-panel {
  height: 100%;
}

.conversation-item {
  background: #fff;
  transition: background-color 0.15s ease;
}

.conversation-item:hover {
  background: #fff9e6;
}

.conversation-item.active {
  background: #fff3cd;
}

.avatar-sm {
  width: 42px;
  height: 42px;
  object-fit: cover;
}

.avatar-xs {
  width: 32px;
  height: 32px;
  object-fit: cover;
}

.message-list {
  background-color: #f8f9fa;
}

.message-bubble-wrap {
  max-width: 72%;
}

.message-bubble {
  word-break: break-word;
  white-space: pre-wrap;
}

.delete-btn {
  font-size: 0.75rem;
  opacity: 0.7;
}

.delete-btn:hover {
  opacity: 1;
  color: #dc3545 !important;
}

.modal-backdrop-custom {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 1050;
  padding: 1rem;
}
</style>
