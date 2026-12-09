<template>
  <div class="ai-chat-page">
    <!-- 悬浮通知胶囊 -->
    <Transition name="toast-slide">
      <div
        v-if="notification.show"
        class="floating-toast"
        :class="`toast-${notification.type}`"
        role="status"
        aria-live="polite"
      >
        <span>{{ notification.message }}</span>
        <button
          type="button"
          class="toast-close-btn"
          aria-label="关闭通知"
          @click="notification.show = false"
        >
          ×
        </button>
      </div>
    </Transition>

    <!-- 主液态玻璃双栏工作台 -->
    <div class="ai-studio-shell" :class="{ fullscreen: isFullscreen }">
      <!-- 左侧毛玻璃助手栏 -->
      <aside class="chat-sidebar" :class="{ collapsed: sidebarCollapsed }" aria-label="AI 助手列表">
        <div class="sidebar-header">
          <div v-if="!sidebarCollapsed" class="sidebar-title-group">
            <h1 class="sidebar-title">AI 助手</h1>
            <span class="sidebar-subtitle">Apple Intelligence 风格工作台</span>
          </div>
          <button
            type="button"
            class="apple-icon-btn"
            :title="sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'"
            :aria-label="sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'"
            @click="toggleSidebar"
          >
            <i class="fas" :class="sidebarCollapsed ? 'fa-chevron-right' : 'fa-chevron-left'"></i>
          </button>
        </div>

        <nav class="ai-assistants custom-scroller">
          <button
            v-for="assistant in aiAssistants"
            :key="assistant.id"
            type="button"
            class="assistant-card"
            :class="{ active: selectedAssistant === assistant.id }"
            :title="sidebarCollapsed ? assistant.name : undefined"
            @click="selectAssistant(assistant.id)"
          >
            <span class="assistant-icon-badge" :class="`accent-${assistant.type}`">
              <i :class="assistant.icon" aria-hidden="true"></i>
            </span>

            <span v-if="!sidebarCollapsed" class="assistant-info">
              <span class="assistant-name-row">
                <span class="assistant-name">{{ assistant.name }}</span>
                <span class="assistant-status-dot" :class="assistant.status" aria-hidden="true"></span>
              </span>
              <span class="assistant-desc">{{ assistant.description }}</span>
            </span>
          </button>
        </nav>

        <div v-if="!sidebarCollapsed && getCurrentAssistant().type === 'rag' && ragConversations.length > 0" class="sidebar-history">
          <div class="sidebar-history-header">
            <span>历史会话</span>
          </div>
          <div class="sidebar-history-list custom-scroller">
            <div
              v-for="conv in ragConversations"
              :key="conv.conversationId"
              class="history-item"
              :class="{ active: conv.conversationId === ragConversationId }"
            >
              <button
                type="button"
                class="history-select-btn"
                :title="conv.title"
                @click="loadConversationMessages(conv.conversationId)"
              >
                <span class="history-title">{{ conv.title || '历史对话' }}</span>
              </button>
              <button
                type="button"
                class="history-delete-btn"
                title="删除会话"
                aria-label="删除会话"
                @click.stop="removeRagConversation(conv.conversationId)"
              >
                ×
              </button>
            </div>
          </div>
        </div>

        <div v-if="!sidebarCollapsed" class="sidebar-footer">
          <div class="sidebar-status-pill">
            <span class="status-dot-live" :class="{ busy: isLoading }"></span>
            <span>{{ isLoading ? '正在生成回复...' : `${getCurrentAssistant().name} 就绪` }}</span>
          </div>
        </div>
      </aside>

      <!-- 右侧主对话区 -->
      <section class="chat-main">
        <!-- 顶部毛玻璃导航条 -->
        <header class="chat-topbar">
          <div class="topbar-left">
            <span class="topbar-badge" :class="`accent-${getCurrentAssistant().type}`">
              <i :class="getCurrentAssistant().icon" aria-hidden="true"></i>
            </span>
            <div class="topbar-meta">
              <div class="topbar-title-row">
                <h2 class="topbar-title">{{ getCurrentAssistant().name }}</h2>
                <span class="live-state-chip" :class="{ busy: isLoading }">
                  <span class="live-dot"></span>
                  {{ isLoading ? '思考中' : '在线' }}
                </span>
              </div>
              <p class="topbar-subtitle">{{ getCurrentAssistant().description }}</p>
            </div>
          </div>

          <div class="topbar-actions">
            <!-- RAG 检索模式切换（增强 RRF+精排 / 双路+精排 / 双路混合 / 基础向量 / BM25） -->
            <div
              v-if="getCurrentAssistant().type === 'rag'"
              class="rag-mode-segment"
              role="group"
              aria-label="RAG 检索模式"
            >
              <button
                type="button"
                class="segment-item"
                :class="{ active: ragMode === 'advanced' }"
                :aria-pressed="ragMode === 'advanced'"
                @click="ragMode = 'advanced'"
              >
                增强 RRF
              </button>
              <button
                type="button"
                class="segment-item"
                :class="{ active: ragMode === 'rerank' }"
                :aria-pressed="ragMode === 'rerank'"
                @click="ragMode = 'rerank'"
              >
                双路精排
              </button>
              <button
                type="button"
                class="segment-item"
                :class="{ active: ragMode === 'hybrid' }"
                :aria-pressed="ragMode === 'hybrid'"
                @click="ragMode = 'hybrid'"
              >
                双路混合
              </button>
              <button
                type="button"
                class="segment-item"
                :class="{ active: ragMode === 'naive' }"
                :aria-pressed="ragMode === 'naive'"
                @click="ragMode = 'naive'"
              >
                基础向量
              </button>
              <button
                type="button"
                class="segment-item"
                :class="{ active: ragMode === 'bm25' }"
                :aria-pressed="ragMode === 'bm25'"
                @click="ragMode = 'bm25'"
              >
                BM25
              </button>
            </div>

            <!-- RAG 当前检索范围胶囊 -->
            <div
              v-if="getCurrentAssistant().type === 'rag' && (uploadedFileName || useGlobalKnowledgeBase)"
              class="rag-active-pill"
            >
              <span class="rag-pill-dot" :class="{ global: useGlobalKnowledgeBase }"></span>
              <span class="rag-pill-text">
                {{ useGlobalKnowledgeBase ? '全库检索模式' : uploadedFileName }}
              </span>
              <button
                type="button"
                class="rag-pill-reset"
                @click="resetRagDocument"
              >
                切换
              </button>
            </div>

            <button
              v-if="getCurrentAssistant().type === 'rag'"
              type="button"
              class="apple-pill-btn apple-btn-quiet"
              @click="openGraphDialog"
            >
              图谱观测
            </button>

            <button
              v-if="getCurrentAssistant().type === 'rag'"
              type="button"
              class="apple-pill-btn apple-btn-quiet"
              @click="openEvalDialog"
            >
              消融评测
            </button>

            <button
              v-if="messages.length > 0"
              type="button"
              class="apple-pill-btn apple-btn-quiet"
              :disabled="isLoading"
              @click="clearConversation"
            >
              新对话
            </button>
          </div>
        </header>

        <!-- 消息滚动区 -->
        <div ref="messagesContainer" class="chat-messages custom-scroller">
          <!-- 空状态欢迎台 -->
          <div v-if="messages.length === 0" class="welcome-stage">
            <div class="welcome-content">
              <LiquidGlass
                tag="div"
                class="welcome-glass-orb"
                tone="light"
                :border-radius="24"
                :blur="14"
                :displacement-scale="14"
              >
                <span class="orb-inner" :class="`accent-${getCurrentAssistant().type}`">
                  <i :class="getCurrentAssistant().icon" aria-hidden="true"></i>
                </span>
              </LiquidGlass>

              <h3 class="welcome-heading">{{ getCurrentAssistant().name }}</h3>
              <p class="welcome-desc">{{ getCurrentAssistant().description }}</p>

              <!-- RAG 专属液态玻璃文档上传区 -->
              <div v-if="getCurrentAssistant().type === 'rag'" class="rag-stage">
                <div
                  v-if="uploadedFileName || useGlobalKnowledgeBase"
                  class="rag-ready-banner"
                  :class="{ global: useGlobalKnowledgeBase }"
                >
                  <div class="rag-ready-text">
                    <span class="rag-ready-dot"></span>
                    <span v-if="useGlobalKnowledgeBase">
                      已进入 <strong>全库检索模式</strong>，将基于所有已入库文档作答
                    </span>
                    <span v-else>
                      已加载文档 <strong>{{ uploadedFileName }}</strong>，随时可以开始提问
                    </span>
                  </div>
                  <button
                    type="button"
                    class="apple-pill-btn apple-btn-secondary"
                    @click="resetRagDocument"
                  >
                    {{ useGlobalKnowledgeBase ? '上传新文档' : '重新上传' }}
                  </button>
                </div>

                <LiquidGlass
                  v-else
                  tag="div"
                  class="rag-upload-card"
                  :class="{ dragging: isDraggingRag }"
                  tone="light"
                  :border-radius="24"
                  :blur="14"
                  :displacement-scale="12"
                  @dragover.prevent="isDraggingRag = true"
                  @dragleave.prevent="isDraggingRag = false"
                  @drop.prevent="handleRagDrop"
                >
                  <div class="rag-upload-inner">
                    <p class="rag-upload-title">构建你的个人 RAG 知识库</p>
                    <p class="rag-upload-hint">
                      支持上传 PDF / Word (.docx) / Markdown / TXT 文档或同步站内文章，默认开启多轮指代消解 + ES IK BM25 与向量混合检索 + Rerank 精排
                    </p>

                    <input
                      ref="ragFileInput"
                      type="file"
                      class="visually-hidden"
                      accept=".pdf,.md,.markdown,.txt,.docx"
                      @change="handleRagFileUpload"
                    />

                    <div class="rag-upload-actions">
                      <button
                        type="button"
                        class="apple-pill-btn apple-btn-primary"
                        :disabled="isUploading || isSyncingArticles"
                        @click="triggerRagUpload"
                      >
                        <span v-if="isUploading" class="spinner-inline light"></span>
                        <span>{{ isUploading ? '正在向量化...' : '上传文档 (PDF / MD / DOCX)' }}</span>
                      </button>

                      <button
                        type="button"
                        class="apple-pill-btn apple-btn-secondary"
                        :disabled="isUploading || isSyncingArticles"
                        @click="syncCommunityArticles"
                      >
                        <span v-if="isSyncingArticles" class="spinner-inline"></span>
                        <span>{{ isSyncingArticles ? '同步中...' : '同步站内文章' }}</span>
                      </button>

                      <button
                        type="button"
                        class="apple-pill-btn apple-btn-secondary"
                        :disabled="isUploading"
                        @click="useGlobalKnowledgeBase = true"
                      >
                        直接全库检索
                      </button>
                    </div>
                  </div>
                </LiquidGlass>

                <!-- 已入库文档列表（点击限定范围，支持删除） -->
                <div v-if="ragDocuments.length > 0" class="rag-doc-library">
                  <div class="rag-doc-library-header">
                    <span>已入库文档（{{ ragDocuments.length }}）</span>
                    <span class="rag-doc-tip">点击文档可限定单文档问答</span>
                  </div>
                  <div class="rag-doc-chips">
                    <div
                      v-for="doc in ragDocuments"
                      :key="doc.id"
                      class="rag-doc-chip"
                      :class="{ active: uploadedFileName === doc.sourceName && !useGlobalKnowledgeBase }"
                    >
                      <button
                        type="button"
                        class="rag-doc-select"
                        @click="selectRagDocument(doc)"
                      >
                        <span class="doc-type-tag" :class="doc.docType">
                          {{ formatDocTypeShort(doc.docType) }}
                        </span>
                        <span class="doc-name">{{ doc.sourceName }}</span>
                        <span class="doc-chunks">{{ doc.chunkCount }} 块</span>
                      </button>
                      <button
                        type="button"
                        class="rag-doc-delete"
                        title="从知识库移除"
                        aria-label="从知识库移除"
                        @click.stop="deleteRagDocument(doc)"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 快捷提问毛玻璃胶囊 -->
              <div
                v-if="!isUploading && (getCurrentAssistant().type !== 'rag' || uploadedFileName || useGlobalKnowledgeBase)"
                class="quick-actions"
              >
                <button
                  v-for="action in quickActions"
                  :key="action.text"
                  type="button"
                  class="quick-prompt-chip"
                  @click="sendQuickMessage(action.text)"
                >
                  {{ action.text }}
                </button>
              </div>
            </div>
          </div>

          <!-- 对话气泡流 -->
          <div v-else class="message-stream">
            <div
              v-for="(message, index) in messages"
              :key="index"
              class="message-row"
              :class="message.role === 'user' ? 'is-user' : 'is-assistant'"
            >
              <div
                v-if="message.role !== 'user'"
                class="message-avatar"
                :class="`accent-${getCurrentAssistant().type}`"
                aria-hidden="true"
              >
                <i :class="getCurrentAssistant().icon"></i>
              </div>

              <div class="message-column">
                <div class="message-meta">
                  <span class="message-sender">
                    {{ message.role === 'user' ? '你' : getCurrentAssistant().name }}
                  </span>
                  <time class="message-time">{{ formatTime(message.timestamp) }}</time>
                </div>

                <div
                  class="message-bubble"
                  :class="message.role === 'user' ? 'bubble-user' : 'bubble-ai'"
                >
                  <div
                    v-if="message.agentSteps && message.agentSteps.length > 0"
                    class="agent-trace-row"
                  >
                    <span
                      v-for="(stepItem, sIdx) in message.agentSteps"
                      :key="sIdx"
                      class="agent-trace-pill"
                      :title="stepItem.preview || stepItem.label"
                    >
                      <i class="fas fa-wrench" aria-hidden="true"></i>
                      {{ stepItem.label }}
                    </span>
                  </div>
                  <div
                    v-if="message.content"
                    class="message-markdown"
                    :class="{ 'is-streaming': message.isTyping }"
                    v-html="formatMessage(message.content)"
                  ></div>
                  <div v-if="message.isTyping && !message.content" class="typing-status-row" aria-label="正在生成">
                    <div class="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                    <span class="typing-stage-text">{{ waitingStageText }}</span>
                    <span v-if="waitingSeconds > 0" class="typing-elapsed">{{ waitingSeconds }}s</span>
                  </div>

                  <!-- RAG 引用溯源折叠抽屉 -->
                  <div
                    v-if="message.role === 'assistant' && message.citations && message.citations.length > 0"
                    class="citations-box"
                  >
                    <button
                      type="button"
                      class="citations-toggle"
                      :aria-expanded="Boolean(message.citationsOpen)"
                      @click="message.citationsOpen = !message.citationsOpen"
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
                            @click="openCitedArticle(item.articleId)"
                          >
                            阅读原文
                          </button>
                        </div>
                        <p class="citation-snippet">{{ item.snippet }}</p>
                      </div>
                    </div>
                  </div>

                  <!-- RAG 回答满意度反馈 -->
                  <div
                    v-if="getCurrentAssistant().type === 'rag' && message.role === 'assistant' && !message.isTyping && message.content"
                    class="rag-feedback-row"
                  >
                    <button
                      type="button"
                      class="rag-feedback-btn"
                      :class="{ active: message.feedback === 'up' }"
                      title="回答有帮助"
                      @click="submitMessageFeedback(index, 'up')"
                    >
                      👍 有帮助
                    </button>
                    <button
                      type="button"
                      class="rag-feedback-btn"
                      :class="{ active: message.feedback === 'down' }"
                      title="回答需改进"
                      @click="submitMessageFeedback(index, 'down')"
                    >
                      👎 待改进
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部悬浮液态玻璃输入台 -->
        <footer class="chat-composer">
          <div class="composer-shell">
            <textarea
              ref="messageInput"
              v-model="inputMessage"
              rows="1"
              class="composer-textarea"
              :placeholder="getCurrentAssistant().type === 'java' ? '输入你的 Java 或 Spring Boot 问题...' : '向 AI 助手提问...'"
              :disabled="isLoading"
              @keydown="handleKeyDown"
              @input="handleInput"
            ></textarea>

            <div class="composer-controls">
              <button
                v-if="isLoading"
                type="button"
                class="composer-stop-btn"
                title="停止生成"
                aria-label="停止生成"
                @click="stopGeneration"
              >
                <span class="stop-square"></span>
              </button>
              <button
                v-else
                type="button"
                class="composer-send-btn"
                :disabled="!inputMessage.trim()"
                title="发送消息"
                aria-label="发送消息"
                @click="sendMessage"
              >
                <i class="fas fa-arrow-up" aria-hidden="true"></i>
              </button>
            </div>
          </div>

          <div class="composer-footer">
            <span class="composer-hint">
              <kbd>Enter</kbd> 发送 · <kbd>Shift</kbd> + <kbd>Enter</kbd> 换行
            </span>
            <span class="composer-status">
              <span v-if="isLoading" class="status-thinking">
                <span class="spinner-inline"></span>
                AI 正在生成回复...
              </span>
              <span v-else class="status-ready">
                {{ getCurrentAssistant().name }} · 内容仅供参考
              </span>
            </span>
          </div>
        </footer>
      </section>
    </div>

    <!-- RAG 消融实验评测原生弹窗 -->
    <dialog ref="evalDialogRef" class="rag-eval-dialog" aria-labelledby="rag-eval-title">
      <div class="eval-dialog-head">
        <div>
          <h2 id="rag-eval-title" class="eval-dialog-title">RAG 检索与声明级忠实度评测</h2>
          <p class="eval-dialog-sub">基于内置 36 条基准题（含多跳推理与对抗陷阱），异步对比五种检索策略的 Hit@1/5、MRR、NDCG@5 与声明级忠实度</p>
        </div>
        <button type="button" class="apple-pill-btn apple-btn-quiet" @click="closeEvalDialog">关闭</button>
      </div>

      <div class="eval-controls">
        <label class="eval-checkbox-label">
          <input v-model="evalIncludeGen" type="checkbox" />
          <span>启用原子声明级忠实度与相关性评测（LLM-as-a-Judge）</span>
        </label>
        <button
          type="button"
          class="apple-pill-btn apple-btn-primary"
          :disabled="isEvaluating"
          @click="runRagBenchmark"
        >
          <span v-if="isEvaluating" class="spinner-inline light"></span>
          <span>
            {{ isEvaluating
              ? `评测中 (${evalProgress.completedModes}/${evalProgress.totalModes}${evalProgress.currentMode ? ` · ${evalProgress.currentMode}` : ''})`
              : '运行异步评测' }}
          </span>
        </button>
      </div>

      <div v-if="evalReport" class="eval-table-wrap">
        <table class="eval-table">
          <caption>各检索策略在 Top-{{ evalReport.topK }} 下的量化评测结果（共 {{ evalReport.caseCount }} 题）</caption>
          <thead>
            <tr>
              <th scope="col">策略</th>
              <th scope="col">Hit@1</th>
              <th scope="col">Hit@5</th>
              <th scope="col">MRR@5</th>
              <th scope="col">NDCG@5</th>
              <th scope="col">库外拒答</th>
              <th scope="col">平均耗时</th>
              <th v-if="evalReport.includeGenerationEval" scope="col">声明忠实度</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="modeKey in evalReport.modes" :key="modeKey">
              <th scope="row">{{ modeKey }}</th>
              <td>{{ formatPercent(evalReport.results[modeKey]?.hitRateAt1) }}</td>
              <td>{{ formatPercent(evalReport.results[modeKey]?.hitRateAt5) }}</td>
              <td>{{ Number(evalReport.results[modeKey]?.mrrAt5 ?? 0).toFixed(4) }}</td>
              <td>{{ Number(evalReport.results[modeKey]?.ndcgAt5 ?? 0).toFixed(4) }}</td>
              <td>{{ formatPercent(evalReport.results[modeKey]?.outOfDomainRejectionRate) }}</td>
              <td>{{ evalReport.results[modeKey]?.avgLatencyMs }} ms</td>
              <td v-if="evalReport.includeGenerationEval">
                {{ formatPercent(evalReport.results[modeKey]?.generationMetrics?.avgClaimFaithfulness) }}
                ({{ evalReport.results[modeKey]?.generationMetrics?.avgFaithfulness?.toFixed(1) ?? '-' }}/5)
              </td>
            </tr>
          </tbody>
        </table>

        <div class="eval-diag-bar">
          <button
            type="button"
            class="apple-pill-btn apple-btn-quiet"
            @click="evalShowDetails = !evalShowDetails"
          >
            {{ evalShowDetails ? '收起逐题诊断明细' : '查看 advanced 逐题诊断明细' }}
          </button>
        </div>

        <div v-if="evalShowDetails && advancedEvalDetails.length" class="eval-details-list">
          <div v-for="item in advancedEvalDetails" :key="item.id" class="eval-detail-row">
            <span class="eval-detail-id">{{ item.id }}</span>
            <span class="eval-detail-cat">{{ item.category }}</span>
            <span class="eval-detail-hit" :class="item.hitAt1 ? 'ok' : (item.hitAt5 ? 'warn' : 'miss')">
              {{ item.hitAt1 ? 'Hit@1' : (item.hitAt5 ? 'Hit@5' : (item.category === 'out_of_domain' || item.category === 'negative_trap' ? 'OOD' : 'Miss')) }}
            </span>
            <span class="eval-detail-q">{{ item.question }}</span>
          </div>
        </div>
      </div>
      <p v-else class="eval-empty-hint">点击上方“运行异步评测”即可在当前 Elasticsearch 知识库索引上运行完整对照实验。</p>
    </dialog>

    <!-- 知识图谱与 LLMOps 运行时观测弹窗 -->
    <dialog ref="graphDialogRef" class="rag-eval-dialog" aria-labelledby="rag-graph-title">
      <div class="eval-dialog-head">
        <div>
          <h2 id="rag-graph-title" class="eval-dialog-title">Light GraphRAG 实体图谱与 LLMOps 观测</h2>
          <p class="eval-dialog-sub">展示个人知识库跨文档实体关系及实时检索/生成延迟、缓存命中率与反馈满意度</p>
        </div>
        <button type="button" class="apple-pill-btn apple-btn-quiet" @click="closeGraphDialog">关闭</button>
      </div>

      <div v-if="ragMetrics" class="llmops-metrics-grid">
        <div class="llmops-metric-card">
          <span class="llmops-label">累计检索</span>
          <strong class="llmops-value">{{ ragMetrics.totalRetrievals ?? 0 }} 次</strong>
        </div>
        <div class="llmops-metric-card">
          <span class="llmops-label">检索缓存命中率</span>
          <strong class="llmops-value">{{ formatPercent(ragMetrics.cacheHitRate) }}</strong>
        </div>
        <div class="llmops-metric-card">
          <span class="llmops-label">P95 检索耗时</span>
          <strong class="llmops-value">{{ ragMetrics.p95RetrievalMs ?? 0 }} ms</strong>
        </div>
        <div class="llmops-metric-card">
          <span class="llmops-label">平均首字延迟 (TTFT)</span>
          <strong class="llmops-value">{{ ragMetrics.avgTtftMs ?? 0 }} ms</strong>
        </div>
        <div class="llmops-metric-card">
          <span class="llmops-label">用户满意度</span>
          <strong class="llmops-value">{{ formatPercent(ragMetrics.satisfactionRate) }}</strong>
        </div>
      </div>

      <div v-if="ragGraph && ragGraph.nodes && ragGraph.nodes.length" class="graph-preview-box">
        <h3 class="graph-section-title">核心实体节点（Top {{ ragGraph.nodes.length }}）</h3>
        <div class="graph-node-cloud">
          <span v-for="node in ragGraph.nodes" :key="node.id" class="graph-node-pill">
            {{ node.id }} <em>({{ node.degree }})</em>
          </span>
        </div>
        <h3 class="graph-section-title">跨文档关联边（{{ ragGraph.edgeCount ?? 0 }} 条）</h3>
        <div class="graph-edges-list">
          <div v-for="(edge, idx) in (ragGraph.edges || []).slice(0, 20)" :key="idx" class="graph-edge-row">
            <span class="edge-entity">{{ edge.source }}</span>
            <span class="edge-rel">{{ edge.relation }}</span>
            <span class="edge-entity">{{ edge.target }}</span>
            <span class="edge-doc">《{{ edge.sourceFilename }}》</span>
          </div>
        </div>
      </div>
      <p v-else class="eval-empty-hint">暂无知识图谱实体数据，请先上传文档或同步站内文章后刷新查看。</p>
    </dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'vue-router'
