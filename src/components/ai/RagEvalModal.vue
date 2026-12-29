<template>
  <dialog ref="evalDialogRef" class="rag-eval-dialog" aria-labelledby="rag-eval-title" @cancel.prevent="close">
    <div class="eval-dialog-head">
      <div>
        <h2 id="rag-eval-title" class="eval-dialog-title">RAG 检索与声明级忠实度评测</h2>
        <p class="eval-dialog-sub">
          基于内置 64 条基准题（含物联网协议与嵌入式边缘计算专题、多跳证据组与对抗陷阱），异步对比 6 种策略的 Hit@1/5、All-Hop Recall@5、MRR、NDCG@5 与 ALCE 引用指标
        </p>
      </div>
      <button type="button" class="apple-pill-btn apple-btn-quiet" @click="close">关闭</button>
    </div>

    <div class="eval-controls">
      <div class="eval-checkbox-group">
        <label class="eval-checkbox-label">
          <input v-model="evalIncludeGen" type="checkbox" />
          <span>启用原子声明级忠实度与相关性评测（LLM-as-a-Judge）</span>
        </label>
        <label class="eval-checkbox-label">
          <input v-model="evalIncludeNoGraph" type="checkbox" />
          <span>包含 advanced_no_graph 图谱消融对照</span>
        </label>
      </div>
      <div class="eval-action-btns">
        <button
          type="button"
          class="apple-pill-btn apple-btn-secondary"
          :disabled="isSeedingIot || isEvaluating"
          @click="seedIotCorpus"
        >
          <span v-if="isSeedingIot" class="spinner-inline"></span>
          <span>{{ isSeedingIot ? '导入中...' : '导入物联网基准语料' }}</span>
        </button>
        <button
          type="button"
          class="apple-pill-btn apple-btn-primary"
          :disabled="isEvaluating || isSeedingIot"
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
    </div>

    <div v-if="evalReport" class="eval-table-wrap">
      <table class="eval-table">
        <caption>各检索策略在 Top-{{ evalReport.topK }} 下的量化评测结果（共 {{ evalReport.caseCount }} 题）</caption>
        <thead>
          <tr>
            <th scope="col">策略</th>
            <th scope="col">Hit@1</th>
            <th scope="col">Hit@5</th>
            <th scope="col">All-Hop</th>
            <th scope="col">MRR@5</th>
            <th scope="col">NDCG@5</th>
            <th scope="col">FRR</th>
            <th scope="col">库外拒答</th>
            <th scope="col">平均耗时</th>
            <th v-if="evalReport.includeGenerationEval" scope="col">声明忠实度 / Cit-F1</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="modeKey in evalReport.modes" :key="modeKey">
            <th scope="row">{{ modeKey }}</th>
            <td>{{ formatPercent(evalReport.results[modeKey]?.hitRateAt1) }}</td>
            <td>{{ formatPercent(evalReport.results[modeKey]?.hitRateAt5) }}</td>
            <td>{{ formatPercent(evalReport.results[modeKey]?.allHopRecallAt5) }}</td>
            <td>{{ Number(evalReport.results[modeKey]?.mrrAt5 ?? 0).toFixed(4) }}</td>
            <td>{{ Number(evalReport.results[modeKey]?.ndcgAt5 ?? 0).toFixed(4) }}</td>
            <td>{{ formatPercent(evalReport.results[modeKey]?.falseRefusalRate) }}</td>
            <td>{{ formatPercent(evalReport.results[modeKey]?.outOfDomainRejectionRate) }}</td>
            <td>{{ evalReport.results[modeKey]?.avgLatencyMs }} ms</td>
            <td v-if="evalReport.includeGenerationEval">
              {{ formatPercent(evalReport.results[modeKey]?.generationMetrics?.avgClaimFaithfulness) }}
              / {{ formatPercent(evalReport.results[modeKey]?.generationMetrics?.avgCitationF1) }}
            </td>
          </tr>
        </tbody>
      </table>

      <div class="eval-diag-bar">
        <button
          type="button"
          class="apple-pill-btn apple-btn-quiet"
          @click="evalShowCategory = !evalShowCategory"
        >
          {{ evalShowCategory ? '收起分题型指标' : '查看分题型指标' }}
        </button>
        <button
          type="button"
          class="apple-pill-btn apple-btn-quiet"
          @click="evalShowDetails = !evalShowDetails"
        >
          {{ evalShowDetails ? '收起逐题诊断明细' : '查看 advanced 逐题诊断明细' }}
        </button>
        <button
          type="button"
          class="apple-pill-btn apple-btn-quiet"
          @click="exportEvalMarkdown"
        >
          导出 Markdown 表格
        </button>
        <button
          type="button"
          class="apple-pill-btn apple-btn-quiet"
          @click="exportEvalCsv"
        >
          导出 CSV
        </button>
      </div>

      <div v-if="evalShowCategory && advancedCategoryRows.length" class="eval-category-wrap">
        <table class="eval-table eval-category-table">
          <caption>advanced 策略按题型拆分指标（可用于论文对比分析）</caption>
          <thead>
            <tr>
              <th scope="col">题型</th>
              <th scope="col">题数</th>
              <th scope="col">Hit@1</th>
              <th scope="col">Hit@5</th>
              <th scope="col">MRR@5</th>
              <th scope="col">NDCG@5</th>
              <th scope="col">拒答率</th>
              <th scope="col">平均耗时</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cat in advancedCategoryRows" :key="cat.category">
              <th scope="row">{{ cat.category }}</th>
              <td>{{ cat.totalCases }}</td>
              <td>{{ cat.answerableCases > 0 ? formatPercent(cat.hitRateAt1) : '-' }}</td>
              <td>{{ cat.answerableCases > 0 ? formatPercent(cat.hitRateAt5) : '-' }}</td>
              <td>{{ cat.answerableCases > 0 ? Number(cat.mrrAt5 ?? 0).toFixed(4) : '-' }}</td>
              <td>{{ cat.answerableCases > 0 ? Number(cat.ndcgAt5 ?? 0).toFixed(4) : '-' }}</td>
              <td>{{ cat.outOfDomainCases > 0 ? formatPercent(cat.outOfDomainRejectionRate) : '-' }}</td>
              <td>{{ cat.avgLatencyMs }} ms</td>
            </tr>
          </tbody>
        </table>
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
    <p v-else class="eval-empty-hint">
      点击上方“运行异步评测”即可在当前 Elasticsearch 知识库索引上运行完整对照实验。建议首次评测前先点击“导入物联网基准语料”或上传对应技术文档。
    </p>
  </dialog>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { aiAPI } from '@/api'
