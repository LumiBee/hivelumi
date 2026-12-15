<template>
  <dialog ref="graphDialogRef" class="rag-eval-dialog" aria-labelledby="rag-graph-title">
    <div class="eval-dialog-head">
      <div>
        <h2 id="rag-graph-title" class="eval-dialog-title">轻量实体关系图谱与 LLMOps 观测</h2>
        <p class="eval-dialog-sub">
          基于领域词典与句法触发词构建轻量级技术实体关系图索引，实时观测检索/首字延迟、缓存命中率与用户反馈
        </p>
      </div>
      <button type="button" class="apple-pill-btn apple-btn-quiet" @click="close">关闭</button>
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
    <p v-else class="eval-empty-hint">暂无知识图谱实体数据，请先上传文档、同步站内文章或导入物联网基准语料后刷新查看。</p>
  </dialog>
</template>

<script setup>
import { ref } from 'vue'
import { aiAPI } from '@/api'
import { formatPercent } from '@/utils/ai-message-format'

const emit = defineEmits(['notify'])

const graphDialogRef = ref(null)
const ragGraph = ref(null)
const ragMetrics = ref(null)

const open = async () => {
  graphDialogRef.value?.showModal()
  try {
    const [graphRes, metricsRes] = await Promise.all([
      aiAPI.getRagGraph(60),
      aiAPI.getRagMetrics()
    ])
    ragGraph.value = graphRes
    ragMetrics.value = metricsRes
  } catch (error) {
    emit('notify', { message: '加载图谱与观测数据失败', type: 'danger' })
  }
}

const close = () => {
  graphDialogRef.value?.close()
}

defineExpose({ open, close })
</script>

<style scoped>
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

.eval-empty-hint {
  margin: 10px 0 4px;
  font-size: 0.84rem;
  color: #6e6e73;
}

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
