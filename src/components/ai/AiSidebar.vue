<template>
  <aside class="chat-sidebar" :class="{ collapsed }" aria-label="AI 助手列表">
    <div class="sidebar-header">
      <div v-if="!collapsed" class="sidebar-title-group">
        <h1 class="sidebar-title">AI 工作台</h1>
        <span class="sidebar-subtitle">RAG 知识库与物联网顾问</span>
      </div>
      <button type="button" class="icon-btn" @click="$emit('toggle')">
        <i class="fas" :class="collapsed ? 'fa-chevron-right' : 'fa-chevron-left'"></i>
      </button>
    </div>

    <nav class="assistants-list">
      <button
        v-for="item in assistants"
        :key="item.id"
        type="button"
        class="assistant-card"
        :class="{ active: selectedId === item.id }"
        @click="$emit('select', item.id)"
      >
        <span class="assistant-badge"><i :class="item.icon"></i></span>
        <span v-if="!collapsed" class="assistant-info">
          <strong>{{ item.name }}</strong>
          <small>{{ item.description }}</small>
        </span>
      </button>
    </nav>

    <div v-if="!collapsed && conversations.length" class="history-section">
      <div class="history-head">
        <span>历史会话</span>
        <button type="button" class="new-btn" @click="$emit('new-conversation')">新建</button>
      </div>
      <div class="history-list">
        <div
          v-for="conv in conversations"
          :key="conv.conversationId"
          class="history-row"
          :class="{ active: conv.conversationId === activeConversationId }"
        >
          <button type="button" class="history-select" @click="$emit('load-conversation', conv.conversationId)">
            {{ conv.title || '新会话' }}
          </button>
          <button type="button" class="history-del" aria-label="删除会话" @click.stop="$emit('delete-conversation', conv.conversationId)">×</button>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
defineProps({
  assistants: { type: Array, required: true },
  selectedId: { type: String, required: true },
  collapsed: { type: Boolean, default: false },
  conversations: { type: Array, default: () => [] },
  activeConversationId: { type: String, default: '' }
})
defineEmits(['toggle', 'select', 'new-conversation', 'load-conversation', 'delete-conversation'])
</script>

<style scoped>
.chat-sidebar { width: 256px; flex-shrink: 0; border-right: 1px solid rgba(255, 255, 255, 0.65); background: rgba(255, 255, 255, 0.34); display: flex; flex-direction: column; padding: 14px; gap: 12px; transition: width 0.2s; }
.chat-sidebar.collapsed { width: 68px; padding: 14px 10px; }
.sidebar-header { display: flex; justify-content: space-between; align-items: center; }
.sidebar-title { margin: 0; font-size: 1rem; font-weight: 700; color: #1d1d1f; }
.sidebar-subtitle { font-size: 0.72rem; color: #64748b; }
.icon-btn { width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.88); background: rgba(255, 255, 255, 0.72); box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04); cursor: pointer; }
.assistants-list { display: flex; flex-direction: column; gap: 6px; }
.assistant-card { display: flex; align-items: center; gap: 10px; padding: 9px; border-radius: 14px; border: 1px solid transparent; background: transparent; text-align: left; cursor: pointer; transition: background 0.2s, border-color 0.2s, box-shadow 0.2s; }
.assistant-card:hover:not(.active) { background: rgba(255, 255, 255, 0.42); }
.assistant-card.active { background: rgba(255, 255, 255, 0.82); border-color: rgba(255, 255, 255, 0.95); box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08); }
.assistant-badge { width: 32px; height: 32px; flex-shrink: 0; border-radius: 10px; background: rgba(219, 234, 254, 0.85); color: #1d4ed8; display: inline-flex; align-items: center; justify-content: center; }
.assistant-info { display: flex; flex-direction: column; min-width: 0; }
.assistant-info strong { font-size: 0.85rem; color: #1d1d1f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.assistant-info small { font-size: 0.72rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.history-section { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
.history-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.76rem; color: #64748b; }
.new-btn { background: none; border: none; color: #2563eb; cursor: pointer; font-size: 0.76rem; font-weight: 500; }
.history-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.history-row { display: flex; align-items: center; border-radius: 10px; padding: 2px 4px; transition: background 0.15s; }
.history-row:hover { background: rgba(255, 255, 255, 0.4); }
.history-row.active { background: rgba(255, 255, 255, 0.62); }
.history-select { flex: 1; min-width: 0; background: none; border: none; text-align: left; font-size: 0.78rem; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 4px; cursor: pointer; }
.history-del { background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 0.9rem; }
</style>
