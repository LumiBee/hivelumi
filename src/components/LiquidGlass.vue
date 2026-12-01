<template>
  <component
    :is="tag"
    ref="containerRef"
    class="liquid-glass-surface"
    :class="[
      `tone-${tone}`,
      {
        'is-refractive': useRefraction,
        'is-interactive': interactive
      }
    ]"
    :style="surfaceStyle"
  >
    <svg
      v-if="useRefraction && displacementUrl"
      class="liquid-glass-svg"
      aria-hidden="true"
      width="0"
      height="0"
    >
      <defs>
        <filter
          :id="filterId"
          color-interpolation-filters="sRGB"
          x="-5%"
          y="-5%"
          width="110%"
          height="110%"
        >
          <feImage
            :href="displacementUrl"
            result="dispMap"
            preserveAspectRatio="none"
          />
          <template v-if="chromaticAberration">
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              :scale="displacementScale"
              xChannelSelector="R"
              yChannelSelector="G"
              result="dispR"
            />
            <feColorMatrix
              in="dispR"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="redChannel"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              :scale="Math.max(4, displacementScale - 3)"
              xChannelSelector="R"
              yChannelSelector="G"
              result="dispG"
            />
            <feColorMatrix
              in="dispG"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="greenChannel"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="dispMap"
              :scale="Math.max(2, displacementScale - 6)"
              xChannelSelector="R"
              yChannelSelector="G"
              result="dispB"
            />
            <feColorMatrix
              in="dispB"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blueChannel"
            />
            <feBlend in="redChannel" in2="greenChannel" mode="screen" result="rg" />
            <feBlend in="rg" in2="blueChannel" mode="screen" />
          </template>
          <feDisplacementMap
            v-else
            in="SourceGraphic"
            in2="dispMap"
            :scale="displacementScale"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>

    <slot />
    <span class="liquid-glass-rim" aria-hidden="true"></span>
  </component>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'

let instanceCounter = 0

const props = defineProps({
  tag: {
    type: String,
    default: 'div'
  },
  borderRadius: {
    type: Number,
    default: 24
  },
  blur: {
    type: Number,
    default: 10
  },
  saturation: {
    type: Number,
    default: 185
  },
  displacementScale: {
    type: Number,
    default: 18
  },
  chromaticAberration: {
    type: Boolean,
    default: true
  },
  tone: {
    type: String,
    default: 'light',
    validator: (val) => ['light', 'dark', 'gold'].includes(val)
  },
  interactive: {
    type: Boolean,
    default: false
  }
})

const containerRef = ref(null)
const filterId = `liquid-glass-filter-${++instanceCounter}`
const displacementUrl = ref('')
const isChromiumEngine = ref(false)
const withinSizeBudget = ref(true)
let resizeObserver = null

/**
 * Safari 能解析 backdrop-filter: url(#f) 但不会渲染，@supports 会误报。
 * 仅在 Chromium 引擎且单边 <= 800px 的中小型组件上启用 SVG 位移真折射。
 */
const detectChromium = () => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const isChromium = Boolean(window.chrome) || /Chrome|Chromium|Edg|OPR/.test(ua)
  const isFirefox = /Firefox/i.test(ua)
  return isChromium && !isFirefox && typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'blur(1px)')
}

/**
 * 生成边缘曲率位移图：中心保持中性值确保文字锐利，边缘产生光学折射弯曲。
 */
const buildDisplacementMap = (width, height) => {
  if (typeof document === 'undefined' || width <= 0 || height <= 0) return ''
  const maxDim = 192
  const scale = Math.min(1, maxDim / Math.max(width, height))
  const w = Math.max(24, Math.round(width * scale))
  const h = Math.max(24, Math.round(height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const imgData = ctx.createImageData(w, h)
  const data = imgData.data
  const bezelRatio = Math.min(0.32, Math.max(0.14, (props.borderRadius * scale) / Math.min(w, h) + 0.12))

  for (let y = 0; y < h; y++) {
    const ny = (y / (h - 1)) * 2 - 1
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1
      const dist = Math.pow(Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4), 0.25)
      const edgeStart = 1 - bezelRatio
      let dx = 0
      let dy = 0

      if (dist > edgeStart) {
        const t = Math.min(1, (dist - edgeStart) / bezelRatio)
        const curve = Math.sin(t * Math.PI * 0.5) * t
        const norm = Math.hypot(nx, ny) || 1
        dx = -(nx / norm) * curve
        dy = -(ny / norm) * curve
      }

      const idx = (y * w + x) * 4
      data[idx] = Math.round(128 + dx * 127)
      data[idx + 1] = Math.round(128 + dy * 127)
      data[idx + 2] = 128
      data[idx + 3] = 255
    }
  }

  ctx.putImageData(imgData, 0, 0)
  return canvas.toDataURL('image/png')
}

