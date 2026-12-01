<template>
  <div class="home-page">
    <!-- Cinematic Hero Section -->
    <section class="hero-section" data-aos="fade-down" data-aos-duration="1000">
      <div class="cinematic-carousel-container">
        <div
          id="modernCarousel"
          class="modern-carousel"
        >
          <div class="modern-carousel-inner">
            <!-- Featured Articles -->
            <div 
              v-for="(article, index) in featuredArticles" 
              :key="article.articleId"
              :class="['modern-carousel-item', { active: index === currentSlide }]"
              @click="$router.push(`/article/${article.slug}`)"
            >
              <div class="carousel-image-wrapper">
                <LazyImage 
                  :src="getProcessedImageUrl(article.backgroundUrl) || '/img/optimized/demo/slide1.webp'" 
                  :alt="article.title"
                  class="carousel-image"
                  :no-lazy="index === 0"
                  :fetchpriority="index === 0 ? 'high' : 'low'"
                />
                <div class="carousel-overlay cinematic-overlay"></div>
              </div>
              
              <div class="carousel-content-wrapper">
                <div class="carousel-content">
                  <div class="carousel-meta">
                    <div class="carousel-author">
                      <div class="author-avatar-wrapper">
                        <LazyImage 
                          :src="getAuthorAvatarUrl(article.avatarUrl)" 
                          :alt="article.userName || '匿名'"
                          class="author-avatar-img"
                          shape="hexagon"
                        />
                      </div>
                      <span class="author-name">{{ article.userName || '匿名' }}</span>
                    </div>
                    <span class="meta-dot">·</span>
                    <span class="publish-date">{{ formatTime(article.gmtModified) }}</span>
                  </div>
                  
                  <h2 class="carousel-title">{{ article.title }}</h2>
                  <p class="carousel-excerpt">{{ getExcerpt(article) }}</p>
                  
                  <div class="carousel-actions">
                    <LiquidGlass
                      tag="button"
                      class="apple-glass-btn"
                      tone="dark"
                      :border-radius="999"
                      :blur="10"
                      :displacement-scale="14"
                      interactive
                      @click.stop="$router.push(`/article/${article.slug}`)"
                    >
                      <span class="btn-text">阅读文章</span>
                      <i class="fas fa-arrow-right"></i>
                    </LiquidGlass>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Default Slides (if no featured articles) -->
            <div v-if="!featuredArticles.length" class="modern-carousel-item active">
              <div class="carousel-image-wrapper">
                <LazyImage src="/img/optimized/demo/slide1.webp" alt="欢迎来到Lumi Hive" class="carousel-image" :no-lazy="true" fetchpriority="high" />
                <div class="carousel-overlay cinematic-overlay"></div>
              </div>
              <div class="carousel-content-wrapper">
                <div class="carousel-content">
                  <h1 class="carousel-title">欢迎来到 Lumi Hive</h1>
                  <p class="carousel-excerpt">探索、分享、连接 —— 您的优质知识社区</p>
                  <div class="carousel-actions">
                    <LiquidGlass
                      tag="button"
                      class="apple-glass-btn"
                      tone="dark"
                      :border-radius="999"
                      :blur="10"
                      :displacement-scale="14"
                      interactive
                      @click.stop="$router.push('/tags')"
                    >
                      <span class="btn-text">探索标签</span>
                      <i class="fas fa-arrow-right"></i>
                    </LiquidGlass>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Indicators -->
          <div class="carousel-indicators-wrapper" v-if="featuredArticles.length > 1">
            <LiquidGlass
              class="modern-carousel-indicators"
              tone="dark"
              :border-radius="999"
              :blur="10"
              :displacement-scale="12"
            >
              <button 
                v-for="(article, index) in featuredArticles" 
                :key="index"
                type="button" 
                :class="{ active: index === currentSlide }"
                @click.stop="changeSlide(index)"
                :aria-label="`Go to slide ${index + 1}`"
              ></button>
            </LiquidGlass>
          </div>
          
          <!-- Controls -->
          <button class="carousel-control prev" @click.stop="prevSlide" aria-label="Previous slide" v-if="featuredArticles.length > 1">
            <LiquidGlass
              class="control-icon-wrapper"
              tone="dark"
              :border-radius="23"
              :blur="10"
              :displacement-scale="16"
              interactive
            >
              <i class="fas fa-chevron-left"></i>
            </LiquidGlass>
          </button>
          <button class="carousel-control next" @click.stop="nextSlide" aria-label="Next slide" v-if="featuredArticles.length > 1">
            <LiquidGlass
              class="control-icon-wrapper"
              tone="dark"
              :border-radius="23"
              :blur="10"
              :displacement-scale="16"
              interactive
            >
              <i class="fas fa-chevron-right"></i>
            </LiquidGlass>
          </button>
        </div>
      </div>
    </section>

    <!-- Main Content Section -->
    <section class="content-section">
      <div class="apple-container">
        <div class="row">
          <!-- Main Column: Article List -->
          <div class="col-lg-8" data-aos="fade-right" data-aos-duration="1000">
            <div class="section-header">
              <div class="section-title-wrapper">
                <span class="section-tagline">LATEST EXPLORATION / 最新发布</span>
                <h2 class="section-title">最新文章</h2>
              </div>
              <div class="section-line"></div>
            </div>
            
            <!-- Article List -->
            <div class="article-list">
              <!-- Loading State: Skeleton Loader -->
              <div v-if="loading" class="skeleton-list">
                <div v-for="n in 4" :key="n" class="article-card-wrapper">
                  <div class="article-card glass-panel">
                    <div class="card-body">
                      <div class="article-main">
                        <div class="skeleton-loader skeleton-title"></div>
                        <div class="skeleton-loader skeleton-text"></div>
                        <div class="skeleton-loader skeleton-text short"></div>
                        <div class="skeleton-meta">
                          <div class="skeleton-loader skeleton-avatar"></div>
                          <div class="skeleton-loader skeleton-info"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Actual Content -->
              <template v-else-if="articles.length > 0">
                <div
                  v-for="(article, index) in articles"
                  :key="article.articleId"
                  class="article-card-wrapper"
                  data-aos="fade-up"
                  :data-aos-delay="index * 60"
                  @click="$router.push(`/article/${article.slug}`)"
                >
                  <div class="article-card glass-panel hover-magnetic">
                    <!-- Subtle Glow Indicator on Hover -->
                    <div class="hover-glow-indicator"></div>
                    <div class="card-body">
                      <div class="article-main">
                        <h3 class="article-title">{{ article.title }}</h3>
                        <p class="article-excerpt">{{ getExcerpt(article) }}</p>
                        
                        <div class="article-meta">
                          <div class="author-info">
                            <div class="author-avatar-sm">
                              <LazyImage 
                                :src="getAuthorAvatarUrl(article.avatarUrl)" 
                                :alt="article.userName"
                                class="avatar-img"
                                shape="hexagon"
                              />
                            </div>
                            <span class="author-name">{{ article.userName || '佚名' }}</span>
                          </div>
                          <span class="meta-separator">·</span>
                          <span class="publish-time">{{ formatTime(article.gmtModified) }}</span>
                          
                          <div class="article-stats">
                            <span class="stat-item">
                              <i class="far fa-eye"></i> {{ article.viewCount || 0 }}
                            </span>
                            <span class="stat-item">
                              <i class="far fa-heart"></i> {{ article.likes || 0 }}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Optional Thumbnail -->
                      <div class="article-thumbnail" v-if="article.thumbnailUrl || article.backgroundUrl">
                         <LazyImage 
                          :src="getProcessedImageUrl(article.thumbnailUrl || article.backgroundUrl)" 
                          :alt="article.title"
                          class="thumbnail-img"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </template>
              
              <!-- Empty State -->
              <div v-else class="empty-state glass-panel">
                <div class="empty-icon">📝</div>
                <h3>暂无文章</h3>
                <p>敬请期待精彩内容的到来</p>
              </div>
            </div>
            
            <!-- Pagination -->
            <nav v-if="!loading && pagination.totalPages > 1" class="pagination-wrapper">
              <ul class="apple-pagination">
                <li :class="{ disabled: pagination.current === 1 }">
                  <button @click.prevent="changePage(pagination.current - 1)" class="page-btn prev">
                    <i class="fas fa-chevron-left"></i>
                  </button>
                </li>
                
                <li v-for="i in pageRange" :key="i" :class="{ active: i === pagination.current }">
                  <button @click.prevent="changePage(i)" class="page-btn number">{{ i }}</button>
                </li>
                
                <li :class="{ disabled: pagination.current === pagination.totalPages }">
                  <button @click.prevent="changePage(pagination.current + 1)" class="page-btn next">
                    <i class="fas fa-chevron-right"></i>
                  </button>
                </li>
              </ul>
            </nav>
          </div>

          <!-- Sidebar -->
          <div class="col-lg-4 ps-lg-5" data-aos="fade-left" data-aos-duration="1000">
            <div class="sidebar-sticky">
              <!-- Popular Articles -->
              <div class="sidebar-widget glass-panel">
                <h3 class="widget-title">热门阅读</h3>
                <div class="popular-list">
                  <div
                    v-for="(article, index) in popularArticles"
                    :key="article.articleId"
                    class="popular-item"
                    @click="$router.push(`/article/${article.slug}`)"
                  >
                    <div class="popular-index" :class="{'top-3': index < 3}">{{ index + 1 }}</div>
                    <div class="popular-content">
                      <h4 class="popular-title">{{ article.title }}</h4>
                      <div class="popular-meta-row">
                        <div class="popular-author">
                          <div class="popular-avatar">
                            <LazyImage 
                              :src="getAuthorAvatarUrl(article.avatarUrl)" 
                              :alt="article.userName"
                              class="avatar-img"
                              shape="hexagon"
                            />
                          </div>
                          <span class="author-name">{{ article.userName || '佚名' }}</span>
                        </div>
                        <div class="popular-stats">
                          <span class="stat-item me-2"><i class="far fa-eye"></i> {{ article.viewCount || 0 }}</span>
                          <span class="stat-item"><i class="far fa-heart"></i> {{ article.likes || 0 }}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Tags Cloud -->
              <div class="sidebar-widget glass-panel">
                <h3 class="widget-title">热门标签</h3>
                <div
                  v-if="tags.length > 0"
                  id="tagBubbleContainer"
                  class="tag-cloud-container"
                >
                  <router-link
                    v-for="tag in (isTagCloudExpanded ? tags : tags.slice(0, 15))"
                    :key="tag.id"
                    :to="`/tags#${tag.name}`"
                    class="tag-bubble"
                    :data-count="tag.articleCount || 0"
                  >
                    <span class="tag-text">{{ tag.name }}</span>
                  </router-link>
                </div>
                <div v-else class="text-center py-3 text-muted">暂无标签</div>
                
                <!-- Expand Button -->
                <div v-if="tags.length > 15" class="text-center mt-3">
                  <button 
                    @click="toggleTagCloud" 
                    class="expand-toggle-btn"
                  >
                    {{ isTagCloudExpanded ? '收起标签' : '展开更多' }} 
                    <i :class="['fas', isTagCloudExpanded ? 'fa-chevron-up' : 'fa-chevron-down', 'ms-2']"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { articleAPI } from '@/api/article'
