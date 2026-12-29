import { ref, nextTick } from 'vue'

export function useStreamScroll(containerRef, thresholdPx = 96) {
  const autoFollow = ref(true)

  const isNearBottom = () => {
    const el = containerRef?.value
    if (!el) return true
    return el.scrollHeight - el.scrollTop - el.clientHeight <= thresholdPx
  }

  const handleScroll = () => {
    autoFollow.value = isNearBottom()
  }

  const scrollToBottom = async (force = false) => {
    if (!force && !autoFollow.value) return
    await nextTick()
    const el = containerRef?.value
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }

  const resetFollow = () => {
    autoFollow.value = true
  }

  return {
    autoFollow,
    handleScroll,
    scrollToBottom,
    resetFollow
  }
}
