import { safeJsonParse } from './bigint-helper.js'

const TOKEN_KEY = 'jwt_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
}

export function setToken(token, remember = true) {
  if (!token) return
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token)
    sessionStorage.removeItem(TOKEN_KEY)
  } else {
    sessionStorage.setItem(TOKEN_KEY, token)
    localStorage.removeItem(TOKEN_KEY)
  }
}

export function removeToken() {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
}

function decodeBase64Url(segment) {
  let base64 = String(segment || '').replace(/-/g, '+').replace(/_/g, '/')
  while (base64.length % 4 !== 0) {
    base64 += '='
  }
  const binary = atob(base64)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8').decode(bytes)
}

export function parseJwtPayload(token) {
  if (!token || typeof token !== 'string') return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const jsonText = decodeBase64Url(parts[1])
    return safeJsonParse(jsonText)
  } catch {
    return null
  }
}

export function getTokenExpiry(token) {
  const payload = parseJwtPayload(token)
  if (!payload || !payload.exp) return null
  return Number(payload.exp) * 1000
}

export function isTokenExpired(token, skewMs = 0) {
  const expiry = getTokenExpiry(token)
  if (!expiry) return true
  return expiry <= Date.now() + skewMs
}

export function extractUserFromToken(token) {
  const payload = parseJwtPayload(token)
  if (!payload) return null
  if (payload.exp && Number(payload.exp) * 1000 <= Date.now()) {
    return null
  }
  // sub 恒为精确字符串，优先读取以规避大整数精度丢失
  const id = payload.sub != null ? String(payload.sub) : (payload.userId != null ? String(payload.userId) : null)
  if (!id) return null
  return {
    id,
    name: payload.username || payload.name || '',
    avatarUrl: payload.avatarUrl || '',
    role: payload.role || 'regular'
  }
}

export default {
  getToken,
  setToken,
  removeToken,
  parseJwtPayload,
  getTokenExpiry,
  isTokenExpired,
  extractUserFromToken
}
