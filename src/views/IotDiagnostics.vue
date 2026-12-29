<template>
  <div class="iot-lab container-fluid py-3 px-4">
    <header class="lab-header">
      <div>
        <h1 class="lab-title">物联网端-边-云诊断实验室</h1>
        <p class="lab-sub">实时遥测监控 · 4 类故障注入 · Modbus/MQTT/CoAP 报文解码 · RAG 流式根因溯源 · 知识沉淀闭环</p>
      </div>
      <div class="stream-badge" :class="{ live: streamConnected }">
        <span class="dot"></span>
        <span>{{ streamConnected ? 'SSE 实时连接' : '轮询/等待重连' }}</span>
      </div>
    </header>

    <section class="devices-grid">
      <div v-for="d in devices" :key="d.deviceId" class="device-card" :class="d.status.toLowerCase()">
        <div class="device-head">
          <div>
            <strong>{{ d.deviceName }}</strong>
            <div class="device-id">{{ d.deviceId }} · {{ d.protocol }}</div>
          </div>
          <span class="status-pill" :class="d.status.toLowerCase()">{{ d.status }}</span>
        </div>
        <div class="device-metrics">
          <div><span>温度</span><strong>{{ d.lastTempC ?? '-' }} ℃</strong></div>
          <div><span>湿度</span><strong>{{ d.lastHumidityPct ?? '-' }} %</strong></div>
          <div><span>RSSI</span><strong>{{ d.lastRssi ?? '-' }} dBm</strong></div>
          <div><span>堆内存</span><strong>{{ d.lastHeapKb ?? '-' }} KB</strong></div>
          <div><span>CRC 错率</span><strong>{{ ((d.lastCrcErrorRate ?? 0) * 100).toFixed(1) }}%</strong></div>
          <div><span>丢包率</span><strong>{{ (d.lastPacketLossPct ?? 0).toFixed(1) }}%</strong></div>
        </div>
        <div class="inject-row">
          <button
            v-for="ft in faultTypesFor(d.protocol)"
            :key="ft.code"
            type="button"
            class="inject-btn"
            @click="triggerFault(d.deviceId, ft.code)"
          >
            注入: {{ ft.label }}
          </button>
        </div>
      </div>
    </section>

    <section class="workspace-split">
      <div class="panel">
        <div class="panel-head">
          <h2>协议报文在线解码</h2>
          <div class="proto-tabs">
            <button v-for="p in ['MODBUS', 'MQTT', 'COAP']" :key="p" :class="['tab-pill', { active: protoTab === p }]" @click="protoTab = p">{{ p }}</button>
          </div>
        </div>

        <div v-if="protoTab === 'MODBUS'" class="decoder-form">
          <label>Modbus-RTU 十六进制帧</label>
          <input v-model="modbusHex" type="text" placeholder="01 03 04 00 FA 02 10 FF EE" />
          <button type="button" class="action-btn" @click="runModbusDecode">解析与 CRC-16 校验</button>
        </div>
        <div v-else-if="protoTab === 'MQTT'" class="decoder-form">
          <div class="row-2">
            <div>
              <label>订阅过滤器</label>
              <input v-model="mqttForm.topicFilter" type="text" />
            </div>
            <div>
              <label>发布主题</label>
              <input v-model="mqttForm.publishTopic" type="text" />
            </div>
          </div>
          <div class="row-3">
            <div><label>KeepAlive (s)</label><input v-model.number="mqttForm.keepAliveSec" type="number" /></div>
            <div><label>QoS</label><select v-model.number="mqttForm.qos"><option :value="0">0</option><option :value="1">1</option><option :value="2">2</option></select></div>
            <div><label>CleanSession</label><select v-model="mqttForm.cleanSession"><option :value="true">true</option><option :value="false">false</option></select></div>
          </div>
          <button type="button" class="action-btn" @click="runMqttDecode">诊断主题与会话</button>
        </div>
        <div v-else class="decoder-form">
          <label>CoAP RFC 7252 十六进制报文</label>
          <input v-model="coapHex" type="text" placeholder="40 01 1A 2B B3 65 6E 76 FF 7B 22 74 22 3A 32 36 7D" />
          <button type="button" class="action-btn" @click="runCoapDecode">解析 CoAP 帧</button>
        </div>

        <div v-if="decodeResult" class="decode-output">
          <div class="decode-summary" :class="decodeResult.valid ? 'ok' : 'bad'">
            <strong>{{ decodeResult.summary }}</strong>
            <span>{{ decodeResult.severity }}</span>
          </div>
          <div class="md-body" v-html="formatMessage(decodeResult.markdownReport)"></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>故障工单与 RAG 诊断闭环</h2>
          <button type="button" class="tab-pill" @click="loadInitial">刷新</button>
        </div>
        <div class="fault-list">
          <div v-for="f in faults" :key="f.id" class="fault-row" :class="{ selected: activeFault?.id === f.id }" @click="activeFault = f">
            <div class="fault-top">
              <span class="sev-badge" :class="f.severity.toLowerCase()">{{ f.severity }}</span>
              <strong>#{{ f.id }} {{ f.faultType }}</strong>
              <span class="fault-dev">{{ f.deviceId }}</span>
              <span class="fault-status">{{ f.status }}</span>
            </div>
            <p class="fault-sum">{{ f.summary }}</p>
            <div class="fault-actions">
              <button type="button" class="mini-btn primary" @click.stop="startDiagnosis(f)">RAG 流式诊断</button>
              <button type="button" class="mini-btn" @click.stop="publishArticle(f)">沉淀社区文章</button>
              <button type="button" class="mini-btn" @click.stop="downloadPdf(f)">导出 PDF</button>
            </div>
          </div>
          <p v-if="!faults.length" class="empty-hint">暂无故障工单，请点击上方设备卡片的「注入」按钮模拟典型故障。</p>
        </div>

        <div v-if="activeFault" class="diag-box">
          <h3>诊断报告：#{{ activeFault.id }} {{ activeFault.faultType }} <span v-if="isDiagnosing" class="streaming-tag">生成中...</span></h3>
          <div class="md-body" v-html="formatMessage(diagText || activeFault.aiDiagnosis || '点击「RAG 流式诊断」获取基于物联网知识库的根因分析。')"></div>
          <div v-if="diagCitations.length" class="diag-citations">
            <span v-for="c in diagCitations" :key="c.index" class="cit-chip">[{{ c.index }}] {{ c.sourceName }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { iotAPI } from '@/api/iot'
import { streamSse } from '@/utils/sse-client'
import tokenManager from '@/utils/token-manager'
import { formatMessage } from '@/utils/ai-message-format'

const devices = ref([])
const faults = ref([])
const streamConnected = ref(false)
const protoTab = ref('MODBUS')
const modbusHex = ref('01 03 04 00 FA 02 10 FF EE')
const coapHex = ref('40 01 1A 2B B3 65 6E 76 FF 7B 22 74 22 3A 32 36 7D')
const mqttForm = ref({
  topicFilter: 'iot/+/telemetry',
  publishTopic: 'iot/node-esp32-env-02/telemetry',
  keepAliveSec: 60,
  qos: 1,
  cleanSession: true
})
const decodeResult = ref(null)
const activeFault = ref(null)
const diagText = ref('')
const diagCitations = ref([])
const isDiagnosing = ref(false)

let streamAbort = null
let diagAbort = null

const faultTypesFor = (protocol) => {
  if (protocol === 'MODBUS_RTU') {
    return [
      { code: 'RS485_CRC', label: 'RS-485 CRC 错误' },
      { code: 'SENSOR_ANOMALY', label: '传感器温度越界' }
    ]
  }
  if (protocol === 'COAP') {
    return [{ code: 'COAP_PACKET_LOSS', label: 'CoAP 丢包' }]
  }
  return [
    { code: 'ESP32_RECONNECT_STORM', label: 'ESP32 重连风暴' },
    { code: 'SENSOR_ANOMALY', label: '传感器异常' }
  ]
}

const loadInitial = async () => {
  const [devs, flts] = await Promise.all([iotAPI.getDevices(), iotAPI.getFaults(30)])
  devices.value = Array.isArray(devs) ? devs : (devs?.data || [])
  faults.value = Array.isArray(flts) ? flts : (flts?.data || [])
  if (!activeFault.value && faults.value.length) {
    activeFault.value = faults.value[0]
  }
}

const connectTelemetryStream = async () => {
  streamAbort?.abort()
  streamAbort = new AbortController()
  const token = tokenManager.getToken()
  try {
    await streamSse({
      url: `${iotAPI.getBaseUrl()}/iot/stream`,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: streamAbort.signal,
      onEvent: (eventName, payload) => {
        streamConnected.value = true
        const data = typeof payload === 'string' ? JSON.parse(payload) : payload
        if (eventName === 'snapshot') {
          if (Array.isArray(data.devices)) devices.value = data.devices
          if (Array.isArray(data.faults)) faults.value = data.faults
        } else if (data.device) {
          const idx = devices.value.findIndex((d) => d.deviceId === data.device.deviceId)
          if (idx >= 0) devices.value[idx] = data.device
          else devices.value.push(data.device)
          if (data.fault) {
            faults.value = [data.fault, ...faults.value.filter((f) => f.id !== data.fault.id)].slice(0, 30)
          }
        }
      }
    })
  } catch (err) {
    if (err?.name !== 'AbortError') {
      streamConnected.value = false
    }
  }
}

const triggerFault = async (deviceId, faultType) => {
  const res = await iotAPI.injectFault(deviceId, faultType)
  if (res?.fault) {
    activeFault.value = res.fault
    diagText.value = ''
    diagCitations.value = []
  }
  await loadInitial()
}

const runModbusDecode = async () => {
  decodeResult.value = await iotAPI.diagnoseModbus(modbusHex.value)
}

const runMqttDecode = async () => {
  decodeResult.value = await iotAPI.diagnoseMqtt(mqttForm.value)
}

const runCoapDecode = async () => {
  decodeResult.value = await iotAPI.diagnoseCoap(coapHex.value)
}

const startDiagnosis = async (fault) => {
  diagAbort?.abort()
  diagAbort = new AbortController()
  activeFault.value = fault
  diagText.value = ''
  diagCitations.value = []
  isDiagnosing.value = true
  const token = tokenManager.getToken()
  try {
    await streamSse({
      url: `${iotAPI.getBaseUrl()}/iot/faults/${fault.id}/diagnose/stream`,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: diagAbort.signal,
      onEvent: (eventName, payload) => {
        if (eventName === 'delta') {
          diagText.value += payload
        } else if (eventName === 'citations') {
          diagCitations.value = typeof payload === 'string' ? JSON.parse(payload) : payload
        } else if (eventName === 'error') {
          diagText.value += `\n\n> 错误：${payload.message || payload}`
        }
      }
    })
    await loadInitial()
  } finally {
    isDiagnosing.value = false
  }
}

const publishArticle = async (fault) => {
  await iotAPI.publishFaultArticle(fault.id)
  await loadInitial()
}

const downloadPdf = (fault) => {
  window.open(`${iotAPI.getBaseUrl()}/iot/faults/${fault.id}/report.pdf`, '_blank', 'noopener,noreferrer')
}

onMounted(async () => {
  await loadInitial()
  connectTelemetryStream()
})

onBeforeUnmount(() => {
  streamAbort?.abort()
  diagAbort?.abort()
})
</script>

<style scoped>
.iot-lab { max-width: 1400px; margin: 0 auto; color: #1d1d1f; }
.lab-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px; }
.lab-title { margin: 0; font-size: 1.4rem; font-weight: 700; }
.lab-sub { margin: 4px 0 0; font-size: 0.85rem; color: #64748b; }
.stream-badge { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px; background: #f1f5f9; font-size: 0.8rem; }
.stream-badge .dot { width: 8px; height: 8px; border-radius: 50%; background: #94a3b8; }
.stream-badge.live .dot { background: #16a34a; }
.devices-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; margin-bottom: 16px; }
.device-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 14px 16px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04); }
.device-card.fault { border-color: #f87171; background: #fef2f2; }
.device-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
.device-id { font-size: 0.76rem; color: #64748b; }
.status-pill { padding: 2px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; background: #dcfce7; color: #166534; }
.status-pill.fault { background: #fee2e2; color: #991b1b; }
.device-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 10px; font-size: 0.78rem; }
.device-metrics span { display: block; color: #64748b; }
.inject-row { display: flex; flex-wrap: wrap; gap: 6px; }
.inject-btn { padding: 4px 10px; border-radius: 8px; border: 1px solid #fecaca; background: #fff; color: #b91c1c; font-size: 0.74rem; cursor: pointer; }
.inject-btn:hover { background: #fee2e2; }
.workspace-split { display: grid; grid-template-columns: 1fr 1.2fr; gap: 14px; }
@media (max-width: 1000px) { .workspace-split { grid-template-columns: 1fr; } }
.panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; }
.panel-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.panel-head h2 { margin: 0; font-size: 1.02rem; font-weight: 700; }
.proto-tabs { display: flex; gap: 6px; }
.tab-pill { padding: 4px 12px; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; font-size: 0.76rem; cursor: pointer; }
.tab-pill.active { background: #0f172a; color: #fff; border-color: #0f172a; }
.decoder-form { display: flex; flex-direction: column; gap: 8px; }
.decoder-form label { font-size: 0.78rem; color: #475569; }
.decoder-form input, .decoder-form select { width: 100%; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 0.84rem; }
.row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
.action-btn { align-self: flex-start; padding: 6px 14px; border: none; border-radius: 8px; background: #2563eb; color: #fff; font-size: 0.82rem; cursor: pointer; }
.decode-output { margin-top: 12px; padding: 10px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 0.82rem; }
.decode-summary { display: flex; justify-content: space-between; padding: 4px 8px; border-radius: 6px; margin-bottom: 6px; }
.decode-summary.ok { background: #dcfce7; color: #166534; }
.decode-summary.bad { background: #fee2e2; color: #991b1b; }
.fault-list { max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
.fault-row { padding: 10px; border-radius: 10px; border: 1px solid #e2e8f0; cursor: pointer; font-size: 0.8rem; }
.fault-row.selected { border-color: #2563eb; background: #eff6ff; }
.fault-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sev-badge { padding: 1px 6px; border-radius: 6px; font-size: 0.68rem; font-weight: 700; background: #fef3c7; color: #92400e; }
.sev-badge.critical { background: #fee2e2; color: #991b1b; }
.fault-dev { color: #64748b; }
.fault-status { margin-left: auto; font-size: 0.72rem; color: #0369a1; }
.fault-sum { margin: 4px 0 6px; }
.fault-actions { display: flex; gap: 6px; }
.mini-btn { padding: 3px 9px; border-radius: 6px; border: 1px solid #cbd5e1; background: #fff; font-size: 0.72rem; cursor: pointer; }
.mini-btn.primary { background: #2563eb; color: #fff; border-color: #2563eb; }
.diag-box { margin-top: 12px; padding: 12px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 0.84rem; }
.diag-box h3 { margin: 0 0 8px; font-size: 0.92rem; }
.streaming-tag { font-size: 0.74rem; color: #2563eb; margin-left: 8px; }
.diag-citations { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.cit-chip { padding: 2px 8px; border-radius: 999px; background: #e0f2fe; color: #0369a1; font-size: 0.72rem; }
.empty-hint { color: #64748b; font-size: 0.82rem; }
</style>
