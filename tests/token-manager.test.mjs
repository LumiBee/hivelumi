import test from 'node:test'
import assert from 'node:assert/strict'
import { parseJwtPayload, extractUserFromToken, isTokenExpired } from '../src/utils/token-manager.js'

const toBase64Url = (obj) => {
  const json = typeof obj === 'string' ? obj : JSON.stringify(obj)
  return Buffer.from(json, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

test('parseJwtPayload decodes Base64Url without padding and handles UTF-8 names', () => {
  const header = toBase64Url({ alg: 'HS256', typ: 'JWT' })
  const payload = toBase64Url('{"sub":"1971148105118048257","username":"物联网工程师","exp":4102444800}')
  const token = `${header}.${payload}.sig`
  const decoded = parseJwtPayload(token)
  assert.equal(decoded.sub, '1971148105118048257')
  assert.equal(decoded.username, '物联网工程师')
})

test('extractUserFromToken prefers sub string and rejects expired tokens', () => {
  const header = toBase64Url({ alg: 'HS256' })
  const validPayload = toBase64Url({ sub: '1971148105118048257', userId: 123, username: 'alice', role: 'admin', exp: 4102444800 })
  const user = extractUserFromToken(`${header}.${validPayload}.sig`)
  assert.equal(user.id, '1971148105118048257')
  assert.equal(user.name, 'alice')
  assert.equal(user.role, 'admin')
  assert.equal(isTokenExpired(`${header}.${validPayload}.sig`), false)

  const expiredPayload = toBase64Url({ sub: '1', username: 'old', exp: 1600000000 })
  assert.equal(extractUserFromToken(`${header}.${expiredPayload}.sig`), null)
  assert.equal(isTokenExpired(`${header}.${expiredPayload}.sig`), true)
})
