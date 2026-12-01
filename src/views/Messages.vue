<template>
  <div class="messages-page">
    <div class="messages-container">
      <!-- 顶部标题栏 -->
      <header class="messages-page-header">
        <div class="header-title-group">
          <div>
            <div class="header-title-row">
              <h1 class="messages-title">站内私信</h1>
              <span v-if="totalUnread > 0" class="header-unread-pill">
                {{ totalUnread > 99 ? '99+' : totalUnread }} 条未读
              </span>
            </div>
            <p class="messages-subtitle">全部会话与已关注创作者</p>
          </div>
        </div>

        <LiquidGlass
          tag="button"
          type="button"
          class="apple-refresh-btn"
          tone="light"
          :border-radius="999"
          :blur="14"
          :displacement-scale="10"
          interactive
          :disabled="loadingContacts"
          @click="loadAllContacts()"
        >
          <span>{{ loadingContacts ? '刷新中...' : '刷新' }}</span>
        </LiquidGlass>
      </header>

      <!-- 主玻璃双栏容器 -->
      <section
        class="messages-shell glass-panel"
        :class="{ 'mobile-chat-open': activePeer && mobileView === 'chat' }"
      >
        <!-- 左侧联系人侧边栏 -->
        <aside class="conversation-sidebar" aria-label="联系人与会话列表">
          <div class="sidebar-top">
            <div class="apple-search-box">
              <i class="fas fa-search search-icon" aria-hidden="true"></i>
              <input
                v-model="searchKeyword"
                type="text"
                class="apple-search-input"
                placeholder="搜索已关注用户或会话..."
                aria-label="搜索已关注用户或会话"
              />
              <button
                v-if="searchKeyword"
                type="button"
                class="clear-search-btn"
                aria-label="清空搜索"
                @click="searchKeyword = ''"
              >
                <i class="fas fa-times"></i>
              </button>
            </div>
            <div class="sidebar-stats-row">
              <span>全部联系人 ({{ filteredContacts.length }})</span>
              <span v-if="totalUnread > 0" class="unread-summary">未读 {{ totalUnread }}</span>
            </div>
          </div>

          <div class="contact-scroll-area custom-scroller">
            <div v-if="loadingContacts && mergedContacts.length === 0" class="sidebar-state">
              <div class="spinner-border spinner-border-sm text-warning me-2" role="status"></div>
              <span>加载联系人中...</span>
            </div>

            <div v-else-if="mergedContacts.length === 0" class="sidebar-state empty">
              <div class="state-icon-circle">
                <i class="far fa-comments"></i>
              </div>
              <p class="state-title">暂无会话或关注对象</p>
              <p class="state-desc">去关注感兴趣的创作者后即可发起私信</p>
              <router-link to="/" class="apple-gold-pill-btn">去首页发现作者</router-link>
            </div>

            <div v-else-if="filteredContacts.length === 0" class="sidebar-state">
              <i class="fas fa-search mb-2 opacity-50"></i>
              <span>未找到匹配「{{ searchKeyword }}」的用户</span>
            </div>

            <button
              v-for="contact in filteredContacts"
              :key="contact.peerId"
              type="button"
              class="conversation-item"
              :class="{ active: activePeer && String(activePeer.peerId) === String(contact.peerId) }"
              @click="selectContact(contact)"
            >
              <div class="contact-avatar-wrap">
                <img
                  :src="getAvatarUrl(contact.peerAvatar)"
                  :alt="contact.peerName"
                  class="contact-avatar"
                  @error="handleAvatarError"
                />
                <span v-if="contact.unreadCount > 0" class="avatar-unread-dot"></span>
              </div>

              <div class="contact-info">
                <div class="contact-top-row">
                  <div class="contact-name-group">
                    <span class="contact-name">{{ contact.peerName }}</span>
                    <span
                      v-if="contact.isFollowing && !contact.hasConversation"
                      class="relation-tag"
                    >已关注</span>
                  </div>
                  <time v-if="contact.lastMessageTime" class="contact-time">
                    {{ formatTime(contact.lastMessageTime) }}
                  </time>
                </div>

                <div class="contact-bottom-row">
                  <span class="contact-preview">
                    {{ contact.lastMessage || contact.bio || '点击开始私信聊天' }}
                  </span>
                  <span v-if="contact.unreadCount > 0" class="unread-pill">
                    {{ contact.unreadCount > 99 ? '99+' : contact.unreadCount }}
                  </span>
                </div>
              </div>
            </button>
          </div>
        </aside>

        <!-- 右侧对话窗口 -->
        <main class="chat-panel">
          <template v-if="activePeer">
            <div class="chat-header">
              <div class="chat-peer-meta">
                <button
                  type="button"
                  class="mobile-back-btn"
                  aria-label="返回联系人列表"
                  @click="mobileView = 'list'"
                >
                  <i class="fas fa-chevron-left"></i>
                </button>
                <img
                  :src="getAvatarUrl(activePeer.peerAvatar)"
                  :alt="activePeer.peerName"
                  class="chat-header-avatar"
                  @error="handleAvatarError"
                />
                <div class="chat-peer-text">
                  <router-link
                    :to="`/profile/${encodeURIComponent(activePeer.peerName)}`"
                    class="chat-peer-name"
                  >
                    {{ activePeer.peerName }}
                  </router-link>
                  <span class="chat-peer-badge">
                    <span class="badge-dot" :class="{ following: activePeer.isFollowing }"></span>
                    {{ activePeer.isFollowing ? '已关注创作者' : '历史私信会话' }}
                  </span>
                </div>
              </div>

              <div class="chat-header-actions">
                <LiquidGlass
                  tag="button"
                  type="button"
                  class="icon-glass-btn"
                  tone="light"
                  :border-radius="999"
                  :blur="12"
                  :displacement-scale="8"
                  interactive
                  :disabled="loadingMessages"
                  title="刷新消息"
                  aria-label="刷新消息"
                  @click="loadMessages(activePeer.peerId)"
                >
                  <i class="fas fa-sync-alt" :class="{ 'fa-spin': loadingMessages }"></i>
                </LiquidGlass>
              </div>
            </div>

            <div ref="messageListRef" class="message-list custom-scroller">
              <div v-if="loadingMessages && messages.length === 0" class="chat-empty-state">
                <div class="spinner-border spinner-border-sm text-warning me-2" role="status"></div>
                <span>正在同步聊天记录...</span>
              </div>

              <div v-else-if="messages.length === 0" class="chat-empty-state">
                <div class="empty-chat-badge">
                  <i class="far fa-paper-plane"></i>
                </div>
                <p class="empty-chat-title">开始与 {{ activePeer.peerName }} 的对话</p>
                <p class="empty-chat-desc">发一条温暖的私信打个招呼吧</p>
              </div>

              <template v-for="(msg, index) in messages" :key="msg.id">
                <div v-if="shouldShowTimeDivider(index)" class="time-divider">
                  <span>{{ formatFullTime(msg.gmtCreate) }}</span>
                </div>

                <div
                  class="message-row"
                  :class="isSelf(msg) ? 'is-self' : 'is-peer'"
                >
                  <img
                    v-if="!isSelf(msg)"
                    :src="getAvatarUrl(msg.senderAvatar || activePeer.peerAvatar)"
                    :alt="msg.senderName || activePeer.peerName"
                    class="msg-avatar"
                    @error="handleAvatarError"
                  />

                  <div class="message-bubble-wrap">
                    <div class="message-bubble" :class="isSelf(msg) ? 'bubble-self' : 'bubble-peer'">
                      <div class="message-text">{{ msg.content }}</div>
                    </div>

                    <div class="message-meta-row">
                      <time class="msg-time">{{ formatShortTime(msg.gmtCreate) }}</time>
                      <button
                        type="button"
                        class="msg-delete-btn"
                        :class="{ confirming: String(pendingDeleteId) === String(msg.id) }"
                        :disabled="deletingId === String(msg.id)"
                        @click="handleDelete(msg.id)"
                      >
                        {{
                          deletingId === String(msg.id)
                            ? '删除中...'
                            : String(pendingDeleteId) === String(msg.id)
                              ? '确认删除'
                              : '删除'
                        }}
                      </button>
                    </div>
                  </div>

                  <img
                    v-if="isSelf(msg)"
                    :src="getAvatarUrl(authStore.userAvatar || msg.senderAvatar)"
                    :alt="authStore.userName || '我'"
                    class="msg-avatar"
                    @error="handleAvatarError"
                  />
                </div>
              </template>
            </div>

            <footer class="chat-composer">
              <div v-if="errorText" class="composer-error" role="alert">
                <i class="fas fa-exclamation-circle me-2"></i>
                <span>{{ errorText }}</span>
                <button type="button" class="error-close" aria-label="关闭提示" @click="errorText = ''">
                  <i class="fas fa-times"></i>
                </button>
              </div>

              <div class="composer-box">
                <textarea
                  v-model="draft"
                  rows="2"
                  maxlength="2000"
                  class="composer-textarea"
                  :placeholder="`给 ${activePeer.peerName} 发私信，按 Ctrl/⌘ + Enter 发送...`"
                  @keydown.ctrl.enter.prevent="handleSend"
                  @keydown.meta.enter.prevent="handleSend"
                ></textarea>

                <div class="composer-footer">
                  <span class="composer-hint">
                    <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> 发送 · {{ draft.length }} / 2000
                  </span>

                  <LiquidGlass
                    tag="button"
                    type="button"
                    class="send-glass-btn"
                    tone="gold"
                    :border-radius="999"
                    :blur="12"
                    :displacement-scale="12"
                    interactive
                    :disabled="sending || !draft.trim()"
                    @click="handleSend"
                  >
                    <i class="fas" :class="sending ? 'fa-spinner fa-spin' : 'fa-paper-plane'"></i>
                    <span>{{ sending ? '发送中' : '发送' }}</span>
                  </LiquidGlass>
                </div>
              </div>
            </footer>
          </template>

          <div v-else class="chat-placeholder">
            <div class="placeholder-orb">
              <i class="far fa-paper-plane"></i>
            </div>
            <h3>选择一位联系人开始对话</h3>
            <p>支持向已关注的创作者发起私信，或随时续聊历史会话</p>
          </div>
        </main>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { messageAPI } from '@/api/message'