import { aiAPI, articleAPI } from '@/api'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import tokenManager from '@/utils/token-manager'
import LiquidGlass from '@/components/LiquidGlass.vue'

const getApiBaseUrl = () => {
  let envApiUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
  if (envApiUrl) {
    if (!envApiUrl.includes('/api')) {
      envApiUrl = `${envApiUrl.replace(/\/$/, '')}/api`
    }
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && envApiUrl.startsWith('http://')) {
      envApiUrl = envApiUrl.replace('http://', 'https://')
    }
    return envApiUrl
  }
  if (import.meta.env.DEV || import.meta.env.MODE === 'preview') {
    return '/api'
  }
  return 'https://api.hivelumi.com/api'
}

const escapeHtml = (str) => String(str)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

marked.setOptions({
  breaks: true,
  gfm: true,
  tables: true
})

const renderer = new marked.Renderer()
renderer.code = (code, language) => {
  const validLang = escapeHtml(language || 'plaintext')
  const safeCode = escapeHtml(code || '')
  return `
    <div class="mac-window">
      <div class="mac-header">
        <div class="mac-dots">
          <span class="dot red"></span>
          <span class="dot yellow"></span>
          <span class="dot green"></span>
        </div>
        <span class="mac-title">${validLang}</span>
      </div>
      <div class="mac-body">
        <pre><code class="hljs language-${validLang}">${safeCode}</code></pre>
      </div>
    </div>
  `
}