const useRefraction = computed(() => isChromiumEngine.value && withinSizeBudget.value)

const surfaceStyle = computed(() => {
  const backdrop = useRefraction.value && displacementUrl.value
    ? `url(#${filterId}) blur(${props.blur}px) saturate(${props.saturation}%)`
    : `blur(${props.blur + 8}px) saturate(${props.saturation}%)`

  return {
    '--lg-radius': `${props.borderRadius}px`,
    '--lg-backdrop': backdrop
  }
})

const updateGeometry = () => {
  const el = containerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return

  withinSizeBudget.value = rect.width <= 800 && rect.height <= 800
  if (isChromiumEngine.value && withinSizeBudget.value) {
    displacementUrl.value = buildDisplacementMap(rect.width, rect.height)
  }
}

onMounted(() => {
  isChromiumEngine.value = detectChromium()
  updateGeometry()

  if (typeof ResizeObserver !== 'undefined' && containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      updateGeometry()
    })
    resizeObserver.observe(containerRef.value)
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<style scoped>
.liquid-glass-surface {
  position: relative;
  border-radius: var(--lg-radius, 24px);
  backdrop-filter: var(--lg-backdrop);
  -webkit-backdrop-filter: var(--lg-backdrop);
  overflow: hidden;
  isolation: isolate;
  transition:
    transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.25s ease,
    border-color 0.25s ease;
}

.liquid-glass-surface.tone-light {
  background: linear-gradient(
    155deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.72) 0%,
    rgba(255, 255, 255, 0.34) 52%,
    rgba(255, 255, 255, 0.56) 100%
  );
  border: 1px solid rgba(255, 255, 255, 0.82);
  box-shadow:
    0 12px 30px -8px rgba(15, 23, 42, 0.14),
    0 3px 8px -2px rgba(15, 23, 42, 0.06),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.96),
    inset 1px 0 1px rgba(255, 255, 255, 0.62),
    inset 0 -1.5px 2px rgba(15, 23, 42, 0.06);
}

.liquid-glass-surface.tone-dark {
  background: linear-gradient(
    155deg var(--in-oklab, ),
    rgba(255, 255, 255, 0.22) 0%,
    rgba(255, 255, 255, 0.09) 55%,
    rgba(255, 255, 255, 0.16) 100%
  );
  border: 1px solid rgba(255, 255, 255, 0.42);
  box-shadow:
    0 16px 38px rgba(0, 0, 0, 0.26),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.6),
    inset 0 -1.5px 2px rgba(0, 0, 0, 0.18);
}

.liquid-glass-surface.tone-gold {
  background: linear-gradient(
    150deg var(--in-oklab, ),
    rgba(255, 234, 152, 0.86) 0%,
    rgba(246, 185, 59, 0.7) 55%,
    rgba(232, 154, 42, 0.82) 100%
  );
  border: 1px solid rgba(255, 245, 210, 0.86);
  box-shadow:
    0 14px 30px -8px rgba(235, 160, 32, 0.42),
    0 4px 10px -2px rgba(235, 160, 32, 0.2),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.95),
    inset 0 -2px 4px rgba(175, 102, 12, 0.18);
}

.liquid-glass-surface.is-interactive:hover {
  transform: translateY(-1.5px) scale(1.012);
  box-shadow:
    0 18px 38px -10px rgba(15, 23, 42, 0.18),
    0 4px 12px -2px rgba(15, 23, 42, 0.08),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.98),
    inset 0 -1.5px 2px rgba(15, 23, 42, 0.07);
}

.liquid-glass-surface.tone-gold.is-interactive:hover {
  box-shadow:
    0 18px 36px -8px rgba(235, 160, 32, 0.52),
    0 4px 12px -2px rgba(235, 160, 32, 0.24),
    inset 0 1.5px 1px rgba(255, 255, 255, 0.98),
    inset 0 -2px 4px rgba(175, 102, 12, 0.2);
}

.liquid-glass-surface.is-interactive:active {
  transform: scale(0.975);
}

@media (prefers-reduced-motion: reduce) {
  .liquid-glass-surface.is-interactive:hover,
  .liquid-glass-surface.is-interactive:active {
    transform: none;
  }
}

.liquid-glass-rim {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(120% 65% at 24% 0%, rgba(255, 255, 255, 0.68) 0%, rgba(255, 255, 255, 0.14) 44%, transparent 66%),
    radial-gradient(95% 55% at 82% 100%, rgba(255, 255, 255, 0.36) 0%, transparent 58%);
  z-index: 2;
}

.liquid-glass-svg {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
}
</style>
