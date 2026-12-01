<template>
  <div class="messages-page py-4">
    <div class="container-fluid" style="max-width: 1200px;">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 class="mb-0 fw-bold">
            <i class="fas fa-envelope text-warning me-2"></i>站内私信
          </h3>
          <small class="text-muted">左侧展示全部会话与已关注对象，点击即可直接聊天</small>
        </div>
        <button
          class="btn btn-outline-secondary btn-sm"
          :disabled="loadingContacts"
          @click="loadAllContacts"
        >
          <i class="fas fa-sync-alt me-1" :class="{ 'fa-spin': loadingContacts }"></i>刷新列表
        </button>
      </div>

      <div class="card shadow-sm border-0 messages-shell">
        <div class="row g-0 h-100">
          <!-- 左侧常驻大列：搜索框 + 已有会话 & 全部已关注用户 -->
          <div class="col-md-4 border-end d-flex flex-column conversation-sidebar">
            <div class="p-3 border-bottom bg-light">
              <div class="input-group input-group-sm">
                <span class="input-group-text bg-white border-end-0 text-muted">
                  <i class="fas fa-search"></i>
                </span>
                <input
                  v-model="searchKeyword"
                  type="text"
                  class="form-control border-start-0"
                  placeholder="搜索已关注用户或会话..."
                />
                <button
                  v-if="searchKeyword"
                  type="button"
                  class="btn btn-outline-secondary"
                  @click="searchKeyword = ''"
                >
                  <i class="fas fa-times"></i>
                </button>
              </div>
              <div class="d-flex justify-content-between align-items-center mt-2 small text-muted">
                <span>全部联系人 ({{ filteredContacts.length }})</span>
                <span v-if="totalUnread > 0" class="text-danger fw-semibold">未读 {{ totalUnread }}</span>
              </div>
            </div>

            <div class="flex-grow-1 overflow-auto">
              <div v-if="loadingContacts && mergedContacts.length === 0" class="text-center py-5 text-muted">
                <div class="spinner-border spinner-border-sm text-warning me-2"></div>加载联系人中...
              </div>
              <div v-else-if="mergedContacts.length === 0" class="text-center py-5 px-3 text-muted">
                <i class="far fa-comments fa-2x mb-2 d-block opacity-50"></i>
                <p class="mb-2">暂无会话或关注对象</p>
                <router-link to="/" class="btn btn-sm btn-warning fw-semibold">去首页关注作者</router-link>
              </div>
              <div v-else-if="filteredContacts.length === 0" class="text-center py-5 px-3 text-muted small">
                未找到匹配「{{ searchKeyword }}」的用户
              </div>

              <button
                v-for="contact in filteredContacts"
                :key="contact.peerId"
                type="button"
                class="conversation-item w-100 text-start border-0 border-bottom px-3 py-3 d-flex align-items-center gap-3"
                :class="{ active: activePeer && String(activePeer.peerId) === String(contact.peerId) }"
                @click="selectContact(contact)"
              >
                <img
                  :src="contact.peerAvatar || defaultAvatar"
                  :alt="contact.peerName"
                  class="rounded-circle flex-shrink-0 avatar-sm"
                  @error="onAvatarError"
                />
                <div class="flex-grow-1 min-w-0">
                  <div class="d-flex justify-content-between align-items-center">
                    <div class="d-flex align-items-center gap-1 min-w-0">
                      <span class="fw-semibold text-truncate">{{ contact.peerName }}</span>
                      <span
                        v-if="contact.isFollowing && !contact.hasConversation"
                        class="badge bg-light text-secondary border fw-normal"
                        style="font-size: 0.68rem;"
                      >已关注</span>
                    </div>
                    <small v-if="contact.lastMessageTime" class="text-muted flex-shrink-0 ms-2">
                      {{ formatTime(contact.lastMessageTime) }}
                    </small>
                  </div>
                  <div class="d-flex justify-content-between align-items-center mt-1">
                    <small class="text-muted text-truncate">
                      {{ contact.lastMessage || contact.bio || '点击开始私信聊天' }}
                    </small>
                    <span v-if="contact.unreadCount > 0" class="badge rounded-pill bg-danger ms-2">
                      {{ contact.unreadCount > 99 ? '99+' : contact.unreadCount }}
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
                  <div>
                    <router-link
                      :to="`/profile/${encodeURIComponent(activePeer.peerName)}`"
                      class="fw-semibold text-decoration-none text-dark d-block lh-sm"
                    >
                      {{ activePeer.peerName }}
                    </router-link>
                    <small class="text-muted" style="font-size: 0.75rem;">
                      {{ activePeer.isFollowing ? '已关注' : '历史会话' }}
                    </small>
                  </div>
                </div>
                <button
                  class="btn btn-sm btn-outline-secondary"
                  :disabled="loadingMessages"
                  @click="loadMessages(activePeer.peerId)"
                  title="刷新消息"
                >
                  <i class="fas fa-sync-alt" :class="{ 'fa-spin': loadingMessages }"></i>
                </button>
              </div>

              <div ref="messageListRef" class="flex-grow-1 overflow-auto p-3 message-list">
                <div v-if="loadingMessages && messages.length === 0" class="text-center py-5 text-muted">
                  <div class="spinner-border spinner-border-sm text-warning me-2"></div>加载消息中...
                </div>
                <div v-else-if="messages.length === 0" class="text-center py-5 text-muted">
                  <i class="far fa-smile fa-2x mb-2 d-block opacity-50"></i>
                  还没有和 {{ activePeer.peerName }} 聊过天，发一条私信打个招呼吧。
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
                    :placeholder="`给 ${activePeer.peerName} 发私信，按 Ctrl/⌘ + Enter 发送...`"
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
              <p class="mb-0">从左侧选择任意一位已关注的用户开始私信</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { messageAPI } from '@/api/message'