let activeStreamController = null
let streamEpoch = 0
let notificationTimer = null
let waitingTimer = null
const waitingSeconds = ref(0)

const authStore = useAuthStore()
const router = useRouter()

const messages = ref([])
const inputMessage = ref('')
const isLoading = ref(false)
const isFullscreen = ref(false)
const sidebarCollapsed = ref(false)
const selectedAssistant = ref('ai-assistant')
const messagesContainer = ref(null)
const messageInput = ref(null)
const notification = ref({ show: false, message: '', type: 'info' })

const aiAssistants = ref([
  {
    id: 'ai-assistant',
    name: 'AI 智能助手',
    description: '通用智能体，支持检索与多步推理',
    icon: 'fas fa-wand-magic-sparkles',
    status: 'online',
    endpoint: '/ai/manus/chat',
    type: 'general'
  },
  {
    id: 'java-guider',
    name: 'Java 学习指导',
    description: 'Java 生态、Spring Boot 与架构解析',
    icon: 'fas fa-code',
    status: 'online',
    endpoint: '/ai/java_guider/chat/sse/emitter',
    type: 'java'
  },
  {
    id: 'knowledge-base',
    name: '知识库助手',
    description: '基于上传文档的 RAG 语义检索问答',
    icon: 'fas fa-book-open',
    status: 'online',
    endpoint: '/ai/rag/chat/stream',
    type: 'rag'
  }
])

const RAG_CONV_STORAGE_KEY = 'hive_rag_conversation_id'
const JAVA_CONV_STORAGE_KEY = 'hive_java_conversation_id'

const getOrInitConversationId = (storageKey, prefix) => {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return saved
    const created = `${prefix}_${Date.now()}`
    localStorage.setItem(storageKey, created)
    return created
  } catch {
    return `${prefix}_${Date.now()}`
  }
}

const persistConversationId = (storageKey, id) => {
  try {
    localStorage.setItem(storageKey, id)
  } catch {
    // ignore storage errors
  }
}

const isUploading = ref(false)
const isSyncingArticles = ref(false)
const isDraggingRag = ref(false)
const uploadedFileName = ref(null)
const useGlobalKnowledgeBase = ref(false)
const ragMode = ref('advanced')
const ragConversationId = ref(getOrInitConversationId(RAG_CONV_STORAGE_KEY, 'rag'))
const javaConversationId = ref(getOrInitConversationId(JAVA_CONV_STORAGE_KEY, 'java'))
const ragConversations = ref([])
const serverWaitingStage = ref('')
const ragDocuments = ref([])
const ragFileInput = ref(null)
const evalDialogRef = ref(null)
const graphDialogRef = ref(null)
const isEvaluating = ref(false)
const evalIncludeGen = ref(false)
const evalShowDetails = ref(false)
const evalProgress = ref({ completedModes: 0, totalModes: 5, currentMode: '' })
const evalReport = ref(null)
const ragGraph = ref(null)
const ragMetrics = ref(null)
let evalPollTimer = null

const formatDocTypeShort = (docType) => {
  if (docType === 'article') return '文章'
  if (docType === 'markdown') return 'MD'
  if (docType === 'docx') return 'WORD'
  return 'PDF'
}

const formatDocTypeFull = (docType) => {
  if (docType === 'article') return '站内文章'
  if (docType === 'markdown') return 'MD'
  if (docType === 'docx') return 'WORD'
  return 'PDF'
}

const formatModeBadge = (mode, rerankApplied) => {
  if (mode === 'advanced') return rerankApplied ? 'RRF + Rerank' : 'RRF 增强'
  if (mode === 'rerank') return rerankApplied ? '双路 + Rerank' : '双路混合'
  return '双路 RRF'
}

const formatPercent = (val) => `${(Number(val ?? 0) * 100).toFixed(1)}%`

const advancedEvalDetails = computed(() => {
  return evalReport.value?.results?.advanced?.details || []
})

const openEvalDialog = () => {
  evalDialogRef.value?.showModal()
}

const closeEvalDialog = () => {
  if (evalPollTimer) {
    clearTimeout(evalPollTimer)
    evalPollTimer = null
  }
  evalDialogRef.value?.close()
}

const openGraphDialog = async () => {
  graphDialogRef.value?.showModal()
  try {
    const [graphRes, metricsRes] = await Promise.all([
      aiAPI.getRagGraph(60),
      aiAPI.getRagMetrics()
    ])
    ragGraph.value = graphRes
    ragMetrics.value = metricsRes
  } catch (error) {
    showNotification('加载图谱与观测数据失败', 'danger')
  }
}

const closeGraphDialog = () => {
  graphDialogRef.value?.close()
}

const submitMessageFeedback = async (msgIndex, rating) => {
  const target = messages.value[msgIndex]
  if (!target || target.feedback === rating) return
  try {
    await aiAPI.submitRagFeedback({
      conversationId: ragConversationId.value,
      messageIndex: msgIndex,
      rating
    })
    target.feedback = rating
    showNotification(rating === 'up' ? '感谢你的肯定！' : '已记录反馈，将用于检索优化', 'success')
  } catch (error) {
    showNotification('反馈提交失败', 'danger')
  }
}

const runRagBenchmark = async () => {
  if (evalPollTimer) {
    clearTimeout(evalPollTimer)
    evalPollTimer = null
  }
  try {
    isEvaluating.value = true
    evalShowDetails.value = false
    evalProgress.value = { completedModes: 0, totalModes: 5, currentMode: 'bm25' }
    const job = await aiAPI.startAsyncRagEvaluation({
      modes: ['bm25', 'naive', 'hybrid', 'rerank', 'advanced'],
      topK: 5,
      includeGenerationEval: evalIncludeGen.value,
      generationSampleLimit: 6
    })
    if (!job?.jobId) {
      throw new Error('未获取到评测任务ID')
    }
    const poll = async () => {
      try {
        const status = await aiAPI.getRagEvaluationJob(job.jobId)
        evalProgress.value = {
          completedModes: status.completedModes ?? 0,
          totalModes: status.totalModes ?? 5,
          currentMode: status.currentMode || ''
        }
        if (status.status === 'COMPLETED') {
          evalReport.value = status.report
          isEvaluating.value = false
          showNotification('RAG 消融评测完成', 'success')
          return
        }
        if (status.status === 'FAILED') {
          isEvaluating.value = false
          showNotification('评测执行失败：' + (status.error || '未知错误'), 'danger')
          return
        }
        evalPollTimer = setTimeout(poll, 1200)
      } catch (pollErr) {
        isEvaluating.value = false
        showNotification('轮询评测进度失败：' + (pollErr.message || '请稍后重试'), 'danger')
      }
    }
    evalPollTimer = setTimeout(poll, 1000)
  } catch (error) {
    isEvaluating.value = false
    showNotification('评测执行失败：' + (error?.data?.message || error.message || '请确认已登录且 ES 已启动'), 'danger')
  }
}

const showNotification = (message, type = 'info') => {
  notification.value = { show: true, message, type }
  if (notificationTimer) clearTimeout(notificationTimer)
  notificationTimer = setTimeout(() => {
    notification.value.show = false
  }, 3200)
}

const loadRagDocuments = async () => {
  try {
    ragDocuments.value = await aiAPI.getRagDocuments()
  } catch (error) {
    console.debug('加载知识库文档列表失败:', error)
  }
}

