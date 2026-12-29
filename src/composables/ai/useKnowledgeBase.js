import { ref } from 'vue'
import { aiAPI } from '@/api'

export function useKnowledgeBase(notify) {
  const documents = ref([])
  const selectedFileName = ref('')
  const includeCommunity = ref(true)
  const isUploading = ref(false)
  const isSyncingArticles = ref(false)
  const isSeedingCorpus = ref(false)

  const fetchDocuments = async () => {
    try {
      const list = await aiAPI.getRagDocuments()
      documents.value = Array.isArray(list) ? list : []
    } catch {
      documents.value = []
    }
  }

  const uploadFile = async (file) => {
    if (!file) return null
    isUploading.value = true
    try {
      const res = await aiAPI.uploadRagDocument(file)
      notify?.({ message: res?.message || '文档上传并向量化完成', type: 'success' })
      await fetchDocuments()
      return res
    } catch (err) {
      notify?.({ message: err?.message || '文档上传失败', type: 'danger' })
      throw err
    } finally {
      isUploading.value = false
    }
  }

  const removeDocument = async (docId) => {
    try {
      await aiAPI.deleteRagDocument(docId)
      const removed = documents.value.find((d) => d.id === docId)
      if (removed && removed.sourceName === selectedFileName.value) {
        selectedFileName.value = ''
      }
      documents.value = documents.value.filter((d) => d.id !== docId)
      notify?.({ message: '已删除文档及对应向量切片', type: 'success' })
    } catch (err) {
      notify?.({ message: err?.message || '删除文档失败', type: 'danger' })
    }
  }

  const syncArticles = async () => {
    isSyncingArticles.value = true
    try {
      const res = await aiAPI.syncArticlesToRag()
      notify?.({ message: `已同步 ${res?.syncedArticles ?? 0} 篇站内文章（${res?.totalChunks ?? 0} 个切片）`, type: 'success' })
      await fetchDocuments()
      return res
    } catch (err) {
      notify?.({ message: err?.message || '同步站内文章失败', type: 'danger' })
      return null
    } finally {
      isSyncingArticles.value = false
    }
  }

  const seedIotCorpus = async () => {
    isSeedingCorpus.value = true
    try {
      const res = await aiAPI.seedRagIotCorpus()
      notify?.({ message: `已导入 ${res?.seededDocuments ?? 0} 篇物联网语料（${res?.totalChunks ?? 0} 个切片）`, type: 'success' })
      await fetchDocuments()
      return res
    } catch (err) {
      notify?.({ message: err?.message || '导入物联网语料失败', type: 'danger' })
      return null
    } finally {
      isSeedingCorpus.value = false
    }
  }

  return {
    documents,
    selectedFileName,
    includeCommunity,
    isUploading,
    isSyncingArticles,
    isSeedingCorpus,
    fetchDocuments,
    uploadFile,
    removeDocument,
    syncArticles,
    seedIotCorpus
  }
}