import { getAuthorAvatarUrl } from '@/utils/avatar-helper'
import LazyImage from '@/components/LazyImage.vue'
import LiquidGlass from '@/components/LiquidGlass.vue'

const router = useRouter()

// 响应式数据
const loading = ref(true)
const articles = ref([])
const featuredArticles = ref([])
const popularArticles = ref([])
const tags = ref([])
const pagination = ref({
  current: 1,
  size: 8,
  totalPages: 1,
  total: 0
})
const isTagCloudExpanded = ref(false)

// 计算属性
const pageRange = computed(() => {
  const current = pagination.value.current
  const total = pagination.value.totalPages
  const range = []
  
  // 显示最多7个页码
  const maxPages = 7
  let start = Math.max(1, current - Math.floor(maxPages / 2))
  let end = Math.min(total, start + maxPages - 1)
  
  if (end - start + 1 < maxPages) {
    start = Math.max(1, end - maxPages + 1)
  }
  
  for (let i = start; i <= end; i++) {
    range.push(i)
  }
  
  return range
})

// 方法
const loadHomeData = async (page = 1) => {
  try {
    loading.value = true
    const homeRes = await articleAPI.getHomeArticles(page, pagination.value.size)
    
    if (homeRes.articles && homeRes.articles.records) {
      articles.value = homeRes.articles.records
      pagination.value = {
        current: parseInt(homeRes.articles.current),
        size: parseInt(homeRes.articles.size),
        totalPages: parseInt(homeRes.articles.pages),
        total: parseInt(homeRes.articles.total)
      }
    } else {
      articles.value = []
    }
    
    popularArticles.value = homeRes.popularArticles || []
    featuredArticles.value = homeRes.featuredArticles || []
    tags.value = homeRes.tags || []
    
    initSmartTagCloud()
  } catch (error) {
    console.error('加载首页数据失败:', error)
  } finally {
    loading.value = false
  }
}