const loadRagConversations = async () => {
  try {
    ragConversations.value = await aiAPI.getRagConversations('rag', 20)
  } catch (error) {
    console.debug('加载历史会话列表失败:', error)
  }
}

const loadConversationMessages = async (convId) => {
  if (!convId) return
  stopGeneration()
  ragConversationId.value = convId
  persistConversationId(RAG_CONV_STORAGE_KEY, convId)
  try {
    const rows = await aiAPI.getRagConversationMessages(convId)
    messages.value = (rows || []).map((row) => ({
      role: row.role,
      content: row.content,
      timestamp: row.gmtCreate ? new Date(row.gmtCreate) : new Date(),
      rewrittenQuery: row.rewrittenQuery || '',
      citations: Array.isArray(row.citations) ? row.citations : [],
      citationsOpen: false
    }))
    await scrollToBottom()
  } catch (error) {
    showNotification('恢复历史会话失败：' + (error.message || '请稍后重试'), 'danger')
  }
}

const removeRagConversation = async (convId) => {
  try {
    await aiAPI.deleteRagConversation(convId)
    ragConversations.value = ragConversations.value.filter((c) => c.conversationId !== convId)
    if (ragConversationId.value === convId) {
      messages.value = []
      const nextId = `rag_${Date.now()}`
      ragConversationId.value = nextId
      persistConversationId(RAG_CONV_STORAGE_KEY, nextId)
    }
    showNotification('已删除历史会话', 'success')
  } catch (error) {
    showNotification('删除会话失败：' + (error.message || '请稍后重试'), 'danger')
  }
}

const openCitedArticle = async (articleId) => {
  if (!articleId) return
  try {
    const article = await articleAPI.getArticleById(articleId)
    if (article && article.slug) {
      router.push(`/article/${article.slug}`)
    } else {
      showNotification('原文章暂不可访问', 'info')
    }
  } catch (error) {
    showNotification('跳转原文章失败', 'danger')
  }
}

const selectRagDocument = (doc) => {
  uploadedFileName.value = doc.sourceName
  useGlobalKnowledgeBase.value = false
  const nextId = `rag_${Date.now()}`
  ragConversationId.value = nextId
  persistConversationId(RAG_CONV_STORAGE_KEY, nextId)
  showNotification(`已限定检索范围：《${doc.sourceName}》`, 'info')
}

const deleteRagDocument = async (doc) => {
  try {
    await aiAPI.deleteRagDocument(doc.id)
    ragDocuments.value = ragDocuments.value.filter((d) => d.id !== doc.id)
    if (uploadedFileName.value === doc.sourceName) {
      uploadedFileName.value = null
    }
    showNotification(`已移除文档「${doc.sourceName}」`, 'success')
  } catch (error) {
    showNotification('删除文档失败：' + (error.message || '请稍后重试'), 'danger')
  }
}

const syncCommunityArticles = async () => {
  try {
    isSyncingArticles.value = true
    const res = await aiAPI.syncArticlesToRag()
    const synced = res?.syncedArticles ?? 0
    const chunks = res?.totalChunks ?? 0
    await loadRagDocuments()
    if (synced > 0) {
      useGlobalKnowledgeBase.value = true
      uploadedFileName.value = null
      showNotification(`已同步 ${synced} 篇站内文章（共 ${chunks} 个语义切片）`, 'success')
    } else {
      showNotification('暂无可同步的已发布文章', 'info')
    }
  } catch (error) {
    showNotification('同步站内文章失败：' + (error?.data?.message || error.message || '请检查 ES 服务'), 'danger')
  } finally {
    isSyncingArticles.value = false
  }
}

const quickActions = computed(() => {
  const currentAssistant = getCurrentAssistant()
  if (currentAssistant.type === 'java') {
    return [
      { text: '如何系统学习 Java？' },
      { text: 'Spring Boot 最佳实践' },
      { text: 'JVM 垃圾回收机制解析' },
      { text: '高并发场景下如何用好 Redis？' },
      { text: '常见设计模式与应用场景' },
      { text: 'MySQL 索引优化要点' }
    ]
  }
  if (currentAssistant.type === 'rag') {
    return [
      { text: '总结这篇文档的核心内容' },
      { text: '文档的关键观点有哪些？' },
      { text: '提炼其中的核心数据与结论' },
      { text: '详细解释第一部分的实现原理' }
    ]
  }
  return [
    { text: '你好，请介绍一下你能做什么' },
    { text: '帮我构思一篇技术博客大纲' },
    { text: '解释一下什么是 RAG 架构' },
    { text: '帮我润色一段技术文档' },
    { text: '总结这段内容的核心要点' },
    { text: '做一次代码结构审查' }
  ]
})

const getCurrentAssistant = () => {
  return aiAssistants.value.find((a) => a.id === selectedAssistant.value) || aiAssistants.value[0]
}

const selectAssistant = (assistantId) => {
  if (selectedAssistant.value === assistantId) return
  stopGeneration()
  selectedAssistant.value = assistantId
  messages.value = []
  if (assistantId === 'knowledge-base') {
    loadRagDocuments()
    loadRagConversations()
    loadConversationMessages(ragConversationId.value)
  }
}

const clearConversation = () => {
  stopGeneration()
  messages.value = []
  if (getCurrentAssistant().type === 'rag') {
    const nextId = `rag_${Date.now()}`
    ragConversationId.value = nextId
    persistConversationId(RAG_CONV_STORAGE_KEY, nextId)
  } else if (getCurrentAssistant().type === 'java') {
    const nextId = `java_${Date.now()}`
    javaConversationId.value = nextId
    persistConversationId(JAVA_CONV_STORAGE_KEY, nextId)
  }
}

const waitingStageText = computed(() => {
  if (serverWaitingStage.value) {
    return serverWaitingStage.value
  }
  const type = getCurrentAssistant().type
  if (type === 'rag') {
    if (ragMode.value === 'advanced') return '正在结合上下文改写查询、执行并发检索与 Rerank 精排...'
    if (ragMode.value === 'rerank') return '正在执行双路混合检索与 Rerank 精排...'
    if (ragMode.value === 'hybrid') return '正在执行 ES IK BM25 + 向量双路 RRF 检索...'
    if (ragMode.value === 'bm25') return '正在执行 Elasticsearch IK BM25 全文检索...'
    return '正在执行基础向量检索...'
  }
  if (type === 'java') {
    return '正在思考并组织技术解答...'
  }
  return '正在思考并生成回复...'
})

const startWaitingTimer = () => {
  stopWaitingTimer()
  waitingSeconds.value = 0
  waitingTimer = setInterval(() => {
    waitingSeconds.value += 1
  }, 1000)
}

const stopWaitingTimer = () => {
  if (waitingTimer) {
    clearInterval(waitingTimer)
    waitingTimer = null
  }
  waitingSeconds.value = 0
  serverWaitingStage.value = ''
}

const stopGeneration = () => {
  streamEpoch++
  stopWaitingTimer()
  if (activeStreamController) {
    activeStreamController.abort()
    activeStreamController = null
  }
  isLoading.value = false
  const last = messages.value[messages.value.length - 1]
  if (last && last.isTyping) {
    last.isTyping = false
  }
}

const toggleSidebar = () => {
  sidebarCollapsed.value = !sidebarCollapsed.value
}

const triggerRagUpload = () => {
  ragFileInput.value?.click()
}

const uploadRagFile = async (file) => {
  if (!file) return
  const lower = file.name.toLowerCase()
  const isSupported =
    file.type === 'application/pdf' ||
    lower.endsWith('.pdf') ||
    lower.endsWith('.md') ||
    lower.endsWith('.markdown') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.docx')
  if (!isSupported) {
    showNotification('目前仅支持 PDF、Word (.docx)、Markdown (.md) 或文本 (.txt) 文档', 'danger')
    return
  }

  try {
    isUploading.value = true
    await aiAPI.uploadRagDocument(file)
    uploadedFileName.value = file.name
    useGlobalKnowledgeBase.value = false
    await loadRagDocuments()
    showNotification(`文档「${file.name}」向量化完成`, 'success')
    messages.value.push({
      role: 'assistant',
      content: `已成功解析文档 **${file.name}**。\n\n你可以开始向我提问关于这份文档的任何细节，回答将自动附带原文引用出处。`,
      timestamp: new Date()
    })
  } catch (error) {
    console.error('文档上传失败:', error)
    if (error.status === 401 || (error.response && error.response.status === 401)) {
      showNotification('请先登录后再使用知识库功能', 'danger')
    } else {
      showNotification('文档提取失败：' + (error.message || '未知错误'), 'danger')
    }
  } finally {
    isUploading.value = false
    if (ragFileInput.value) {
      ragFileInput.value.value = ''
    }
  }
}

const handleRagFileUpload = async (event) => {
  const file = event.target.files?.[0]
  await uploadRagFile(file)
}

const handleRagDrop = async (event) => {
  isDraggingRag.value = false
  const file = event.dataTransfer?.files?.[0]
  await uploadRagFile(file)
}

const resetRagDocument = () => {
  stopGeneration()
  uploadedFileName.value = null
  useGlobalKnowledgeBase.value = false
  messages.value = []
  const nextId = `rag_${Date.now()}`
  ragConversationId.value = nextId
  persistConversationId(RAG_CONV_STORAGE_KEY, nextId)
}

const sendQuickMessage = (text) => {
  inputMessage.value = text
  sendMessage()
}

const handleKeyDown = (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    sendMessage()
  }
}

