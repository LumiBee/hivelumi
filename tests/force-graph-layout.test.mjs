import test from 'node:test'
import assert from 'node:assert/strict'
import { computeForceLayout, getNeighborhoodHops } from '../src/utils/force-graph-layout.js'

test('computeForceLayout keeps all coordinates bounded and handles edge cases', () => {
  assert.deepEqual(computeForceLayout([], []), { nodes: [], edges: [] })

  const single = computeForceLayout([{ id: 'mqtt', degree: 3 }], [], { width: 600, height: 300 })
  assert.equal(single.nodes.length, 1)
  assert.equal(single.nodes[0].x, 300)
  assert.equal(single.nodes[0].y, 150)

  const nodes = [
    { id: 'modbus-rtu', degree: 4 },
    { id: 'rs-485', degree: 3 },
    { id: 'crc-16', degree: 2 },
    { id: 'stm32', degree: 2 }
  ]
  const edges = [
    { source: 'modbus-rtu', target: 'rs-485', relation: 'IMPLEMENTS' },
    { source: 'modbus-rtu', target: 'crc-16', relation: 'IMPLEMENTS' },
    { source: 'rs-485', target: 'stm32', relation: 'CO_OCCURS' }
  ]
  const res = computeForceLayout(nodes, edges, { width: 680, height: 340, padding: 40 })
  assert.equal(res.nodes.length, 4)
  assert.equal(res.edges.length, 3)
  for (const n of res.nodes) {
    assert.ok(n.x >= 40 && n.x <= 640)
    assert.ok(n.y >= 40 && n.y <= 300)
  }
})

test('getNeighborhoodHops separates 1-hop and 2-hop entities', () => {
  const edges = [
    { source: 'a', target: 'b' },
    { source: 'b', target: 'c' },
    { source: 'c', target: 'd' }
  ]
  const { hop1, hop2 } = getNeighborhoodHops('a', edges)
  assert.deepEqual([...hop1], ['b'])
  assert.deepEqual([...hop2], ['c'])
})
