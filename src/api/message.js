import request from './config'

/**
 * 站内私信相关 API
 */
export const messageAPI = {
  /**
   * 获取当前用户的会话列表
   */
  getConversations() {
    return request({
      url: '/messages/conversations',
      method: 'get'
    })
  },

  /**
   * 获取与指定用户的消息历史（后端自动标为已读）
   * @param {number|string} peerId - 对方用户ID
   */
  getConversationMessages(peerId) {
    return request({
      url: `/messages/conversation/${peerId}`,
      method: 'get'
    })
  },

  /**
   * 发送私信（支持 receiverId 或 receiverName）
   * @param {{ receiverId?: number|string, receiverName?: string, content: string }} payload
   */
  sendMessage(payload) {
    return request({
      url: '/messages/send',
      method: 'post',
      data: payload
    })
  },

  /**
   * 标记与指定用户的会话为已读
   * @param {number|string} peerId
   */
  markAsRead(peerId) {
    return request({
      url: `/messages/read/${peerId}`,
      method: 'put'
    })
  },

  /**
   * 获取未读私信总数
   */
  getUnreadCount() {
    return request({
      url: '/messages/unread-count',
      method: 'get'
    })
  },

  /**
   * 删除单条私信
   * @param {number|string} messageId
   */
  deleteMessage(messageId) {
    return request({
      url: `/messages/${messageId}`,
      method: 'delete'
    })
  }
}
