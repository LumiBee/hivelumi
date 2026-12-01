/**
 * 图片URL处理工具函数
 * 统一处理头像、背景图片等各种图片URL及失效兜底
 */

export const DEFAULT_AVATAR = '/img/optimized/default01.webp';
export const DEFAULT_BACKGROUND = '/img/optimized/bg.webp';

const INVALID_AVATAR_VALUES = new Set([
  '',
  'null',
  'undefined',
  'none',
  DEFAULT_AVATAR,
  '/img/default.jpg',
  '/img/default01.jpg',
  'default.jpg',
  'default01.jpg'
]);

const INVALID_BACKGROUND_VALUES = new Set([
  '',
  'null',
  'undefined',
  'none'
]);

/**
 * 处理图片URL，支持相对路径和绝对路径
 * @param {string} url - 原始图片URL
 * @param {boolean} addTimestamp - 是否添加时间戳防止缓存，默认false（避免图片闪烁）
 * @returns {string} 处理后的图片URL
 */
export const processImageUrl = (url, addTimestamp = false) => {
  if (!url || typeof url !== 'string') return '';

  let processedUrl = url.trim();
  if (!processedUrl) return '';

  if (processedUrl.includes('localhost:8090')) {
    processedUrl = processedUrl.replace('http://localhost:8090', '');
  }

  if (!processedUrl.startsWith('/') && !processedUrl.startsWith('http') && !processedUrl.startsWith('data:')) {
    processedUrl = '/api/uploads/' + processedUrl;
  } else if (processedUrl.startsWith('/uploads/') && !processedUrl.startsWith('/api/')) {
    processedUrl = '/api' + processedUrl;
  }

  if (
    addTimestamp &&
    !processedUrl.startsWith('https://files.hivelumi.com/') &&
    !processedUrl.startsWith('https://avatars.githubusercontent.com/')
  ) {
    const timestamp = Date.now();
    const separator = processedUrl.includes('?') ? '&' : '?';
    return `${processedUrl}${separator}t=${timestamp}`;
  }

  return processedUrl;
};

/**
 * 获取头像URL
 * @param {string} avatarUrl - 原始头像URL
 * @returns {string} 处理后的头像URL
 */
export const getAvatarUrl = (avatarUrl) => {
  if (!avatarUrl || typeof avatarUrl !== 'string') {
    return DEFAULT_AVATAR;
  }
  const normalized = avatarUrl.trim();
  if (INVALID_AVATAR_VALUES.has(normalized)) {
    return DEFAULT_AVATAR;
  }
  return processImageUrl(normalized, false) || DEFAULT_AVATAR;
};

/**
 * 获取作者头像URL
 * @param {string} avatarUrl - 原始头像URL
 * @returns {string} 处理后的头像URL
 */
export const getAuthorAvatarUrl = (avatarUrl) => {
  return getAvatarUrl(avatarUrl);
};

/**
 * 获取背景图片URL
 * @param {string} backgroundUrl - 原始背景图片URL
 * @param {string} fallback - 缺失时使用的默认背景图
 * @returns {string} 处理后的背景图片URL
 */
export const getBackgroundUrl = (backgroundUrl, fallback = DEFAULT_BACKGROUND) => {
  if (!backgroundUrl || typeof backgroundUrl !== 'string') {
    return fallback;
  }
  const normalized = backgroundUrl.trim();
  if (INVALID_BACKGROUND_VALUES.has(normalized)) {
    return fallback;
  }
  return processImageUrl(normalized, false) || fallback;
};

/**
 * 图片加载失败时的通用兜底处理器（防重复触发死循环）
 */
export const handleImageErrorWithFallback = (event, fallbackUrl = DEFAULT_AVATAR) => {
  const img = event?.target;
  if (!img || img.dataset.fallbackApplied === '1') {
    return;
  }
  img.dataset.fallbackApplied = '1';
  if (img.getAttribute('src') !== fallbackUrl) {
    img.src = fallbackUrl;
  }
};

export const handleAvatarError = (event) => {
  handleImageErrorWithFallback(event, DEFAULT_AVATAR);
};

export const handleBackgroundError = (event) => {
  handleImageErrorWithFallback(event, DEFAULT_BACKGROUND);
};
