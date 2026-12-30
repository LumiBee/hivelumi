<template>
  <dialog ref="graphDialogRef" class="rag-eval-dialog" aria-labelledby="rag-graph-title" @cancel.prevent="close">
    <div class="eval-dialog-head">
      <div>
        <h2 id="rag-graph-title" class="eval-dialog-title">知识图谱 PPR 与 LLMOps 观测台</h2>
        <p class="eval-dialog-sub">
          点击任意节点高亮 1-hop / 2-hop 扩散邻域；支持一键重建图谱与 Bad Case 复盘
        </p>
      </div>
      <div class="head-actions">
        <button type="button" class="apple-pill-btn apple-btn-secondary" :disabled="isRebuilding" @click="rebuildGraph">
          {{ isRebuilding ? '重建中...' : '重建图谱' }}
        </button>
        <button type="button" class="apple-pill-btn apple-btn-quiet" @click="close">关闭</button>
      </div>
    </div>

    <div class="tab-bar">
      <button type="button" :class="['tab-btn', { active: activeTab === 'graph' }]" @click="activeTab = 'graph'">
        力导向实体图谱
      </button>
      <button type="button" :class="['tab-btn', { active: activeTab === 'badcases' }]" @click="openBadCasesTab">
        Bad Case 复盘 ({{ badCases.length }})
      </button>
    </div>

    <div v-if="ragMetrics" class="llmops-metrics-grid">
      <div class="llmops-metric-card">
        <span class="llmops-label">累计检索</span>
        <strong class="llmops-value">{{ ragMetrics.totalRetrievals ?? 0 }} 次</strong>
      </div>
      <div class="llmops-metric-card">
        <span class="llmops-label">缓存命中率</span>
        <strong class="llmops-value">{{ formatPercent(ragMetrics.cacheHitRate) }}</strong>
      </div>
      <div class="llmops-metric-card">
        <span class="llmops-label">未命中 P95</span>
        <strong class="llmops-value">{{ ragMetrics.p95CacheMissRetrievalMs ?? ragMetrics.p95RetrievalMs ?? 0 }} ms</strong>
      </div>
      <div class="llmops-metric-card">
        <span class="llmops-label">平均 TTFT</span>
        <strong class="llmops-value">{{ ragMetrics.avgTtftMs ?? 0 }} ms</strong>
      </div>
      <div class="llmops-metric-card">
        <span class="llmops-label">用户满意度</span>
        <strong class="llmops-value">{{ formatPercent(ragMetrics.satisfactionRate) }}</strong>
      </div>
    </div>

    <div v-if="activeTab === 'graph'">
      <div v-if="layout.nodes.length" class="graph-canvas-wrap">
        <svg viewBox="0 0 680 340" class="force-graph-svg" role="img" aria-label="知识图谱实体关系图">
          <g class="edges-layer">
            <g v-for="(edge, idx) in layout.edges" :key="idx">
              <line
                :x1="edge.x1"
                :y1="edge.y1"
                :x2="edge.x2"
                :y2="edge.y2"
                :class="['graph-edge', edgeClass(edge)]"
              />
              <text
                v-if="isEdgeHighlighted(edge)"
                :x="(edge.x1 + edge.x2) / 2"
                :y="(edge.y1 + edge.y2) / 2 - 4"
                class="edge-label"
              >
                {{ edge.relation }}
              </text>
            </g>
          </g>
          <g class="nodes-layer">
            <g
              v-for="node in layout.nodes"
              :key="node.id"
              :transform="`translate(${node.x}, ${node.y})`"
              :class="['graph-node', nodeClass(node.id)]"
              @click="selectNode(node.id)"
            >
              <circle :r="node.radius" />
              <text y="4" text-anchor="middle" class="node-label">{{ truncate(node.id) }}</text>
            </g>
          </g>
        </svg>
        <div v-if="selectedNodeId" class="selected-node-panel">
          <strong>当前节点：{{ selectedNodeId }}</strong>
          <span>1-hop: {{ hops.hop1.size }} · 2-hop: {{ hops.hop2.size }}</span>
          <button type="button" class="link-reset" @click="selectedNodeId = ''">清除高亮</button>
        </div>
        <div class="graph-edges-list">
          <div v-for="(edge, idx) in filteredEdges.slice(0, 24)" :key="idx" class="graph-edge-row">
            <span class="edge-entity">{{ edge.source }}</span>
            <span class="edge-rel">{{ edge.relation }}</span>
            <span class="edge-entity">{{ edge.target }}</span>
            <span class="edge-doc">《{{ edge.sourceFilename }}》</span>
          </div>
        </div>
      </div>
      <p v-else class="eval-empty-hint">暂无知识图谱实体数据，请先上传文档或导入物联网语料后刷新查看。</p>
    </div>

    <div v-else class="badcases-panel">
      <div v-if="badCases.length" class="badcase-list">
        <div v-for="item in badCases" :key="item.id" class="badcase-row">
          <div class="badcase-meta">
            <span class="badge-down">点踩</span>
            <span class="badcase-time">{{ item.gmtCreate || '-' }}</span>
          </div>
          <p class="badcase-q"><strong>问题：</strong>{{ item.queryText || '（未记录查询文本）' }}</p>
          <p v-if="item.comment" class="badcase-comment"><strong>反馈：</strong>{{ item.comment }}</p>
          <p v-if="item.answerExcerpt" class="badcase-answer">{{ item.answerExcerpt }}</p>
        </div>
      </div>
      <p v-else class="eval-empty-hint">暂无点踩 Bad Case 记录。</p>
    </div>
  </dialog>
