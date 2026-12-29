import test from 'node:test'
import assert from 'node:assert/strict'
import { safeJsonParse, ensureBigIntAsString } from '../src/utils/bigint-helper.js'

test('safeJsonParse preserves snowflake 64-bit integer precision', () => {
  const raw = '{"id":1971148105118048257,"nested":{"userId":1990066533094313986},"count":42}'
  const parsed = safeJsonParse(raw)
  assert.equal(parsed.id, '1971148105118048257')
  assert.equal(parsed.nested.userId, '1990066533094313986')
  assert.equal(parsed.count, 42)
})

test('ensureBigIntAsString normalizes values safely', () => {
  assert.equal(ensureBigIntAsString('1971148105118048257'), '1971148105118048257')
  assert.equal(ensureBigIntAsString(12345), '12345')
  assert.equal(ensureBigIntAsString(null), null)
})