const handleInput = () => {
  const textarea = messageInput.value
  if (textarea) {
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 132)}px`
  }
}

const sendMessage = async () => {
  if (!inputMessage.value.trim() || isLoading.value) return

  const currentInput = inputMessage.value.trim()
  messages.value.push({
    role: 'user',
    content: currentInput,
    timestamp: new Date()
  })

  inputMessage.value = ''
  if (messageInput.value) {
    messageInput.value.style.height = 'auto'
  }

  messages.value.push({
    role: 'assistant',
    content: '',
    isTyping: true,
    timestamp: new Date()
  })

  await scrollToBottom()

  try {
    isLoading.value = true
    startWaitingTimer()
    const assistant = getCurrentAssistant()
    await callAiAPI(assistant, currentInput)
  } catch (error) {
    if (error?.name !== 'AbortError') {
      console.error('AI对话失败:', error)
      const last = messages.value[messages.value.length - 1]
      if (last && last.role === 'assistant' && !last.content) {
        messages.value.pop()
        messages.value.push({
          role: 'assistant',
          content: '抱歉，AI 助手暂时无法响应，请稍后再试。',
          timestamp: new Date()
        })
      }
    }
  } finally {
    stopWaitingTimer()
    isLoading.value = false
    const last = messages.value[messages.value.length - 1]
    if (last && last.isTyping) {
      last.isTyping = false
    }
    await scrollToBottom()
  }
}

const callAiAPI = async (assistant, message) => {
  if (assistant.type === 'java') {
    await callJavaGuiderAPI(message, javaConversationId.value)
  } else if (assistant.type === 'general') {
    await callManusAPI(message)
  } else if (assistant.type === 'rag') {
    await callRagAPI(message)
  }
}

const callRagAPI = async (message) => {
  const myEpoch = ++streamEpoch
  try {
    let url = `${getApiBaseUrl()}/ai/rag/chat/stream?question=${encodeURIComponent(message)}&mode=${encodeURIComponent(ragMode.value)}&conversationId=${encodeURIComponent(ragConversationId.value)}`
    if (uploadedFileName.value && !useGlobalKnowledgeBase.value) {
      url += `&fileName=${encodeURIComponent(uploadedFileName.value)}`
    }

    const token = tokenManager.getToken()
    const headers = {
      Accept: 'text/event-stream',
      'Cache-Control': 'no-cache'
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    activeStreamController?.abort()
    activeStreamController = new AbortController()
    const response = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
      signal: activeStreamController.signal
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    if (myEpoch !== streamEpoch) return

    messages.value.pop()
    const msgIdx = messages.value.push({
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isTyping: true,
      ragMode: ragMode.value,
      rerankApplied: false,
      rewrittenQuery: '',
      retrievalSummary: '',
      citations: [],
      citationsOpen: false
    }) - 1

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let accumulatedData = ''
    let currentEvent = 'message'
    let eventDataLines = []

    const flushEvent = async () => {
      if (eventDataLines.length === 0 || myEpoch !== streamEpoch || !messages.value[msgIdx]) {
        eventDataLines = []
        currentEvent = 'message'
        return
      }
      const payload = eventDataLines.join('\n')
      const eventName = currentEvent
      eventDataLines = []
      currentEvent = 'message'

      if (payload === '[DONE]') return
      if (eventName === 'status') {
        try {
          const status = JSON.parse(payload)
          if (status?.message) {
            serverWaitingStage.value = status.message
          }
        } catch {
          // ignore malformed status event
        }
      } else if (eventName === 'meta') {
        try {
          const meta = JSON.parse(payload)
          messages.value[msgIdx].rewrittenQuery = meta.rewrittenQuery || ''
          messages.value[msgIdx].ragMode = meta.mode || ragMode.value
          messages.value[msgIdx].rerankApplied = Boolean(meta.rerankApplied)
          const parts = []
          if (meta.routeType === 'GLOBAL_SUMMARY') parts.push('路由：全局综述')
          else if (meta.routeType === 'EXACT_TERM') parts.push('路由：精确直通')
          if (meta.cacheHit) parts.push('检索缓存命中')
          if (meta.rewrittenQuery) parts.push(`改写：${meta.rewrittenQuery}`)
          if (meta.vectorCandidates != null || meta.bm25Candidates != null) {
            parts.push(`向量候选 ${meta.vectorCandidates ?? 0} / BM25 候选 ${meta.bm25Candidates ?? 0}`)
          }
          if (meta.parentExpandedCount > 0) parts.push(`父块上下文扩展 ${meta.parentExpandedCount} 条`)
          if (meta.rerankApplied) parts.push('Rerank 精排')
          if (meta.latencyMs != null) parts.push(`耗时 ${meta.latencyMs}ms`)
          messages.value[msgIdx].retrievalSummary = parts.join(' | ')
        } catch {
          // ignore malformed meta event
        }
      } else if (eventName === 'citations') {
        try {
          const parsedCitations = JSON.parse(payload)
          if (Array.isArray(parsedCitations)) {
            messages.value[msgIdx].citations = parsedCitations
          }
        } catch {
          // ignore malformed citations event
        }
      } else {
        messages.value[msgIdx].content += payload
        await scrollToBottom()
      }
    }

    let streamDone = false
    while (!streamDone && myEpoch === streamEpoch) {
      const { done, value } = await reader.read()
      if (done) {
        streamDone = true
        break
      }

      accumulatedData += decoder.decode(value, { stream: true })
      const lines = accumulatedData.split('\n')
      accumulatedData = lines.pop() || ''

      for (const rawLine of lines) {
        if (myEpoch !== streamEpoch) break
        const line = rawLine.replace(/\r$/, '')
        if (line === '') {
          await flushEvent()
          continue
        }
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim()
          continue
        }
        if (line.startsWith('data:')) {
          eventDataLines.push(line.startsWith('data: ') ? line.slice(6) : line.slice(5))
        }
      }
    }
    await flushEvent()

    if (myEpoch === streamEpoch && messages.value[msgIdx]) {
      messages.value[msgIdx].isTyping = false
      loadRagConversations()
    }
  } catch (error) {
    if (error?.name === 'AbortError' || myEpoch !== streamEpoch) return
    console.error('RAG知识库问答调用失败:', error)
    messages.value.pop()
    messages.value.push({
      role: 'assistant',
      content: '抱歉，知识库助手暂时无法响应您的请求。',
      timestamp: new Date()
    })
  }
}

const callJavaGuiderAPI = async (message, conversationId) => {
  const myEpoch = ++streamEpoch
  try {
    const url = `${getApiBaseUrl()}/ai/java_guider/chat/sse/emitter?message=${encodeURIComponent(message)}&conversationId=${conversationId}`

    const token = tokenManager.getToken()
    const headers = {
      Accept: 'text/event-stream',
      'Cache-Control': 'no-cache'
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    activeStreamController?.abort()
    activeStreamController = new AbortController()
    const response = await fetch(url, {
      method: 'GET',
      headers,
      credentials: 'include',
      signal: activeStreamController.signal
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    if (myEpoch !== streamEpoch) return

    messages.value.pop()
    const msgIdx = messages.value.push({
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isTyping: true
    }) - 1

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let accumulatedData = ''
    let eventDataLines = []

    const flushEvent = async () => {
      if (eventDataLines.length === 0 || myEpoch !== streamEpoch || !messages.value[msgIdx]) {
        eventDataLines = []
        return
      }
      const payload = eventDataLines.join('\n')
      eventDataLines = []
      if (payload === '[DONE]') return
      messages.value[msgIdx].content += payload
      await scrollToBottom()
    }

    let streamDone = false
    while (!streamDone && myEpoch === streamEpoch) {
      const { done, value } = await reader.read()
      if (done) {
        streamDone = true
        break
      }

      accumulatedData += decoder.decode(value, { stream: true })
      const lines = accumulatedData.split('\n')
      accumulatedData = lines.pop() || ''

      for (const rawLine of lines) {
        if (myEpoch !== streamEpoch) break
        const line = rawLine.replace(/\r$/, '')
        if (line === '') {
          await flushEvent()
          continue
        }
        if (line.startsWith('data:')) {
          eventDataLines.push(line.startsWith('data: ') ? line.slice(6) : line.slice(5))
        }
      }
    }
    await flushEvent()

    if (myEpoch === streamEpoch && messages.value[msgIdx]) {
      messages.value[msgIdx].isTyping = false
    }
  } catch (error) {
    if (error?.name === 'AbortError' || myEpoch !== streamEpoch) return
    console.error('Java指导API调用失败:', error)
    messages.value.pop()
    messages.value.push({
      role: 'assistant',
      content: '抱歉，Java 学习指导暂时无法响应，请稍后再试。',
      timestamp: new Date()
    })
  }
}

const callManusAPI = async (message) => {
  const myEpoch = ++streamEpoch
  activeStreamController?.abort()
  activeStreamController = new AbortController()

  let response
  try {
    response = await aiAPI.manusChat(message, activeStreamController.signal)
  } catch (error) {
    if (error?.name === 'AbortError' || myEpoch !== streamEpoch) return
    throw error
  }
  if (!response.ok) {
    throw new Error('API调用失败')
  }
  if (myEpoch !== streamEpoch) return

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let accumulatedData = ''
  let currentEvent = 'message'
  let eventDataLines = []

  messages.value.pop()
  const msgIdx = messages.value.push({
    role: 'assistant',
    content: '',
    agentSteps: [],
    isTyping: true,
    timestamp: new Date()
  }) - 1

  const flushEvent = async () => {
    if (eventDataLines.length === 0 || myEpoch !== streamEpoch || !messages.value[msgIdx]) {
      eventDataLines = []
      currentEvent = 'message'
      return
    }
    const payload = eventDataLines.join('\n')
    const eventName = currentEvent
    eventDataLines = []
    currentEvent = 'message'

    if (payload === '[DONE]') return

    if (eventName === 'status') {
      try {
        const status = JSON.parse(payload)
        if (status?.message) serverWaitingStage.value = status.message
      } catch {
        // ignore malformed status
      }
      return
    }

    if (eventName === 'tool_call') {
      try {
        const info = JSON.parse(payload)
        const tools = Array.isArray(info?.tools) ? info.tools.join(', ') : 'tool'
        serverWaitingStage.value = `正在调用工具：${tools}...`
        messages.value[msgIdx].agentSteps.push({ label: `调用 ${tools}`, preview: '' })
      } catch {
        // ignore
      }
      return
    }

    if (eventName === 'tool_result') {
      try {
        const info = JSON.parse(payload)
        const steps = messages.value[msgIdx].agentSteps
        if (steps.length > 0 && info?.preview) {
          steps[steps.length - 1].preview = info.preview
        }
      } catch {
        // ignore
      }
      return
    }

    if (eventName === 'delta') {
      try {
        const parsed = JSON.parse(payload)
        if (typeof parsed?.text === 'string') {
          messages.value[msgIdx].content += parsed.text
          await scrollToBottom()
          return
        }
      } catch {
        // fallback to plain text below
      }
    }

    const processed = processManusResponse(payload)
    if (processed) {
      messages.value[msgIdx].content += processed
      await scrollToBottom()
    }
  }

  try {
    let streamDone = false
    while (!streamDone && myEpoch === streamEpoch) {
      const { done, value } = await reader.read()
      if (done) {
        streamDone = true
        break
      }
      if (myEpoch !== streamEpoch) break

      accumulatedData += decoder.decode(value, { stream: true })
      const lines = accumulatedData.split('\n')
      accumulatedData = lines.pop() || ''

      for (const rawLine of lines) {
        if (myEpoch !== streamEpoch) break
        const line = rawLine.replace(/\r$/, '')
        if (line === '') {
          await flushEvent()
          continue
        }
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim()
          continue
        }
        if (line.startsWith('data:')) {
          eventDataLines.push(line.startsWith('data: ') ? line.slice(6) : line.slice(5))
        }
      }
    }
    await flushEvent()
  } catch (error) {
    if (error?.name !== 'AbortError' && myEpoch === streamEpoch) {
      throw error
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // ignore lock release error after abort
    }
    if (myEpoch === streamEpoch && messages.value[msgIdx]) {
      messages.value[msgIdx].isTyping = false
    }
  }
}

const processManusResponse = (data) => {
  try {
    if (data.includes('步骤') && data.includes('结果')) {
      const toolResultMatch = data.match(/步骤\s+\d+\s+结果:\s*工具\s+(\w+)\s+执行结果:\s*"(.+)"/)
      if (toolResultMatch && toolResultMatch.length >= 3) {
        const toolName = toolResultMatch[1]
        const result = toolResultMatch[2]
        if (toolName === 'getDailyForecast') return formatWeatherResult(result)
        if (toolName === 'searchWeb') return formatSearchResult(result)
        if (toolName === 'doTerminate') return ''
        return result + '\n\n'
      }

      if (data.includes('思考完成') && data.includes('不需要进一步行动')) return ''
      if (data.includes('任务结束')) return ''

      if (data.includes('Weather Forecast:')) {
        const weatherMatch = data.match(/Weather Forecast:([^"]+)/)
        if (weatherMatch) return formatWeatherResult(weatherMatch[1])
      }

      if (data.includes('温度') || data.includes('天气') || data.includes('风力')) {
        const contentMatch = data.match(/"([^"]+)"/)
        if (contentMatch) return formatWeatherResult(contentMatch[1])
      }

      if (data.includes('searchWeb') || data.includes('搜索结果') || data.includes('position') || data.includes('title')) {
        const contentMatch = data.match(/"([^"]*(?:\\.[^"]*)*)"/)
        if (contentMatch) return formatSearchResult(contentMatch[1])
      }

      return ''
    }
    return data
  } catch (error) {
    console.error('处理Manus响应失败:', error)
    return data
  }
}

const formatWeatherResult = (weatherData) => {
  try {
    const processedData = weatherData.replace(/\\n/g, '\n')
    const lines = processedData.split('\n').filter((line) => line.trim())
    let formatted = '## 天气预报\n\n'

    lines.forEach((line) => {
      if (line.includes('日期:')) {
        formatted += `### ${line.replace('日期:', '').trim()}\n`
      } else if (line.includes('温度:')) {
        formatted += `**温度**：${line.replace('温度:', '').trim()}\n`
      } else if (line.includes('白天天气:')) {
        formatted += `**白天**：${line.replace('白天天气:', '').trim()}\n`
      } else if (line.includes('夜晚天气:')) {
        formatted += `**夜晚**：${line.replace('夜晚天气:', '').trim()}\n`
      } else if (line.includes('风力:')) {
        formatted += `**风力**：${line.replace('风力:', '').trim()}\n`
      } else if (line.includes('紫外线:')) {
        formatted += `**紫外线**：${line.replace('紫外线:', '').trim()}\n`
      }
    })

    return formatted + '\n'
  } catch (error) {
    console.error('格式化天气数据失败:', error)
    return weatherData
  }
}

