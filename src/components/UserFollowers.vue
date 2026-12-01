<template>
  <div class="followers-list-wrapper">
    <div v-if="loading && followers.length === 0" class="text-center py-5 modern-loading">
      <div class="spinner-border text-warning" role="status">
        <span class="visually-hidden">Loading...</span>
      </div>
    </div>

    <div v-else-if="followers.length === 0" class="text-center py-5 text-muted empty-state">
      <div class="empty-icon mb-3">
        <i class="fas fa-users-slash fa-3x"></i>
      </div>
      <p>还没有粉丝哦~</p>
    </div>

    <div v-else>
      <div class="row g-3">
        <div class="col-md-6" v-for="fan in followers" :key="fan.id">
          <div class="follower-card d-flex align-items-center p-3 h-100">
            <img 
              :src="getAvatarUrl(fan.avatarUrl)" 
              class="rounded-circle me-3 border"
              width="50" 
              height="50" 
              :alt="fan.name || '用户头像'"
              style="object-fit: cover;"
              @error="handleAvatarError"
            >
            <div class="flex-grow-1 overflow-hidden">
              <h6 class="mb-0 text-truncate">
                <router-link :to="`/profile/${fan.name}`" class="text-decoration-none text-dark fw-bold stretched-link">
                  {{ fan.name }}
                </router-link>
              </h6>
              <small class="text-muted text-truncate d-block" style="font-size: 0.8rem;">
                {{ fan.bio || '这位创作者很神秘，还没有写简介。' }}
              </small>
            </div>
          </div>
        </div>
      </div>

      <div v-if="totalPages > 1" class="pagination-container modern-pagination mt-4 pt-2">
        <button 
          @click="loadPreviousPage" 
          :disabled="currentPage <= 1"
          class="pagination-btn"
        >
          <i class="fas fa-chevron-left"></i> 上一页
        </button>
        
        <div class="page-numbers">
          <button 
            v-for="page in visiblePages" 
            :key="page"
            @click="goToPage(page)"
            class="page-number-btn"
            :class="{ active: page === currentPage, disabled: page === '...' }"
            :disabled="page === '...'"
          >
            {{ page }}
          </button>
        </div>
        
        <button 
          @click="loadNextPage" 
          :disabled="currentPage >= totalPages"
          class="pagination-btn"
        >
          下一页 <i class="fas fa-chevron-right"></i>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { userAPI } from '@/api/user';
import { getAvatarUrl, handleAvatarError } from '@/utils/avatar-helper';

const props = defineProps({
  username: {
    type: String,
    required: true
  }
});

const loading = ref(false);
const followers = ref([]);
const currentPage = ref(1);
const pageSize = ref(12);
const totalPages = ref(0);

// 计算可见页码
const visiblePages = computed(() => {
  const total = totalPages.value;
  const current = currentPage.value;
  const pages = [];

  if (total <= 1) return [];
  
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    if (current <= 4) {
      for (let i = 1; i <= 5; i++) pages.push(i);
      pages.push('...');
      pages.push(total);
    } else if (current >= total - 3) {
      pages.push(1);
      pages.push('...');
      for (let i = total - 4; i <= total; i++) pages.push(i);
    } else {
      pages.push(1);
      pages.push('...');
      for (let i = current - 2; i <= current + 2; i++) pages.push(i);
      pages.push('...');
      pages.push(total);
    }
  }
  return pages;
});

const fetchFollowers = async () => {
  if (!props.username) return;
  
  loading.value = true;
  try {
    const response = await userAPI.getFans(props.username, currentPage.value, pageSize.value);
    
    const responseData = response.data || response;
    
    // 获取当前页数据
    followers.value = responseData.followers || [];
    
    // 获取总页数
    if (responseData.pages) {
      totalPages.value = Number(responseData.pages);
    } else {
      // 兼容处理
      const total = Number(responseData.total) || 0;
      totalPages.value = Math.ceil(total / pageSize.value) || 1;
    }

    // 翻页后自动滚动到顶部
    if (window.scrollY > 200) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    
  } catch (error) {
    console.error('获取粉丝列表失败:', error);
    followers.value = [];
  } finally {
    loading.value = false;
  }
};

// --- 翻页方法 ---

const loadPreviousPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--;
    fetchFollowers();
  }
};

const loadNextPage = () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
    fetchFollowers();
  }
};

const goToPage = (page) => {
  if (page !== '...' && page !== currentPage.value) {
    currentPage.value = page;
    fetchFollowers();
  }
};

// 监听用户名变化（切换用户时重置）
watch(() => props.username, (newVal) => {
  if (newVal) {
    currentPage.value = 1;
    fetchFollowers();
  }
});

onMounted(() => {
  fetchFollowers();
});
</script>

<style scoped>
.follower-card {
  background: #fff;
  border-radius: 12px;
  border: 1px solid rgba(0,0,0,0.05);
  transition: all 0.2s ease;
  position: relative;
}

.follower-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.08);
  border-color: rgba(246, 213, 92, 0.3);
}

.empty-state .empty-icon {
  color: #dee2e6;
}

/* ===== 分页样式 ===== */
.pagination-container {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
}

.modern-pagination .pagination-btn {
  padding: 8px 20px;
  border-radius: 50px;
  font-weight: 600;
  transition: all 0.2s ease;
  border: none;
  background-color: white;
  color: #495057;
  box-shadow: 0 4px 10px rgba(0,0,0,0.05);
  margin: 0 5px;
  font-size: 0.9rem;
  cursor: pointer;
}

.modern-pagination .pagination-btn:hover:not(:disabled) {
  background-color: #f6d55c;
  color: white;
  transform: translateY(-1px);
  box-shadow: 0 6px 15px rgba(246, 213, 92, 0.3);
}

.modern-pagination .pagination-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background-color: #f8f9fa;
  color: #adb5bd;
  box-shadow: none;
}

.page-numbers {
  display: flex;
  gap: 5px;
  margin: 0 10px;
}

.page-number-btn {
  padding: 0;
  border-radius: 50px;
  font-weight: 600;
  transition: all 0.2s ease;
  border: none;
  background-color: white;
  color: #495057;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  min-width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 0.9rem;
}

.page-number-btn:hover:not(:disabled) {
  background-color: #f6d55c;
  color: white;
  transform: translateY(-1px);
}

.page-number-btn.active {
  background-color: #f6d55c;
  color: white;
  box-shadow: 0 4px 12px rgba(246, 213, 92, 0.4);
}

.page-number-btn.disabled {
  opacity: 0.5;
  cursor: default;
  background-color: transparent;
  box-shadow: none;
  color: #6c757d;
}

@media (max-width: 576px) {
  .pagination-container {
    flex-wrap: wrap;
    gap: 10px;
  }
  .page-numbers {
    order: 2;
    width: 100%;
    justify-content: center;
    margin: 10px 0;
  }
}
</style>