</template>

<script setup>
import { ref, computed } from 'vue'
import { aiAPI } from '@/api'
import { formatPercent } from '@/utils/ai-message-format'
import { computeForceLayout, getNeighborhoodHops } from '@/utils/force-graph-layout'

const emit = defineEmits(['notify'])

const graphDialogRef = ref(null)
const ragGraph = ref(null)
const ragMetrics = ref(null)
const badCases = ref([])
const activeTab = ref('graph')
const selectedNodeId = ref('')
const isRebuilding = ref(false)

const layout = computed(() => {
  const nodes = ragGraph.value?.nodes || []
  const edges = ragGraph.value?.edges || []
  return computeForceLayout(nodes, edges, { width: 680, height: 340, iterations: 90 })
})

const hops = computed(() => getNeighborhoodHops(selectedNodeId.value, ragGraph.value?.edges || []))

const filteredEdges = computed(() => {
  const edges = ragGraph.value?.edges || []
  if (!selectedNodeId.value) return edges
  return edges.filter((e) => e.source === selectedNodeId.value || e.target === selectedNodeId.value || hops.value.hop1.has(e.source) || hops.value.hop1.has(e.target))
})

const selectNode = (id) => {
  selectedNodeId.value = selectedNodeId.value === id ? '' : id
}

const nodeClass = (id) => {
  if (!selectedNodeId.value) return ''
  if (id === selectedNodeId.value) return 'selected'
  if (hops.value.hop1.has(id)) return 'hop1'
  if (hops.value.hop2.has(id)) return 'hop2'
  return 'dimmed'
}

const isEdgeHighlighted = (edge) => {
  if (!selectedNodeId.value) return false
  return edge.source === selectedNodeId.value || edge.target === selectedNodeId.value
}

const edgeClass = (edge) => {
  if (!selectedNodeId.value) return ''
  if (edge.source === selectedNodeId.value || edge.target === selectedNodeId.value) return 'hop1'
  if ((hops.value.hop1.has(edge.source) || hops.value.hop2.has(edge.source))
    && (hops.value.hop1.has(edge.target) || hops.value.hop2.has(edge.target))) {
    return 'hop2'
  }
  return 'dimmed'
}

const truncate = (s) => {
  const text = String(s || '')
  return text.length > 10 ? text.slice(0, 9) + '…' : text
}

const loadAll = async () => {
  const [graphRes, metricsRes] = await Promise.allSettled([
    aiAPI.getRagGraph(80),
    aiAPI.getRagMetrics()
  ])
  if (graphRes.status === 'fulfilled') {
    ragGraph.value = graphRes.value
  } else {
    throw graphRes.reason
  }
  ragMetrics.value = metricsRes.status === 'fulfilled' ? metricsRes.value : null
}

const openBadCasesTab = async () => {
  activeTab.value = 'badcases'
  try {
    badCases.value = await aiAPI.getRagBadCases(20)
  } catch {
    emit('notify', { message: '加载 Bad Case 列表失败', type: 'danger' })
  }
}

const rebuildGraph = async () => {
  isRebuilding.value = true
  try {
    const res = await aiAPI.rebuildRagGraph()
    emit('notify', { message: `图谱重建完成（${res?.documentsReindexed ?? 0} 篇，${res?.totalEdges ?? 0} 条边）`, type: 'success' })
    await loadAll()
  } catch {
    emit('notify', { message: '图谱重建失败', type: 'danger' })
  } finally {
    isRebuilding.value = false
  }
}

