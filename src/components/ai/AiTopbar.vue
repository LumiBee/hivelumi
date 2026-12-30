<template>
  <header class="chat-topbar">
    <div class="topbar-left">
      <strong class="topbar-title">{{ assistant.name }}</strong>
      <span v-if="assistant.type === 'rag'" class="topbar-mode-wrap">
        <select :value="ragMode" class="mode-select" @change="$emit('update:ragMode', $event.target.value)">
          <option value="advanced">advanced (RRF+PPR+Rerank)</option>
          <option value="advanced_no_graph">advanced_no_graph</option>
          <option value="rerank">rerank</option>
          <option value="hybrid">hybrid</option>
          <option value="naive">naive</option>
          <option value="bm25">bm25</option>
        </select>
      </span>
    </div>

    <div class="topbar-actions">
      <template v-if="assistant.type === 'rag'">
        <button type="button" class="pill-btn" @click="$emit('open-kb')">知识库 ({{ docCount }})</button>
        <button type="button" class="pill-btn" @click="$emit('open-graph')">图谱</button>
        <button type="button" class="pill-btn" @click="$emit('open-eval')">评测</button>
      </template>
      <router-link to="/iot-lab" class="pill-btn accent">物联网实验室</router-link>
      <button type="button" class="pill-btn" @click="$emit('clear')">清空</button>
    </div>
  </header>
</template>

<script setup>
defineProps({
  assistant: { type: Object, required: true },
  ragMode: { type: String, default: 'advanced' },
  docCount: { type: Number, default: 0 }
})
defineEmits(['update:ragMode', 'open-kb', 'open-graph', 'open-eval', 'clear'])
</script>

<style scoped>
.chat-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.65);
  background: rgba(255, 255, 255, 0.42);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}
.topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.topbar-title { font-size: 0.96rem; color: #1d1d1f; white-space: nowrap; }
.mode-select {
  height: 30px;
  padding: 0 8px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.88);
  background: rgba(255, 255, 255, 0.72);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  font-size: 0.78rem;
  color: #1e293b;
  max-width: 210px;
}
.topbar-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.pill-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.88);
  background: rgba(255, 255, 255, 0.72);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  color: #1e293b;
  font-size: 0.76rem;
  font-weight: 500;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.18s ease, box-shadow 0.18s ease;
}
.pill-btn:hover { background: rgba(255, 255, 255, 0.94); box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08); }
.pill-btn.accent { background: rgba(239, 246, 255, 0.82); border-color: rgba(147, 197, 253, 0.7); color: #1d4ed8; }
</style>