const changePage = (page) => {
  if (page >= 1 && page <= pagination.value.totalPages) {
    loadHomeData(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const formatTime = (dateString) => {
  if (!dateString) return '日期未知'
  
  const now = new Date()
  const date = new Date(dateString)
  const diff = now - date
  
  const minutes = Math.floor(diff / (1000 * 60))
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  
  if (days > 0) return `${days} 天前`
  if (hours > 0) return `${hours} 小时前`
  if (minutes > 0) return `${minutes} 分钟前`
  return '刚刚'
}

const navigateToTag = (tagName) => {
  router.push({ name: 'Tags', hash: `#${encodeURIComponent(tagName)}` })
}

const getProcessedImageUrl = (url) => {
  if (!url) return '/img/optimized/demo/slide1.webp'
  if (url.startsWith('http://localhost:8090/')) {
    url = url.replace('http://localhost:8090', '')
  }
  if (url.startsWith('/uploads/')) {
    url = '/api' + url
  }
  return url
}

const getExcerpt = (article) => {
  if (article.excerpt && article.excerpt.trim()) {
    return article.excerpt
  }
  if (article.content) {
    const textContent = article.content.replace(/<[^>]+>/g, '')
    return textContent.slice(0, 100) + (textContent.length > 100 ? '...' : '')
  }
  return '暂无摘要'
}

// 蜂巢拼图标签云实现
const initSmartTagCloud = () => {
  nextTick(() => {
    const container = document.getElementById('tagBubbleContainer');
    if (!container) return;

    const bubbles = Array.from(container.getElementsByClassName('tag-bubble'));
    if (bubbles.length === 0) return;

    const containerWidth = container.offsetWidth;
    const hexSize = 72; // Consistent size for hexagons
    const hexHeight = hexSize; 
    const hexWidth = hexSize * 0.866;
    const margin = 6; 
    
    const effectiveHexWidth = hexWidth + margin;
    const cols = Math.floor((containerWidth - (hexWidth / 2)) / effectiveHexWidth) || 1;
    
    if (isTagCloudExpanded.value) {
      const rows = Math.ceil(bubbles.length / cols) + 1;
      const estimatedHeight = rows * (hexHeight * 0.75 + margin) + 50;
      container.style.height = `${estimatedHeight}px`;
    } else {
      container.style.height = '340px';
    }
    
    const containerHeight = container.offsetHeight;
    const startX = Math.max(0, (containerWidth - (cols * effectiveHexWidth + (hexWidth / 2))) / 2);
    
    const colorPalette = [
      '#F6B93B', '#E58E26', '#FF6B6B', '#4ECDC4', '#45B7D1',
      '#10AC84', '#5f27cd', '#ff9f43', '#0abde3', '#ee5253',
      '#10ac84', '#00d2d3', '#54a0ff', '#5f27cd', '#341f97'
    ];

    bubbles.forEach((bubble, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      
      const xOffset = (row % 2 === 1) ? (hexWidth / 2) : 0;
      const x = col * effectiveHexWidth + xOffset + (effectiveHexWidth / 2);
      const y = row * (hexHeight * 0.75 + margin) + (hexHeight / 2);
      
      let finalX = startX + x - (hexSize / 2);
      let finalY = y - (hexSize / 2);
      
      if (!isTagCloudExpanded.value) {
         finalY += 20; 
      }

      const count = parseInt(bubble.getAttribute('data-count') || '0');
      const fontSize = Math.max(11, Math.min(13, 11 + count * 0.3));
      const color = colorPalette[index % colorPalette.length];
      
      Object.assign(bubble.style, {
        position: 'absolute',
        left: `${finalX}px`,
        top: `${finalY}px`,
        width: `${hexSize}px`,
        height: `${hexSize}px`,
        background: `linear-gradient(135deg, ${color}25 0%, ${color}aa 100%)`,
        boxShadow: `inset 0 0 0 1px ${color}aa, inset 0 0 12px ${color}55, 0 8px 16px -4px ${color}33`,
        fontSize: `${fontSize}px`,
        clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '8px',
        textAlign: 'center',
        transition: 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        opacity: '0',
        transform: 'scale(0.5)',
        color: '#ffffff',
        textShadow: '0 1px 3px rgba(0,0,0,0.5)',
        fontWeight: '600'
      });
      
      // Entrance stagger animation
      setTimeout(() => {
        bubble.style.opacity = '1';
        bubble.style.transform = 'scale(1)';
      }, index * 20);
    });
  });
};

const toggleTagCloud = () => {
  isTagCloudExpanded.value = !isTagCloudExpanded.value;
  nextTick(() => {
    initSmartTagCloud();
  });
};

// 轮播图相关方法
const currentSlide = ref(0);
const totalSlides = computed(() => featuredArticles.value.length || 1);

// 切换到指定幻灯片
const changeSlide = (index) => {
  const carouselItems = document.querySelectorAll('.modern-carousel-item');
  carouselItems.forEach(item => item.classList.remove('active'));
  
  const indicators = document.querySelectorAll('.modern-carousel-indicators button');
  indicators.forEach(indicator => indicator.classList.remove('active'));
  
  if (index < carouselItems.length && carouselItems[index]) {
    carouselItems[index].classList.add('active');
  }
  
  if (index < indicators.length && indicators[index]) {
    indicators[index].classList.add('active');
  }
  
  currentSlide.value = index;
};

// 下一张幻灯片
const nextSlide = () => {
  const next = (currentSlide.value + 1) % totalSlides.value;
  changeSlide(next);
};

// 上一张幻灯片
const prevSlide = () => {
  const prev = (currentSlide.value - 1 + totalSlides.value) % totalSlides.value;
  changeSlide(prev);
};

// 自动轮播
let autoplayInterval = null;
const startAutoplay = () => {
  stopAutoplay();
  autoplayInterval = setInterval(() => {
    nextSlide();
  }, 8000); // 8 seconds transition
};

const stopAutoplay = () => {
  if (autoplayInterval) {
    clearInterval(autoplayInterval);
    autoplayInterval = null;
  }
};

let resizeObserver = null;

// 生命周期
onMounted(async() => {
  loadHomeData();

  // On-demand import and initialize Bootstrap Carousel
  const bootstrap = await import('bootstrap/js/dist/carousel');
  const carouselElement = document.getElementById('modernCarousel');
  if (carouselElement) {
    new bootstrap.default(carouselElement);
  }

  // 初始化轮播图与监听器
  nextTick(() => {
    // 等待DOM渲染完成后初始化
    setTimeout(() => {
      const firstSlide = document.querySelector('.modern-carousel-item');
      const firstIndicator = document.querySelector('.modern-carousel-indicators button');
      
      if (firstSlide) firstSlide.classList.add('active');
      if (firstIndicator) firstIndicator.classList.add('active');
      
      startAutoplay();
      
      const carousel = document.querySelector('.modern-carousel');
      if (carousel) {
        carousel.addEventListener('mouseenter', stopAutoplay);
        carousel.addEventListener('mouseleave', startAutoplay);
      }
    }, 500);

    // 使用 ResizeObserver 确保标签云完美自适应
    const container = document.getElementById('tagBubbleContainer');
    if (container && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        initSmartTagCloud();
      });
      resizeObserver.observe(container);
    }
  });
});

// 组件卸载时清理所有定时器和事件监听
onBeforeUnmount(() => {
  stopAutoplay();
  
  const carousel = document.querySelector('.modern-carousel');
  if (carousel) {
    carousel.removeEventListener('mouseenter', stopAutoplay);
    carousel.removeEventListener('mouseleave', startAutoplay);
  }

  if (resizeObserver) {
    resizeObserver.disconnect();
  }
})
</script>

<style scoped>
/* ===== Global Variables & Styling Theme ===== */
:root {
  --glass-bg: rgba(255, 255, 255, 0.6);
  --glass-border: rgba(255, 255, 255, 0.5);
  --glass-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.05);
  --hive-gold: #F6B93B;
  --hive-gold-glow: rgba(246, 185, 59, 0.4);
  --apple-gray: #86868b;
  --apple-text: #1d1d1f;
}