const open = async () => {
  activeTab.value = 'graph'
  selectedNodeId.value = ''
  graphDialogRef.value?.showModal()
  try {
    await loadAll()
  } catch {
    emit('notify', { message: '加载知识图谱失败', type: 'danger' })
  }
}

const close = () => {
  graphDialogRef.value?.close()
}

defineExpose({ open, close })
</script>

<style scoped>
.rag-eval-dialog {
  width: min(820px, 94vw);
  margin: auto;
  padding: 20px 24px;
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.88);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.2);
  color: #1d1d1f;
}
.rag-eval-dialog::backdrop {
  background: rgba(15, 23, 42, 0.35);
  backdrop-filter: blur(5px);
}
.eval-dialog-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}
.head-actions { display: flex; gap: 8px; }
.eval-dialog-title { margin: 0 0 4px; font-size: 1.12rem; font-weight: 700; }
.eval-dialog-sub { margin: 0; font-size: 0.8rem; color: #6e6e73; }
.tab-bar { display: flex; gap: 8px; margin-bottom: 12px; }
.tab-btn {
  padding: 6px 14px; border: 1px solid #d2d2d7; border-radius: 999px;
  background: #fff; font-size: 0.8rem; cursor: pointer;
}
.tab-btn.active { background: #0071e3; color: #fff; border-color: #0071e3; }
.apple-pill-btn {
  height: 32px; padding: 0 13px; border-radius: 999px; font-size: 0.8rem; cursor: pointer; border: 1px solid transparent;
}
.apple-btn-quiet { background: transparent; color: #515154; }
.apple-btn-secondary { background: rgba(0, 113, 227, 0.1); color: #0066cc; }
.llmops-metrics-grid {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-bottom: 12px;
}
.llmops-metric-card { padding: 8px 10px; border-radius: 12px; background: rgba(0, 113, 227, 0.06); }
.llmops-label { display: block; font-size: 0.72rem; color: #6e6e73; }
.llmops-value { font-size: 1rem; }
.force-graph-svg { width: 100%; height: 340px; border-radius: 14px; background: #f8fafc; border: 1px solid #e2e8f0; }
.graph-edge { stroke: #94a3b8; stroke-width: 1.4; opacity: 0.65; }
.graph-edge.hop1 { stroke: #2563eb; stroke-width: 2.4; opacity: 1; }
.graph-edge.hop2 { stroke: #f59e0b; stroke-width: 1.8; opacity: 0.9; }
.graph-edge.dimmed { opacity: 0.12; }
.edge-label { font-size: 9px; fill: #1d4ed8; font-weight: 600; text-anchor: middle; }
.graph-node { cursor: pointer; }
.graph-node circle { fill: #2563eb; stroke: #fff; stroke-width: 2; }
.graph-node.selected circle { fill: #dc2626; }
.graph-node.hop1 circle { fill: #16a34a; }
.graph-node.hop2 circle { fill: #f59e0b; }
.graph-node.dimmed { opacity: 0.2; }
.node-label { font-size: 10px; fill: #0f172a; pointer-events: none; transform: translateY(18px); }
.selected-node-panel {
  display: flex; align-items: center; gap: 12px; margin: 8px 0; font-size: 0.8rem;
  padding: 6px 10px; border-radius: 10px; background: #eff6ff;
}
.link-reset { margin-left: auto; background: none; border: none; color: #2563eb; cursor: pointer; }
.graph-edges-list { max-height: 150px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
.graph-edge-row { display: flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 8px; background: rgba(0,0,0,0.03); font-size: 0.76rem; }
.edge-entity { font-weight: 600; }
.edge-rel { padding: 1px 6px; border-radius: 6px; background: rgba(217,119,6,0.14); color: #92400e; font-size: 0.7rem; }
.edge-doc { margin-left: auto; color: #6e6e73; font-size: 0.72rem; }
.badcase-list { max-height: 360px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
.badcase-row { padding: 10px 12px; border-radius: 12px; background: #fef2f2; border: 1px solid #fecaca; font-size: 0.82rem; }
.badcase-meta { display: flex; justify-content: space-between; margin-bottom: 4px; }
.badge-down { background: #dc2626; color: #fff; padding: 1px 8px; border-radius: 999px; font-size: 0.7rem; }
.badcase-time { color: #6b7280; font-size: 0.72rem; }
.badcase-q, .badcase-comment, .badcase-answer { margin: 3px 0; }
.eval-empty-hint { color: #6e6e73; font-size: 0.84rem; }
</style>
