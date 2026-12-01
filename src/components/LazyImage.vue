<template>
  <div class="lazy-image-wrapper">
    <img
      v-if="hasSource"
      :src="resolvedSrc"
      :alt="alt"
      :class="['lazy-image', imageClass, { 'shape-hexagon': shape === 'hexagon' }]"
      :style="imageStyle"
      :loading="loadingAttr"
      :fetchpriority="priorityAttr"
      @error="onImageError"
    />
    <div v-else class="placeholder"></div>
  </div>
</template>

<script>
import { computed, ref, watch } from 'vue';
import { DEFAULT_AVATAR } from '@/utils/avatar-helper';

export default {
  name: 'LazyImage',
  props: {
    src: {
      type: String,
      default: ''
    },
    fallbackSrc: {
      type: String,
      default: DEFAULT_AVATAR
    },
    alt: {
      type: String,
      default: ''
    },
    imageClass: {
      type: String,
      default: ''
    },
    imageStyle: {
      type: Object,
      default: () => ({})
    },
    fetchpriority: {
      type: String,
      default: null
    },
    noLazy: {
      type: Boolean,
      default: false
    },
    shape: {
      type: String,
      default: 'rect',
      validator: (value) => ['rect', 'hexagon', 'circle'].includes(value)
    }
  },
  setup(props) {
    const failedToLoad = ref(false);

    watch(
      () => props.src,
      () => {
        failedToLoad.value = false;
      }
    );

    const imageSource = computed(() => props.src || '');

    const hasSource = computed(() => Boolean(imageSource.value || props.fallbackSrc));

    const resolvedSrc = computed(() => {
      if (failedToLoad.value && props.fallbackSrc) {
        return props.fallbackSrc;
      }
      return imageSource.value || props.fallbackSrc || '';
    });

    const loadingAttr = computed(() =>
      props.noLazy || props.fetchpriority === 'high' ? null : 'lazy'
    );
    const priorityAttr = computed(() => props.fetchpriority || null);

    const onImageError = () => {
      if (!failedToLoad.value && props.fallbackSrc && resolvedSrc.value !== props.fallbackSrc) {
        failedToLoad.value = true;
      }
    };

    return {
      hasSource,
      resolvedSrc,
      loadingAttr,
      priorityAttr,
      onImageError
    };
  }
};
</script>

<style scoped>
.lazy-image-wrapper {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.placeholder {
  width: 100%;
  height: 100%;
  background: #f0f0f0;
}
.lazy-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.5s ease-in-out;
  background-color: transparent;
  opacity: 0.7;
}

.lazy-image[src*="data:image"] {
  opacity: 0.7;
}

.lazy-image:not([src*="data:image"]) {
  opacity: 1;
}
</style>