import { userAPI } from '@/api/user'
import { useAuthStore } from '@/store/auth'

const route = useRoute()
const authStore = useAuthStore()

const defaultAvatar = '/img/default01.jpg'
const conversations = ref([])
const followings = ref([])
const searchKeyword = ref('')
const activePeer = ref(null)
const messages = ref([])
const draft = ref('')
const loadingContacts = ref(false)
const loadingMessages = ref(false)
const sending = ref(false)
const errorText = ref('')
const messageListRef = ref(null)

// 合并「已有会话」+「所有已关注用户」：有聊天的排在前面，未聊过天的关注对象紧随其后
const mergedContacts = computed(() => {
  const followingMap = new Map()
  for (const u of followings.value) {
    followingMap.set(String(u.id), u)
  }

  const result = []
  const seen = new Set()

  // 1. 先放已有会话（后端已按最新消息时间倒序）
  for (const conv of conversations.value) {
    const key = String(conv.peerId)
    seen.add(key)
    const followInfo = followingMap.get(key)
    result.push({
      peerId: conv.peerId,
      peerName: conv.peerName || followInfo?.name || '未知用户',
      peerAvatar: conv.peerAvatar || followInfo?.avatarUrl || '',
      bio: followInfo?.bio || '',
      lastMessage: conv.lastMessage || '',
      lastMessageTime: conv.lastMessageTime || null,
      unreadCount: conv.unreadCount || 0,
      hasConversation: true,
      isFollowing: Boolean(followInfo)
    })
  }

  // 2. 再放尚未发起过聊天的已关注用户
  for (const u of followings.value) {
    const key = String(u.id)
    if (seen.has(key)) continue
    seen.add(key)
    result.push({
      peerId: u.id,
      peerName: u.name,
      peerAvatar: u.avatarUrl || '',
      bio: u.bio || '',
      lastMessage: '',
      lastMessageTime: null,
      unreadCount: 0,
      hasConversation: false,
      isFollowing: true
    })
  }

  return result
})

const filteredContacts = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  if (!kw) return mergedContacts.value
  return mergedContacts.value.filter(
    (c) =>
      (c.peerName || '').toLowerCase().includes(kw) ||
      (c.lastMessage || '').toLowerCase().includes(kw)
  )
})

const totalUnread = computed(() =>
  mergedContacts.value.reduce((sum, item) => sum + (Number(item.unreadCount) || 0), 0)
)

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

const loadAllContacts = async () => {
  loadingContacts.value = true
  try {
    const username = authStore.user?.name
    const [convRes, followRes] = await Promise.all([
      messageAPI.getConversations().catch(() => []),
      username ? userAPI.getFollowings(username, 1, 200).catch(() => ({ followings: [] })) : Promise.resolve({ followings: [] })
    ])

    conversations.value = Array.isArray(convRes) ? convRes : (convRes?.data || [])
    const followData = followRes?.data || followRes
    followings.value = followData?.followings || []

    // 如果当前已有选中对象，同步刷新其引用
    if (activePeer.value) {
      const updated = mergedContacts.value.find((c) => String(c.peerId) === String(activePeer.value.peerId))
      if (updated) activePeer.value = updated
    }
  } finally {
    loadingContacts.value = false
  }
}

const loadMessages = async (peerId) => {
  if (!peerId) return
  loadingMessages.value = true
  errorText.value = ''
  try {
    const res = await messageAPI.getConversationMessages(peerId)
    messages.value = Array.isArray(res) ? res : (res?.data || [])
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

const selectContact = async (contact) => {
  activePeer.value = contact
  await loadMessages(contact.peerId)
}

const handleSend = async () => {
  if (!activePeer.value || !draft.value.trim() || sending.value) return
  sending.value = true
  errorText.value = ''
  try {
    const targetPeerId = activePeer.value.peerId
    const res = await messageAPI.sendMessage({
      receiverId: targetPeerId,
      content: draft.value.trim()
    })
    const created = res?.id ? res : res?.data
    if (created) {
      messages.value.push(created)
    }
    draft.value = ''
    await scrollToBottom()
    await loadAllContacts()
  } catch (err) {
    errorText.value = err?.message || err?.data?.message || '发送失败，请重试'
  } finally {
    sending.value = false
  }
}

const handleDelete = async (messageId) => {
  try {
    await messageAPI.deleteMessage(messageId)
    messages.value = messages.value.filter((m) => m.id !== messageId)
    await loadAllContacts()
  } catch (err) {
    errorText.value = '删除消息失败'
  }
}

onMounted(async () => {
  await loadAllContacts()
  const targetName = route.query.to
  if (targetName) {
    const matched = mergedContacts.value.find((c) => c.peerName === targetName)
    if (matched) {
      await selectContact(matched)
      return
    }
    searchKeyword.value = String(targetName)
  }
  if (mergedContacts.value.length > 0) {
    await selectContact(mergedContacts.value[0])
  }
})
</script>

<style scoped>
.messages-shell {
  height: calc(100vh - 210px);
  min-height: 540px;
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
</style>