const formatSearchResult = (searchData) => {
  try {
    const processedData = searchData.replace(/\\n/g, '\n')
    let searchResults = null

    try {
      searchResults = JSON.parse(processedData)
    } catch {
      searchResults = null
    }

    if (!searchResults || !Array.isArray(searchResults)) {
      const objects = processedData.split('}.{')
      const results = []
      for (let i = 0; i < objects.length; i++) {
        let objStr = objects[i]
        if (i > 0) objStr = '{' + objStr
        if (i < objects.length - 1) objStr = objStr + '}'
        try {
          const unescapedStr = JSON.parse('"' + objStr + '"')
          results.push(JSON.parse(unescapedStr))
        } catch {
          try {
            results.push(JSON.parse(objStr))
          } catch (e2) {
            console.debug('忽略无法解析的搜索片段:', e2)
          }
        }
      }
      searchResults = results
    }

    if (Array.isArray(searchResults) && searchResults.length > 0) {
      let formatted = '## 搜索结果\n\n'
      searchResults.forEach((result, index) => {
        formatted += `**${index + 1}. ${result.title || '无标题'}**\n\n`
        if (result.snippet) {
          const shortSnippet = result.snippet.length > 150 ? result.snippet.substring(0, 150) + '...' : result.snippet
          formatted += `${shortSnippet}\n\n`
        }
        if (result.link) {
          formatted += `[查看详情](${result.link})\n\n`
        }
      })
      return formatted
    }

    if (processedData.includes('"title"') || processedData.includes('"position"')) {
      let formatted = '## 搜索结果\n\n'
      const results = []
      const resultPattern = /"position":(\d+),"title":"([^"]+)","link":"([^"]+)","displayed_link":"([^"]+)","snippet":"([^"]*?)"/g
      let match
      while ((match = resultPattern.exec(processedData)) !== null) {
        results.push({
          position: parseInt(match[1]),
          title: match[2],
          link: match[3],
          snippet: match[5]
        })
      }

      if (results.length > 0) {
        results.forEach((result) => {
          formatted += `**${result.position}. ${result.title}**\n\n`
          if (result.snippet && result.snippet.trim()) {
            const shortSnippet = result.snippet.length > 150 ? result.snippet.substring(0, 150) + '...' : result.snippet
            formatted += `${shortSnippet}\n\n`
          }
          if (result.link) {
            formatted += `[查看详情](${result.link})\n\n`
          }
        })
        return formatted
      }
    }

    const lines = processedData.split('\n').filter((line) => line.trim())
    let formatted = '## 搜索结果\n\n'
    lines.forEach((line) => {
      formatted += `- ${line.trim()}\n`
    })
    return formatted + '\n'
  } catch (error) {
    console.error('格式化搜索结果失败:', error)
    return searchData
  }
}