.home-page {
  background-color: #fbfbfd;
  background-image: 
    radial-gradient(circle at 5% 15%, rgba(246, 185, 59, 0.07) 0%, transparent 40%),
    radial-gradient(circle at 95% 85%, rgba(66, 153, 225, 0.05) 0%, transparent 40%),
    radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.6) 0%, transparent 100%);
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", sans-serif;
  color: var(--apple-text);
  position: relative;
  overflow: hidden;
}

/* Background Glowing Ambient Decoration Orbs */
.home-page::before {
  content: "";
  position: absolute;
  top: -150px;
  left: -150px;
  width: 550px;
  height: 550px;
  background: radial-gradient(circle, rgba(246, 185, 59, 0.12) 0%, transparent 70%);
  pointer-events: none;
  z-index: 0;
}

.home-page::after {
  content: "";
  position: absolute;
  bottom: 12%;
  right: -150px;
  width: 650px;
  height: 650px;
  background: radial-gradient(circle, rgba(66, 153, 225, 0.08) 0%, transparent 70%);
  pointer-events: none;
  z-index: 0;
}

/* ===== Glass Panel Utility ===== */
.glass-panel {
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(24px) saturate(190%);
  -webkit-backdrop-filter: blur(24px) saturate(190%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 
    0 4px 20px -2px rgba(0, 0, 0, 0.02),
    0 2px 6px -1px rgba(0, 0, 0, 0.02),
    inset 0 0 0 1px rgba(255, 255, 255, 0.6);
  border-radius: 24px;
  position: relative;
  overflow: hidden;
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

/* ===== Cinematic Hero Section ===== */
.hero-section {
  padding: 30px 0 40px;
  position: relative;
  z-index: 1;
}

.cinematic-carousel-container {
  width: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 24px;
  height: 520px;
  position: relative;
}

.modern-carousel {
  height: 100%;
  border-radius: 36px;
  overflow: hidden;
  box-shadow: 
    0 30px 60px -15px rgba(0, 0, 0, 0.15),
    0 10px 20px -5px rgba(0, 0, 0, 0.05),
    inset 0 0 0 1px rgba(255, 255, 255, 0.15);
  position: relative;
  background: #000;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.modern-carousel-inner, .modern-carousel-item {
  height: 100%;
}

.modern-carousel-item {
  position: absolute;
  inset: 0;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1);
  transform: scale(1.02);
  z-index: 1;
  cursor: pointer;
}

.modern-carousel-item.active {
  opacity: 1;
  visibility: visible;
  transform: scale(1);
  z-index: 2;
}

.carousel-image-wrapper {
  height: 100%;
  width: 100%;
  position: relative;
  overflow: hidden;
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 12s cubic-bezier(0.16, 1, 0.3, 1);
}

.modern-carousel-item.active .carousel-image {
  transform: scale(1.04);
}

.carousel-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
}