import { formatPercent, triggerBlobDownload } from '@/utils/ai-message-format'

const emit = defineEmits(['notify', 'corpus-seeded'])

const evalDialogRef = ref(null)
const isEvaluating = ref(false)
const isSeedingIot = ref(false)
const evalIncludeGen = ref(false)
const evalIncludeNoGraph = ref(true)
const evalShowCategory = ref(false)
const evalShowDetails = ref(false)
const evalProgress = ref({ completedModes: 0, totalModes: 6, currentMode: '' })
const evalReport = ref(null)
let evalPollTimer = null

const advancedEvalDetails = computed(() => {
  return evalReport.value?.results?.advanced?.details || []
})

const advancedCategoryRows = computed(() => {
  const catMap = evalReport.value?.results?.advanced?.categoryMetrics
  if (!catMap) return []
  return Object.values(catMap)
})

const open = () => {
  evalDialogRef.value?.showModal()
}

const close = () => {
  if (evalPollTimer) {
    clearTimeout(evalPollTimer)
    evalPollTimer = null
  }
  evalDialogRef.value?.close()
}

const seedIotCorpus = async () => {
  try {
    isSeedingIot.value = true
    const res = await aiAPI.seedRagIotCorpus()
    const count = res?.seededDocuments ?? 0
    const chunks = res?.totalChunks ?? 0
    emit('notify', { message: `已导入 ${count} 篇物联网基准语料（共 ${chunks} 个切片）`, type: 'success' })
    emit('corpus-seeded', res)
  } catch (error) {
    emit('notify', {
      message: '导入物联网语料失败：' + (error?.data?.message || error.message || '请确认 ES 已启动'),
      type: 'danger'
    })
  } finally {
    isSeedingIot.value = false
  }
}