const formatMessage = (content) => {
  if (!content) return ''
  try {
    const processedContent = content
      .replace(/(#{1,6})([^#\s\n])/g, '$1 $2')
      .replace(/([^\n])(#{1,6}\s)/g, '$1\n\n$2')
      .replace(/## 学习目标通过/g, '## 学习目标\n\n通过')
      .replace(/## 分阶段路径###/g, '## 分阶段路径\n\n###')
      .replace(/### 第一阶段:/g, '### 第一阶段:\n\n')
      .replace(/### 第二阶段:/g, '### 第二阶段:\n\n')
      .replace(/### 第三阶段:/g, '### 第三阶段:\n\n')
      .replace(/### 第四阶段:/g, '### 第四阶段:\n\n')
      .replace(/## 核心知识点1\./g, '## 核心知识点\n\n1.')
      .replace(/## 实践项目1\./g, '## 实践项目\n\n1.')
      .replace(/## 学习资源1\./g, '## 学习资源\n\n1.')
      .replace(/## 时间规划/g, '## 时间规划\n\n')
      .replace(/## 常见误区1\./g, '## 常见误区\n\n1.')
      .replace(/## 进阶方向1\./g, '## 进阶方向\n\n1.')
      .replace(/(\d+\.\s[^1-9\n]+?)(\d+\.\s)/g, '$1\n\n$2')
      .replace(/(\d+\.\s[^1-9\n]+?)(\d+\.\s)/g, '$1\n\n$2')
      .replace(/\n{3,}/g, '\n\n')

    const result = marked(processedContent, { renderer })
    return DOMPurify.sanitize(result)
  } catch (error) {
    console.error('Markdown解析失败:', error)
    return DOMPurify.sanitize(escapeHtml(content).replace(/\n/g, '<br>'))
  }
}

const formatTime = (timestamp) => {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

const scrollToBottom = async () => {
  await nextTick()
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
  }
}

const handleFullscreenChange = () => {
  isFullscreen.value = !!document.fullscreenElement
}

onMounted(() => {
  if (!authStore.isAuthenticated) {
    router.push('/login')
    return
  }
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  messageInput.value?.focus()
})

onUnmounted(() => {
  stopWaitingTimer()
  if (evalPollTimer) {
    clearTimeout(evalPollTimer)
    evalPollTimer = null
  }
  activeStreamController?.abort()
  activeStreamController = null
  if (notificationTimer) {
    clearTimeout(notificationTimer)
    notificationTimer = null
  }
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
})

watch(messages, () => {
  scrollToBottom()
}, { deep: true })
</script>

<style scoped>
.ai-chat-page {
  position: relative;
  min-block-size: calc(100dvh - 67px);
  padding: 16px 24px 20px;
  background: transparent;
  color: #1d1d1f;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Helvetica Neue', sans-serif;
  display: flex;
  flex-direction: column;
}

/* 悬浮通知胶囊 */
.floating-toast {
  position: fixed;
  top: 84px;
  right: 28px;
  z-index: 2100;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(22px) saturate(190%);
  -webkit-backdrop-filter: blur(22px) saturate(190%);
  border: 1px solid rgba(255, 255, 255, 0.92);
  box-shadow: 0 12px 30px -8px rgba(15, 23, 42, 0.14);
  font-size: 0.85rem;
  font-weight: 500;
}

.floating-toast.toast-success { color: #166534; }
.floating-toast.toast-danger { color: #b42318; }
.floating-toast.toast-info { color: #1d4ed8; }

.toast-close-btn {
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.6;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  padding: 0 2px;
}

.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: opacity 0.24s ease, transform 0.24s ease;
}

.toast-slide-enter-from,
.toast-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* 主液态玻璃双栏壳 */
.ai-studio-shell {
  position: relative;
  isolation: isolate;
  max-inline-size: min(1760px, calc(100vw - 48px));
  inline-size: 100%;
  block-size: calc(100dvh - 103px);
  min-block-size: 560px;
  margin-inline: auto;
  border-radius: 28px;
  display: flex;
  overflow: hidden;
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
  background: radial-gradient(90% 38% at 24% 0%, rgba(255, 255, 255, 0.62) 0%, transparent 66%);
  z-index: 0;
}

.ai-studio-shell > * {
  position: relative;
  z-index: 1;
}

.ai-studio-shell.fullscreen {
  position: fixed;
  inset: 0;
  max-inline-size: none;
  block-size: 100dvh;
  border-radius: 0;
  z-index: 1200;
}

/* 左侧毛玻璃侧边栏 */
.chat-sidebar {
  width: 312px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-block-size: 0;
  background: rgba(255, 255, 255, 0.32);
  border-inline-end: 1px solid rgba(255, 255, 255, 0.68);
  padding: 18px 14px 16px;
  transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), padding 0.28s ease;
}

.chat-sidebar.collapsed {
  width: 74px;
  padding: 18px 10px 16px;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 4px 14px;
  border-block-end: 1px solid rgba(0, 0, 0, 0.055);
  margin-block-end: 12px;
}

.chat-sidebar.collapsed .sidebar-header {
  justify-content: center;
  padding-inline: 0;
}

.sidebar-title-group {
  min-inline-size: 0;
}

.sidebar-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #1d1d1f;
}

.sidebar-subtitle {
  display: block;
  margin-top: 2px;
  font-size: 0.72rem;
  color: #86868b;
}

.apple-icon-btn {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  background: rgba(255, 255, 255, 0.62);
  color: #515154;
  font-size: 0.75rem;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.16s ease, color 0.16s ease, transform 0.14s ease;
}

.apple-icon-btn:hover {
  background: rgba(255, 255, 255, 0.92);
  color: #1d1d1f;
}

.apple-icon-btn:active {
  transform: scale(0.94);
}

.ai-assistants {
  flex: 1;
  min-block-size: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.assistant-card {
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
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.15s ease;
}

.chat-sidebar.collapsed .assistant-card {
  justify-content: center;
  padding: 10px 0;
}

.assistant-card:hover {
  background: rgba(255, 255, 255, 0.56);
  border-color: rgba(255, 255, 255, 0.78);
}

.assistant-card.active {
  background: rgba(255, 255, 255, 0.88);
  border-color: rgba(255, 255, 255, 0.96);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 1),
    0 8px 20px -8px rgba(15, 23, 42, 0.12),
    0 2px 5px -2px rgba(15, 23, 42, 0.05);
}

.assistant-card:active {
  transform: scale(0.985);
}

.assistant-icon-badge,
.topbar-badge {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  font-size: 0.95rem;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.85);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.88);
}

.accent-general {
  background: linear-gradient(145deg, rgba(246, 185, 59, 0.24) 0%, rgba(251, 146, 60, 0.16) 100%);
  color: #b4690e;
}

.accent-java {
  background: linear-gradient(145deg, rgba(0, 113, 227, 0.18) 0%, rgba(96, 165, 250, 0.16) 100%);
  color: #0066cc;
}

.accent-rag {
  background: linear-gradient(145deg, rgba(52, 199, 89, 0.2) 0%, rgba(16, 185, 129, 0.14) 100%);
  color: #15803d;
}

.assistant-info {
  flex: 1;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.assistant-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.assistant-name {
  font-size: 0.88rem;
  font-weight: 600;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.assistant-desc {
  font-size: 0.74rem;
  color: #6e6e73;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.assistant-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #34c759;
}

.sidebar-footer {
  padding-top: 12px;
  border-block-start: 1px solid rgba(0, 0, 0, 0.05);
}

.sidebar-history {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-block: 10px 8px;
  padding-block-start: 10px;
  border-block-start: 1px solid rgba(0, 0, 0, 0.055);
  max-block-size: 210px;
  min-block-size: 0;
}

.sidebar-history-header {
  padding-inline: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  color: #86868b;
}

.sidebar-history-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
  min-block-size: 0;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: 10px;
  padding: 2px 4px;
  transition: background 0.16s ease;
}

.history-item:hover {
  background: rgba(255, 255, 255, 0.56);
}

.history-item.active {
  background: rgba(0, 113, 227, 0.12);
}

.history-select-btn {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  text-align: left;
  padding: 5px 6px;
  font-size: 0.76rem;
  color: #1d1d1f;
  cursor: pointer;
}

.history-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-delete-btn {
  border: none;
  background: transparent;
  color: #86868b;
  cursor: pointer;
  font-size: 0.9rem;
  line-height: 1;
  padding: 2px 5px;
  border-radius: 6px;
}

.history-delete-btn:hover {
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
}

.sidebar-status-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 11px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.84);
  font-size: 0.74rem;
  color: #6e6e73;
}

.status-dot-live {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34c759;
  flex-shrink: 0;
}

.status-dot-live.busy {
  background: #f59e0b;
  animation: pulse-dot 1.2s ease-in-out infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
}

/* 右侧主对话区 */
.chat-main {
  flex: 1;
  min-inline-size: 0;
  min-block-size: 0;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.18);
}

/* 顶部毛玻璃导航条 */
.chat-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 22px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.68) 0%, rgba(255, 255, 255, 0.36) 100%);
  backdrop-filter: blur(22px) saturate(185%);
  -webkit-backdrop-filter: blur(22px) saturate(185%);
  border-block-end: 1px solid rgba(255, 255, 255, 0.72);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92);
  flex-shrink: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-inline-size: 0;
}

.topbar-meta {
  min-inline-size: 0;
}

.topbar-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.topbar-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: #1d1d1f;
}

.live-state-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(52, 199, 89, 0.12);
  color: #15803d;
  font-size: 0.7rem;
  font-weight: 600;
}

.live-state-chip.busy {
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.topbar-subtitle {
  margin: 2px 0 0;
  font-size: 0.76rem;
  color: #86868b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.rag-active-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 6px 4px 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.76);
  border: 1px solid rgba(0, 0, 0, 0.07);
  font-size: 0.76rem;
  color: #1d1d1f;
  max-inline-size: 260px;
}

.rag-pill-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34c759;
  flex-shrink: 0;
}

.rag-pill-dot.global {
  background: #0071e3;
}

.rag-pill-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.rag-pill-reset {
  border: none;
  background: rgba(0, 0, 0, 0.06);
  color: #515154;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 0.72rem;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.rag-pill-reset:hover {
  background: rgba(0, 0, 0, 0.11);
  color: #1d1d1f;
}

/* Apple 三层按钮系统 */
.apple-pill-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 34px;
  border-radius: 999px;
  font-family: inherit;
  font-size: 0.83rem;
  letter-spacing: -0.01em;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.16s ease,
    box-shadow 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
}

.apple-pill-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.apple-pill-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(0, 113, 227, 0.28);
}

.apple-pill-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.apple-btn-quiet {
  padding: 0 13px;
  border: 1px solid transparent;
  background: transparent;
  color: #515154;
  font-weight: 500;
}

.apple-btn-quiet:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.055);
  color: #1d1d1f;
}

.apple-btn-secondary {
  padding: 0 15px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  color: #1d1d1f;
  font-weight: 500;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 4px 12px -4px rgba(15, 23, 42, 0.08);
}

.apple-btn-secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(0, 0, 0, 0.12);
}

.apple-btn-primary {
  padding: 0 18px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: linear-gradient(180deg, #2d2d30 0%, #1d1d1f 100%);
  color: #ffffff;
  font-weight: 600;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 1px 2px rgba(0, 0, 0, 0.14),
    0 8px 20px -6px rgba(29, 29, 31, 0.42);
}

.apple-btn-primary:hover:not(:disabled) {
  background: linear-gradient(180deg, #3a3a3d 0%, #262629 100%);
  transform: translateY(-0.5px);
}

/* 消息区域 */
.chat-messages {
  flex: 1;
  min-block-size: 0;
  overflow-y: auto;
  padding: 24px 26px;
  overscroll-behavior: contain;
}

.welcome-stage {
  min-block-size: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.welcome-content {
  width: 100%;
  max-inline-size: 560px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.welcome-glass-orb {
  width: 68px;
  height: 68px;
  display: grid;
  place-items: center;
  margin-block-end: 18px;
}

.orb-inner {
  width: 46px;
  height: 46px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  font-size: 1.3rem;
}

.welcome-heading {
  margin: 0 0 8px;
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #1d1d1f;
}

.welcome-desc {
  margin: 0 0 24px;
  font-size: 0.9rem;
  color: #6e6e73;
  line-height: 1.5;
}

/* RAG 上传卡片 */
.rag-stage {
  width: 100%;
  margin-block-end: 22px;
}

.rag-upload-card {
  width: 100%;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.rag-upload-card.dragging {
  transform: scale(1.01);
  box-shadow: 0 0 0 3px rgba(0, 113, 227, 0.22);
}

.rag-upload-inner {
  padding: 24px 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.rag-upload-title {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 600;
  color: #1d1d1f;
}

.rag-upload-hint {
  margin: 0 0 10px;
  font-size: 0.8rem;
  color: #6e6e73;
}

.rag-upload-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.rag-ready-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border: 1px solid rgba(52, 199, 89, 0.28);
  box-shadow: 0 8px 20px -10px rgba(15, 23, 42, 0.1);
}

.rag-ready-banner.global {
  border-color: rgba(0, 113, 227, 0.24);
}

.rag-ready-text {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.84rem;
  color: #1d1d1f;
  text-align: start;
}

.rag-ready-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #34c759;
  flex-shrink: 0;
}

.rag-ready-banner.global .rag-ready-dot {
  background: #0071e3;
}

/* 快捷提问毛玻璃胶囊 */
.quick-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.quick-prompt-chip {
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  color: #1d1d1f;
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 2px 8px -3px rgba(15, 23, 42, 0.08);
  transition: background-color 0.18s ease, transform 0.16s ease, box-shadow 0.2s ease;
}

.quick-prompt-chip:hover {
  background: rgba(255, 255, 255, 0.95);
  transform: translateY(-1px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 1),
    0 6px 16px -6px rgba(15, 23, 42, 0.12);
}

.quick-prompt-chip:active {
  transform: scale(0.97);
}

/* 消息流 */
.message-stream {
  max-inline-size: 1080px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.message-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.message-row.is-user {
  justify-content: flex-end;
}

.message-avatar {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  font-size: 0.88rem;
  flex-shrink: 0;
  margin-top: 20px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 4px 10px -4px rgba(15, 23, 42, 0.12);
}

.message-column {
  display: flex;
  flex-direction: column;
  max-inline-size: min(76%, 780px);
  min-inline-size: 0;
}

.is-user .message-column {
  align-items: flex-end;
}

.is-assistant .message-column {
  align-items: flex-start;
}

.message-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-block-end: 5px;
  padding-inline: 4px;
}

.message-sender {
  font-size: 0.76rem;
  font-weight: 600;
  color: #515154;
}

.message-time {
  font-size: 0.71rem;
  color: #86868b;
  font-variant-numeric: tabular-nums;
}

.message-bubble {
  padding: 12px 16px;
  font-size: 0.92rem;
  line-height: 1.65;
  word-break: break-word;
}

.bubble-user {
  background: linear-gradient(155deg, #2d2d30 0%, #1d1d1f 100%);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px 20px 6px 20px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 10px 24px -10px rgba(29, 29, 31, 0.45);
}

.bubble-ai {
  background: linear-gradient(
    155deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.88) 0%,
    rgba(255, 255, 255, 0.68) 100%
  );
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  color: #1d1d1f;
  border: 1px solid rgba(255, 255, 255, 0.94);
  border-radius: 20px 20px 20px 6px;
  box-shadow:
    inset 0 1.5px 1px rgba(255, 255, 255, 0.96),
    0 10px 24px -10px rgba(15, 23, 42, 0.1);
}

/* Markdown 排版（作用域精准控制，无 !important 污染） */
.message-markdown :deep(> :first-child) {
  margin-top: 0;
}

.message-markdown :deep(> :last-child) {
  margin-bottom: 0;
}

.message-markdown :deep(p) {
  margin: 0.45rem 0;
  line-height: 1.68;
}

.message-markdown :deep(h1),
.message-markdown :deep(h2),
.message-markdown :deep(h3) {
  margin: 0.85rem 0 0.4rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  line-height: 1.35;
  color: #1d1d1f;
}

.message-markdown :deep(h1) { font-size: 1.12rem; }
.message-markdown :deep(h2) { font-size: 1.02rem; }
.message-markdown :deep(h3) { font-size: 0.94rem; }

.message-markdown :deep(ul),
.message-markdown :deep(ol) {
  margin: 0.45rem 0;
  padding-inline-start: 1.35rem;
}

.message-markdown :deep(li) {
  margin: 0.25rem 0;
  line-height: 1.62;
}

.message-markdown :deep(a) {
  color: #0071e3;
  text-decoration: none;
}

.message-markdown :deep(a:hover) {
  text-decoration: underline;
}

.message-markdown :deep(code) {
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.07);
  color: #1d1d1f;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.84em;
}

.bubble-user .message-markdown :deep(code) {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.bubble-user .message-markdown :deep(p),
.bubble-user .message-markdown :deep(h1),
.bubble-user .message-markdown :deep(h2),
.bubble-user .message-markdown :deep(h3) {
  color: #ffffff;
}

/* macOS 终端风格代码块 */
.message-markdown :deep(.mac-window) {
  margin: 0.75rem 0;
  border-radius: 14px;
  overflow: hidden;
  background: #16181d;
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 12px 28px -10px rgba(15, 23, 42, 0.35);
}

.message-markdown :deep(.mac-header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.message-markdown :deep(.mac-dots) {
  display: flex;
  gap: 6px;
}

.message-markdown :deep(.mac-dots .dot) {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.message-markdown :deep(.mac-dots .dot.red) { background: #ff5f56; }
.message-markdown :deep(.mac-dots .dot.yellow) { background: #ffbd2e; }
.message-markdown :deep(.mac-dots .dot.green) { background: #27c93f; }

.message-markdown :deep(.mac-title) {
  font-size: 0.72rem;
  color: #9ca3af;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.message-markdown :deep(.mac-body pre) {
  margin: 0;
  padding: 12px 14px;
  overflow-x: auto;
  background: transparent;
}

.message-markdown :deep(.mac-body code) {
  padding: 0;
  background: transparent;
  color: #e5e7eb;
  font-size: 0.84rem;
  line-height: 1.6;
}

.message-markdown :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 0.65rem 0;
  font-size: 0.84rem;
}

.message-markdown :deep(th),
.message-markdown :deep(td) {
  border: 1px solid rgba(0, 0, 0, 0.08);
  padding: 6px 10px;
  text-align: left;
}

.message-markdown :deep(th) {
  background: rgba(0, 0, 0, 0.035);
  font-weight: 600;
}

/* 流式输出打字机光标 */
.message-markdown.is-streaming::after {
  content: '';
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-inline-start: 3px;
  vertical-align: -0.14em;
  border-radius: 999px;
  background: #1d1d1f;
  animation: apple-cursor-blink 0.9s steps(1, end) infinite;
}

@keyframes apple-cursor-blink {
  0%, 49% { opacity: 0.9; }
  50%, 100% { opacity: 0; }
}

/* 思考状态反馈行 */
.typing-status-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 2px 2px;
}

.typing-stage-text {
  font-size: 0.83rem;
  color: #6e6e73;
}

.typing-elapsed {
  font-size: 0.74rem;
  color: #86868b;
  font-variant-numeric: tabular-nums;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.045);
}

/* 思考三点动画 */
.typing-indicator {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 2px;
}

.typing-indicator span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #86868b;
  animation: apple-bounce 1.3s infinite ease-in-out;
}

.typing-indicator span:nth-child(2) { animation-delay: 0.18s; }
.typing-indicator span:nth-child(3) { animation-delay: 0.36s; }

@keyframes apple-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
  30% { transform: translateY(-5px); opacity: 1; }
}

/* 底部悬浮液态玻璃输入区 */
.chat-composer {
  padding: 12px 22px 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.56) 100%);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border-block-start: 1px solid rgba(255, 255, 255, 0.68);
  flex-shrink: 0;
}

.composer-shell {
  max-inline-size: 1080px;
  margin-inline: auto;
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 9px 10px 9px 16px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.84);
  backdrop-filter: blur(22px) saturate(190%);
  -webkit-backdrop-filter: blur(22px) saturate(190%);
  border: 1px solid rgba(255, 255, 255, 0.96);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 1),
    0 8px 24px -10px rgba(15, 23, 42, 0.12),
    0 1px 3px rgba(15, 23, 42, 0.05);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.composer-shell:focus-within {
  border-color: rgba(0, 113, 227, 0.42);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 1),
    0 0 0 3px rgba(0, 113, 227, 0.14),
    0 10px 26px -10px rgba(15, 23, 42, 0.14);
}

.composer-textarea {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  resize: none;
  padding: 6px 0;
  font-family: inherit;
  font-size: 0.93rem;
  line-height: 1.5;
  color: #1d1d1f;
  max-block-size: 132px;
}

.composer-textarea::placeholder {
  color: #86868b;
}

.composer-controls {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.composer-send-btn,
.composer-stop-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: linear-gradient(180deg, #2d2d30 0%, #1d1d1f 100%);
  color: #ffffff;
  font-size: 0.88rem;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 6px 16px -6px rgba(29, 29, 31, 0.45);
  transition: transform 0.15s ease, background-color 0.18s ease, opacity 0.18s ease;
}

.composer-send-btn:hover:not(:disabled),
.composer-stop-btn:hover {
  background: linear-gradient(180deg, #3a3a3d 0%, #262629 100%);
  transform: translateY(-0.5px);
}

.composer-send-btn:active:not(:disabled),
.composer-stop-btn:active {
  transform: scale(0.94);
}

.composer-send-btn:disabled {
  opacity: 0.28;
  cursor: not-allowed;
  box-shadow: none;
}

.stop-square {
  width: 11px;
  height: 11px;
  border-radius: 3px;
  background: #ffffff;
}

.composer-footer {
  max-inline-size: 1080px;
  margin: 8px auto 0;
  padding-inline: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.74rem;
  color: #86868b;
}

.composer-hint kbd {
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.06);
  color: #515154;
  font-size: 0.69rem;
}

.status-thinking {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #b45309;
  font-weight: 500;
}

.spinner-inline {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid rgba(180, 83, 9, 0.22);
  border-top-color: #b45309;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.spinner-inline.light {
  border-color: rgba(255, 255, 255, 0.3);
  border-top-color: #ffffff;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.custom-scroller {
  --scrollbar-thumb: rgba(134, 134, 139, 0.38);
  --scrollbar-track: transparent;
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}

.visually-hidden {
  position: absolute;
  clip-path: inset(50%);
  overflow: hidden;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
  white-space: nowrap;
}

/* RAG 模式分段开关 */
.rag-mode-segment {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.65);
}

.segment-item {
  border: none;
  background: transparent;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 500;
  color: #515154;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}

.segment-item.active {
  background: rgba(255, 255, 255, 0.94);
  color: #1d1d1f;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);
}

/* RAG 已入库文档列表 */
.rag-doc-library {
  margin-block-start: 14px;
  padding: 12px 14px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.62);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.88);
  text-align: start;
}