.cinematic-overlay {
  background: linear-gradient(to top, 
    rgba(11, 15, 25, 0.95) 0%, 
    rgba(11, 15, 25, 0.5) 45%, 
    rgba(11, 15, 25, 0.15) 75%, 
    transparent 100%
  );
}

.carousel-content-wrapper {
  position: absolute;
  bottom: 50px;
  left: 60px;
  right: 60px;
  max-width: 750px;
  z-index: 3;
  pointer-events: none;
}

.carousel-content {
  padding: 0;
  transform: translateY(24px);
  opacity: 0;
  transition: all 0.8s cubic-bezier(0.16, 1, 0.3, 1);
  pointer-events: auto;
}

.modern-carousel-item.active .carousel-content {
  transform: translateY(0);
  opacity: 1;
}

.carousel-meta {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.75);
  background: rgba(255, 255, 255, 0.08);
  padding: 6px 14px;
  border-radius: 100px;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-weight: 500;
  letter-spacing: 0.02em;
}

.carousel-author {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-avatar-wrapper {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  overflow: hidden;
  border: 1.5px solid rgba(255, 255, 255, 0.8);
}

.author-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.author-name {
  font-weight: 600;
}

.meta-dot {
  opacity: 0.5;
}

.carousel-title {
  font-size: 2.8rem;
  font-weight: 800;
  line-height: 1.15;
  margin-bottom: 16px;
  letter-spacing: -0.025em;
  color: #fff;
  text-shadow: 0 2px 15px rgba(0, 0, 0, 0.5);
}

.carousel-excerpt {
  font-size: 1.05rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.85);
  margin-bottom: 28px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  max-width: 650px;
}