const runRagBenchmark = async () => {
  if (evalPollTimer) {
    clearTimeout(evalPollTimer)
    evalPollTimer = null
  }
  const targetModes = evalIncludeNoGraph.value
    ? ['bm25', 'naive', 'hybrid', 'rerank', 'advanced_no_graph', 'advanced']
    : ['bm25', 'naive', 'hybrid', 'rerank', 'advanced']
  try {
    isEvaluating.value = true
    evalShowCategory.value = false
    evalShowDetails.value = false
    evalProgress.value = { completedModes: 0, totalModes: targetModes.length, currentMode: 'bm25' }
    const job = await aiAPI.startAsyncRagEvaluation({
      modes: targetModes,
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
          totalModes: status.totalModes ?? targetModes.length,
          currentMode: status.currentMode || ''
        }
        if (status.status === 'COMPLETED') {
          evalReport.value = status.report
          isEvaluating.value = false
          emit('notify', { message: 'RAG 消融评测完成', type: 'success' })
          return
        }
        if (status.status === 'FAILED') {
          isEvaluating.value = false
          emit('notify', { message: '评测执行失败：' + (status.error || '未知错误'), type: 'danger' })
          return
        }
        evalPollTimer = setTimeout(poll, 1200)
      } catch (pollErr) {
        isEvaluating.value = false
        emit('notify', { message: '轮询评测进度失败：' + (pollErr.message || '请稍后重试'), type: 'danger' })
      }
    }
    evalPollTimer = setTimeout(poll, 1000)
  } catch (error) {
    isEvaluating.value = false
    emit('notify', {
      message: '评测执行失败：' + (error?.data?.message || error.message || '请确认已登录且 ES 已启动'),
      type: 'danger'
    })
  }
}

const exportEvalMarkdown = () => {
  if (!evalReport.value?.results) return
  const hasGen = Boolean(evalReport.value.includeGenerationEval)
  const headers = ['策略', 'Hit@1', 'Hit@5', 'MRR@5', 'NDCG@5', '库外拒答率', '平均耗时(ms)']
  if (hasGen) headers.push('声明忠实度', '综合忠实度(1-5)')
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`
  ]
  for (const modeKey of evalReport.value.modes || []) {
    const m = evalReport.value.results[modeKey] || {}
    const row = [
      modeKey,
      formatPercent(m.hitRateAt1),
      formatPercent(m.hitRateAt5),
      Number(m.mrrAt5 ?? 0).toFixed(4),
      Number(m.ndcgAt5 ?? 0).toFixed(4),
      formatPercent(m.outOfDomainRejectionRate),
      String(m.avgLatencyMs ?? 0)
    ]
    if (hasGen) {
      row.push(formatPercent(m.generationMetrics?.avgClaimFaithfulness))
      row.push(m.generationMetrics?.avgFaithfulness != null ? m.generationMetrics.avgFaithfulness.toFixed(2) : '-')
    }
    lines.push(`| ${row.join(' | ')} |`)
  }
  triggerBlobDownload('rag_ablation_report.md', lines.join('\n') + '\n', 'text/markdown;charset=utf-8')
  emit('notify', { message: '已导出 Markdown 对比表格', type: 'success' })
}

const exportEvalCsv = () => {
  if (!evalReport.value?.results) return
  const headers = ['mode', 'hitRateAt1', 'hitRateAt3', 'hitRateAt5', 'mrrAt5', 'ndcgAt5', 'outOfDomainRejectionRate', 'avgLatencyMs', 'p95LatencyMs', 'avgClaimFaithfulness', 'avgFaithfulness']
  const rows = [headers.join(',')]
  for (const modeKey of evalReport.value.modes || []) {
    const m = evalReport.value.results[modeKey] || {}
    rows.push([
      modeKey,
      m.hitRateAt1 ?? 0,
      m.hitRateAt3 ?? 0,
      m.hitRateAt5 ?? 0,
      m.mrrAt5 ?? 0,
      m.ndcgAt5 ?? 0,
      m.outOfDomainRejectionRate ?? 0,
      m.avgLatencyMs ?? 0,
      m.p95LatencyMs ?? 0,
      m.generationMetrics?.avgClaimFaithfulness ?? '',
      m.generationMetrics?.avgFaithfulness ?? ''
    ].join(','))
  }
  triggerBlobDownload('rag_ablation_report.csv', '\ufeff' + rows.join('\n') + '\n', 'text/csv;charset=utf-8')
  emit('notify', { message: '已导出 CSV 评测数据', type: 'success' })
}

onUnmounted(() => {
  if (evalPollTimer) {
    clearTimeout(evalPollTimer)
    evalPollTimer = null
  }
})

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
  color: #1d1d1f;
  font-weight: 500;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(0, 0, 0, 0.04);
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

.eval-checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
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

.eval-action-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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

.eval-diag-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.eval-category-wrap {
  margin-top: 10px;
  overflow-x: auto;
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
</style>
