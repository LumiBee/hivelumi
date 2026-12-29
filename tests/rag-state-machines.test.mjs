import test from 'node:test'
import assert from 'node:assert/strict'
import { buildConversationStorageKey } from '../src/utils/ai-message-format.js'
import { useStreamScroll } from '../src/composables/ai/useStreamScroll.js'
import { ref } from 'vue'

test('buildConversationStorageKey isolates assistant types', () => {
  assert.equal(buildConversationStorageKey('rag'), 'hive_ai_conv_rag')
  assert.equal(buildConversationStorageKey('iot-advisor'), 'hive_ai_conv_iot-advisor')
  assert.notEqual(buildConversationStorageKey('rag'), buildConversationStorageKey('manus'))
})

test('useStreamScroll pauses autoFollow when scrolled away from bottom', () => {
  const container = ref({
    scrollHeight: 1000,
    scrollTop: 200,
    clientHeight: 400
  })
  const scroller = useStreamScroll(container, 80)
  scroller.handleScroll()
  assert.equal(scroller.autoFollow.value, false)

  container.value.scrollTop = 580
  scroller.handleScroll()
  assert.equal(scroller.autoFollow.value, true)
})