.apple-glass-btn {
  color: white;
  padding: 12px 28px;
  font-weight: 600;
  font-size: 0.95rem;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.apple-glass-btn:hover {
  background: linear-gradient(135deg, var(--hive-gold) 0%, #e58e26 100%);
  border-color: rgba(255, 255, 255, 0.48);
  box-shadow: 0 8px 25px rgba(246, 185, 59, 0.35);
  transform: translateY(-2px) scale(1.03);
}

.apple-glass-btn i {
  transition: transform 0.3s ease;
}

.apple-glass-btn:hover i {
  transform: translateX(4px);
}

/* Indicators & Controls */
.carousel-indicators-wrapper {
  position: absolute;
  bottom: 30px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  z-index: 10;
}

.modern-carousel-indicators {
  display: flex;
  gap: 8px;
  padding: 6px 12px;
}

.modern-carousel-indicators button {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.3);
  padding: 0;
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  cursor: pointer;
}

.modern-carousel-indicators button.active {
  background: var(--hive-gold);
  width: 24px;
  border-radius: 100px;
  box-shadow: 0 0 10px rgba(246, 185, 59, 0.5);
}

.carousel-control {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  background: none;
  border: none;
  padding: 20px;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.4s ease;
}

.modern-carousel:hover .carousel-control {
  opacity: 1;
}

.carousel-control.prev { left: 24px; }
.carousel-control.next { right: 24px; }

.control-icon-wrapper {
  width: 46px;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 1.1rem;
}

.control-icon-wrapper:hover {
  transform: scale(1.08);
  border-color: var(--hive-gold);
  color: var(--hive-gold);
  box-shadow: 0 0 18px rgba(246, 185, 59, 0.25);
}

/* ===== Main Content Layout ===== */
.apple-container {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 24px;
}

.section-header {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  margin-bottom: 36px;
}

.section-title-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section-tagline {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--hive-gold);
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.section-title {
  font-size: 1.85rem;
  font-weight: 800;
  color: var(--apple-text);
  letter-spacing: -0.025em;
  margin: 0;
}

.section-line {
  flex: 1;
  height: 2px;
  background: linear-gradient(90deg, rgba(246, 185, 59, 0.4) 0%, rgba(246, 185, 59, 0.05) 50%, transparent 100%);
  border-radius: 2px;
  margin-bottom: 6px;
}

/* Article Cards Styling */
.article-card-wrapper {
  margin-bottom: 24px;
}

.article-card {
  padding: 0;
  border-radius: 24px;
  cursor: pointer;
}

.article-card:hover {
  transform: translateY(-5px) scale(1.008);
  box-shadow: 
    0 24px 48px -10px rgba(0, 0, 0, 0.05),
    0 10px 20px -5px rgba(0, 0, 0, 0.02),
    inset 0 0 0 1px rgba(246, 185, 59, 0.15);
  background: rgba(255, 255, 255, 0.75);
}

/* Glowing Accent Border Indicator on Card Hover */
.hover-glow-indicator {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 4px;
  background: linear-gradient(90deg, var(--hive-gold) 0%, #e58e26 100%);
  opacity: 0;
  transition: opacity 0.3s ease;
  z-index: 2;
}

.article-card:hover .hover-glow-indicator {
  opacity: 1;
}

.card-body {
  padding: 28px;
  display: flex;
  gap: 28px;
  align-items: center;
}

.article-main {
  flex: 1;
}

.article-title {
  font-size: 1.45rem;
  font-weight: 700;
  margin-bottom: 10px;
  line-height: 1.35;
  color: var(--apple-text);
  transition: color 0.25s ease;
  letter-spacing: -0.015em;
}

.article-card:hover .article-title {
  color: var(--hive-gold);
}

.article-excerpt {
  font-size: 0.95rem;
  line-height: 1.6;
  color: #515154;
  margin-bottom: 20px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.article-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.85rem;
  color: var(--apple-gray);
  flex-wrap: wrap;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-avatar-sm {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.05);
}

.author-name {
  font-weight: 600;
  color: var(--apple-text);
}

.meta-separator {
  color: rgba(0, 0, 0, 0.15);
}

.article-stats {
  margin-left: auto;
  display: flex;
  gap: 16px;
}

.stat-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.03);
  padding: 4px 10px;
  border-radius: 100px;
  font-weight: 500;
  transition: all 0.2s ease;
}

