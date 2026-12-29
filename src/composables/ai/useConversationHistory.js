import { ref } from 'vue'
import { aiAPI } from '@/api'
import { buildConversationStorageKey } from '@/utils/ai-message-format.js'

export { buildConversationStorageKey }

export function useConversationHistory() {
  const conversations = ref([])
  const activeConversationId = ref('')
  const isLoadingHistory = ref(false)

  const createConversationId = (prefix = 'rag') => {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  }

  const fetchConversations = async (assistantType = 'rag', limit = 20) => {
    isLoadingHistory.value = true
    try {
      const list = await aiAPI.getRagConversations(assistantType, limit)
      conversations.value = Array.isArray(list) ? list : []
      return conversations.value
    } catch {
      conversations.value = []
      return []
    } finally {
      isLoadingHistory.value = false
    }
  }

  const loadMessages = async (conversationId, assistantType = 'rag') => {
    activeConversationId.value = conversationId
    const rows = await aiAPI.getRagConversationMessages(conversationId, assistantType)
    return Array.isArray(rows) ? rows : []
  }

  const deleteConversation = async (conversationId, assistantType = 'rag') => {
    await aiAPI.deleteRagConversation(conversationId, assistantType)
    conversations.value = conversations.value.filter((c) => c.conversationId !== conversationId)
    if (activeConversationId.value === conversationId) {
      activeConversationId.value = ''
    }
  }

  return {
    conversations,
    activeConversationId,
    isLoadingHistory,
    createConversationId,
    fetchConversations,
    loadMessages,
    deleteConversation
  }
}