.rag-doc-library-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-block-end: 10px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #1d1d1f;
}

.rag-doc-tip {
  font-weight: 400;
  font-size: 0.72rem;
  color: #86868b;
}

.rag-doc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.rag-doc-chip {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(0, 0, 0, 0.07);
  padding: 3px 5px 3px 6px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.rag-doc-chip.active {
  border-color: rgba(52, 199, 89, 0.55);
  box-shadow: 0 0 0 2px rgba(52, 199, 89, 0.16);
}

.rag-doc-select {
  border: none;
  background: transparent;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.76rem;
  color: #1d1d1f;
  cursor: pointer;
  padding: 2px 4px;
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

.doc-name {
  max-inline-size: 170px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.doc-chunks {
  font-size: 0.69rem;
  color: #86868b;
}

.rag-doc-delete {
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: #86868b;
  font-size: 0.85rem;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.rag-doc-delete:hover {
  background: rgba(255, 59, 48, 0.12);
  color: #d70015;
}

/* AI 回答底部引用溯源抽屉 */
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

.agent-trace-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-block-end: 8px;
}

.agent-trace-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(0, 113, 227, 0.08);
  color: #0066cc;
  font-size: 0.72rem;
  font-weight: 500;
}

.citation-snippet {
  margin: 0;
  font-size: 0.76rem;
  line-height: 1.5;
  color: #515154;
}

/* 响应式适配 */
@media (max-width: 960px) {
  .ai-chat-page {
    padding: 14px 12px 20px;
  }

  .ai-studio-shell {
    flex-direction: column;
    block-size: calc(100dvh - 100px);
    min-block-size: 520px;
    border-radius: 22px;
  }

  .chat-sidebar,
  .chat-sidebar.collapsed {
    width: 100%;
    padding: 12px 14px;
    border-inline-end: none;
    border-block-end: 1px solid rgba(255, 255, 255, 0.68);
  }

  .sidebar-header,
  .sidebar-footer {
    display: none;
  }

  .ai-assistants {
    flex-direction: row;
    overflow-x: auto;
    gap: 8px;
  }

  .assistant-card {
    width: auto;
    min-inline-size: 170px;
    padding: 8px 12px;
    flex-shrink: 0;
  }

  .assistant-desc {
    display: none;
  }

  .message-column {
    max-inline-size: 88%;
  }

  .composer-hint {
    display: none;
  }
}

/* RAG 消融评测原生 dialog 样式 */
.rag-eval-dialog {
  width: min(760px, 92vw);
  margin: auto;
  padding: 22px 24px;
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.88);
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.18);
  color: #1d1d1f;
}

.rag-eval-dialog::backdrop {
  background: rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(6px);
}

.eval-dialog-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-block-end: 16px;
}

.eval-dialog-title {
  margin: 0 0 4px;
  font-size: 1.15rem;
  font-weight: 700;
}

.eval-dialog-sub {
  margin: 0;
  font-size: 0.82rem;
  color: #6e6e73;
}

.eval-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(0, 0, 0, 0.06);
  margin-block-end: 16px;
}

.eval-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  color: #1d1d1f;
  cursor: pointer;
}

.eval-checkbox-label input {
  accent-color: #0071e3;
}

.eval-table-wrap {
  overflow-x: auto;
}

.eval-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.84rem;
}

.eval-table caption {
  caption-side: bottom;
  padding-block-start: 10px;
  font-size: 0.76rem;
  color: #86868b;
  text-align: start;
}

.eval-table th,
.eval-table td {
  padding: 10px 12px;
  border-block-end: 1px solid rgba(0, 0, 0, 0.06);
  text-align: start;
}

.eval-table thead th {
  font-size: 0.76rem;
  color: #6e6e73;
  font-weight: 600;
}

.eval-table tbody th {
  font-weight: 600;
  color: #0071e3;
}

.eval-empty-hint {
  margin: 10px 0 4px;
  font-size: 0.84rem;
  color: #6e6e73;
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

.eval-diag-bar {
  margin-top: 12px;
}

.eval-details-list {
  margin-top: 10px;
  max-height: 240px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.eval-detail-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
  font-size: 0.78rem;
}

.eval-detail-id { font-weight: 700; color: #1d1d1f; }
.eval-detail-cat { color: #6e6e73; font-size: 0.72rem; }
.eval-detail-hit {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
}
.eval-detail-hit.ok { background: #dcfce7; color: #166534; }
.eval-detail-hit.warn { background: #fef3c7; color: #92400e; }
.eval-detail-hit.miss { background: #fee2e2; color: #991b1b; }
.eval-detail-q { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.llmops-metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.llmops-metric-card {
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(0, 113, 227, 0.06);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.llmops-label { font-size: 0.74rem; color: #6e6e73; }
.llmops-value { font-size: 1.05rem; color: #1d1d1f; }

.graph-preview-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.graph-section-title {
  margin: 4px 0 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: #1d1d1f;
}

.graph-node-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.graph-node-pill {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(0, 113, 227, 0.1);
  color: #0066cc;
  font-size: 0.75rem;
}

.graph-edges-list {
  max-height: 200px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.graph-edge-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
  font-size: 0.78rem;
}

.edge-entity { font-weight: 600; color: #1d1d1f; }
.edge-rel {
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(217, 119, 6, 0.14);
  color: #92400e;
  font-size: 0.7rem;
}
.edge-doc { margin-inline-start: auto; color: #6e6e73; font-size: 0.72rem; }
</style>