.article-card:hover .stat-item {
  background: rgba(246, 185, 59, 0.08);
  color: #d1941d;
}

.article-thumbnail {
  width: 150px;
  height: 100px;
  border-radius: 16px;
  overflow: hidden;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
  border: 1px solid rgba(0, 0, 0, 0.03);
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.thumbnail-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
}

.article-card:hover .article-thumbnail {
  transform: scale(1.03);
  box-shadow: 0 8px 24px rgba(246, 185, 59, 0.15);
  border-color: rgba(246, 185, 59, 0.3);
}

.article-card:hover .thumbnail-img {
  transform: scale(1.08);
}

/* Empty State */
.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: var(--apple-gray);
}

.empty-icon {
  font-size: 4rem;
  margin-bottom: 16px;
}

/* Interactive Wave Magnification Pagination */
.pagination-wrapper {
  margin-top: 50px;
  display: flex;
  justify-content: center;
}

.apple-pagination {
  display: flex;
  list-style: none;
  padding: 6px;
  gap: 6px;
  background: rgba(255, 255, 255, 0.7);
  border-radius: 20px;
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 
    0 10px 30px -10px rgba(0, 0, 0, 0.08),
    inset 0 0 0 1px rgba(255, 255, 255, 0.8);
  align-items: center;
}

.page-btn {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: none;
  background: transparent;
  color: var(--apple-text);
  font-weight: 600;
  font-size: 0.95rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
}

.page-btn:active {
  transform: scale(0.9);
}

/* Wave Magnification effect */
.page-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-4px) scale(1.15);
  box-shadow: 0 6px 15px rgba(0, 0, 0, 0.05);
  z-index: 5;
}

.active .page-btn {
  background: linear-gradient(135deg, var(--hive-gold) 0%, #e58e26 100%);
  color: white;
  box-shadow: 
    0 6px 16px rgba(246, 185, 59, 0.45),
    inset 0 0 0 1px rgba(255, 255, 255, 0.2);
  font-weight: 700;
  transform: translateY(-4px) scale(1.15);
}

.disabled .page-btn {
  opacity: 0.25;
  cursor: not-allowed;
}

/* ===== Sidebar Widgets Styling ===== */
.sidebar-sticky {
  position: sticky;
  top: 90px;
}

.sidebar-widget {
  padding: 24px;
  margin-bottom: 24px;
}

.widget-title {
  font-size: 1.15rem;
  font-weight: 700;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
  color: var(--apple-text);
  letter-spacing: -0.015em;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.widget-title::after {
  content: "";
  display: block;
  width: 24px;
  height: 2px;
  background: var(--hive-gold);
  border-radius: 2px;
}

/* Popular Reading List */
.popular-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.popular-item {
  display: flex;
  gap: 16px;
  padding: 12px;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  background: rgba(255, 255, 255, 0);
  border: 1px solid transparent;
}

.popular-item:hover {
  background: rgba(255, 255, 255, 0.6);
  border-color: rgba(255, 255, 255, 0.5);
  transform: translateX(6px);
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.02);
}

.popular-index {
  font-size: 2rem;
  font-weight: 800;
  color: rgba(0, 0, 0, 0.06);
  line-height: 1;
  min-width: 32px;
  font-family: "SF Pro Display", -apple-system, sans-serif;
  font-variant-numeric: tabular-nums;
  transition: all 0.3s ease;
}

.popular-item:hover .popular-index {
  transform: scale(1.1);
}

.popular-index.top-3 {
  color: var(--hive-gold);
  opacity: 0.8;
  text-shadow: 0 2px 4px rgba(246, 185, 59, 0.15);
}

.popular-content {
  flex: 1;
}

.popular-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--apple-text);
  margin-bottom: 8px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.2s ease;
}

