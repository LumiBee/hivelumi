/**
 * 大整数ID处理工具
 * 解决JavaScript处理64位长整型ID时的精度丢失问题
 */

/**
 * 将大整数ID转换为字符串，确保精度不丢失
 * @param {number|string} id - 用户ID
 * @returns {string} 字符串形式的ID
 */
export function ensureBigIntAsString(id) {
  if (id === null || id === undefined) {
    return null;
  }
  
  // 如果已经是字符串，直接返回
  if (typeof id === 'string') {
    return id;
  }
  
  // 如果是数字，转换为字符串
  if (typeof id === 'number') {
    return id.toString();
  }
  
  // 其他类型，尝试转换为字符串
  return String(id);
}

/**
 * 在 JSON.parse 前将未加引号的 16 位以上大整数替换为字符串，防止 IEEE-754 精度丢失。
 * 匹配位于字段值位置的裸整数（跳过已加引号的字符串）。
 */
function quoteLargeIntegersInJson(jsonString) {
  return jsonString.replace(
    /"(?:\\.|[^"\\])*"|\b(\d{16,})\b/g,
    (match, largeInt) => (largeInt ? `"${largeInt}"` : match)
  );
}

/**
 * 安全地解析JSON，确保大整数ID不被精度丢失
 * @param {string} jsonString - JSON字符串
 * @returns {object} 解析后的对象
 */
export function safeJsonParse(jsonString) {
  try {
    const normalizedJson = quoteLargeIntegersInJson(String(jsonString));
    return JSON.parse(normalizedJson, (key, value) => {
      if (key === 'id' || key === 'userId' || key === 'followerId' || key === 'targetUserId') {
        return ensureBigIntAsString(value);
      }
      return value;
    });
  } catch (error) {
    console.error('JSON解析失败:', error);
    return null;
  }
}

/**
 * 安全地序列化对象，确保大整数ID不被精度丢失
 * @param {object} obj - 要序列化的对象
 * @returns {string} JSON字符串
 */
export function safeJsonStringify(obj) {
  try {
    return JSON.stringify(obj, (key, value) => {
      // 检查是否是可能的用户ID字段
      if (key === 'id' || key === 'userId' || key === 'followerId' || key === 'targetUserId') {
        return ensureBigIntAsString(value);
      }
      return value;
    });
  } catch (error) {
    console.error('JSON序列化失败:', error);
    return null;
  }
}

/**
 * 从存储中安全地获取用户信息（支持 localStorage 与 sessionStorage 临时会话）
 * @param {string} key - 存储键名
 * @returns {object|null} 用户信息对象
 */
export function getSafeUserFromStorage(key = 'hive_auth_user') {
  try {
    const stored = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!stored) {
      return null;
    }
    return safeJsonParse(stored);
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return null;
  }
}

/**
 * 安全地将用户信息保存到存储中
 * @param {object} userData - 用户信息对象
 * @param {string} key - 存储键名
 * @param {boolean} remember - 是否持久化到 localStorage
 */
export function setSafeUserToStorage(userData, key = 'hive_auth_user', remember = true) {
  try {
    const safeData = safeJsonStringify(userData);
    if (safeData) {
      if (remember) {
        localStorage.setItem(key, safeData);
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(key, safeData);
        localStorage.removeItem(key);
      }
    }
  } catch (error) {
    console.error('保存用户信息失败:', error);
  }
}

export function clearSafeUserStorage(key = 'hive_auth_user') {
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
}

/**
 * 验证ID是否为大整数（超过JavaScript安全整数范围）
 * @param {number|string} id - 要验证的ID
 * @returns {boolean} 是否为大整数
 */
export function isBigInt(id) {
  if (typeof id === 'string') {
    const num = Number(id);
    return num > Number.MAX_SAFE_INTEGER;
  }
  if (typeof id === 'number') {
    return id > Number.MAX_SAFE_INTEGER;
  }
  return false;
}

/**
 * 调试工具：显示ID的详细信息
 * @param {number|string} id - 要调试的ID
 * @param {string} label - 标签
 */
export function debugId(id) {
  return ensureBigIntAsString(id);
}
