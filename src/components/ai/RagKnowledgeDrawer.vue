<template>
  <aside v-if="open" class="kb-drawer" aria-label="知识库文档抽屉">
    <div class="kb-head">
      <strong>个人知识库 ({{ documents.length }})</strong>
      <button type="button" class="close-btn" @click="$emit('close')">×</button>
    </div>

    <div class="kb-actions">
      <label class="kb-btn primary">
        {{ isUploading ? '上传中...' : '上传 PDF/MD/DOCX' }}
        <input type="file" accept=".pdf,.md,.markdown,.txt,.docx" hidden :disabled="isUploading" @change="onFilePick" />
      </label>
      <button type="button" class="kb-btn" :disabled="isSyncing" @click="$emit('sync-articles')">
        {{ isSyncing ? '同步中...' : '同步文章' }}
      </button>
      <button type="button" class="kb-btn" :disabled="isSeeding" @click="$emit('seed-corpus')">
        {{ isSeeding ? '导入中...' : '导入 IoT 语料' }}
      </button>
    </div>

    <label class="kb-toggle">
      <input type="checkbox" :checked="includeCommunity" @change="$emit('update:includeCommunity', $event.target.checked)" />
      <span>联合检索社区公开文章</span>
    </label>

    <div class="kb-list">
      <button type="button" class="kb-row" :class="{ active: !selectedFileName }" @click="$emit('update:selectedFileName', '')">
        <span>全部文档（跨库检索）</span>
      </button>
      <div v-for="doc in documents" :key="doc.id" class="kb-row" :class="{ active: selectedFileName === doc.sourceName }">
        <button type="button" class="kb-doc-btn" @click="$emit('update:selectedFileName', doc.sourceName)">
          <span class="doc-type">{{ formatDocTypeShort(doc.docType) }}</span>
          <span class="doc-name">{{ doc.sourceName }}</span>
          <small>{{ doc.chunkCount }} 块</small>
        </button>
        <button type="button" class="del-btn" aria-label="删除文档" @click.stop="$emit('delete-doc', doc.id)">×</button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { formatDocTypeShort } from '@/utils/ai-message-format'

defineProps({
  open: { type: Boolean, default: false },
  documents: { type: Array, default: () => [] },
  selectedFileName: { type: String, default: '' },
  includeCommunity: { type: Boolean, default: true },
  isUploading: { type: Boolean, default: false },
  isSyncing: { type: Boolean, default: false },
  isSeeding: { type: Boolean, default: false }
})

const emit = defineEmits([
  'close',
  'upload',
  'sync-articles',
  'seed-corpus',
  'delete-doc',
  'update:selectedFileName',
  'update:includeCommunity'
])

const onFilePick = (event) => {
  const file = event.target?.files?.[0]
  if (file) emit('upload', file)
  if (event.target) event.target.value = ''
}
</script>

<style scoped>
.kb-drawer {
  width: 290px;
  flex-shrink: 0;
  border-left: 1px solid rgba(255, 255, 255, 0.72);
  background: rgba(255, 255, 255, 0.52);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.kb-head { display: flex; justify-content: space-between; align-items: center; color: #1d1d1f; }
.close-btn { background: none; border: none; font-size: 1.1rem; color: #64748b; cursor: pointer; }
.kb-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.kb-btn { padding: 5px 10px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, 0.88); background: rgba(255, 255, 255, 0.72); box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04); font-size: 0.74rem; color: #1e293b; cursor: pointer; }
.kb-btn.primary { background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: #fff; border-color: transparent; }
.kb-toggle { display: flex; align-items: center; gap: 6px; font-size: 0.78rem; color: #334155; }
.kb-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.kb-row { display: flex; align-items: center; border-radius: 10px; border: 1px solid rgba(255, 255, 255, 0.75); padding: 5px 8px; background: rgba(255, 255, 255, 0.62); text-align: left; }
.kb-row.active { border-color: rgba(37, 99, 235, 0.5); background: rgba(239, 246, 255, 0.88); }
.kb-doc-btn { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; background: none; border: none; text-align: left; padding: 0; cursor: pointer; font-size: 0.76rem; color: #1e293b; }
.doc-type { padding: 1px 5px; border-radius: 5px; background: rgba(219, 234, 254, 0.9); color: #1d4ed8; font-size: 0.66rem; }
.doc-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.del-btn { background: none; border: none; color: #94a3b8; cursor: pointer; }
</style>