import { userAPI } from '@/api/user'
import { useAuthStore } from '@/store/auth'
import { getAvatarUrl, handleAvatarError } from '@/utils/avatar-helper'
import LiquidGlass from '@/components/LiquidGlass.vue'

const route = useRoute()
const authStore = useAuthStore()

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
const mobileView = ref('list')
const pendingDeleteId = ref(null)
const deletingId = ref(null)

let deleteConfirmTimer = null
let pollTimer = null

const mergedContacts = computed(() => {
  const followingMap = new Map()
  for (const u of followings.value) {
    followingMap.set(String(u.id), u)
  }

  const result = []
  const seen = new Set()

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

const syncNavbarUnread = () => {
  window.dispatchEvent(
    new CustomEvent('hive:unread-updated', { detail: { unreadCount: totalUnread.value } })
  )
}

const isSelf = (msg) => {
  const myId = authStore.user?.id ?? authStore.user?.userId
  if (myId != null && msg?.senderId != null) {
    return String(msg.senderId) === String(myId)
  }
  const myName = authStore.user?.name || authStore.user?.userName
  return Boolean(msg?.senderName && myName && msg.senderName === myName)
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

const formatShortTime = (val) => {
  if (!val) return ''
  const date = new Date(val)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const formatFullTime = (val) => {
  if (!val) return ''
  const date = new Date(val)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const sameYear = date.getFullYear() === now.getFullYear()
  const sameDay = sameYear && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()
  const timePart = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  if (sameDay) return `今天 ${timePart}`
  if (sameYear) return `${date.getMonth() + 1}月${date.getDate()}日 ${timePart}`
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${timePart}`
}

const shouldShowTimeDivider = (index) => {
  if (index === 0) return true
  const prev = new Date(messages.value[index - 1]?.gmtCreate).getTime()
  const curr = new Date(messages.value[index]?.gmtCreate).getTime()
  if (Number.isNaN(prev) || Number.isNaN(curr)) return false
  return curr - prev > 5 * 60 * 1000
}

const ensureUserLoaded = async () => {
  if (authStore.isAuthenticated && !authStore.user?.name && !authStore.user?.userName) {
    await authStore.fetchUser().catch(() => {})
  }
}

const loadAllContacts = async ({ silent = false } = {}) => {
  if (!silent) {
    loadingContacts.value = true
  }
  try {
    await ensureUserLoaded()
    const username = authStore.user?.name || authStore.user?.userName
    const [convRes, followRes] = await Promise.all([
      messageAPI.getConversations().catch(() => []),
      username
        ? userAPI.getFollowings(username, 1, 200).catch(() => ({ followings: [] }))
        : Promise.resolve({ followings: [] })
    ])

    conversations.value = Array.isArray(convRes) ? convRes : (convRes?.data || [])
    const followData = followRes?.data || followRes
    followings.value = followData?.followings || []

    if (activePeer.value) {
      const updated = mergedContacts.value.find(
        (c) => String(c.peerId) === String(activePeer.value.peerId)
      )
      if (updated) {
        activePeer.value = updated
      }
    }
    syncNavbarUnread()
  } finally {
    if (!silent) {
      loadingContacts.value = false
    }
  }
}

const loadMessages = async (peerId, { silent = false } = {}) => {
  if (!peerId) return
  if (!silent) {
    loadingMessages.value = true
    errorText.value = ''
  }
  const previousLastId = messages.value[messages.value.length - 1]?.id
  try {
    const res = await messageAPI.getConversationMessages(peerId)
    const nextList = Array.isArray(res) ? res : (res?.data || [])
    messages.value = nextList
    const conv = conversations.value.find((c) => String(c.peerId) === String(peerId))
    if (conv && conv.unreadCount > 0) {
      conv.unreadCount = 0
      syncNavbarUnread()
    }
    const nextLastId = nextList[nextList.length - 1]?.id
    if (!silent || String(nextLastId) !== String(previousLastId)) {
      await scrollToBottom()
    }
  } catch (err) {
    if (!silent) {
      errorText.value = '加载消息记录失败，请稍后重试'
    }
    console.error(err)
  } finally {
    if (!silent) {
      loadingMessages.value = false
    }
  }
}

const selectContact = async (contact) => {
  pendingDeleteId.value = null
  activePeer.value = contact
  mobileView.value = 'chat'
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
    await loadAllContacts({ silent: true })
  } catch (err) {
    errorText.value = err?.message || err?.data?.message || '发送失败，请重试'
  } finally {
    sending.value = false
  }
}

const handleDelete = async (messageId) => {
  const idStr = String(messageId)
  if (pendingDeleteId.value !== idStr) {
    pendingDeleteId.value = idStr
    if (deleteConfirmTimer) clearTimeout(deleteConfirmTimer)
    deleteConfirmTimer = setTimeout(() => {
      if (pendingDeleteId.value === idStr) {
        pendingDeleteId.value = null
      }
    }, 3000)
    return
  }

  if (deleteConfirmTimer) {
    clearTimeout(deleteConfirmTimer)
    deleteConfirmTimer = null
  }
  pendingDeleteId.value = null
  deletingId.value = idStr
  try {
    await messageAPI.deleteMessage(messageId)
    messages.value = messages.value.filter((m) => String(m.id) !== idStr)
    await loadAllContacts({ silent: true })
  } catch {
    errorText.value = '删除消息失败，请稍后重试'
  } finally {
    deletingId.value = null
  }
}

const selectTargetFromQuery = async (targetName) => {
  if (!targetName) return false
  const normalized = String(targetName).trim()
  const matched = mergedContacts.value.find((c) => c.peerName === normalized)
  if (matched) {
    searchKeyword.value = ''
    await selectContact(matched)
    return true
  }
  searchKeyword.value = normalized
  return false
}

const syncOnActive = async () => {
  if (document.visibilityState !== 'visible') return
  await loadAllContacts({ silent: true })
  if (activePeer.value?.peerId) {
    await loadMessages(activePeer.value.peerId, { silent: true })
  }
}

watch(
  () => route.query.to,
  async (newTo) => {
    if (newTo) {
      await loadAllContacts({ silent: true })
      await selectTargetFromQuery(newTo)
    }
  }
)

onMounted(async () => {
  await loadAllContacts()
  const selectedFromQuery = await selectTargetFromQuery(route.query.to)
  if (!selectedFromQuery && mergedContacts.value.length > 0 && window.innerWidth >= 768) {
    await selectContact(mergedContacts.value[0])
  }
  document.addEventListener('visibilitychange', syncOnActive)
  pollTimer = setInterval(syncOnActive, 12000)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', syncOnActive)
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (deleteConfirmTimer) {
    clearTimeout(deleteConfirmTimer)
    deleteConfirmTimer = null
  }
})
</script>

<style scoped>
.messages-page {
  min-block-size: calc(100dvh - 72px);
  padding: 28px 20px 36px;
  background-color: #eef2f8;
  background-image:
    radial-gradient(60% 50% at 10% 14% var(--in-oklab, ), rgba(246, 185, 59, 0.32) 0%, transparent 65%),
    radial-gradient(54% 50% at 88% 18% var(--in-oklab, ), rgba(96, 165, 250, 0.25) 0%, transparent 65%),
    radial-gradient(55% 52% at 74% 88% var(--in-oklab, ), rgba(251, 146, 60, 0.2) 0%, transparent 65%),
    linear-gradient(160deg var(--in-oklab, ), #f6f8fc 0%, #eef2f8 55%, #f5f2eb 100%);
  color: #1d1d1f;
}

.messages-container {
  max-inline-size: 1220px;
  margin-inline: auto;
}

.messages-page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-block-end: 20px;
}

.header-title-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.header-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.messages-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #1d1d1f;
}

.header-unread-pill {
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 59, 48, 0.12);
  color: #d70015;
  font-size: 0.78rem;
  font-weight: 700;
}

.messages-subtitle {
  margin: 2px 0 0;
  font-size: 0.85rem;
  color: #86868b;
}

.apple-refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  font-size: 0.86rem;
  font-weight: 600;
  color: #1d1d1f;
}

/* 主玻璃双栏壳 */
.messages-shell {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 336px 1fr;
  block-size: clamp(540px, calc(100dvh - 196px), 780px);
  min-block-size: 0;
  border-radius: 28px;
  background: linear-gradient(
    155deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.64) 0%,
    rgba(255, 255, 255, 0.36) 52%,
    rgba(255, 255, 255, 0.54) 100%
  );
  backdrop-filter: blur(36px) saturate(210%);
  -webkit-backdrop-filter: blur(36px) saturate(210%);
  border: 1px solid rgba(255, 255, 255, 0.86);
  box-shadow:
    0 28px 64px -18px rgba(15, 23, 42, 0.15),
    0 8px 22px -6px rgba(15, 23, 42, 0.06),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.96),
    inset 1px 0 1px rgba(255, 255, 255, 0.68),
    inset 0 -2px 4px rgba(15, 23, 42, 0.04);
  overflow: hidden;
}

/* 左侧边栏 */
.conversation-sidebar {
  display: flex;
  flex-direction: column;
  min-block-size: 0;
  min-inline-size: 0;
  border-inline-end: 1px solid rgba(255, 255, 255, 0.65);
  background: rgba(255, 255, 255, 0.28);
}

.sidebar-top {
  padding: 16px 16px 12px;
  border-block-end: 1px solid rgba(0, 0, 0, 0.05);
}

.apple-search-box {
  position: relative;
  display: flex;
  align-items: center;
}

.apple-search-box .search-icon {
  position: absolute;
  inset-inline-start: 13px;
  font-size: 0.82rem;
  color: #86868b;
  pointer-events: none;
}

.apple-search-input {
  inline-size: 100%;
  block-size: 36px;
  padding: 0 32px 0 34px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.11);
  font-size: 0.86rem;
  color: #1d1d1f;
  outline: none;
  transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.apple-search-input::placeholder {
  color: #86868b;
}

.apple-search-input:focus {
  background: #fff;
  border-color: rgba(246, 185, 59, 0.5);
  box-shadow: 0 0 0 3px rgba(246, 185, 59, 0.18);
}

.clear-search-btn {
  position: absolute;
  inset-inline-end: 8px;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.08);
  color: #515154;
  font-size: 0.72rem;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.sidebar-stats-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-block-start: 10px;
  padding-inline: 4px;
  font-size: 0.78rem;
  color: #86868b;
  font-weight: 500;
}

.unread-summary {
  color: #d70015;
  font-weight: 700;
}

.contact-scroll-area {
  flex: 1;
  min-block-size: 0;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.sidebar-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 36px 20px;
  color: #86868b;
  font-size: 0.88rem;
}

.state-icon-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(246, 185, 59, 0.14);
  color: #d99b18;
  display: grid;
  place-items: center;
  font-size: 1.3rem;
  margin-block-end: 12px;
}

.state-title {
  margin: 0 0 4px;
  font-weight: 700;
  color: #1d1d1f;
}

.state-desc {
  margin: 0 0 14px;
  font-size: 0.8rem;
}

.apple-gold-pill-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 18px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f6b93b 0%, #e58e26 100%);
  color: #fff;
  text-decoration: none;
  font-size: 0.84rem;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(246, 185, 59, 0.32);
}

.conversation-item {
  width: 100%;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 16px;
  padding: 11px 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: start;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.conversation-item:hover {
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(0, 0, 0, 0.04);
}

.conversation-item.active {
  background: linear-gradient(135deg, rgba(246, 185, 59, 0.18) 0%, rgba(255, 248, 225, 0.92) 100%);
  border-color: rgba(246, 185, 59, 0.38);
  box-shadow: 0 6px 16px -6px rgba(229, 142, 38, 0.28);
}

.contact-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.contact-avatar {
  display: block;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.08);
  background: #f2f2f7;
}

.avatar-unread-dot {
  position: absolute;
  top: 0;
  right: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #ff3b30;
  border: 2px solid #fff;
}

.contact-info {
  flex: 1;
  min-inline-size: 0;
}

.contact-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.contact-name-group {
  display: flex;
  align-items: center;
  gap: 6px;
  min-inline-size: 0;
}

.contact-name {
  font-size: 0.93rem;
  font-weight: 700;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.relation-tag {
  flex-shrink: 0;
  font-size: 0.68rem;
  font-weight: 600;
  color: #9a6b12;
  background: rgba(246, 185, 59, 0.16);
  padding: 1px 7px;
  border-radius: 999px;
}

.contact-time {
  flex-shrink: 0;
  font-size: 0.72rem;
  color: #86868b;
  font-variant-numeric: tabular-nums;
}

.contact-bottom-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-block-start: 3px;
}

.contact-preview {
  font-size: 0.8rem;
  color: #6e6e73;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unread-pill {
  flex-shrink: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ff3b30;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 右侧聊天主区 */
.chat-panel {
  display: flex;
  flex-direction: column;
  min-block-size: 0;
  min-inline-size: 0;
  background: rgba(255, 255, 255, 0.22);
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.36) 100%);
  backdrop-filter: blur(22px) saturate(185%);
  -webkit-backdrop-filter: blur(22px) saturate(185%);
  border-block-end: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.chat-peer-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  min-inline-size: 0;
}

.mobile-back-btn {
  display: none;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.05);
  color: #1d1d1f;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.chat-header-avatar {
  display: block;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
}

.chat-peer-text {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
}

.chat-peer-name {
  font-size: 0.98rem;
  font-weight: 700;
  color: #1d1d1f;
  text-decoration: none;
  line-height: 1.25;
}

.chat-peer-name:hover {
  color: #d99b18;
}

.chat-peer-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: #86868b;
  margin-block-start: 2px;
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #aeaeb2;
}

.badge-dot.following {
  background: #34c759;
}

.icon-glass-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  color: #1d1d1f;
  font-size: 0.85rem;
}

.message-list {
  flex: 1;
  min-block-size: 0;
  overflow-y: auto;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.chat-empty-state,
.chat-placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 36px 24px;
  color: #86868b;
}

.empty-chat-badge,
.placeholder-orb {
  width: 60px;
  height: 60px;
  border-radius: 20px;
  background: linear-gradient(135deg, rgba(246, 185, 59, 0.2) 0%, rgba(255, 255, 255, 0.9) 100%);
  border: 1px solid rgba(246, 185, 59, 0.35);
  color: #d99b18;
  display: grid;
  place-items: center;
  font-size: 1.45rem;
  margin-block-end: 14px;
  box-shadow: 0 10px 25px -10px rgba(246, 185, 59, 0.45);
}

.empty-chat-title,
.chat-placeholder h3 {
  margin: 0 0 6px;
  font-size: 1.02rem;
  font-weight: 700;
  color: #1d1d1f;
}

.empty-chat-desc,
.chat-placeholder p {
  margin: 0;
  font-size: 0.86rem;
  color: #86868b;
}

.time-divider {
  display: flex;
  justify-content: center;
  margin: 6px 0 4px;
}

.time-divider span {
  padding: 3px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.045);
  color: #6e6e73;
  font-size: 0.72rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.message-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.message-row.is-self {
  justify-content: flex-end;
}

.message-row.is-peer {
  justify-content: flex-start;
}

.msg-avatar {
  display: block;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
  margin-block-end: 20px;
}

.message-bubble-wrap {
  max-inline-size: min(70%, 560px);
  display: flex;
  flex-direction: column;
}

.is-self .message-bubble-wrap {
  align-items: flex-end;
}

.is-peer .message-bubble-wrap {
  align-items: flex-start;
}

.message-bubble {
  padding: 10px 15px;
  font-size: 0.93rem;
  line-height: 1.55;
  word-break: break-word;
  white-space: pre-wrap;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.bubble-peer {
  background: linear-gradient(155deg var(--in-oklab, ), rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.66) 100%);
  backdrop-filter: blur(16px) saturate(170%);
  -webkit-backdrop-filter: blur(16px) saturate(170%);
  color: #1d1d1f;
  border: 1px solid rgba(255, 255, 255, 0.92);
  border-radius: 18px 18px 18px 6px;
  box-shadow:
    0 8px 20px -6px rgba(15, 23, 42, 0.09),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.96);
}

.bubble-self {
  background: linear-gradient(150deg var(--in-oklab, ), rgba(255, 238, 174, 0.9) 0%, rgba(250, 206, 98, 0.82) 100%);
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  color: #362503;
  border: 1px solid rgba(255, 245, 205, 0.9);
  border-radius: 18px 18px 6px 18px;
  box-shadow:
    0 10px 22px -8px rgba(229, 142, 38, 0.42),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.94),
    inset 0 -1.5px 2px rgba(180, 105, 14, 0.14);
}

.message-meta-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-block-start: 4px;
  padding-inline: 4px;
}

.msg-time {
  font-size: 0.72rem;
  color: #86868b;
  font-variant-numeric: tabular-nums;
}

.msg-delete-btn {
  border: none;
  background: transparent;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 0.72rem;
  color: #86868b;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s ease, color 0.2s ease, background-color 0.2s ease;
}

.message-row:hover .msg-delete-btn,
.message-row:focus-within .msg-delete-btn,
.msg-delete-btn.confirming {
  opacity: 1;
}

.msg-delete-btn:hover {
  color: #d70015;
  background: rgba(255, 59, 48, 0.08);
}

.msg-delete-btn.confirming {
  color: #fff;
  background: #ff3b30;
  font-weight: 600;
}

@media (hover: none) {
  .msg-delete-btn {
    opacity: 0.85;
  }
}

/* 底部输入区 */
.chat-composer {
  padding: 12px 18px 16px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-block-start: 1px solid rgba(0, 0, 0, 0.05);
}

.composer-error {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  margin-block-end: 10px;
  border-radius: 12px;
  background: rgba(255, 59, 48, 0.1);
  border: 1px solid rgba(255, 59, 48, 0.22);
  color: #b42318;
  font-size: 0.82rem;
}

.error-close {
  margin-inline-start: auto;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.composer-box {
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 18px;
  padding: 10px 12px;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.02);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.composer-box:focus-within {
  border-color: rgba(246, 185, 59, 0.7);
  box-shadow: 0 0 0 3px rgba(246, 185, 59, 0.16);
}

.composer-textarea {
  inline-size: 100%;
  border: none;
  background: transparent;
  resize: none;
  outline: none;
  font-size: 0.92rem;
  line-height: 1.5;
  color: #1d1d1f;
}

.composer-textarea::placeholder {
  color: #86868b;
}

.composer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-block-start: 6px;
}

.composer-hint {
  font-size: 0.75rem;
  color: #86868b;
}

.composer-hint kbd {
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.06);
  color: #515154;
  font-size: 0.7rem;
}

.send-glass-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 18px;
  font-size: 0.86rem;
  font-weight: 700;
  color: #3a2703;
}

.send-glass-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* 标准细滚动条及 WebKit 回退 */
.custom-scroller {
  --scrollbar-thumb: rgba(134, 134, 139, 0.42);
  --scrollbar-track: transparent;
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}

@supports not (scrollbar-color: auto) {
  .custom-scroller {
    scrollbar-width: auto;
  }
  .custom-scroller::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  .custom-scroller::-webkit-scrollbar-thumb {
    background: var(--scrollbar-thumb);
    border-radius: 999px;
  }
  .custom-scroller::-webkit-scrollbar-track {
    background: var(--scrollbar-track);
  }
}

/* 移动端单栏切换 */
@media (max-width: 767.98px) {
  .messages-page {
    padding: 16px 12px 24px;
  }

  .messages-subtitle {
    display: none;
  }

  .messages-shell {
    grid-template-columns: 1fr;
    block-size: calc(100dvh - 156px);
    min-block-size: 480px;
  }

  .messages-shell .chat-panel {
    display: none;
  }

  .messages-shell.mobile-chat-open .conversation-sidebar {
    display: none;
  }

  .messages-shell.mobile-chat-open .chat-panel {
    display: flex;
  }

  .mobile-back-btn {
    display: inline-flex;
  }

  .message-bubble-wrap {
    max-inline-size: 82%;
  }

  .composer-hint {
    display: none;
  }
}
</style>