.popular-item:hover .popular-title {
  color: var(--hive-gold);
}

.popular-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.8rem;
  color: var(--apple-gray);
}

.popular-author {
  display: flex;
  align-items: center;
  gap: 6px;
}

.popular-avatar {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.05);
}

.popular-stats {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Tag Cloud Widget */
.tag-cloud-container {
  position: relative;
  height: 340px;
  overflow: hidden;
}

.tag-bubble:hover {
  transform: scale(1.15) rotate(4deg) !important;
  box-shadow: 
    0 12px 30px rgba(0, 0, 0, 0.15),
    inset 0 0 0 1.5px rgba(255, 255, 255, 0.3) !important;
  z-index: 10;
}

.tag-text {
  text-align: center;
  line-height: 1.25;
  pointer-events: none;
  font-weight: 600;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.expand-toggle-btn {
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(0, 0, 0, 0.06);
  color: var(--apple-text);
  padding: 8px 24px;
  border-radius: 100px;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  backdrop-filter: blur(10px);
  transition: all 0.3s ease;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.02);
}

.expand-toggle-btn:hover {
  background: #ffffff;
  border-color: var(--hive-gold);
  color: var(--hive-gold);
  box-shadow: 0 8px 20px rgba(246, 185, 59, 0.15);
  transform: translateY(-1px);
}

/* ===== Responsive Adaptations ===== */
@media (max-width: 992px) {
  .cinematic-carousel-container {
    height: 500px;
    padding: 0 16px;
  }
  
  .carousel-content-wrapper {
    left: 40px;
    bottom: 40px;
    right: 40px;
  }
  
  .carousel-title {
    font-size: 2.2rem;
  }
  
  .card-body {
    flex-direction: column;
    align-items: stretch;
    gap: 20px;
  }
  
  .article-thumbnail {
    width: 100%;
    height: 200px;
    order: -1;
  }
}

@media (max-width: 768px) {
  .hero-section {
    padding-top: 10px;
    padding-bottom: 24px;
  }
  
  .cinematic-carousel-container {
    height: 440px;
    padding: 0;
    margin: 0;
    width: 100%;
    max-width: none;
  }
  
  .modern-carousel {
    border-radius: 0;
    box-shadow: none;
    border: none;
  }
  
  .carousel-content-wrapper {
    left: 24px;
    right: 24px;
    bottom: 30px;
  }

  .carousel-content {
    padding: 0;
  }
  
  .carousel-title {
    font-size: 1.8rem;
    line-height: 1.2;
    margin-bottom: 12px;
  }
  
  .carousel-excerpt {
    font-size: 0.95rem;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    margin-bottom: 20px;
    max-width: 100%;
  }
  
  .carousel-meta {
    margin-bottom: 12px;
    padding: 4px 10px;
    font-size: 0.8rem;
  }

  .carousel-actions {
    display: none; /* Entire card is clickable */
  }

  .carousel-control {
    display: none; /* Swipe on mobile */
  }
  
  .apple-container {
    padding: 0 16px;
  }

  /* Article Cards Mobile Optimization */
  .article-card-wrapper {
    margin-bottom: 16px;
  }

  .article-card .card-body {
    padding: 20px;
  }

  .article-title {
    font-size: 1.25rem;
    margin-bottom: 8px;
  }

  .article-excerpt {
    font-size: 0.9rem;
    -webkit-line-clamp: 2;
    margin-bottom: 14px;
  }

  .article-thumbnail {
    height: 160px;
    border-radius: 12px;
  }
  
  .article-stats {
    margin-left: 0;
    width: 100%;
    margin-top: 12px;
    border-top: 1px solid rgba(0, 0, 0, 0.05);
    padding-top: 10px;
    justify-content: flex-start;
  }
}
</style>
